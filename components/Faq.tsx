import type { FaqItem } from "@/lib/faqs";
import { JsonLd } from "./JsonLd";

export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <section className="section wrap faq" aria-labelledby="faq-title">
      <h2 id="faq-title">Questions people ask</h2>
      <div>
        {items.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
      <JsonLd
        data={{
          "@type": "FAQPage",
          mainEntity: items.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
        }}
      />
    </section>
  );
}
