export function Faq({ items }: { items: { q: string; a: string }[] }) {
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
    </section>
  );
}
