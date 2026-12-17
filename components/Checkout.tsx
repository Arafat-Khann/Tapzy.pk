"use client";

import { CartItems, CartTotals, DeliveryProgress } from "./CartItems";
import { CouponBox, type Coupon } from "./CouponBox";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { removeSubmittedItems, useCart, useReady } from "@/lib/cart";
import { DELIVERY_TIME, findSku, quote, rs, type CartLine, type SetupKey } from "@/lib/catalog";
import { parseOrder, type FieldErrors, type PaymentMethod } from "@/lib/order-input";
import { track } from "@/lib/pixel";
import { checkoutKey, finishCheckout, orderHelpLink } from "@/lib/checkout";
import { ADVANCE_PAYMENT } from "@/lib/site";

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

export function Checkout() {
  const ready = useReady();
  const cart = useCart();
  const [submitting, setSubmitting] = useState<CartLine[] | null>(null);
  const lines = submitting ?? cart;
  const [placed, setPlaced] = useState(false);

  if (!ready || placed) return <p className="checkout__wait">{placed ? "Opening your confirmation…" : "Loading your order…"}</p>;
  return <CheckoutForm lines={lines} sending={!!submitting} onSubmitChange={setSubmitting} onPlaced={() => setPlaced(true)} />;
}

function CheckoutForm({ lines, sending, onSubmitChange, onPlaced }: {
  lines: CartLine[];
  sending: boolean;
  onSubmitChange: (lines: CartLine[] | null) => void;
  onPlaced: () => void;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<{ message: string; conflict: boolean } | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>("cod");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [coupon, setCoupon] = useState<Coupon>({ code: "" });
  const [couponError, setCouponError] = useState("");

  function changeCoupon(next: Coupon) {
    setCoupon(next);
    setCouponError("");
  }

  const [setupDraft, setSetupDraft] = useState<Partial<Record<SetupKey, string>>>({});
  const orderQuote = quote(lines, Boolean(coupon.proof));
  const { items, subtotal, total } = orderQuote;
  const empty = !lines.length;
  const setupKeys = [...new Set(lines.map((line) => findSku(line.sku)!.product.setup))];

  const started = useRef(false);
  useEffect(() => {
    if (started.current || !lines.length) return;
    started.current = true;
    track("InitiateCheckout", {
      content_ids: lines.map((line) => line.sku),
      content_type: "product",
      num_items: lines.reduce((sum, line) => sum + line.qty, 0),
      value: total,
      currency: "PKR",
    });
  }, [lines, total]);

  function readOrder(data: FormData) {
    const get = (name: string) => String(data.get(name) ?? "");
    const order = {
      lines,
      name: get("name"),
      email: get("email"),
      coupon: coupon.proof ? coupon : undefined,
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
      return null;
    }
    setErrors({});
    return checked.order;
  }

  function askForHelp() {
    if (!form.current) return;
    const current = readOrder(new FormData(form.current));
    if (current) window.open(orderHelpLink(current), "_blank", "noopener,noreferrer");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (empty || sending || failure?.conflict) return;
    const data = new FormData(event.currentTarget);
    const order = readOrder(data);
    if (!order) return;
    if (coupon.code && !coupon.proof) {
      setCouponError("Verify your coupon or remove it before placing this order.");
      form.current?.querySelector<HTMLInputElement>("#coupon")?.focus();
      return;
    }
    setFailure(null);
    onSubmitChange(lines);
    try {
      const response = await fetch("/api/orders/", {
        method: "POST",
        signal: AbortSignal.timeout?.(25000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...order, total, website: data.get("website"), key: checkoutKey() }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.code === "COUPON_INVALID") {
          setCoupon({ code: coupon.code });
          setCouponError(result.error);
          onSubmitChange(null);
          return;
        }
        setFailure({ message: result.error || "We couldn't confirm your order.", conflict: result.code === "ORDER_CHANGED" });
        onSubmitChange(null);
        return;
      }
      if (!result.orderNumber) throw new Error("Missing order number");
    } catch {
      setFailure({
        message: "We couldn't confirm your order. Retry with the same details or ask us to check on WhatsApp.",
        conflict: false,
      });
      onSubmitChange(null);
      return;
    }
    onPlaced();
    finishCheckout();
    removeSubmittedItems(order.lines);
    router.replace("/order-received/");
  }

  const field = (name: "name" | "email" | "phone" | "city" | "address") => ({
    id: name,
    name,
    onInput: () => {
      if (errors[name]) setErrors(previous => ({ ...previous, [name]: undefined }));
    },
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
      <section className={empty ? "empty" : "summary"} id="order-summary" aria-label="Your order">
        {!empty && <DeliveryProgress subtotal={subtotal} />}
        <CartItems items={items} disabled={sending} />
        {empty ? (
          <>
            <p>Your cart is empty.</p>
            <Link href="/#shop" className="button">Pick a card</Link>
          </>
        ) : (
          <>
            <CartTotals quote={orderQuote} />
            <p className="summary__hint">Delivery takes {DELIVERY_TIME}.</p>
            {errorFor("cart")}
          </>
        )}
      </section>

      <fieldset className="checkout__fields" hidden={empty} disabled={sending || empty} aria-label="Order details">
        <div className="field">
          <label htmlFor="name">Full name</label>
          <input {...field("name")} type="text" autoComplete="name" maxLength={120} />
          {errorFor("name")}
        </div>
        <div className="field">
          <label htmlFor="email">Email address <span>(required)</span></label>
          <input {...field("email")} type="email" required autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="you@example.com"
            value={email} onChange={event => { setEmail(event.target.value); changeCoupon({ code: coupon.code }); }} />
          <p className="field__help">We’ll send your order confirmation here.</p>
          {errorFor("email")}
        </div>
        <div className="field">
          <label htmlFor="phone">Mobile number</label>
          <input {...field("phone")} type="tel" inputMode="tel" autoComplete="tel" placeholder="0300 1234567" maxLength={30}
            value={phone} onChange={event => { setPhone(event.target.value); changeCoupon({ code: coupon.code }); }} />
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
            <input id={`setup-${key}`} name={`setup-${key}`} type="text"
              value={setupDraft[key] ?? ""} onChange={event => setSetupDraft({ ...setupDraft, [key]: event.target.value })}
              placeholder={SETUP_FIELDS[key].placeholder} maxLength={500} autoCapitalize="none" aria-describedby={`setup-${key}-help`} />
            <p className="field__help" id={`setup-${key}-help`}>
              {SETUP_FIELDS[key].help}
            </p>
          </div>
        ))}

        <CouponBox key={email + ":" + phone} email={email} phone={phone} coupon={coupon}
          discount={orderQuote.discount} change={changeCoupon} />
        {couponError && <p className="field__error" role="alert">{couponError}</p>}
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
            <button className="link" type="button" onClick={askForHelp}>
              Check this order on WhatsApp
            </button>
            {failure.conflict && (
              <p>
                <button className="link" type="button" onClick={() => {
                  finishCheckout();
                  setFailure(null);
                }}>
                  Start a separate order
                </button>
              </p>
            )}
          </div>
        )}

        <button type="submit" className="button button--wide" disabled={sending || failure?.conflict}>
          {sending ? "Placing your order…" : `Place order, ${rs(total)}`}
        </button>
        <p className="checkout__small">
          We&apos;ll contact you on this number about your order. By ordering you agree to our <Link href="/terms/">terms</Link> and{" "}
          <Link href="/privacy/">privacy policy</Link>.
        </p>
      </fieldset>
    </form>
  );
}
