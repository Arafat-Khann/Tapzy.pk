import { DELIVERY_FEE, DELIVERY_TIME, FREE_DELIVERY_FROM, PRODUCTS, rs } from "@/lib/catalog";
import { STORE_FAQS } from "@/lib/faqs";
import { GUIDE_IDS, GUIDES } from "@/lib/guides";
import { REPLACEMENT_DAYS, SITE } from "@/lib/site";

export const dynamic = "force-static";

/** A plain-text summary of the shop for AI assistants. It's built from the same data as the pages, so prices always match. */
export function GET() {
  const text = [
    `# ${SITE.name}`,
    `> ${SITE.description}`,
    "## Products",
    ...PRODUCTS.map(
      (product) =>
        `- [${product.name}](${SITE.url}${product.path}): ${product.short} ${product.packs.map((pack) => `${pack.label} ${rs(pack.price)}`).join(", ")}. ${product.specs.map(([term, value]) => `${term}: ${value}`).join(". ")}.`,
    ),
    "## Ordering",
    `- Based in: ${SITE.city}, Pakistan`,
    `- Delivery time: ${DELIVERY_TIME}`,
    `- Delivery: ${rs(DELIVERY_FEE)} anywhere in Pakistan, free on orders of ${rs(FREE_DELIVERY_FROM)} or more`,
    "- Payment: cash on delivery, JazzCash or UBL bank transfer",
    `- Replacement: free if a card arrives damaged or doesn't work, reported within ${REPLACEMENT_DAYS} days of receiving it`,
    `- Contact: WhatsApp ${SITE.whatsappDisplay}, Instagram ${SITE.instagram}`,
    "## Guides",
    ...GUIDE_IDS.map((id) => `- [${GUIDES[id].title}](${SITE.url}${GUIDES[id].path}): ${GUIDES[id].answer}`),
    "## Questions",
    ...STORE_FAQS.map(({ q, a }) => `### ${q}\n${a}`),
  ].join("\n\n");
  return new Response(text.replaceAll(" ", " ").replace(/\n\n- /g, "\n- ") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
