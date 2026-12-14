import type { Metadata } from "next";
import { DELIVERY_FEE, FREE_DELIVERY_FROM } from "./catalog";
import { SITE } from "./site";

type PageInfo = {
  title: string;
  description: string;
  path: string;
  image?: { src: string; alt: string };
  /** Set for guides, which are articles. ISO dates. */
  published?: string;
  updated?: string;
};

/** Title, description, canonical address and share preview for one page. */
export function pageMetadata({ title, description, path, image, published, updated }: PageInfo): Metadata {
  const preview = image ?? { src: "/images/review-card-tap.jpg", alt: "A phone held to a Tapzypk Google review card" };
  const shared = { siteName: SITE.name, locale: "en_PK", title, description, url: path, images: [{ url: preview.src, alt: preview.alt }] };
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: published ? { ...shared, type: "article", publishedTime: published, modifiedTime: updated } : { ...shared, type: "website" },
  };
}

export const STORE_ID = `${SITE.url}/#store`;

const pakistan = { "@type": "DefinedRegion", addressCountry: "PK" };
const rupees = (value: number) => ({ "@type": "MonetaryAmount", value, currency: "PKR" });

/** Who runs this site, in the form search engines read. */
export const STORE_DATA = {
  "@type": "OnlineStore",
  "@id": STORE_ID,
  name: SITE.name,
  url: `${SITE.url}/`,
  logo: `${SITE.url}/brand/mark.png`,
  description: SITE.description,
  areaServed: { "@type": "Country", name: "Pakistan" },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    telephone: `+${SITE.whatsapp}`,
    url: `https://wa.me/${SITE.whatsapp}`,
    areaServed: "PK",
  },
  hasShippingService: {
    "@type": "ShippingService",
    name: "Delivery across Pakistan",
    fulfillmentType: "https://schema.org/FulfillmentTypeDelivery",
    shippingConditions: [
      {
        "@type": "ShippingConditions",
        shippingDestination: pakistan,
        orderValue: { "@type": "MonetaryAmount", minValue: 0, maxValue: FREE_DELIVERY_FROM - 1, currency: "PKR" },
        shippingRate: rupees(DELIVERY_FEE),
      },
      {
        "@type": "ShippingConditions",
        shippingDestination: pakistan,
        orderValue: { "@type": "MonetaryAmount", minValue: FREE_DELIVERY_FROM, currency: "PKR" },
        shippingRate: rupees(0),
      },
    ],
  },
};
