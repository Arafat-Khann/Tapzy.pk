// Run against a built, loopback-only preview. Never follow redirects out of the preview.
import assert from "node:assert/strict";
import "./ts-loader.mjs";

const { PRODUCTS, deliveryFor, packPath, rs } = await import("../lib/catalog.ts");
const { SITE } = await import("../lib/site.ts");

const port = process.argv[2] ?? process.env.PREVIEW_PORT ?? "3001";
assert.match(port, /^\d{1,5}$/);
const base = "http://127.0.0.1:" + port;
async function get(path, status = 200) {
  const url = new URL(path, base);
  assert.equal(url.origin, base);
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, status, path + " returned " + response.status);
  return response;
}
const html = async (path, status) => (await get(path, status)).text();
const matches = (source, pattern) => Array.from(source.matchAll(pattern), match => match[1]);
const meta = (page, name) => page.match(new RegExp('<meta (?:property|name)="' + name + '" content="([^"]*)"'))?.[1];
const robots = await html("/robots.txt");
assert.ok(robots.includes("Sitemap: " + SITE.url + "/sitemap.xml"));
const sitemap = await html("/sitemap.xml");
const paths = matches(sitemap, /<loc>([^<]+)<\/loc>/g).map(link => {
  assert.equal(new URL(link).origin, SITE.url);
  return new URL(link).pathname;
});
assert.equal(paths.length, new Set(paths).size);
const guidePath = "/guides/google-review-card-price-pakistan/";
const titles = new Set();
const pages = new Map();
const images = new Set();
const links = new Set();

async function checkPage(path, canonical = path) {
  const page = await html(path);
  const title = page.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title && !titles.has(title), "Missing or repeated title on " + path);
  titles.add(title);
  assert.ok(meta(page, "description"), path);
  assert.ok(!meta(page, "robots")?.includes("noindex"), path);
  assert.equal(matches(page, /<h1(\s|>)/g).length, 1, path);
  assert.deepEqual(matches(page, /<link rel="canonical" href="([^"]+)"/g), [SITE.url + canonical], path);
  assert.equal(meta(page, "og:url"), SITE.url + path);
  assert.equal(meta(page, "og:title"), meta(page, "twitter:title"));
  const image = meta(page, "og:image");
  assert.ok(image?.startsWith(SITE.url + "/"), path);
  assert.equal(image, meta(page, "twitter:image"));
  images.add(new URL(image).pathname);
  for (const href of matches(page, /<a\b[^>]*\shref="(\/[^"]*)"/g)) {
    links.add(href);
  }
  pages.set(path, page);
}
for (const path of paths) await checkPage(path);
const guide = pages.get(guidePath);
assert.ok(guide);
let offers = 0;
for (const product of PRODUCTS) {
  assert.ok(paths.includes(product.path), product.path);
  const main = pages.get(product.path);
  const enquiry = main.match(/<section class="buy__enquiry">.*?href="([^"]+)"/)?.[1];
  if (product.setup === "google") {
    const link = new URL(enquiry);
    assert.equal(link.origin + link.pathname, "https://wa.me/923375392443");
    const type = product.id === "custom" ? "Custom" : "Standard";
    assert.ok(link.searchParams.get("text").includes(type + " Google Review Card"));
  } else {
    assert.equal(enquiry, undefined);
  }
  for (const image of product.images) {
    assert.ok(sitemap.includes("<image:loc>" + SITE.url + image.src + "</image:loc>"));
    images.add(image.src);
  }
  for (const pack of product.packs) {
    const path = packPath(product, pack);
    if (pack.cards > 3) assert.equal(new URL(path, base).pathname, product.path);
    if (path !== product.path) {
      assert.ok(!paths.includes(path), "Duplicate sitemap entry for " + path);
      await checkPage(path, product.path);
    }
    const page = pages.get(path);
    if (product.packs.length > 1) {
      assert.ok(guide.includes('href="' + path + '"'), "Missing guide link " + path);
      const selected = matches(page, /<input ([^>]+)>/g).filter(tag => tag.includes('checked='));
      assert.ok(selected.length === 1 && selected[0].includes('value="' + pack.sku + '"'), path);
      const row = matches(page, /<label class="pack">(.*?)<\/label>/g)
        .find(label => label.includes('value="' + pack.sku + '"')).replaceAll("<!-- -->", "");
      assert.ok(row.includes(rs(pack.price)) && row.includes(rs(pack.price / pack.cards) + " each"), path);
      assert.equal(row.includes("Free delivery"), deliveryFor(pack.price) === 0, path);
      assert.equal(row.includes("Best Value"), pack.cards === 10, path);
      const saving = product.packs[0].price * pack.cards - pack.price;
      assert.equal(row.match(/Save ([^<]+)/)?.[1], saving ? rs(saving) : undefined, path);
    }
    const schemas = matches(page, /<script type="application\/ld\+json">([^<]+)<\/script>/g).map(data => JSON.parse(data));
    assert.ok(schemas.some(data => data["@type"] === "BreadcrumbList"), path);
    const productData = schemas.find(data => data["@type"] === "Product");
    assert.equal(productData.offers.length, product.packs.length);
    const offer = productData.offers.find(item => item.sku === pack.sku);
    assert.equal(offer.url, SITE.url + path);
    assert.equal(offer.price, pack.price);
    assert.equal(offer.priceCurrency, "PKR");
    assert.equal(offer.shippingDetails.shippingRate.value, deliveryFor(pack.price));
    offers++;
  }
}
for (const src of images) {
  const response = await get(src);
  assert.match(response.headers.get("content-type"), /^image\//);
  await response.body.cancel();
}
for (const path of ["/admin/", "/checkout/", "/order-received/", "/privacy/", "/terms/"]) {
  assert.ok(!paths.includes(path));
  const page = await html(path);
  assert.match(meta(page, "robots"), /noindex/);
  pages.set(path, page);
}
for (const href of links) {
  const { pathname, hash } = new URL(href, base);
  assert.ok(pages.has(pathname), "Unverified internal destination " + href);
  if (hash) assert.ok(pages.get(pathname).includes('id="' + hash.slice(1) + '"'), href);
}
for (const [key, count] of [["duo", 2], ["trio", 3]]) {
  for (const old of ["/product.html", "/google-review-nfc-card/"]) {
    const redirect = await get(old + "?id=google-review-" + key, 308);
    const target = new URL(redirect.headers.get("location"), base);
    assert.equal(target.origin, base);
    assert.equal(target.pathname, "/google-review-nfc-card/" + count + "-cards/");
  }
}
for (const invalid of ["/google-review-nfc-card/99-cards/", "/missing-local-test/"]) {
  assert.match(meta(await html(invalid, 404), "robots"), /noindex/);
}
console.log(`Verified ${paths.length} sitemap pages, ${offers} offers, ${images.size} images and ${links.size} internal destinations. Redirects, indexing exclusions and 404s passed.`);
