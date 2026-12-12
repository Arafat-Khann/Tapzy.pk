import { ProductPage, productMetadata } from "@/components/ProductPage";

export const metadata = productMetadata("custom");

export default function Page() {
  return <ProductPage id="custom" />;
}
