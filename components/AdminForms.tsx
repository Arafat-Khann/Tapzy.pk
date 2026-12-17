"use client";

import { useActionState, useState } from "react";
import { signInAction } from "@/app/admin/actions";
import { ORDER_LABELS, PAYMENT_LABELS, type AdminOrder } from "@/lib/admin-orders";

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

export function OrderStatusForm({ order, save, busy }: {
  order: AdminOrder;
  save: (data: FormData) => void;
  busy: boolean;
}) {
  const [status, setStatus] = useState(order.order_status);
  const [payment, setPayment] = useState(order.payment_status);
  const dirty = status !== order.order_status || payment !== order.payment_status;

  return (
    <form className="admin__status" onSubmit={event => {
      event.preventDefault();
      if (busy || !dirty) return;
      if (status === "cancelled" && order.order_status !== status &&
        !window.confirm(`Cancel order ${order.order_number}? This also updates the customer receipt.`)) return;
      save(new FormData(event.currentTarget));
    }}>
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="updated_at" value={order.updated_at} />
      <label>
        Order status
        <select name="order_status" value={status} disabled={busy}
          onChange={event => setStatus(event.target.value as typeof status)}>
          {Object.entries(ORDER_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>
        Payment status
        <select name="payment_status" value={payment} disabled={busy}
          onChange={event => setPayment(event.target.value as typeof payment)}>
          {Object.entries(PAYMENT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button className="button button--small" disabled={!dirty || busy}>Save changes</button>
    </form>
  );
}
