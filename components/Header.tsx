"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart";
import { FREE_DELIVERY_FROM, PRODUCTS, rs } from "@/lib/catalog";
import { SITE, whatsappLink } from "@/lib/site";
import { BagIcon, CloseIcon, MenuIcon } from "./icons";

export function Header() {
  const [open, setOpen] = useState(false);
  const count = useCart().reduce((sum, line) => sum + line.qty, 0);
  const close = () => setOpen(false);

  return (
    <>
      <p className="notice">
        <span>Cash on Delivery across Pakistan</span>
        <span>Free delivery on orders above {rs(FREE_DELIVERY_FROM)}</span>
      </p>
      <header className="header">
        <div className="wrap header__row">
          <Link href="/" className="header__logo" onClick={close}>
            <Image src="/brand/logo.webp" alt={`${SITE.name} home`} width={142} height={38} loading="eager" unoptimized />
          </Link>
          <nav id="menu" className={open ? "nav nav--open" : "nav"} aria-label="Main">
            {PRODUCTS.map((product) => (
              <Link key={product.id} href={product.path} onClick={close}>
                {product.name}
              </Link>
            ))}
            <a href={whatsappLink(`Assalam o Alaikum ${SITE.name}, I have a question.`)} target="_blank" rel="noopener noreferrer">
              Help
            </a>
          </nav>
          <Link href="/checkout/" className="icon-button" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`} onClick={close}>
            <BagIcon />
            {count > 0 && <span className="icon-button__count">{count}</span>}
          </Link>
          <button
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
