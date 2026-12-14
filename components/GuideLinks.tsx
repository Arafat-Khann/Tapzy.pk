import Link from "next/link";
import { GUIDES, type GuideId } from "@/lib/guides";

export function GuideLinks({ ids, title }: { ids: GuideId[]; title: string }) {
  return (
    <section className="section wrap guides" aria-labelledby="guides-title">
      <h2 id="guides-title">{title}</h2>
      <ul>
        {ids.map((id) => (
          <li key={id}>
            <Link href={GUIDES[id].path}>{GUIDES[id].title}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
