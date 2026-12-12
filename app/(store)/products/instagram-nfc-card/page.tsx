import { ProductPage, productMetadata } from "@/components/ProductPage";

export const metadata = productMetadata("instagram");

export default function Page() {
  return <ProductPage id="instagram" />;
}
