"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { track } from "@/lib/pixel";

export function MetaPixel() {
  const pathname = usePathname();
  useEffect(() => track("PageView"), [pathname]);
  return null;
}
