"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clearCart, setQty, useCart, useReady } from "@/lib/cart";
import { DELIVERY_TIME, findSku, FREE_DELIVERY_FROM, MAX_QTY, quote, rs, type CartLine, type SetupKey } from "@/lib/catalog";
import { parseOrder, type FieldErrors, type PaymentMethod } from "@/lib/order-input";
import { track } from "@/lib/pixel";
import { ADVANCE_PAYMENT, SITE, whatsappLink } from "@/lib/site";

const SETUP_FIELDS: Record<SetupKey, { label: string; placeholder: string; help: string }> = {
  google: {
    label: "Business name or Maps link",
    placeholder: "e.g. Lahore Grill, Gulberg",
    help: "We use this to set up your card. You can also send it on WhatsApp later.",
  },
  linkedin: {
    label: "LinkedIn profile link",
    placeholder: "linkedin.com/in/yourname",
    help: "We use this to set up your card. You can also send it on WhatsApp later.",
  },
  instagram: {
    label: "Instagram username",
    placeholder: "@yourname",
    help: "We use this to set up your card. You can also send it on WhatsApp later.",
  },
};

/** The same order keeps the same key, so a retry after a dropped connection can't create a second order. */
function useOrderKey() {
  const last = useRef({ content: "", key: "" });
  return (content: string) => {
    if (last.current.content !== content) last.current = { content, key: randomId() };
    return last.current.key;
  };
}

