"use client";

import { useState } from "react";
import { rs } from "@/lib/catalog";
import { couponPattern, normaliseEmail, normalisePhone } from "@/lib/order-input";

export type Coupon = { code: string; proof?: string };

export function CouponBox({ email, phone, coupon, discount, change }: {
  email: string; phone: string; coupon: Coupon; discount: number; change: (coupon: Coupon) => void;
}) {
  const [requested, setRequested] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function reset(code = "") {
    setError("");
    setRequested(false);
    setPin("");
    change({ code });
  }

  async function submit(verify: boolean) {
    if (busy) return;
    if (!normaliseEmail(email) || !normalisePhone(phone)) return setError("Enter the email and mobile number from your original order above.");
    if (!couponPattern.test(coupon.code)) return setError("Enter the full TAPZY code from your email.");
    if (verify && pin.length !== 6) return setError("Enter the six digits from your email.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/coupons/", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout?.(15000),
        body: JSON.stringify({ email, phone, code: coupon.code, action: verify ? "verify" : "request", pin }),
      });
      const result = await response.json();
      if (!response.ok) return setError(result.error || "Please try again.");
      if (verify && result.proof) change({ code: coupon.code, proof: result.proof });
      else if (result.requested) {
        setPin("");
        setRequested(true);
      }
    } catch {
      setError("We couldn’t reach the coupon service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (coupon.proof) return (
    <div className="coupon-box coupon-applied" role="status">
      <strong>15% off applied · You save {rs(discount)}</strong>
      <button type="button" className="link" onClick={() => reset()}>Remove coupon</button>
    </div>
  );

  return (
    <div className="coupon-box field" onKeyDown={event => {
      if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
        event.preventDefault();
        void submit(requested);
      }
    }}>
      <label htmlFor="coupon">Coupon code <span>(optional)</span></label>
      <div className="coupon-row">
        <input id="coupon" placeholder="TAPZY-…" autoComplete="off" value={coupon.code} maxLength={22} disabled={busy}
          onChange={event => reset(event.target.value.trim().toUpperCase())} />
        {!requested && <button type="button" className="button button--small" disabled={busy || !coupon.code}
          onClick={() => submit(false)}>{busy ? "Sending…" : "Verify email"}</button>}
      </div>
      {requested && (
        <>
          <p className="field__help" role="status">We sent a six-digit code to {email}. It’s valid for 10 minutes.</p>
          <div className="coupon-row">
            <input aria-label="Email verification code" inputMode="numeric" autoComplete="one-time-code"
              maxLength={6} placeholder="6-digit code" value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, ""))} />
            <button type="button" className="button button--small" disabled={busy} onClick={() => submit(true)}>Apply 15%</button>
          </div>
          <button type="button" disabled={busy} className="link" onClick={() => submit(false)}>Resend code</button>
        </>
      )}
      {error && <p role="alert" className="field__error">{error}</p>}
      {coupon.code && <button type="button" disabled={busy} className="link" onClick={() => reset()}>Remove coupon</button>}
    </div>
  );
}
