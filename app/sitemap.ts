import type { MetadataRoute } from "next";
import { PRODUCTS } from "@/lib/catalog";
import { GUIDE_IDS, GUIDES } from "@/lib/guides";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE.url}/` },
    ...PRODUCTS.map((product) => ({ url: SITE.url + product.path, images: product.images.map((image) => SITE.url + image.src) })),
    { url: `${SITE.url}/guides/` },
    ...GUIDE_IDS.map((id) => ({ url: SITE.url + GUIDES[id].path, lastModified: GUIDES[id].updated })),
    { url: `${SITE.url}/about/` },
    { url: `${SITE.url}/delivery-returns/` },
  ];
}
