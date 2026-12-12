import type { Metadata } from "next";
import { DELIVERY_FEE, deliveryFor, FREE_DELIVERY_FROM, getProduct, PRODUCTS, rs, type ProductId } from "@/lib/catalog";
import { REPLACEMENT_DAYS, SITE } from "@/lib/site";
import { BuyBox } from "./BuyBox";
import { Faq } from "./Faq";
import { Gallery } from "./Gallery";
import { HowItWorks } from "./HowItWorks";
import { CheckIcon } from "./icons";
import { ProductCard } from "./ProductCard";
import { Results } from "./Results";

export function productMetadata(id: ProductId): Metadata {
  const product = getProduct(id);
  return {
    title: product.metaTitle,
    description: product.metaDescription,
    alternates: { canonical: product.path },
    openGraph: {
      title: product.metaTitle,
      description: product.metaDescription,
      url: product.path,
      images: [{ url: product.images[0].src, alt: product.images[0].alt }],
    },
  };
}

export function ProductPage({ id }: { id: ProductId }) {
  const product = getProduct(id);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${SITE.name} ${product.name}`,
    description: product.summary,
    image: product.images.map((image) => SITE.url + image.src),
    brand: { "@type": "Brand", name: SITE.name },
    offers: product.packs.map((pack) => ({
      "@type": "Offer",
      sku: pack.sku,
      name: pack.label,
      price: pack.price,
      priceCurrency: "PKR",
      availability: "https://schema.org/InStock",
      url: SITE.url + product.path,
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: deliveryFor(pack.price), currency: "PKR" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "PK" },
      },
    })),
  };

  return (
    <>
      <section className="product wrap">
        <Gallery images={product.images} />
        <div className="product__info">
          <p className="product__name">
            {product.name}
            {product.lowStock && <span className="tag tag--inline">Low stock</span>}
          </p>
          <h1>{product.headline}</h1>
          <p className="lead">{product.summary}</p>
          <BuyBox id={product.id} name={product.name} packs={product.packs} />
          <ul className="checks">
            {[...product.points, "Cash on Delivery across Pakistan", `${REPLACEMENT_DAYS}-day free replacement if it arrives damaged or doesn't work`].map((point) => (
              <li key={point}>
                <CheckIcon /> {point}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {product.showResults && <Results />}
      <HowItWorks setup={product.setup} />

      <section className="section wrap details" aria-labelledby="details-title">
        <h2 id="details-title">The details</h2>
        <dl>
          {[...product.specs, ["Delivery", `${rs(DELIVERY_FEE)} flat, free from ${rs(FREE_DELIVERY_FROM)}`]].map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Faq items={product.faqs} />

      <section className="section wrap" aria-labelledby="more-title">
        <h2 id="more-title">Other Tapzypk cards</h2>
        <div className="cards cards--three">
          {PRODUCTS.filter((other) => other.id !== product.id).map((other) => (
            <ProductCard key={other.id} product={other} />
          ))}
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    </>
  );
}
