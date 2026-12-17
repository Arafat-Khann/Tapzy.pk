import { after, NextResponse, type NextRequest } from "next/server";
import { quote } from "@/lib/catalog";
import { sendPurchase } from "@/lib/meta-conversions";
import { deliverAlerts, warnUnconfirmed } from "@/lib/order-alert";
import { allowRequest } from "@/lib/request-limit";
import { parseOrder } from "@/lib/order-input";
import { createOrder, InvalidCoupon, OrderConflict } from "@/lib/orders";
import { deliverCustomerMail } from "@/lib/customer-mail";

export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  if (!(await allowRequest("checkout", request.headers))) {
    return NextResponse.json({ error: "Please wait a minute, then retry the same order." },
      { status: 429, headers: { "Retry-After": "60" } });
  }
  const body = await request.json().catch(() => null);
  // "website" is hidden from people, so only bots fill it in.
  if (!body || typeof body !== "object" || body.website) return fail(400, "We couldn't read this order. Please refresh the page and try again.");

  const parsed = parseOrder(body);
  if ("errors" in parsed) return fail(400, Object.values(parsed.errors)[0]);
  if (typeof body.key !== "string" || !UUID.test(body.key)) return fail(400, "Please refresh the page and try again.");

  // Protects customers who still have a page open with an earlier price.
  if (body.total !== quote(parsed.order.lines, !!parsed.order.coupon).total) {
    return fail(409, "Our prices changed while this page was open. Please refresh the page to see the current total.");
  }

  let saved;
  try {
    saved = await createOrder(parsed.order, body.key);
  } catch (error) {
    if (error instanceof InvalidCoupon) {
      return NextResponse.json({ code: "COUPON_INVALID", error: "This coupon is expired, already used or needs verification. Verify it again or remove it." }, { status: 409 });
    }
    if (error instanceof OrderConflict) {
      return NextResponse.json({
        code: "ORDER_CHANGED",
        error: "A previous order was saved with different details. Check with us before placing another order.",
      }, { status: 409 });
    }
    console.error("Order could not be verified");
    after(() => warnUnconfirmed(parsed.order, body.key));
    return fail(503, "We couldn't confirm whether your order was saved. Retry with the same details or ask us to check on WhatsApp.");
  }

  const { order, isNew } = saved;
  after(() => deliverCustomerMail(order.id, 2).catch(() => console.error("Customer confirmation pending retry")));
  // A matching retry can also recover a stranded notification. Pick up one older job after a new order.
  after(() => deliverAlerts(order.id, 2).catch(() => console.error("Order email pending reconciliation")));
  if (isNew) {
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
