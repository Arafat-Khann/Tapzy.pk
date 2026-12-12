import "server-only";
import { randomBytes } from "node:crypto";
import { quote, type OrderItem } from "./catalog";
import type { OrderInput, PaymentMethod } from "./order-input";

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const PAYMENT_STATUSES = ["pending", "pending_verification", "paid", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type Order = {
  id: string;
  order_number: string;
  customer_name: string;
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
  // Only set on orders placed through the previous website.
  package: string | null;
  quantity: number | null;
  google_review_url: string | null;
  business_name: string | null;
};

async function db<T>(query: string, init: RequestInit = {}): Promise<T> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set");

  // Older keys are tokens ("eyJ...") and also go in Authorization. New "sb_secret_" keys must not.
  const auth: Record<string, string> = key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {};
  const base = url.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const response = await fetch(`${base}/rest/v1/orders${query}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { apikey: key, ...auth, "Content-Type": "application/json", ...init.headers },
  });
  if (!response.ok) throw new Error(`Orders database answered ${response.status}: ${await response.text()}`);
  return response.json() as Promise<T>;
}

/** Throws if the database is unreachable or has not been set up for this website. */
export async function checkDatabase(): Promise<void> {
  await db<unknown[]>("?select=id,items,idempotency_key&limit=1");
}

/** Saves an order. Sending the same key twice returns the first order instead of creating another. */
export async function createOrder(input: OrderInput, idempotencyKey: string): Promise<{ order: Order; isNew: boolean }> {
  const { items, subtotal, delivery, total } = quote(input.lines);
  const rows = await db<Order[]>("?on_conflict=idempotency_key", {
    method: "POST",
    headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
    body: JSON.stringify({
      customer_name: input.name,
      phone: input.phone,
      city: input.city,
      complete_address: input.address,
      items,
      setup: input.setup,
      google_review_url: input.setup.google && input.setup.google.length >= 12 ? input.setup.google : null,
      subtotal,
      delivery_fee: delivery,
      total_amount: total,
      payment_method: input.payment,
      payment_status: input.payment === "cod" ? "pending" : "pending_verification",
      order_status: "pending",
      customer_notes: input.notes || null,
      confirmation_token: randomBytes(32).toString("base64url"),
      idempotency_key: idempotencyKey,
    }),
  });
  if (rows[0]) return { order: rows[0], isNew: true };

  const existing = await db<Order[]>(`?select=*&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}`);
  if (!existing[0]) throw new Error("The orders database did not return the saved order");
  return { order: existing[0], isNew: false };
}

export async function getOrderByToken(token: string): Promise<Order | null> {
  const rows = await db<Order[]>(`?select=*&confirmation_token=eq.${encodeURIComponent(token)}`);
  return rows[0] ?? null;
}

export function listOrders(status?: OrderStatus): Promise<Order[]> {
  return db<Order[]>(`?select=*&order=created_at.desc&limit=200${status ? `&order_status=eq.${status}` : ""}`);
}

export async function updateOrder(id: string, change: { order_status: OrderStatus; payment_status: PaymentStatus }) {
  const rows = await db<Order[]>(`?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(change),
  });
  if (!rows[0]) throw new Error("Order not found");
}
