"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { changeQty } from "@/lib/cart";
import { findSku, FREE_DELIVERY_FROM, MAX_QTY, rs, type OrderItem, type Quote } from "@/lib/catalog";
import { CheckIcon } from "./icons";

export function DeliveryProgress({ subtotal }: { subtotal: number }) {
  const remaining = FREE_DELIVERY_FROM - subtotal;
  return (
    <div className="delivery-meter" role="status">
      {remaining > 0 ? (
        <p><span>Add <strong>{rs(remaining)}</strong> more for free delivery</span></p>
      ) : (
        <p><CheckIcon /> <strong>Your order ships free</strong></p>
      )}
      <progress aria-label="Progress toward free delivery" max={FREE_DELIVERY_FROM} value={Math.min(subtotal, FREE_DELIVERY_FROM)} />
    </div>
  );
}

export function CartItems({ items, disabled = false }: { items: OrderItem[]; disabled?: boolean }) {
  const [removed, setRemoved] = useState<OrderItem | null>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const restoreQty = removed ? (items.find(line => line.sku === removed.sku)?.qty ?? 0) + removed.qty : 0;

  function remove(item: OrderItem) {
    if (changeQty(item.sku, -item.qty)) {
      setRemoved(item);
      requestAnimationFrame(() => undo.current?.focus());
    }
  }

  function restore(item: OrderItem) {
    if (changeQty(item.sku, item.qty)) {
      setRemoved(null);
      requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>(`[data-remove="${item.sku}"]`)?.focus());
    }
  }

  return (
    <>
      {removed && (
        <div className="cart-undo" role="status">
          <span>Removed {removed.qty} × {removed.name} ({removed.pack})</span>
          <button ref={undo} type="button" className="link" disabled={disabled || restoreQty > MAX_QTY}
            onClick={() => restore(removed)}>Undo</button>
        </div>
      )}
      <ul className="cart-items" ref={list}>
        {items.map(item => {
          const product = findSku(item.sku)!.product;
          const label = `${item.name}, ${item.pack}`;
          return (
            <li key={item.sku}>
              <Image src={product.images[0].src} alt="" width={76} height={76} />
              <div className="cart-items__name">
                <strong>{item.name}</strong>
                <span>{item.pack} · {rs(item.price)} per pack</span>
                {item.qty >= MAX_QTY && <span>Limit of {MAX_QTY} packs reached</span>}
              </div>
              <strong className="cart-items__price">{rs(item.total)}</strong>
              <div className="cart-items__edit">
                <div className="stepper" role="group" aria-label={`Pack quantity for ${label}`}>
                  <button type="button" disabled={disabled || item.qty <= 1} onClick={() => changeQty(item.sku, -1)} aria-label={`One less ${label}`}>−</button>
                  <span aria-live="polite">{item.qty}</span>
                  <button type="button" disabled={disabled || item.qty >= MAX_QTY} onClick={() => changeQty(item.sku, 1)} aria-label={`One more ${label}`}>+</button>
                </div>
                <button type="button" className="link" disabled={disabled} data-remove={item.sku}
                  onClick={() => remove(item)} aria-label={`Remove ${label}`}>Remove</button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function CartTotals({ quote }: { quote: Quote }) {
  return (
    <dl className="cart-totals" aria-live="polite" aria-atomic="true">
      <div><dt>Subtotal</dt><dd>{rs(quote.subtotal)}</dd></div>
      {quote.discount > 0 && <div className="coupon-saving"><dt>Coupon (15% off)</dt><dd>−{rs(quote.discount)}</dd></div>}
      <div><dt>Delivery</dt><dd>{quote.delivery ? rs(quote.delivery) : "Free"}</dd></div>
      <div className="summary__total"><dt>Total</dt><dd>{rs(quote.total)}</dd></div>
    </dl>
  );
}
