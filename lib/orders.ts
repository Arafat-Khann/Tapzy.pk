import "server-only";
import { randomBytes } from "node:crypto";
import { quote, type OrderItem } from "./catalog";
import type { OrderInput, PaymentMethod } from "./order-input";
import { METHODS, SORTS, type Filters, type OrderPage } from "./admin-orders";

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_STATUSES = ["pending", "pending_verification", "paid", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  email: string | null;
  coupon_code: string | null;
  discount_amount: number;
  phone: string;
  city: string;
  complete_address: string;
  items: OrderItem[] | null;
  setup: OrderInput["setup"] | null;
  subtotal: number | null;
  delivery_fee: number | null;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  customer_notes: string | null;
  confirmation_token: string;
  created_at: string;
  updated_at: string;
  order_history?: {
    changed_at: string;
    previous_order_status: OrderStatus | null;
    previous_payment_status: PaymentStatus | null;
    order_status: OrderStatus;
    payment_status: PaymentStatus;
  }[];
  // Only set on orders placed through the previous website.
  package: string | null;
  quantity: number | null;
  google_review_url: string | null;
  business_name: string | null;
};

async function db<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set");

  // Older keys are tokens ("eyJ...") and also go in Authorization. New "sb_secret_" keys must not.
  const auth: Record<string, string> = key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {};
  const base = url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const response = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(8000),
    headers: { apikey: key, ...auth, "Content-Type": "application/json", ...init.headers },
  });
  // Postgres errors can include the full failing row. Never log response bodies.
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (error?.code === "PZ015") throw new InvalidCoupon();
    throw new Error(`Orders database answered ${response.status}`);
  }
  return response.json() as Promise<T>;
}

export function rpc<T>(name: "claim_order_alert" | "finish_order_alert" | "take_request_slot" | "order_health" |
  "claim_customer_mail" | "finish_customer_mail" | "coupon_challenge" | "unsubscribe_offer" | "coupon_report" |
  "order_receipt" | "request_order_offer",
  args: Record<string, unknown> = {}, timeout = 3000) {
  return db<T>(`rpc/${name}`, { method: "POST", body: JSON.stringify(args), signal: AbortSignal.timeout(timeout) });
}

export async function checkDatabase() {
  const [, health] = await Promise.all([
    db<unknown[]>("orders?select=id,items,subtotal,delivery_fee,setup,idempotency_key,confirmation_token,updated_at,email,discount_amount&limit=0"),
    rpc<{ ready: boolean; failed: number; overdue: number }>("order_health"),
  ]);
  if (!health?.ready) throw new Error("Orders database setup incomplete");
  return health;
}

export class OrderConflict extends Error {}
export class InvalidCoupon extends Error {}

/** Only the same checkout can recover a receipt. Statuses may have changed since the first submission. */
function matchesOrder(row: Order, input: OrderInput, total: number) {
  return row.customer_name === input.name && row.phone === input.phone && row.city === input.city &&
    row.email === input.email && row.coupon_code === (input.coupon?.code ?? null) &&
    row.complete_address === input.address && row.payment_method === input.payment &&
    (row.customer_notes ?? "") === input.notes && row.total_amount === total &&
    (["google", "linkedin", "instagram"] as const).every((key) => row.setup?.[key] === input.setup[key]) &&
    row.items?.length === input.lines.length &&
    input.lines.every(({ sku, qty }) => row.items?.some((item) => item.sku === sku && item.qty === qty));
}

export async function createOrder(input: OrderInput, idempotencyKey: string): Promise<{ order: Order; isNew: boolean }> {
  const { items, subtotal, delivery, discount, total } = quote(input.lines, !!input.coupon);
  const token = randomBytes(32).toString("base64url");
  const insert: RequestInit = {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
    body: JSON.stringify({
      customer_name: input.name,
      email: input.email,
      coupon_code: input.coupon?.code ?? null,
      coupon_proof: input.coupon?.proof ?? null,
      discount_amount: discount,
      phone: input.phone,
      city: input.city,
      complete_address: input.address,
      items,
      setup: input.setup,
      google_review_url: /^https?:\/\//i.test(input.setup.google ?? "") && (input.setup.google?.length ?? 0) >= 12 ? input.setup.google : null,
      subtotal,
      delivery_fee: delivery,
      total_amount: total,
      payment_method: input.payment,
      payment_status: input.payment === "cod" ? "pending" : "pending_verification",
      order_status: "pending",
      customer_notes: input.notes || null,
      confirmation_token: token,
      idempotency_key: idempotencyKey,
    }),
  };
  let rejectedCoupon = false;
  try {
    const rows = await db<Order[]>("orders?on_conflict=idempotency_key", insert);
    if (rows[0]) return { order: rows[0], isNew: true };
  } catch (error) {
    // A timeout can happen after the insert commits. Resolve by key before reporting a failure.
    rejectedCoupon = error instanceof InvalidCoupon;
    if (!rejectedCoupon) console.warn("Order insert response unavailable. Checking the saved order.");
  }

  const existing = await db<Order[]>(`orders?select=*&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}`);
  if (!existing[0] && rejectedCoupon) throw new InvalidCoupon();
  if (!existing[0]) throw new Error("The orders database did not return the saved order");
  const order = existing[0];
  if (!matchesOrder(order, input, total)) throw new OrderConflict("Order details changed");
  // Only the writer of this row should trigger new-order notifications.
  return { order, isNew: order.confirmation_token === token };
}

export type Receipt = Omit<Order, "confirmation_token" | "coupon_code"> & {
  offer_status: "available" | "requested" | null;
};

export function getOrderByToken(token: string) {
  return rpc<Receipt | null>("order_receipt", { receipt_token: token }, 8000);
}

export function listOrders(filters: Filters) {
  // Send searches in the POST body so customer data stays out of URLs and access logs.
  return db<OrderPage>("rpc/admin_orders", {
    method: "POST",
    body: JSON.stringify({
      search_text: typeof filters.search === "string" ? filters.search.trim().slice(0, 100) : "",
      order_filter: ORDER_STATUSES.find(value => value === filters.status) ?? null,
      payment_filter: PAYMENT_STATUSES.find(value => value === filters.payment) ?? null,
      method_filter: Object.keys(METHODS).find(value => value === filters.method) ?? null,
      sort_by: Object.keys(SORTS).find(value => value === filters.sort) ?? "newest",
      requested_page: Number.isSafeInteger(filters.page) ? Math.max(1, Math.min(2147483647, filters.page)) : 1,
    }),
  });
}

export async function updateOrder(id: string, updatedAt: string, change: { order_status: OrderStatus; payment_status: PaymentStatus }) {
  // Keep the exact PostgreSQL timestamp, including microseconds, for an atomic compare-and-set.
  const query = new URLSearchParams({ id: `eq.${id}`, updated_at: `eq.${updatedAt}`, select: "id" });
  const rows = await db<Pick<Order, "id">[]>(`orders?${query}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(change),
  });
  return rows.length === 1;
}
