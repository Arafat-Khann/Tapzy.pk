import { productPackRoute } from "@/components/ProductPackRoute";

const route = productPackRoute("custom");
export const generateMetadata = route.generateMetadata;
export default route.Page;
