import type { Metadata } from "next";
import { DELIVERY_DAYS, DELIVERY_FEE, FREE_DELIVERY_FROM, getProduct } from "./catalog";
import { SITE } from "./site";

export const REVIEW_PHOTO = getProduct("review").images[0];

type PageInfo = {
  title: string;
  description: string;
  path: string;
  canonical?: string;
  image?: { src: string; alt: string };
  /** Set for guides, which are articles. ISO dates. */
  published?: string;
  updated?: string;
};

/** Title, description, canonical address and share preview for one page. */
export function pageMetadata({ title, description, path, canonical = path, image, published, updated }: PageInfo): Metadata {
  const preview = image ?? REVIEW_PHOTO;
  const shared = { siteName: SITE.name, locale: "en_PK", title, description, url: path, images: [{ url: preview.src, alt: preview.alt }] };
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: published ? { ...shared, type: "article", publishedTime: published, modifiedTime: updated } : { ...shared, type: "website" },
  };
}

export const STORE_ID = `${SITE.url}/#store`;

/** Transit days are counted as working days, as Google does. */
export const TRANSIT_DAYS = { "@type": "QuantitativeValue", minValue: DELIVERY_DAYS.min, maxValue: DELIVERY_DAYS.max, unitCode: "DAY" };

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
  image: SITE.url + REVIEW_PHOTO.src,
  address: { "@type": "PostalAddress", addressLocality: SITE.city, addressCountry: "PK" },
  areaServed: { "@type": "Country", name: "Pakistan" },
  sameAs: [SITE.instagram],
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
        transitTime: { "@type": "ServicePeriod", duration: TRANSIT_DAYS },
      },
      {
        "@type": "ShippingConditions",
        shippingDestination: pakistan,
        orderValue: { "@type": "MonetaryAmount", minValue: FREE_DELIVERY_FROM, currency: "PKR" },
        shippingRate: rupees(0),
        transitTime: { "@type": "ServicePeriod", duration: TRANSIT_DAYS },
      },
    ],
  },
};
