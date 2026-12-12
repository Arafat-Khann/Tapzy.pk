"use client";

import { useEffect } from "react";
import { track } from "@/lib/pixel";

/** Reports the sale once per order, even if the customer refreshes or comes back to this page. */
export function PurchaseEvent({ orderNumber, total, skus }: { orderNumber: string; total: number; skus: string[] }) {
  const ids = skus.join(",");
  useEffect(() => {
    const key = `tapzypk-purchase-${orderNumber}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {}
    track("Purchase", { content_ids: ids.split(","), content_type: "product", value: total, currency: "PKR" }, orderNumber);
  }, [orderNumber, total, ids]);
  return null;
}
