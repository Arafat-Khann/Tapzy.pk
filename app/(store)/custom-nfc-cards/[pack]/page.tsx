import { productPackRoute } from "@/components/ProductPackRoute";

export const dynamicParams = false;
const route = productPackRoute("custom");
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
