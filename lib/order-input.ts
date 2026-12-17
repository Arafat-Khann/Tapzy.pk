import { findSku, MAX_QTY, type CartLine, type SetupKey } from "./catalog";

export type PaymentMethod = "cod" | "bank_transfer";

export type OrderInput = {
  lines: CartLine[];
  name: string;
  email: string;
  coupon?: { code: string; proof: string };
  phone: string;
  city: string;
  address: string;
  payment: PaymentMethod;
  setup: Partial<Record<SetupKey, string>>;
  notes: string;
};

export type FieldErrors = Partial<Record<"name" | "email" | "phone" | "city" | "address" | "payment" | "cart", string>>;

export function normaliseEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || email.includes("..") || !/^[a-z0-9_'%+-][a-z0-9._'%+-]{0,63}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) return null;
  const [local, domain] = email.split("@");
  return local.endsWith(".") || domain.split(".").some(part => part.startsWith("-") || part.endsWith("-") || part.length > 63)
    ? null : email;
}

export const couponPattern = /^TAPZY-[A-F0-9]{16}$/;

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** Accepts 0300..., 92300..., +92 300... and +92 0300..., and returns 03XXXXXXXXX. */
export function normalisePhone(value: string): string | null {
  const local = value.replace(/\D/g, "").replace(/^(0092|92)/, "").replace(/^0/, "");
  return /^3\d{9}$/.test(local) ? `0${local}` : null;
}

function parseLines(value: unknown): CartLine[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) return null;
  const totals = new Map<string, number>();
  for (const line of value) {
    const sku = text(line?.sku, 40);
    const qty = line?.qty;
    if (!findSku(sku) || !Number.isInteger(qty) || qty < 1) return null;
    totals.set(sku, (totals.get(sku) ?? 0) + qty);
  }
  const lines = [...totals].map(([sku, qty]) => ({ sku, qty }));
  return lines.every((line) => line.qty <= MAX_QTY) ? lines : null;
}

/** Runs in the browser for instant feedback and again on the server, which has the final say. */
export function parseOrder(body: unknown): { order: OrderInput } | { errors: FieldErrors } {
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const errors: FieldErrors = {};

  const lines = parseLines(raw.lines);
  if (!lines) errors.cart = "Your cart is empty or has changed. Please add your card again.";

  const name = text(raw.name, 120);
  if (!name) errors.name = "Enter your name.";

  const email = normaliseEmail(raw.email);
  if (!email) errors.email = "Enter a valid email address for your order confirmation.";

  let coupon: OrderInput["coupon"];
  if (raw.coupon != null) {
    const { code, proof } = raw.coupon as Record<string, unknown>;
    if (typeof code !== "string" || !couponPattern.test(code) || typeof proof !== "string" ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(proof)) errors.cart = "Verify your coupon again.";
    else coupon = { code, proof };
  }

  const phone = normalisePhone(text(raw.phone, 30));
  if (!phone) errors.phone = "Enter a mobile number like 0300 1234567.";

  const city = text(raw.city, 80);
  if (!city) errors.city = "Enter your city.";

  const address = text(raw.address, 500);
  if (address.length < 8) errors.address = "Enter your full address so the rider can find you.";

  const payment = raw.payment === "cod" || raw.payment === "bank_transfer" ? raw.payment : null;
  if (!payment) errors.payment = "Choose how you want to pay.";

  if (!lines || !email || !phone || !payment || Object.keys(errors).length > 0) return { errors };

  const rawSetup = (raw.setup && typeof raw.setup === "object" ? raw.setup : {}) as Record<string, unknown>;
  const setup: OrderInput["setup"] = {};
  for (const key of ["google", "linkedin", "instagram"] as const) {
    const value = text(rawSetup[key], 500);
    if (value) setup[key] = value;
  }

  return { order: { lines, name, email, coupon, phone, city, address, payment, setup, notes: text(raw.notes, 500) } };
}
