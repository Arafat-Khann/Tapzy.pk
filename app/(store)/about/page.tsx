import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { DELIVERY_FEE, DELIVERY_TIME, FREE_DELIVERY_FROM, PRODUCTS, rs } from "@/lib/catalog";
import { pageMetadata, STORE_DATA, STORE_ID } from "@/lib/seo";
import { REPLACEMENT_DAYS, SITE, whatsappLink } from "@/lib/site";

export const metadata = pageMetadata({
  title: "About Us and Contact",
  description: "Tapzypk is an Islamabad shop that makes NFC cards for Google reviews, LinkedIn and Instagram. See what we sell, how we deliver and how to reach us.",
  path: "/about/",
});

export default function AboutPage() {
  return (
    <article className="wrap prose">
      <h1>About {SITE.name}</h1>
      <p>
        {SITE.name} is based in {SITE.city} and makes NFC cards for businesses and professionals across Pakistan. Someone taps the card with their phone, or scans its QR code, and the right
        page opens: your Google reviews, your LinkedIn or your Instagram.
      </p>
      <p>We design the card, find your link and set everything up before it ships, so it works when it reaches you.</p>

      <h2>What we sell</h2>
      <ul>
        {PRODUCTS.map((product) => (
          <li key={product.id}>
            <Link href={product.path}>{product.name}</Link>, from {rs(product.packs[0].price)}. {product.short}
          </li>
        ))}
      </ul>

      <h2>How we work</h2>
      <ul>
        <li>We deliver across Pakistan in {DELIVERY_TIME}, for {rs(DELIVERY_FEE)}, or free on orders of {rs(FREE_DELIVERY_FROM)} or more.</li>
        <li>You can pay cash on delivery, or in advance by JazzCash or UBL bank transfer.</li>
        <li>If a card arrives damaged or doesn&apos;t work, tell us within {REPLACEMENT_DAYS} days and we replace it for free.</li>
      </ul>

      <h2>Contact us</h2>
      <p>
        Message us on WhatsApp at{" "}
        <a href={whatsappLink(`Assalam o Alaikum ${SITE.name}, I have a question.`)} target="_blank" rel="noopener noreferrer">
          {SITE.whatsappDisplay}
        </a>
        . We can help before you order, or with a card you already have.
      </p>
      <p>
        You can also find us on{" "}
        <a href={SITE.instagram} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
        .
      </p>
      <p>
        {SITE.name} is an independent business. It isn&apos;t affiliated with Google, LinkedIn or Instagram.
      </p>
      <JsonLd data={{ "@graph": [STORE_DATA, { "@type": "AboutPage", name: `About ${SITE.name}`, url: `${SITE.url}/about/`, mainEntity: { "@id": STORE_ID } }] }} />
    </article>
  );
}
