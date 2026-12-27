import { notFound } from "next/navigation";
import { getProduct, packSlug, type ProductId } from "@/lib/catalog";
import { ProductPage, productMetadata } from "./ProductPage";

type Props = {
  params: Promise<{ pack?: string }>;
  searchParams: Promise<{ pack?: string | string[] }>;
};

export function productPackRoute(id: ProductId) {
  const product = getProduct(id);
  const variants = product.packs.filter(pack => packSlug(pack));

  async function resolve({ params, searchParams }: Props) {
    const { pack } = await params;
    if (pack) return variants.find(item => packSlug(item) === pack) ?? notFound();
    const size = (await searchParams).pack;
    return product.packs.find(item => item.cards > 1 && String(item.cards) === size);
  }

  return {
    generateStaticParams: () => variants.map(item => ({ pack: packSlug(item) })),
    async generateMetadata(props: Props) {
      return productMetadata(id, await resolve(props));
    },
    async Page(props: Props) {
      return <ProductPage id={id} selected={await resolve(props)} />;
    },
  };
}
