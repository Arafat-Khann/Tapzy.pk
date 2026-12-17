"use client";

import { useSyncExternalStore } from "react";
import { findSku, MAX_QTY, type CartLine } from "./catalog";

const KEY = "tapzypk-cart-v1";
const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();

// Some in-app browsers block storage. The cart then lives in memory until the page is closed.
let raw: string | null = null;
let lines: CartLine[] = EMPTY;
let memoryOnly = false;

// Only keep recognised packs and quantities, even if saved by an older storefront.
export function cartLines(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return EMPTY;
  const quantities = new Map<string, number>();
  for (const line of value) {
    if (!findSku(line?.sku) || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > MAX_QTY) continue;
    quantities.set(line.sku, Math.min(MAX_QTY, (quantities.get(line.sku) ?? 0) + line.qty));
  }
  return Array.from(quantities, ([sku, qty]) => ({ sku, qty }));
}

function load(): CartLine[] {
  if (memoryOnly) return lines;
  let stored = raw;
  try {
    stored = window.localStorage.getItem(KEY);
  } catch {}
  if (stored === raw) return lines;
  raw = stored;
  try {
    lines = cartLines(JSON.parse(stored ?? "[]"));
  } catch {
    lines = EMPTY;
  }
  return lines;
}

function save(next: CartLine[]) {
  lines = next;
  raw = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    memoryOnly = true;
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, load, () => EMPTY);

const noop = () => () => {};
/** False while the server-rendered page is taking over, so an empty cart is never flashed. */
export const useReady = () => useSyncExternalStore(noop, () => true, () => false);

/** Apply an edit to the latest stored quantity, including changes from another tab. */
export function changeQty(sku: string, delta: number) {
  if (!findSku(sku) || !Number.isInteger(delta)) return false;
  const current = load();
  const previous = current.find(line => line.sku === sku)?.qty ?? 0;
  const qty = previous + delta;
  if (qty < 0 || qty > MAX_QTY || qty === previous) return false;
  if (!qty) save(current.filter(line => line.sku !== sku));
  else if (previous) save(current.map(line => line.sku === sku ? { sku, qty } : line));
  else save([...current, { sku, qty }]);
  return true;
}

export function addToCart(sku: string) {
  return changeQty(sku, 1);
}

/** For "Order now": makes sure the pack is in the cart without raising the count on a second visit. */
export function ensureInCart(sku: string) {
  return !load().some(line => line.sku === sku) && addToCart(sku);
}

/** Another tab can add items while a payment request is in flight. Keep any extra units. */
export function removeSubmittedItems(submitted: CartLine[]) {
  const purchased = new Map(submitted.map(({ sku, qty }) => [sku, qty]));
  save(load().flatMap(({ sku, qty }) => {
    const remaining = qty - (purchased.get(sku) ?? 0);
    return remaining > 0 ? [{ sku, qty: remaining }] : [];
  }));
}
