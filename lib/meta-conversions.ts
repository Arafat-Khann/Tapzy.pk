import "server-only";
import { createHash } from "node:crypto";
import type { Order } from "./orders";
import { SITE } from "./site";

const GRAPH_VERSION = "v26.0";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * Tells Meta about a purchase from the server, so it still counts when the browser blocks the pixel.
 * The order number is the event id, which lets Meta match it with the browser event and count it once.
 */
export async function sendPurchase(order: Order, visitor: { ip?: string; userAgent?: string; fbp?: string; fbc?: string }) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CONVERSIONS_API_TOKEN;
  if (!pixelId || !token) return;

  const [first, ...rest] = order.customer_name.toLowerCase().split(/\s+/);
  const last = rest.at(-1);
  const testCode = process.env.META_TEST_EVENT_CODE;

  try {
    const response = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${pixelId}/events`, {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        data: [
          {
            event_name: "Purchase",
            event_time: Math.floor(Date.now() / 1000),
            event_id: order.order_number,
            action_source: "website",
            event_source_url: `${SITE.url}/order-received/`,
            user_data: {
              ph: [hash(`92${order.phone.slice(1)}`)],
              fn: [hash(first)],
              ...(last ? { ln: [hash(last)] } : {}),
              ct: [hash(order.city.toLowerCase().replace(/[^\p{L}]/gu, ""))],
              country: [hash("pk")],
              client_ip_address: visitor.ip,
              client_user_agent: visitor.userAgent,
              fbp: visitor.fbp,
              fbc: visitor.fbc,
            },
            custom_data: {
              currency: "PKR",
              value: order.total_amount,
              content_type: "product",
              content_ids: order.items?.map((item) => item.sku) ?? [],
            },
          },
        ],
        ...(testCode ? { test_event_code: testCode } : {}),
      }),
    });
    if (!response.ok) console.error("Meta purchase event failed", response.status, await response.text());
  } catch (error) {
    console.error("Meta purchase event failed", error);
  }
}
