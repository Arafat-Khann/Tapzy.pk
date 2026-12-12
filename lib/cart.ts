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

function load(): CartLine[] {
  if (memoryOnly) return lines;
  let stored = raw;
  try {
    stored = window.localStorage.getItem(KEY);
  } catch {}
  if (stored === raw) return lines;
  raw = stored;
  try {
    const parsed: unknown = JSON.parse(stored ?? "[]");
    lines = Array.isArray(parsed)
      ? parsed.filter((line) => findSku(line?.sku) && Number.isInteger(line?.qty) && line.qty > 0 && line.qty <= MAX_QTY)
      : EMPTY;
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

/** Sets the quantity of one pack. Zero removes it. */
export function setQty(sku: string, qty: number) {
  const current = load();
  const value = Math.min(MAX_QTY, Math.max(0, qty));
  if (value === 0) return save(current.filter((line) => line.sku !== sku));
  save(
    current.some((line) => line.sku === sku)
      ? current.map((line) => (line.sku === sku ? { sku, qty: value } : line))
      : [...current, { sku, qty: value }],
  );
}

export function addToCart(sku: string) {
  setQty(sku, (load().find((line) => line.sku === sku)?.qty ?? 0) + 1);
}

/** For "Order now": makes sure the pack is in the cart without raising the count on a second visit. */
export function ensureInCart(sku: string) {
  if (!load().some((line) => line.sku === sku)) setQty(sku, 1);
}

export const clearCart = () => save([]);
