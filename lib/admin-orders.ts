import type { Order, OrderStatus, PaymentStatus } from "./orders";
import type { PaymentMethod } from "./order-input";

export const ORDER_LABELS = {
  pending: "New", confirmed: "Confirmed", processing: "Being made",
  shipped: "Shipped", completed: "Delivered", cancelled: "Cancelled",
} satisfies Record<OrderStatus, string>;

export const PAYMENT_LABELS = {
  pending: "Unpaid", pending_verification: "Check payment", paid: "Paid", failed: "Payment failed",
} satisfies Record<PaymentStatus, string>;

export const METHODS = { cod: "Cash on delivery", bank_transfer: "Advance payment" } satisfies Record<PaymentMethod, string>;
export const SORTS = { newest: "Newest first", oldest: "Oldest first", highest: "Highest total", lowest: "Lowest total" };

export type Filters = {
  search: string;
  status: OrderStatus | "";
  payment: PaymentStatus | "";
  method: PaymentMethod | "";
  sort: keyof typeof SORTS;
  page: number;
};

export const DEFAULTS: Filters = { search: "", status: "", payment: "", method: "", sort: "newest", page: 1 };
export type AdminOrder = Omit<Order, "confirmation_token">;
export type OrderPage = {
  orders: AdminOrder[];
  counts: { all_orders: number; new_orders: number; verification: number; delivered: number };
  total: number;
  page: number;
  size: number;
};
