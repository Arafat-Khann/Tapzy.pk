import Image from "next/image";
import Link from "next/link";
import { rs, type Product } from "@/lib/catalog";

export function ProductCard({ product }: { product: Product }) {
  const [first] = product.packs;
  return (
    <Link href={product.path} className="card">
      <span className="card__media">
        <Image src={product.images.find((image) => image.src.endsWith(`${product.id}-card.jpg`))?.src ?? product.images[0].src} alt="" fill sizes="(max-width: 760px) 46vw, 270px" />
        {product.lowStock && <span className="tag">Low stock</span>}
      </span>
      <span className="card__name">{product.name}</span>
      <span className="card__text">{product.short}</span>
      <span className="price">
        {product.packs.length > 1 && "From "}
        <strong>{rs(first.price)}</strong> {first.was && <s>{rs(first.was)}</s>}
      </span>
    </Link>
  );
}
