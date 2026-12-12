import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/lib/catalog";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", ...PRODUCTS.map((product) => product.path), "/delivery-returns/"].map((path) => ({ url: SITE.url + path }));
}
