import "server-only";
import { quote, rs } from "./catalog";
import type { OrderInput } from "./order-input";
import { SITE, whatsappLink } from "./site";

/** Emails the shop owner. Never throws: a failed email must not fail an order. */
async function emailOwner(subject: string, text: string, onceKey?: string): Promise<void> {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = process.env.ORDER_ALERT_EMAIL?.trim();
  if (!key || !to) {
    console.warn("Email not sent: RESEND_API_KEY or ORDER_ALERT_EMAIL is not set");
    return;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(onceKey ? { "Idempotency-Key": onceKey } : {}),
      },
      body: JSON.stringify({
        from: process.env.ORDER_FROM_EMAIL?.trim() || `${SITE.name} Orders <onboarding@resend.dev>`,
        to: [to],
        subject: subject.replace(/[\r\n]+/g, " "),
        text,
      }),
    });
    if (!response.ok) console.error("Email failed", response.status, await response.text());
  } catch (error) {
    console.error("Email failed", error);
  }
}

/** Without an order number, this warns that the order could not be saved so it can be rescued by hand. */
export function sendOrderAlert(input: OrderInput, orderNumber?: string): Promise<void> {
  const { items, delivery, total } = quote(input.lines);
  const greeting = `Assalam o Alaikum ${input.name}, this is ${SITE.name} about your order${orderNumber ? ` ${orderNumber}` : ""}.`;
  const body = [
    orderNumber ? `New order ${orderNumber}` : "THIS ORDER WAS NOT SAVED. The orders database did not respond. Please contact the customer yourself.",
    "",
    ...items.map((item) => `${item.qty} × ${item.name} (${item.pack}): ${rs(item.total)}`),
    `Delivery: ${delivery ? rs(delivery) : "Free"}`,
    `Total: ${rs(total)}`,
    `Payment: ${input.payment === "cod" ? "Cash on Delivery" : "Advance payment, check that it arrived"}`,
    "",
    input.name,
    input.phone,
    `${input.address}, ${input.city}`,
    ...Object.entries(input.setup).map(([name, value]) => `${name}: ${value}`),
    ...(input.notes ? [`Note: ${input.notes}`] : []),
    "",
    `WhatsApp the customer: ${whatsappLink(greeting, `92${input.phone.slice(1)}`)}`,
    ...(orderNumber ? [`Manage orders: ${SITE.url}/admin/`] : []),
  ].join("\n");

  return emailOwner(`${orderNumber ? `New order ${orderNumber}` : "Order NOT saved"}: ${rs(total)}, ${input.city}`, body);
}

/** At most one email a day, however often the check runs. */
export function sendDatabaseWarning(): Promise<void> {
  return emailOwner(
    "Your shop cannot save orders right now",
    [
      "The orders database did not answer today's check, so customers may not be able to order.",
      "",
      "1. Open https://supabase.com/dashboard and choose your project.",
      "2. If it says the project is paused, resume it.",
      `3. Open ${SITE.url}/admin/ and check that your orders appear.`,
      "",
      "If you are running ads, pause them until this works.",
    ].join("\n"),
    `database-warning-${new Date().toISOString().slice(0, 10)}`,
  );
}
