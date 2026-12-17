import Image from "next/image";
import Link from "next/link";
import { rs, type Product } from "@/lib/catalog";

export function ProductCard({ product, related = false }: { product: Product; related?: boolean }) {
  const [first] = product.packs;
  return (
    <Link href={product.path} className="card">
      <span className="card__media">
        <Image src={product.images[0].src} alt="" fill
          sizes={related
            ? "(max-width: 759px) calc(50vw - 28px), (max-width: 1160px) calc(33.33vw - 32px), 355px"
            : "(max-width: 759px) calc(50vw - 28px), (max-width: 1160px) calc(25vw - 31px), 259px"} />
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
