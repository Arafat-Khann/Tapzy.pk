import "server-only";
import { rs } from "./catalog";
import { localMail, sendMail, type Mail } from "./mail";
import { rpc, type Order } from "./orders";
import { SITE } from "./site";

type CustomerOrder = Pick<Order, "order_number" | "customer_name" | "items" | "delivery_fee" | "discount_amount" |
  "payment_method" | "total_amount"> & { email: string };
type Job = { id: string; lease: string; order: CustomerOrder } &
  ({ kind: "confirmation"; code: null } | { kind: "offer"; code: string });

export const customerMailConfigured = () => localMail() || Boolean(
  process.env.RESEND_API_KEY?.trim() && process.env.ORDER_FROM_EMAIL?.trim());
const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const site = () => localMail() ? process.env.TAPZY_PREVIEW_URL! : SITE.url;

function message(to: string, subject: string, title: string, paragraphs: string[],
  options: { code?: string; shop?: boolean; unsubscribe?: string } = {}): Mail {
  const { code, shop, unsubscribe } = options;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f3f7ff;color:#04143c;font:16px/1.55 Arial,sans-serif;padding:24px 12px">
    <div style="margin:auto;max-width:510px;background:white;padding:28px;border:1px solid #d5e0f4;border-radius:22px 5px">
      <strong style="font-size:22px;color:#0051fa">${SITE.name}</strong>
      <h1 style="font-size:25px;line-height:1.2;margin:20px 0">${escape(title)}</h1>
      ${paragraphs.map(p => '<p style="margin:14px 0">' + escape(p).replaceAll("\n","<br>") + "</p>").join("")}
      ${code ? `<p style="font:700 18px monospace;color:#0051fa;padding:14px 8px;text-align:center;overflow-wrap:anywhere;background:#eff5ff;border-radius:10px">${escape(code)}</p>` : ""}
      ${shop ? `<a href="${site()}/#shop" style="display:inline-block;border-radius:12px;padding:12px 18px;color:#fff;background:#0051fa;text-decoration:none">Shop all cards</a>` : ""}
      <p style="font-size:13px;color:#4a5878;margin:24px 0 0">${SITE.name} · Islamabad, Pakistan
        ${unsubscribe ? `<br><a href="${unsubscribe}">Unsubscribe from offers</a>` : ""}</p>
    </div></body></html>`;
  const text = [title, ...paragraphs, code, shop && site() + "/#shop", unsubscribe && "Unsubscribe from offers " + unsubscribe]
    .filter(Boolean).join("\n\n");
  return { to, subject, text, html };
}

export function customerMessage(job: Job): Mail {
  const { order } = job;
  const first = order.customer_name.split(/\s+/)[0];
  const greeting = /^[\p{L}\p{M}'-]{1,40}$/u.test(first) ? `Assalam o Alaikum ${first},` : "Assalam o Alaikum,";
  if (job.kind === "offer") {
    return message(order.email, "A thank you from Tapzypk · 15% off your next order", "Enjoy 15% off all cards", [
      greeting + " thank you for shopping with us!",
      "Use this code once within 72 hours of this email. It covers every card and pack, including sale prices. Delivery is separate.",
      "Use the same email and mobile number at checkout. We’ll email you a verification code. No minimum spend. One coupon per order.",
    ], { code: job.code, shop: true, unsubscribe: site() + "/unsubscribe/?token=" + job.id });
  }
  const summary = [
    ...(order.items ?? []).map(item => `${item.qty} × ${item.name} (${item.pack}) · ${rs(item.total)}`),
    ...(order.discount_amount ? [`15% discount −${rs(order.discount_amount)}`] : []),
    `Delivery · ${order.delivery_fee ? rs(order.delivery_fee) : "Free"}`,
    `Total · ${rs(order.total_amount)}`,
  ];
  return message(order.email, `Tapzypk order ${order.order_number} received`, "Your order has been placed", [
    greeting + ` we’ve received order ${order.order_number} and we’re preparing it now.`,
    summary.join("\n"),
    order.payment_method === "cod" ? "You chose cash on delivery." : "You chose advance payment. This confirms your order only. If you’ve already paid, please don’t pay again.",
    `Questions? WhatsApp us at ${SITE.whatsappDisplay} with your order number.`,
  ]);
}

export function sendPin(to: string, pin: string, id: string) {
  return sendMail(message(to, "Tapzypk coupon verification", "Verify your 15% coupon", [
    "Enter this code at checkout within 10 minutes. Don’t share it with anyone.",
    "If you didn’t request this code, you can ignore this email.",
  ], { code: pin }), "verify-" + id);
}

export async function deliverCustomerMail(preferred: string | null, limit: number) {
  if (!customerMailConfigured()) return;
  const started = Date.now();
  for (let i = 0; i < limit && Date.now() - started < 32000; i++) {
    const job = await rpc<Job | null>("claim_customer_mail", { preferred });
    if (!job) return;
    const mail = customerMessage(job);
    const key = "customer-" + job.id;
    let outcome = await sendMail(mail, key);
    if (outcome === "unknown") {
      await new Promise(resolve => setTimeout(resolve, 800));
      if (await sendMail(mail, key) === "sent") outcome = "sent";
    }
    if (!await rpc<boolean>("finish_customer_mail", { mail_id: job.id, reservation: job.lease, outcome })) {
      throw Error("Customer mail reservation expired");
    }
    preferred = null;
    if (!localMail() && i + 1 < limit) await new Promise(resolve => setTimeout(resolve, 650));
  }
}
