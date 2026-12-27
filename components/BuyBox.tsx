"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { addToCart, ensureInCart, useCart } from "@/lib/cart";
import { deliveryFor, getProduct, packPath, quote, rs, type Pack, type ProductId } from "@/lib/catalog";
import { track } from "@/lib/pixel";
import { SITE, whatsappLink } from "@/lib/site";
import { useOpenCart } from "./CartDrawer";
import { usePackFocus } from "./PackFocus";

const pixelData = (pack: Pack, name: string) => ({
  content_ids: [pack.sku],
  content_name: name,
  content_type: "product",
  value: pack.price,
  currency: "PKR",
});

export function BuyBox({ id, selectedSku }: { id: ProductId; selectedSku: string }) {
  const router = useRouter();
  const product = getProduct(id);
  const { name, packs } = product;
  const [switching, startTransition] = useTransition();
  const [sku, setSku] = useOptimistic(selectedSku);
  const openCart = useOpenCart();
  const [pastButton, setPastButton] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLFieldSetElement>(null);
  const pendingPackFocus = usePackFocus();
  const pack = packs.find((item) => item.sku === sku) ?? packs[0];
  const cart = useCart();
  const included = cart.some(line => line.sku === sku);
  const checkout = quote(included ? cart : [...cart, { sku, qty: 1 }]);

  useEffect(() => {
    if (pendingPackFocus?.take() === selectedSku && document.activeElement === document.body) {
      group.current?.querySelector<HTMLInputElement>("input:checked")?.focus({ preventScroll: true });
    }
    const selected = packs.find(item => item.sku === selectedSku);
    if (selected) track("ViewContent", pixelData(selected, name));
  }, [packs, name, selectedSku, pendingPackFocus]);

  function selectPack(item: Pack) {
    pendingPackFocus?.remember(item.sku);
    startTransition(() => {
      setSku(item.sku);
      const url = new URL(packPath(product, item), window.location.origin);
      for (const [key, value] of new URLSearchParams(window.location.search)) {
        if (key !== "id" && key !== "pack") url.searchParams.append(key, value);
      }
      router.replace(url.pathname + url.search + window.location.hash, { scroll: false });
    });
  }

  // On phones, the order bar appears once the main button has scrolled away.
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastButton(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    if (button.current) observer.observe(button.current);
    return () => observer.disconnect();
  }, []);

  function order() {
    if (ensureInCart(sku)) track("AddToCart", pixelData(pack, name));
    router.push("/checkout/");
  }

  return (
    <div className="buy">
      {packs.length > 1 ? (
        <fieldset className="packs" ref={group}>
          <legend>How many do you need?</legend>
          {packs.map((item) => {
            const saving = packs[0].price * item.cards - item.price;
            return (
              <label key={item.sku} className="pack">
                <input
                  type="radio"
                  name={`pack-${id}`}
                  value={item.sku}
                  checked={item.sku === sku}
                  onChange={() => selectPack(item)}
                />
                <span className="pack__label">
                  <span className="pack__title">
                    <strong>{item.title ?? item.label}</strong>
                    {item.title && <span className="sr-only"> ({item.label})</span>}
                    {item.tag && <span className="pack__tag">{item.tag}</span>}
                  </span>
                  <span className="pack__details">
                    <span>{rs(item.price / item.cards)} each</span>
                    {!deliveryFor(item.price) && <span>Free delivery</span>}
                  </span>
                </span>
                <span className="price">
                  <strong>{rs(item.price)}</strong>
                  {saving > 0 && <span className="pack__saving">Save {rs(saving)}</span>}
                </span>
              </label>
            );
          })}
          <p className="packs__note">Savings vs. buying individual cards.</p>
        </fieldset>
      ) : (
        <p className="price price--large">
          <strong>{rs(pack.price)}</strong> {pack.was && <s>{rs(pack.was)}</s>}
        </p>
      )}

      <button ref={button} type="button" className="button button--wide" disabled={switching} onClick={order}>
        Order now, pay on delivery
      </button>
      <button
        type="button"
        className="button button--quiet button--wide"
        disabled={switching}
        onClick={() => {
          if (addToCart(sku)) track("AddToCart", pixelData(pack, name));
          openCart();
        }}
      >
        Add to cart
      </button>
      <p className="buy__status" role="status">
        {cart.length > 0 && (included ? "Already in cart. " : "With your cart, ")}
        {checkout.delivery ? (
          `${rs(checkout.subtotal)} + ${rs(checkout.delivery)} delivery = ${rs(checkout.total)}`
        ) : (
          `${rs(checkout.total)} with free delivery`
        )}
      </p>

      {product.setup === "google" && (
        <section className="buy__enquiry">
          <h2>Need more than 10 cards or ordering for multiple branches?</h2>
          <p>Get a personalised quotation for your business.</p>
          <a
            className="button button--quiet button--small"
            href={whatsappLink(`Assalam o Alaikum ${SITE.name}, could I get a bulk quotation for the ${id === "custom" ? "Custom" : "Standard"} Google Review Card for my business?`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask on WhatsApp
          </a>
        </section>
      )}

      <div className={pastButton ? "buy-bar buy-bar--show" : "buy-bar"} inert={!pastButton}>
        <span>
          <strong>{rs(pack.price)}</strong>
          {packs.length > 1 ? pack.label : name}
        </span>
        <button type="button" className="button" disabled={switching} onClick={order}>
          Order now
        </button>
      </div>
    </div>
  );
}
