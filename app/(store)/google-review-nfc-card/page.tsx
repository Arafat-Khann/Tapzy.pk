import { productPackRoute } from "@/components/ProductPackRoute";

const route = productPackRoute("review");
export const generateMetadata = route.generateMetadata;
export default route.Page;
