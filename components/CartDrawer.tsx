"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { DELIVERY_TIME, quote } from "@/lib/catalog";
import { CartItems, CartTotals, DeliveryProgress } from "./CartItems";
import { ArrowIcon, BagIcon, CloseIcon } from "./icons";

const CartContext = createContext<() => void>(() => {});
export const useOpenCart = () => useContext(CartContext);

export function CartProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <CartContext.Provider value={() => setOpen(true)}>
      {children}
      {open && <CartDrawer onClose={() => setOpen(false)} />}
    </CartContext.Provider>
  );
}

function CartDrawer({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cart = useCart();
  const order = quote(cart);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);
  const path = usePathname();
  const openedOn = useRef(path);
  const close = () => dialog.current?.close();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (path !== openedOn.current) close();
  }, [path]);

  return (
    <dialog className="cart-drawer" ref={dialog} aria-labelledby="cart-title" onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      <div className="cart-drawer__inner">
        <div className="cart-drawer__head">
          <BagIcon />
          <h2 id="cart-title">Your cart</h2>
          <span>{count} {count === 1 ? "pack" : "packs"}</span>
          <button type="button" className="icon-button" onClick={close} aria-label="Close cart"><CloseIcon /></button>
        </div>
        <div className="cart-drawer__scroll">
          {count > 0 && <DeliveryProgress subtotal={order.subtotal} />}
          <CartItems items={order.items} />
          {count === 0 && (
            <div className="cart-drawer__empty">
              <BagIcon />
              <h3>Your cart is empty</h3>
              <Link href="/#shop" className="button" onClick={close}>Browse cards</Link>
            </div>
          )}
        </div>
        {count > 0 && (
          <div className="cart-drawer__foot">
            <CartTotals quote={order} />
            <p>Cash on delivery · {DELIVERY_TIME}</p>
            <Link href="/checkout/" className="button button--wide" onClick={close}>Go to checkout <ArrowIcon /></Link>
            <button type="button" className="link" onClick={close}>Continue shopping</button>
          </div>
        )}
      </div>
    </dialog>
  );
}
