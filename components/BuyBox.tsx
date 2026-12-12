"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { addToCart, ensureInCart } from "@/lib/cart";
import { deliveryFor, rs, type Pack, type ProductId } from "@/lib/catalog";
import { track } from "@/lib/pixel";

const pixelData = (pack: Pack, name: string) => ({
  content_ids: [pack.sku],
  content_name: name,
  content_type: "product",
  value: pack.price,
  currency: "PKR",
});

export function BuyBox({ id, name, packs }: { id: ProductId; name: string; packs: Pack[] }) {
  const router = useRouter();
  const [sku, setSku] = useState(packs[0].sku);
  const [added, setAdded] = useState(false);
  const [buttonVisible, setButtonVisible] = useState(true);
  const button = useRef<HTMLButtonElement>(null);
  const pack = packs.find((item) => item.sku === sku) ?? packs[0];
  const delivery = deliveryFor(pack.price);

  useEffect(() => track("ViewContent", pixelData(packs[0], name)), [packs, name]);

  // On phones, the order bar appears once the main button has scrolled away.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setButtonVisible(entry.isIntersecting));
    if (button.current) observer.observe(button.current);
    return () => observer.disconnect();
  }, []);

  function order() {
    ensureInCart(sku);
    track("AddToCart", pixelData(pack, name));
    router.push("/checkout/");
  }

  return (
    <div className="buy">
      {packs.length > 1 ? (
        <fieldset className="packs">
          <legend>How many do you need?</legend>
          {packs.map((item) => (
            <label key={item.sku} className="pack">
              <input
                type="radio"
                name={`pack-${id}`}
                value={item.sku}
                checked={item.sku === sku}
                onChange={() => {
                  setSku(item.sku);
                  setAdded(false);
                }}
              />
              <span className="pack__label">
                <strong>{item.label}</strong>
                <span>{deliveryFor(item.price) ? `${rs(Math.round(item.price / item.cards))} each` : "Free delivery"}</span>
              </span>
              {item.tag && <span className="pack__tag">{item.tag}</span>}
              <span className="price">
                {item.was && <s>{rs(item.was)}</s>} <strong>{rs(item.price)}</strong>
              </span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="price price--large">
          <strong>{rs(pack.price)}</strong> {pack.was && <s>{rs(pack.was)}</s>}
        </p>
      )}

      <button ref={button} type="button" className="button button--wide" onClick={order}>
        Order now, pay on delivery
      </button>
      <button
        type="button"
        className="button button--quiet button--wide"
        onClick={() => {
          addToCart(sku);
          track("AddToCart", pixelData(pack, name));
          setAdded(true);
        }}
      >
        Add to cart
      </button>
      <p className="buy__status" role="status">
        {added ? (
          <>
            Added to your cart. <Link href="/checkout/">Go to checkout</Link>
          </>
        ) : delivery ? (
          `${rs(pack.price)} + ${rs(delivery)} delivery = ${rs(pack.price + delivery)}`
        ) : (
          `${rs(pack.price)} with free delivery`
        )}
      </p>

      <div className={buttonVisible ? "buy-bar" : "buy-bar buy-bar--show"} inert={buttonVisible}>
        <span>
          <strong>{rs(pack.price)}</strong>
          {packs.length > 1 ? pack.label : name}
        </span>
        <button type="button" className="button" onClick={order}>
          Order now
        </button>
      </div>
    </div>
  );
}
