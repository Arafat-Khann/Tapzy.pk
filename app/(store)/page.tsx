import Image from "next/image";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { GuideLinks } from "@/components/GuideLinks";
import { HowItWorks } from "@/components/HowItWorks";
import { SignalArcs } from "@/components/icons";
import { JsonLd } from "@/components/JsonLd";
import { ProductCard } from "@/components/ProductCard";
import { Results } from "@/components/Results";
import { getProduct, PRODUCTS, rs } from "@/lib/catalog";
import { STORE_FAQS } from "@/lib/faqs";
import { GUIDE_IDS } from "@/lib/guides";
import { pageMetadata, STORE_DATA, STORE_ID } from "@/lib/seo";
import { SITE, whatsappLink } from "@/lib/site";

export const metadata = pageMetadata({
  title: "NFC Cards in Pakistan for Google Reviews and Social",
  description:
    "Buy NFC and QR cards that open your Google review page, LinkedIn or Instagram with one tap. Set up before they ship, with Cash on Delivery across Pakistan.",
  path: "/",
});

const structuredData = {
  "@graph": [
    STORE_DATA,
    { "@type": "WebSite", name: SITE.name, alternateName: "tapzypk.me", url: `${SITE.url}/`, inLanguage: "en", publisher: { "@id": STORE_ID } },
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
          <Image src={review.images[0].src} alt={review.images[0].alt} fill preload
            sizes="(max-width: 680px) calc(87vw - 40px), (max-width: 899px) calc(100vw - 128px), (max-width: 1080px) 440px, 448px" />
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

      <Faq items={STORE_FAQS} />
      <GuideLinks ids={GUIDE_IDS} title="Guides for your business" />
      <JsonLd data={structuredData} />
    </>
  );
}
