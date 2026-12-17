import { productPackRoute } from "@/components/ProductPackRoute";

export const dynamicParams = false;
const route = productPackRoute("review");
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
