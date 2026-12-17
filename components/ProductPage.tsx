import type { Metadata } from "next";
import Link from "next/link";
import { DELIVERY_FEE, DELIVERY_TIME, deliveryFor, FREE_DELIVERY_FROM, getProduct, packPath, PRODUCTS, rs, type Pack, type ProductId } from "@/lib/catalog";
import { PRODUCT_FAQS } from "@/lib/faqs";
import { pageMetadata, STORE_ID, TRANSIT_DAYS } from "@/lib/seo";
import { REPLACEMENT_DAYS, SITE } from "@/lib/site";
import { BuyBox } from "./BuyBox";
import { CopyProductLink } from "./CopyProductLink";
import { Faq } from "./Faq";
import { Gallery } from "./Gallery";
import { GuideLinks } from "./GuideLinks";
import { HowItWorks } from "./HowItWorks";
import { CheckIcon } from "./icons";
import { JsonLd } from "./JsonLd";
import { ProductCard } from "./ProductCard";
import { Results } from "./Results";

export function productMetadata(id: ProductId, pack?: Pack): Metadata {
  const product = getProduct(id);
  const shipping = pack ? deliveryFor(pack.price) : 0;
  return pageMetadata({
    title: pack ? `${product.name} · ${pack.label} · ${rs(pack.price)}` : product.metaTitle,
    description: pack
      ? `${pack.label} for ${rs(pack.price)}${shipping ? " plus " + rs(shipping) + " delivery" : " with free delivery"}. ${product.short}`
      : product.metaDescription,
    path: pack ? packPath(product, pack) : product.path,
    canonical: product.path,
    image: product.images[0],
  });
}

export function ProductPage({ id, selected }: { id: ProductId; selected?: Pack }) {
  const product = getProduct(id);
  const specs = Object.fromEntries(product.specs);
  const structuredData = {
    "@type": "Product",
    "@id": `${SITE.url}${product.path}#product`,
    name: `${SITE.name} ${product.name}`,
    description: product.summary,
    image: product.images.map((image) => SITE.url + image.src),
    sku: product.packs.length === 1 ? product.packs[0].sku : undefined,
    material: specs.Material,
    size: specs.Size,
    brand: { "@type": "Brand", name: SITE.name },
    offers: product.packs.map((pack) => ({
      "@type": "Offer",
      sku: pack.sku,
      name: pack.label,
      price: pack.price,
      priceCurrency: "PKR",
      ...(pack.was && {
        priceSpecification: { "@type": "UnitPriceSpecification", priceType: "https://schema.org/StrikethroughPrice", price: pack.was, priceCurrency: "PKR" },
      }),
      availability: `https://schema.org/${product.lowStock ? "LimitedAvailability" : "InStock"}`,
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@type": "Organization", "@id": STORE_ID, name: SITE.name },
      url: SITE.url + packPath(product, pack),
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: deliveryFor(pack.price), currency: "PKR" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "PK" },
        deliveryTime: { "@type": "ShippingDeliveryTime", transitTime: TRANSIT_DAYS },
      },
    })),
  };

  return (
    <>
      <div className="wrap product-tools">
        <nav aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{product.name}</span>
        </nav>
        <CopyProductLink key={selected?.sku ?? product.id} path={packPath(product, selected ?? product.packs[0])} />
      </div>
      <section className="product wrap">
        <Gallery images={product.images} />
        <div className="product__info">
          <h1>
            <span className="product__name">
              {product.name}
              <span className="sr-only">: </span>
            </span>
            {product.headline}
          </h1>
          <p className="lead">{product.summary}</p>
          {product.lowStock && (
            <p>
              <span className="tag tag--inline">Low stock</span>
            </p>
          )}
          <BuyBox id={product.id} selectedSku={(selected ?? product.packs[0]).sku} />
          <ul className="checks">
            {[...product.points, "Cash on Delivery across Pakistan", `Delivered in ${DELIVERY_TIME}`, `${REPLACEMENT_DAYS}-day free replacement if it arrives damaged or doesn't work`].map((point) => (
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
          {[...product.specs, ["Delivery", `${DELIVERY_TIME}. ${rs(DELIVERY_FEE)} flat, free from ${rs(FREE_DELIVERY_FROM)}`]].map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Faq items={PRODUCT_FAQS[product.id]} />
      {product.setup === "google" && <GuideLinks ids={["reviews", "price", "nfcOrQr"]} title="Good to know" />}

      <section className="section wrap" aria-labelledby="more-title">
        <h2 id="more-title">Other Tapzypk cards</h2>
        <div className="cards cards--three">
          {PRODUCTS.filter((other) => other.id !== product.id).map((other) => (
            <ProductCard key={other.id} product={other} related />
          ))}
        </div>
      </section>
      <JsonLd data={structuredData} />
      <JsonLd data={{
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE.url + "/" },
          { "@type": "ListItem", position: 2, name: product.name, item: SITE.url + product.path },
        ],
      }} />
    </>
  );
}
