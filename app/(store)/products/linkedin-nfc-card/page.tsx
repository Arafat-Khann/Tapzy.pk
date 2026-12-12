import { ProductPage, productMetadata } from "@/components/ProductPage";

export const metadata = productMetadata("linkedin");

export default function Page() {
  return <ProductPage id="linkedin" />;
}
