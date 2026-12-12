import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { HowItWorks } from "@/components/HowItWorks";
import { SignalArcs } from "@/components/icons";
import { ProductCard } from "@/components/ProductCard";
import { Results } from "@/components/Results";
import { getProduct, PRODUCTS, rs } from "@/lib/catalog";
import { SITE, whatsappLink } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: SITE.name,
      url: `${SITE.url}/`,
      logo: `${SITE.url}/brand/mark.png`,
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", telephone: `+${SITE.whatsapp}` },
    },
    { "@type": "WebSite", name: SITE.name, url: `${SITE.url}/` },
  ],
};

export default function HomePage() {
  const review = getProduct("review");
  return (
    <>
      <section className="hero wrap">
        <div className="hero__copy">
          <h1>Get more Google reviews with one tap</h1>
          <p className="lead">Put the card on your counter. Customers tap it with their phone and your Google review page opens.</p>
          <div className="hero__actions">
            <Link href={review.path} className="button">
              Get the card from {rs(review.packs[0].price)}
            </Link>
            <a href="#shop" className="link">
              See all cards
            </a>
          </div>
          <ul className="hero__facts">
            <li>Cash on Delivery</li>
            <li>Set up before it ships</li>
            <li>iPhone and Android</li>
          </ul>
        </div>
        <div className="frame hero__frame">
          <Image src={review.images[0].src} alt={review.images[0].alt} fill preload sizes="(max-width: 900px) 88vw, 520px" />
          <SignalArcs className="frame__arcs" />
        </div>
      </section>

      <Results />

      <section className="section wrap" id="shop" aria-labelledby="shop-title">
        <h2 id="shop-title">Pick your card</h2>
        <div className="cards">
          {PRODUCTS.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <HowItWorks setup="google" />

      <section className="wrap" id="bulk" aria-labelledby="bulk-title">
        <div className="bulk">
          <h2 id="bulk-title">Need cards for every table or branch?</h2>
          <p>Tell us how many you need and we&apos;ll send you a price for your order.</p>
          <a
            className="button button--light"
            href={whatsappLink(`Assalam o Alaikum ${SITE.name}, I need a price for a bulk order.`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask on WhatsApp
          </a>
        </div>
      </section>

      <Faq items={review.faqs} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    </>
  );
}
