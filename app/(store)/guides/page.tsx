import Link from "next/link";
import { GUIDE_IDS, GUIDES } from "@/lib/guides";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Google Review Guides for Businesses in Pakistan",
  description: "Short, practical guides on getting more Google reviews in Pakistan: finding your review link, NFC or QR, card prices and Google's rules.",
  path: "/guides/",
});

export default function GuidesPage() {
  return (
    <article className="wrap prose">
      <h1>Guides to getting more Google reviews</h1>
      <p>Short answers to the questions shop and restaurant owners in Pakistan ask us.</p>
      {GUIDE_IDS.map((id) => (
        <section key={id}>
          <h2>
            <Link href={GUIDES[id].path}>{GUIDES[id].title}</Link>
          </h2>
          <p>{GUIDES[id].description}</p>
        </section>
      ))}
    </article>
  );
}
