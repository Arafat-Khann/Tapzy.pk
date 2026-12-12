import { after, NextResponse, type NextRequest } from "next/server";
import { quote } from "@/lib/catalog";
import { sendPurchase } from "@/lib/meta-conversions";
import { sendOrderAlert } from "@/lib/order-alert";
import { parseOrder } from "@/lib/order-input";
import { createOrder } from "@/lib/orders";

export const maxDuration = 30;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  // "website" is hidden from people, so only bots fill it in.
  if (!body || typeof body !== "object" || body.website) return fail(400, "We couldn't read this order. Please refresh the page and try again.");

  const parsed = parseOrder(body);
  if ("errors" in parsed) return fail(400, Object.values(parsed.errors)[0]);
  if (typeof body.key !== "string" || !UUID.test(body.key)) return fail(400, "Please refresh the page and try again.");

  // Protects customers who still have a page open with an earlier price.
  if (body.total !== quote(parsed.order.lines).total) {
    return fail(409, "Our prices changed while this page was open. Please refresh the page to see the current total.");
  }

  let saved;
  try {
    saved = await createOrder(parsed.order, body.key);
  } catch (error) {
    console.error("Order could not be saved", error);
    await sendOrderAlert(parsed.order);
    return fail(502, "We couldn't save your order just now. Send it to us on WhatsApp and we'll take care of it.");
  }

  const { order, isNew } = saved;
  if (isNew) {
    await sendOrderAlert(parsed.order, order.order_number);
    const visitor = {
      ip: request.headers.get("x-forwarded-for")?.split(",")[0].trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
      fbp: request.cookies.get("_fbp")?.value,
      fbc: request.cookies.get("_fbc")?.value,
    };
    after(() => sendPurchase(order, visitor));
  }

  // Kept in a cookie, not the address bar, so the private link never reaches Meta or a shared screenshot.
  const response = NextResponse.json({ orderNumber: order.order_number }, { status: 201 });
  response.cookies.set("tapzypk_order", order.confirmation_token, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/order-received",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
