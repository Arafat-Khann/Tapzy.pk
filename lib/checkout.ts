import { quote, rs } from "./catalog";
import type { OrderInput } from "./order-input";
import { SITE, whatsappLink } from "./site";

const STORAGE_KEY = "tapzypk-pending-order";
let pendingKey: string | null = null;

function randomId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

// Keep only the random key in this tab. The server compares the submitted details on replay.
export function checkoutKey() {
  if (!pendingKey) {
    try {
      pendingKey = window.sessionStorage.getItem(STORAGE_KEY);
    } catch {}
    if (!pendingKey) {
      pendingKey = randomId();
      try {
        window.sessionStorage.setItem(STORAGE_KEY, pendingKey);
      } catch {}
    }
  }
  return pendingKey;
}

export function finishCheckout() {
  pendingKey = null;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {}
}

export function orderHelpLink(order: OrderInput) {
  const { items, total, delivery, discount } = quote(order.lines, !!order.coupon);
  const message = [
    `Assalam o Alaikum ${SITE.name}, please check whether my order was saved before placing it again.`,
    ...items.map((item) => `${item.qty} x ${item.name} (${item.pack})`),
    ...(discount ? [`15% discount: -${rs(discount)}`] : []),
    `Delivery: ${delivery ? rs(delivery) : "Free"}`,
    `Total: ${rs(total)}`,
    `Payment: ${order.payment === "cod" ? "Cash on Delivery" : "Advance payment"}`,
    `${order.name}, ${order.phone}`,
    `${order.address}, ${order.city}`,
    ...Object.entries(order.setup).map(([key, value]) => `${key}: ${value}`),
    ...(order.notes ? [`Note: ${order.notes}`] : []),
  ].join("\n");
  return whatsappLink(message);
}
