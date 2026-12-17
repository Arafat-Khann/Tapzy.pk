"use client";

import { useEffect, useRef, useState } from "react";
import { loadOrdersAction, updateOrderAction } from "@/app/admin/actions";
import { DEFAULTS, METHODS, ORDER_LABELS, PAYMENT_LABELS, SORTS, type Filters, type OrderPage } from "@/lib/admin-orders";
import { rs } from "@/lib/catalog";
import { AdminIcon } from "./AdminIcon";
import { OrderDetails } from "./OrderDetails";

const shortcuts = [
  { key: "all_orders", label: "All orders", icon: "orders", status: "", payment: "" },
  { key: "new_orders", label: "New orders", icon: "clock", status: "pending", payment: "" },
  { key: "verification", label: "Check payment", icon: "card", status: "", payment: "pending_verification" },
  { key: "delivered", label: "Delivered", icon: "check", status: "completed", payment: "" },
] as const;

const controls = [
  ["status", "All statuses", ORDER_LABELS], ["payment", "All payments", PAYMENT_LABELS],
  ["method", "All methods", { cod: "COD", bank_transfer: "Advance" }], ["sort", "Sort orders", SORTS],
] as const;

const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium" });
const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", timeStyle: "short" });

export function AdminOrders({ initial, initialFilters }: { initial: OrderPage | null; initialFilters: Filters }) {
  const [data, setData] = useState(initial);
  const [filters, setFilters] = useState(initialFilters);
  const [expanded, setExpanded] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const panel = useRef<HTMLDivElement>(null);
  const busy = loading || saving;
  const filtered = Boolean(filters.search || filters.method || filters.status || filters.payment);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(""), 5000);
    return () => clearTimeout(timeout);
  }, [feedback]);

  function load(next: Filters, delay = 0, keepOpen = false) {
    clearTimeout(timer.current);
    const id = ++request.current;
    setLoading(true);
    setFilters(next);
    if (!keepOpen) {
      setExpanded("");
      setFeedback("");
    }
    timer.current = setTimeout(async () => {
      const result = await loadOrdersAction(next).catch(() => null);
      if (request.current !== id) return;
      setData(result);
      if (result && result.page !== next.page) setFilters({ ...next, page: result.page });
      setLoading(false);
    }, delay);
  }

  async function save(form: FormData, number: string) {
    setSaving(true);
    setFeedback("");
    try {
      const message = await updateOrderAction(form);
      setFeedback(message === "Saved" ? `${number} saved` : message);
      load(filters, 0, true);
    } catch {
      setFeedback("Save could not be confirmed. Refresh before trying again.");
    } finally {
      setSaving(false);
    }
  }

  function changePage(page: number) {
    load({ ...filters, page });
    panel.current?.scrollIntoView({ block: "start" });
  }

  return (
    <main className="wrap">
      <div className="admin__title">
        <h1>Orders</h1>
        <button className="admin__refresh" disabled={busy} onClick={() => load(filters)}>
          <AdminIcon name="refresh" /> {loading ? "Loading…" : "Refresh"}
        </button>
      </div>
      <div className="admin__metrics" aria-label="Order shortcuts">
        {shortcuts.map(({ key, icon, label, status, payment }) => (
          <button key={key} disabled={saving} data-metric={key}
            aria-pressed={!filters.search && !filters.method && filters.status === status && filters.payment === payment}
            onClick={() => load({ ...DEFAULTS, sort: filters.sort, status, payment })}>
            <span><AdminIcon name={icon} /></span>
            <span>{label}<strong>{data?.counts[key].toLocaleString("en-US") ?? "—"}</strong></span>
          </button>
        ))}
      </div>
      <div className="admin__panel" ref={panel}>
        <fieldset className="admin__filters" disabled={saving}>
          <legend className="sr-only">Filter orders</legend>
          <label className="admin__search">
            <AdminIcon name="search" />
            <input type="search" autoComplete="off" maxLength={100} placeholder="Order #, name, email, phone or city"
              aria-label="Search orders" value={filters.search}
              onChange={event => load({ ...filters, search: event.target.value, page: 1 }, 300)} />
          </label>
          {controls.map(([key, label, options]) => (
            <label key={key}>
              {key === "sort" && <AdminIcon name="sort" />}
              <select aria-label={label} value={filters[key]}
                onChange={event => load({ ...filters, [key]: event.target.value, page: 1 })}>
                {key !== "sort" && <option value="">{label}</option>}
                {Object.entries(options).map(([value, text]) => <option value={value} key={value}>{text}</option>)}
              </select>
              <AdminIcon name="down" />
            </label>
          ))}
        </fieldset>
        {filtered && data && (
          <div className="admin__matched">
            <span>{loading ? "Searching…" : `${data.total} matching ${data.total === 1 ? "order" : "orders"}`}</span>
            <button className="admin__text" disabled={saving} onClick={() => load(DEFAULTS)}>Clear filters</button>
          </div>
        )}
        <div className="sr-only" role="status">{loading ? "Loading orders" : data ? `${data.total} orders, page ${data.page}` : ""}</div>
        {feedback && <p className="admin__feedback" role="status">{feedback}</p>}
        {!data && <div className="admin__empty" role="alert">Couldn’t load orders. <button className="admin__text" onClick={() => load(filters)}>Try again</button></div>}
        {data && (data.total === 0 ? (
          <div className="admin__empty">
            <AdminIcon name="search" />
            <h2>{filtered ? "No matching orders" : "No orders yet"}</h2>
            {filtered ? "Try another search or clear your filters." : "New orders will appear here."}
          </div>
        ) : (
          <>
            <div className="admin__grid admin__heading" aria-hidden="true">
              <span>Order</span><span>Customer</span><span>Placed (PKT)</span><span>Order status</span><span>Payment</span><span>Total</span>
            </div>
            <ul className="admin__list" aria-busy={busy}>
              {data.orders.map(order => {
                const open = order.id === expanded;
                const placed = new Date(order.created_at);
                return (
                  <li key={order.id}>
                    <button className="admin__grid admin__row" disabled={busy} aria-expanded={open}
                      onClick={() => setExpanded(open ? "" : order.id)}>
                      <b className="admin__number">{order.order_number}</b>
                      <span className="admin__customer"><b>{order.customer_name}</b><small>{order.city}</small></span>
                      <span className="admin__date">{date.format(placed)}<small>{time.format(placed)}</small></span>
                      <span className="admin__badge" data-state={order.order_status}>{ORDER_LABELS[order.order_status]}</span>
                      <span className="admin__payment"><b data-state={order.payment_status}>{PAYMENT_LABELS[order.payment_status]}</b>
                        <small>{METHODS[order.payment_method]}</small>
                      </span>
                      <b className="admin__total">{rs(order.total_amount)}</b>
                      <AdminIcon name="down" />
                    </button>
                    {open && <OrderDetails order={order} busy={busy} save={form => save(form, order.order_number)} />}
                  </li>
                );
              })}
            </ul>
            <div className="admin__pages">
              <span>{(data.page - 1) * data.size + 1}–{Math.min(data.page * data.size, data.total)} of {data.total} orders</span>
              <button aria-label="Previous page" disabled={busy || data.page === 1} onClick={() => changePage(data.page - 1)}><AdminIcon name="previous" /></button>
              <span>Page {data.page} of {Math.ceil(data.total / data.size)}</span>
              <button aria-label="Next page" disabled={busy || data.page * data.size >= data.total} onClick={() => changePage(data.page + 1)}><AdminIcon name="next" /></button>
            </div>
          </>
        ))}
      </div>
    </main>
  );
}
