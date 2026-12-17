"use client";

import { createContext, useContext, useMemo, useRef, type ReactNode } from "react";

// The store layout stays mounted when a pack switch replaces the product page.
const PackFocus = createContext<{ remember(sku: string): void; take(): string | null } | null>(null);
export const usePackFocus = () => useContext(PackFocus);

export function PackFocusProvider({ children }: { children: ReactNode }) {
  const pending = useRef<string | null>(null);
  const focus = useMemo(() => ({
    remember(sku: string) {
      pending.current = sku;
    },
    take() {
      const sku = pending.current;
      pending.current = null;
      return sku;
    },
  }), []);
  return <PackFocus.Provider value={focus}>{children}</PackFocus.Provider>;
}
