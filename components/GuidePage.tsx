import type { Metadata } from "next";
import Link from "next/link";
import { getProduct, rs } from "@/lib/catalog";
import { GUIDE_IDS, GUIDES, type GuideId } from "@/lib/guides";
import { pageMetadata, REVIEW_PHOTO, STORE_ID } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { GuideLinks } from "./GuideLinks";
import { JsonLd } from "./JsonLd";

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function guideMetadata(id: GuideId): Metadata {
  const { metaTitle, description, path, published, updated } = GUIDES[id];
  return pageMetadata({ title: metaTitle, description, path, published, updated });
}

export function GuidePage({ id, children }: { id: GuideId; children: React.ReactNode }) {
  const guide = GUIDES[id];
  const review = getProduct("review");
  const publisher = { "@type": "Organization", "@id": STORE_ID, name: SITE.name, url: `${SITE.url}/` };

  return (
    <>
      <article className="wrap prose guide">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <Link href="/guides/">Guides</Link>
        </nav>
        <h1>{guide.title}</h1>
        <p className="guide__answer">{guide.answer}</p>
        {children}
        <aside className="guide__offer">
          <h2>The {SITE.name} review card</h2>
          <p>
            A 4.9 × 4.9 inch acrylic card for your counter with NFC and a QR code, set up for your business before it ships. From {rs(review.packs[0].price)}, with Cash on
            Delivery.
          </p>
          <Link href={review.path} className="button">
            See the Google review card
          </Link>
        </aside>
        <p className="guide__date">
          Written by {SITE.name}. Updated <time dateTime={guide.updated}>{longDate(guide.updated)}</time>.
        </p>
      </article>
      <GuideLinks ids={GUIDE_IDS.filter((other) => other !== id)} title="More guides" />
      <JsonLd
        data={{
          "@graph": [
            {
              "@type": "Article",
              headline: guide.title,
              description: guide.description,
              image: SITE.url + REVIEW_PHOTO.src,
              datePublished: guide.published,
              dateModified: guide.updated,
              author: publisher,
              publisher,
              mainEntityOfPage: SITE.url + guide.path,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: `${SITE.url}/` },
                { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE.url}/guides/` },
                { "@type": "ListItem", position: 3, name: guide.title },
              ],
            },
          ],
        }}
      />
    </>
  );
}
