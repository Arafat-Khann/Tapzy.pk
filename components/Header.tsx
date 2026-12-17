"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/lib/cart";
import { FREE_DELIVERY_FROM, PRODUCTS, rs } from "@/lib/catalog";
import { SITE, whatsappLink } from "@/lib/site";
import { BagIcon, CloseIcon, MenuIcon } from "./icons";
import { useOpenCart } from "./CartDrawer";

export function Header() {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  const openCart = useOpenCart();
  const count = useCart().reduce((sum, line) => sum + line.qty, 0);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 960px)");
    function dismiss(event: Event) {
      if (!header.current?.contains(event.target as Node)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        toggle.current?.focus();
      }
    }
    header.current?.querySelector<HTMLAnchorElement>("#menu a")?.focus({ preventScroll: true });
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    desktop.addEventListener("change", close);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      desktop.removeEventListener("change", close);
      window.removeEventListener("popstate", close);
    };
  }, [open]);

  return (
    <>
      <p className="notice">
        <span>Cash on Delivery across Pakistan</span>
        <span>Free delivery from {rs(FREE_DELIVERY_FROM)}</span>
      </p>
      <header className="header" ref={header}>
        <div className="wrap header__row">
          <Link href="/" className="header__logo" onClick={close}>
            <Image src="/brand/logo.webp" alt={`${SITE.name} home`} width={142} height={38} loading="eager" unoptimized />
          </Link>
          <nav id="menu" className={open ? "nav nav--open" : "nav"} aria-label="Main">
            {PRODUCTS.map((product) => (
              <Link key={product.id} href={product.path} onClick={close} aria-current={path.startsWith(product.path) ? "page" : undefined}>
                {product.name}
              </Link>
            ))}
            <a href={whatsappLink(`Assalam o Alaikum ${SITE.name}, I have a question.`)} target="_blank" rel="noopener noreferrer" onClick={close}>
              Help
            </a>
          </nav>
          <Link href={path === "/checkout/" ? "#order-summary" : "/checkout/"} className="icon-button"
            aria-label={`Cart, ${count} ${count === 1 ? "pack" : "packs"}`}
            aria-haspopup={path === "/checkout/" ? undefined : "dialog"}
            onNavigate={event => {
              close();
              if (path !== "/checkout/") {
                event.preventDefault();
                openCart();
              }
            }}>
            <BagIcon />
            {count > 0 && <span className="icon-button__count">{count}</span>}
          </Link>
          <button
            ref={toggle}
            type="button"
            className="icon-button header__toggle"
            aria-expanded={open}
            aria-controls="menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </header>
    </>
  );
}
