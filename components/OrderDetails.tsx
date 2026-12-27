import { useState } from "react";
import { AdminIcon } from "./AdminIcon";
import { OrderStatusForm } from "./AdminForms";
import { ORDER_LABELS, PAYMENT_LABELS, type AdminOrder } from "@/lib/admin-orders";
import { rs } from "@/lib/catalog";
import { SITE, whatsappLink } from "@/lib/site";

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

export function OrderDetails({ order, save, busy }: {
  order: AdminOrder;
  save: (data: FormData) => void;
  busy: boolean;
}) {
  const [copy, setCopy] = useState("Copy address");
  const address = `${order.complete_address}, ${order.city}`;
  const setup = Object.entries(order.setup ?? {});
  const phone = order.phone.replace(/\D/g, "").replace(/^(0092|92|0)?/, "92");
  const greeting = `Assalam o Alaikum ${order.customer_name}, this is ${SITE.name} about your order ${order.order_number}.`;
  async function copyAddress() {
    try {
      await navigator.clipboard.writeText([order.customer_name, order.phone, address].join("\n"));
      setCopy("Copied");
    } catch {
      setCopy("Select the address to copy");
    }
    setTimeout(() => setCopy("Copy address"), 3000);
  }

  return (
    <div className="admin__detail">
      <div className="admin__body">
        <section>
          <h3>Items</h3>
          {order.items?.map(item => (
            <p className="admin__line" key={item.sku}>
              <span>
                {item.qty} × {item.name} ({item.pack})
                {item.cards && item.cards > 1 && item.qty > 1 && (
                  <small><br />{rs(item.price)} per pack · {item.cards * item.qty} cards total</small>
                )}
              </span>
              <b>{rs(item.total)}</b>
            </p>
          )) ?? <p>{order.quantity} × {order.package?.replaceAll("_", " ")}</p>}
          {order.discount_amount > 0 && <p className="admin__line">Coupon (15% off) <b>−{rs(order.discount_amount)}</b></p>}
          {order.delivery_fee != null && <p className="admin__line">Delivery <b>{order.delivery_fee ? rs(order.delivery_fee) : "Free"}</b></p>}
          <p className="admin__line"><strong>Total</strong><strong>{rs(order.total_amount)}</strong></p>
        </section>
        <section>
          <h3>Delivery</h3>
          <p>{order.customer_name}{order.business_name && `, ${order.business_name}`}</p>
          <p>{address}</p>
          {order.email && <a href={`mailto:${order.email}`}>{order.email}</a>}
          <a href={whatsappLink(greeting, phone)} target="_blank" rel="noopener noreferrer">
            WhatsApp {order.phone} <AdminIcon name="external" />
          </a>
          <button className="admin__text" onClick={copyAddress} aria-live="polite"><AdminIcon name="copy" /> {copy}</button>
        </section>
        <section>
          <h3>Setup &amp; notes</h3>
          {setup.map(([name, value]) => <p key={name}><b>{name}</b> {value}</p>)}
          {!setup.length && order.google_review_url && <p>{order.google_review_url}</p>}
          {order.customer_notes && <p>{order.customer_notes}</p>}
          {!setup.length && !order.google_review_url && !order.customer_notes && <p>No instructions added.</p>}
        </section>
      </div>
      <OrderStatusForm key={order.updated_at} order={order} save={save} busy={busy} />
      {!!order.order_history?.length && (
        <details className="admin__history">
          <summary>Order history ({order.order_history.length})</summary>
          <ol>
            {order.order_history.map((event, i) => (
              <li key={i}>
                <time dateTime={event.changed_at}>{when.format(new Date(event.changed_at))} PKT</time>
                {event.previous_order_status === null ? "Placed" : "Updated"} · {ORDER_LABELS[event.order_status]} · {PAYMENT_LABELS[event.payment_status]}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
