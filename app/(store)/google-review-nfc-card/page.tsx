import { ProductPage, productMetadata } from "@/components/ProductPage";

export const metadata = productMetadata("review");

export default function Page() {
  return <ProductPage id="review" />;
}