function randomId() {
  // randomUUID is missing on older phones and on plain http.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

export function Checkout() {
  const ready = useReady();
  const lines = useCart();
  const [placed, setPlaced] = useState(false);

  if (!ready || placed) return <p className="checkout__wait">{placed ? "Opening your confirmation…" : "Loading your order…"}</p>;
  if (lines.length === 0) {
    return (
      <div className="empty">
        <p>Your cart is empty.</p>
        <Link href="/#shop" className="button">
          Pick a card
        </Link>
      </div>
    );
  }
  return <CheckoutForm lines={lines} onPlaced={() => setPlaced(true)} />;
}

function CheckoutForm({ lines, onPlaced }: { lines: CartLine[]; onPlaced: () => void }) {
  const router = useRouter();
  const orderKey = useOrderKey();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<{ message: string; whatsapp: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>("cod");

  const { items, subtotal, delivery, total } = quote(lines);
  const setupKeys = [...new Set(lines.map((line) => findSku(line.sku)!.product.setup))];

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    track("InitiateCheckout", {
      content_ids: lines.map((line) => line.sku),
      content_type: "product",
      num_items: lines.reduce((sum, line) => sum + line.qty, 0),
      value: total,
      currency: "PKR",
    });
  }, [lines, total]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const get = (name: string) => String(data.get(name) ?? "");
    const order = {
      lines,
      name: get("name"),
      phone: get("phone"),
      city: get("city"),
      address: get("address"),
      payment,
      notes: get("notes"),
      setup: Object.fromEntries(setupKeys.map((key) => [key, get(`setup-${key}`)])),
    };

    const checked = parseOrder(order);
    if ("errors" in checked) {
      setErrors(checked.errors);
      const first = Object.keys(checked.errors)[0];
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }

    setErrors({});
    setFailure(null);
    setSending(true);
    try {
      const response = await fetch("/api/orders/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...order, total, website: get("website"), key: orderKey(JSON.stringify(order)) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onPlaced();
      clearCart();
      router.push("/order-received/");
    } catch (error) {
      setSending(false);
      const summary = [
        `Assalam o Alaikum ${SITE.name}, I want to place this order:`,
        ...items.map((item) => `${item.qty} x ${item.name} (${item.pack})`),
        `Total: ${rs(total)} with delivery`,
        `${order.name}, ${order.phone}`,
        `${order.address}, ${order.city}`,
      ].join("\n");
      const known = error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError) && error.message;
      setFailure({
        message: known || "We couldn't reach the shop. Check your internet and try again.",
        whatsapp: whatsappLink(summary),
      });
    }
  }

  const field = (name: "name" | "phone" | "city" | "address") => ({
    id: name,
    name,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const errorFor = (name: keyof FieldErrors) =>
    errors[name] && (
      <p className="field__error" id={`${name}-error`}>
        {errors[name]}
      </p>
    );

  return (
    <form ref={form} className="checkout__grid" onSubmit={submit} noValidate>
      <section className="summary" aria-label="Your order">
        <ul>
          {items.map((item) => {
            const image = findSku(item.sku)!.product.images;
            return (
              <li key={item.sku}>
                <Image src={(image[1] ?? image[0]).src} alt="" width={64} height={64} />
                <div>
                  <strong>{item.name}</strong>
                  <span>{item.pack}</span>
                  <div className="stepper">
                    <button type="button" onClick={() => setQty(item.sku, item.qty - 1)} aria-label={item.qty === 1 ? `Remove ${item.name}` : `One less ${item.name}`}>
                      {item.qty === 1 ? "Remove" : "−"}
                    </button>
                    <span aria-label="Quantity">{item.qty}</span>
                    <button type="button" onClick={() => setQty(item.sku, item.qty + 1)} disabled={item.qty >= MAX_QTY} aria-label={`One more ${item.name}`}>
                      +
                    </button>
                  </div>
                </div>
                <span>{rs(item.total)}</span>
              </li>
            );
          })}
        </ul>
        <dl>
          <div>
            <dt>Subtotal</dt>
            <dd>{rs(subtotal)}</dd>
          </div>
          <div>
            <dt>Delivery</dt>
            <dd>{delivery ? rs(delivery) : "Free"}</dd>
          </div>
          <div className="summary__total">
            <dt>Total</dt>
            <dd>{rs(total)}</dd>
          </div>
        </dl>
        <p className="summary__hint">Delivery takes {DELIVERY_TIME}.</p>
        {delivery > 0 && <p className="summary__hint">Add {rs(FREE_DELIVERY_FROM - subtotal)} more for free delivery.</p>}
        {errorFor("cart")}
      </section>

      <div className="checkout__fields">
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input {...field("name")} type="text" autoComplete="name" maxLength={120} />
          {errorFor("name")}
        </div>
        <div className="field">
          <label htmlFor="phone">Mobile number</label>
          <input {...field("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" maxLength={30} />
          {errorFor("phone")}
        </div>
        <div className="field">
          <label htmlFor="city">City</label>
          <input {...field("city")} type="text" autoComplete="address-level2" maxLength={80} />
          {errorFor("city")}
        </div>
        <div className="field">
          <label htmlFor="address">Full address</label>
          <textarea {...field("address")} rows={2} autoComplete="street-address" maxLength={500} placeholder="House or shop, street, area, nearby landmark" />
          {errorFor("address")}
        </div>

        {setupKeys.map((key) => (
          <div className="field" key={key}>
            <label htmlFor={`setup-${key}`}>
              {SETUP_FIELDS[key].label} <span>(optional)</span>
            </label>
            <input id={`setup-${key}`} name={`setup-${key}`} type="text" placeholder={SETUP_FIELDS[key].placeholder} maxLength={500} autoCapitalize="none" aria-describedby={`setup-${key}-help`} />
            <p className="field__help" id={`setup-${key}-help`}>
              {SETUP_FIELDS[key].help}
            </p>
          </div>
        ))}

        <fieldset className="payment">
          <legend>Payment</legend>
          <label>
            <input type="radio" name="payment" checked={payment === "cod"} onChange={() => setPayment("cod")} />
            <span>
              <strong>Cash on Delivery</strong>
              Pay when your order arrives
            </span>
          </label>
          <label>
            <input type="radio" name="payment" checked={payment === "bank_transfer"} onChange={() => setPayment("bank_transfer")} />
            <span>
              <strong>Pay in advance</strong>
              {ADVANCE_PAYMENT.map((account) => account.method).join(" or ")}, details on the next page
            </span>
          </label>
        </fieldset>

        <details className="note">
          <summary>Add a note for us</summary>
          <label htmlFor="notes" className="sr-only">
            Note
          </label>
          <textarea id="notes" name="notes" rows={2} maxLength={500} />
        </details>

        <div className="trap" aria-hidden="true">
          <label htmlFor="website">Leave this empty</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        {failure && (
          <div className="failure" role="alert">
            <p>{failure.message}</p>
            <a href={failure.whatsapp} target="_blank" rel="noopener noreferrer">
              Send this order on WhatsApp
            </a>
          </div>
        )}

        <button type="submit" className="button button--wide" disabled={sending}>
          {sending ? "Placing your order…" : `Place order, ${rs(total)}`}
        </button>
        <p className="checkout__small">
          We&apos;ll contact you on this number about your order. By ordering you agree to our <Link href="/terms/">terms</Link> and{" "}
          <Link href="/privacy/">privacy policy</Link>.
        </p>
      </div>
    </form>
  );
}
