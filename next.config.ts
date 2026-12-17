import type { NextConfig } from "next";

// Old product.html?id=... links that may still be shared or indexed.
const oldProductLinks: Record<string, string> = {
  "google-review-stand": "/google-review-nfc-card/",
  "google-review-duo": "/google-review-nfc-card/2-cards/",
  "google-review-trio": "/google-review-nfc-card/3-cards/",
  "custom-review-stand": "/custom-nfc-cards/",
  "linkedin-card": "/products/linkedin-nfc-card/",
  "instagram-card": "/products/instagram-nfc-card/",
};

const nextConfig: NextConfig = {
  trailingSlash: true,
  poweredByHeader: false,
  images: {
    deviceSizes: [320, 384, 480, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [32, 48, 64, 96, 128, 160, 192, 256],
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "tapzypk\\.me" }],
        destination: "https://www.tapzypk.me/:path*",
        permanent: true,
      },
      ...Object.entries(oldProductLinks).map(([id, destination]) => ({
        source: "/product.html",
        has: [{ type: "query" as const, key: "id", value: id }],
        destination,
        permanent: true,
      })),
      // Previous permanent redirects left the pack ID on the single-card URL.
      ...["google-review-duo", "google-review-trio"].map(id => ({
        source: "/google-review-nfc-card/",
        has: [{ type: "query" as const, key: "id", value: id }],
        destination: oldProductLinks[id],
        permanent: true,
      })),
      { source: "/product.html", destination: "/", permanent: false },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/terms.html", destination: "/terms/", permanent: true },
      { source: "/privacy.html", destination: "/privacy/", permanent: true },
      { source: "/cart.html", destination: "/checkout/", permanent: true },
      { source: "/cart", destination: "/checkout/", permanent: true },
      { source: "/nfc-business-cards", destination: "/#shop", permanent: true },
      { source: "/bulk-orders-and-reseller", destination: "/#bulk", permanent: true },
      // The menu card is not on sale right now, so this one stays temporary.
      { source: "/digital-menu-nfc-card", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=(), camera=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
