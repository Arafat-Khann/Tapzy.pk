"use client";

import { useActionState } from "react";
import { signInAction, updateOrderAction } from "@/app/admin/actions";

const ORDER_LABELS = {
  pending: "New",
  confirmed: "Confirmed",
  processing: "Being made",
  shipped: "Shipped",
  completed: "Delivered",
  cancelled: "Cancelled",
} as const;

const PAYMENT_LABELS = {
  pending: "Not paid yet",
  pending_verification: "Check payment",
  paid: "Paid",
  failed: "Payment failed",
} as const;

export function SignInForm() {
  const [error, action, busy] = useActionState(signInAction, null);
  return (
    <form action={action} className="admin__signin">
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required aria-invalid={Boolean(error)} />
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button className="button button--wide" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function OrderStatusForm({ id, order, payment }: { id: string; order: keyof typeof ORDER_LABELS; payment: keyof typeof PAYMENT_LABELS }) {
  const [message, action, busy] = useActionState(updateOrderAction, null);
  return (
    // Keyed on the saved values so the menus always show what is in the database.
    <form action={action} className="admin__status" key={`${order}-${payment}`}>
      <input type="hidden" name="id" value={id} />
      <label>
        Order
        <select name="order_status" defaultValue={order}>
          {Object.entries(ORDER_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Payment
        <select name="payment_status" defaultValue={payment}>
          {Object.entries(PAYMENT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button className="button button--small" disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </button>
      <span role="status">{!busy && message}</span>
    </form>
  );
}
