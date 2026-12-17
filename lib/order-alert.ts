import "server-only";
import { quote, rs } from "./catalog";
import type { OrderInput } from "./order-input";
import { rpc, type Order } from "./orders";
import { SITE, whatsappLink } from "./site";
import { localMail, sendMail, type Outcome } from "./mail";

type AlertJob = { lease: string; order: Order };

export const emailConfigured = () => localMail() || Boolean(process.env.RESEND_API_KEY?.trim() && process.env.ORDER_ALERT_EMAIL?.trim());

/** Emails the shop owner. Never throws: a failed email must not fail an order. */
async function emailOwner(subject: string, text: string, onceKey: string): Promise<Outcome> {
  const to = process.env.ORDER_ALERT_EMAIL?.trim();
  if (!to) return "rejected";
  return sendMail({ to, subject, text }, onceKey);
}

/** An unavailable database cannot tell us whether the write committed. */
function orderEmail(input: OrderInput, key: string, saved?: Order) {
  const orderNumber = saved?.order_number;
  const { items, delivery, discount, total } = saved
    ? { items: saved.items ?? [], delivery: saved.delivery_fee, discount: saved.discount_amount, total: saved.total_amount }
    : quote(input.lines, !!input.coupon);
  const greeting = `Assalam o Alaikum ${input.name}, this is ${SITE.name} about your order${orderNumber ? ` ${orderNumber}` : ""}.`;
  const body = [
    orderNumber ? `New order ${orderNumber}` : "Order unconfirmed. Search for this phone number in orders and check with the customer before creating another order.",
    "",
    ...items.map((item) => `${item.qty} × ${item.name} (${item.pack}): ${rs(item.total)}`),
    ...(discount ? [`15% discount: -${rs(discount)}`] : []),
    `Delivery: ${delivery ? rs(delivery) : "Free"}`,
    `Total: ${rs(total)}`,
    `Payment: ${input.payment === "cod" ? "Cash on Delivery" : "Advance payment, check that it arrived"}`,
    "",
    input.name,
    input.phone,
    input.email,
    `${input.address}, ${input.city}`,
    ...Object.entries(input.setup).map(([name, value]) => `${name}: ${value}`),
    ...(input.notes ? [`Note: ${input.notes}`] : []),
    "",
    `WhatsApp the customer: ${whatsappLink(greeting, `92${input.phone.slice(1)}`)}`,
    ...(orderNumber ? [`Manage orders: ${SITE.url}/admin/`] : []),
  ].join("\n");

  return emailOwner(
    `${orderNumber ? `New order ${orderNumber}` : "Order unconfirmed"}: ${rs(total)}, ${input.city}`,
    body,
    orderNumber ? `saved-${orderNumber}` : `unconfirmed-${key}`,
  );
}

export async function warnUnconfirmed(input: OrderInput, key: string) {
  await orderEmail(input, key);
}

/** Claim before sending. The reservation prevents a slow worker from acknowledging a newer attempt. */
export async function deliverAlerts(preferred: string | null, limit: number) {
  if (!emailConfigured()) return;
  const started = Date.now();
  for (let i = 0; i < limit; i++) {
    if (Date.now() - started > 27000) break;
    const job = await rpc<AlertJob | null>("claim_order_alert", { preferred });
    if (!job) break;
    const { order, lease } = job;
    const input: OrderInput = {
      name: order.customer_name, email: order.email ?? "", phone: order.phone, address: order.complete_address,
      city: order.city, payment: order.payment_method, notes: order.customer_notes ?? "",
      setup: order.setup ?? {}, lines: order.items ?? [],
    };
    let outcome = await orderEmail(input, order.order_number, order);
    if (outcome === "unknown") {
      // Make one immediate retry with the same provider key before deferring to the worker.
      await new Promise(resolve => setTimeout(resolve, 700));
      const retry = await orderEmail(input, order.order_number, order);
      if (retry === "sent") outcome = retry;
    }
    const accepted = await rpc<boolean>("finish_order_alert", { target: order.id, reservation: lease, outcome });
    if (!accepted) throw new Error("Order notification reservation expired");
    if (outcome !== "sent") break;
    preferred = null;
    if (i + 1 < limit) await new Promise(resolve => setTimeout(resolve, 550));
  }
}

/** At most one email a day, however often the check runs. */
export async function sendDatabaseWarning(queueProblem = false) {
  await emailOwner(
    queueProblem ? "Check your order notification queue" : "Your shop failed its database check",
    [
      queueProblem ? "Some order alerts are overdue or need review. Check orders directly in admin." : "The database is unreachable or its order configuration needs attention.",
      "",
      "1. Open https://supabase.com/dashboard and choose your project.",
      "2. If it says the project is paused, resume it.",
      `3. Open ${SITE.url}/admin/ and check that your orders appear.`,
      "",
      "Verify the order history and notification queue before resending any alerts.",
    ].join("\n"),
    `${queueProblem ? "queue" : "database"}-warning-${new Date().toISOString().slice(0, 10)}`,
  );
}
