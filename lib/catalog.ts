/**
 * The only place prices, packs and delivery charges are set.
 * Product pages, checkout, the order API and search data all read from here.
 */
export const DELIVERY_FEE = 300;
/** Orders of this amount or more are delivered free. */
export const FREE_DELIVERY_FROM = 5000;
/** Working days. */
export const DELIVERY_DAYS = { min: 3, max: 5 };
export const DELIVERY_TIME = `${DELIVERY_DAYS.min} to ${DELIVERY_DAYS.max} working days`;
export const MAX_QTY = 20;

export type Pack = {
  sku: string;
  label: string;
  cards: number;
  price: number;
  /** Earlier price, shown struck through. */
  was?: number;
  tag?: string;
};

export type ProductId = "review" | "custom" | "linkedin" | "instagram";
export type SetupKey = "google" | "linkedin" | "instagram";

export type Product = {
  id: ProductId;
  path: string;
  name: string;
  short: string;
  headline: string;
  summary: string;
  packs: Pack[];
  images: { src: string; alt: string }[];
  points: string[];
  specs: [string, string][];
  setup: SetupKey;
  showResults: boolean;
  lowStock?: boolean;
  metaTitle: string;
  metaDescription: string;
};

export const PRODUCTS: Product[] = [
  {
    id: "review",
    path: "/google-review-nfc-card/",
    name: "Google Review Card",
    short: "Customers tap it and your Google review page opens.",
    headline: "More Google reviews, one tap at a time",
    summary:
      "Keep it on your counter. Customers tap with their phone or scan the QR code, and your Google review page opens straight away.",
    packs: [
      { sku: "review-1", label: "1 card", cards: 1, price: 2000, was: 3500 },
      { sku: "review-2", label: "2 cards", cards: 2, price: 3500, was: 6000 },
      { sku: "review-3", label: "3 cards", cards: 3, price: 5000, was: 9000, tag: "Best value" },
    ],
    images: [
      { src: "/images/google-review-card.jpg", alt: "Tapzypk Google review card with an NFC tap area and a QR code" },
      { src: "/images/review-card-real.jpg", alt: "Photo of the finished acrylic Google review card" },
    ],
    points: [
      "4.9 × 4.9 inches, over 3 times the size of a bank card",
      "Set up for your business before it ships",
      "Works with iPhone and Android",
      "No app, no battery, no monthly fee",
    ],
    specs: [
      ["Size", "4.9 × 4.9 inches (12.4 × 12.4 cm), 0.3 cm thick"],
      ["Material", "Acrylic"],
      ["Works by", "NFC tap and printed QR code"],
    ],
    setup: "google",
    showResults: true,
    metaTitle: "Google Review Card in Pakistan, NFC and QR",
    metaDescription:
      "Large 4.9 × 4.9 inch acrylic Google review card with NFC and QR code, set up before it ships. From Rs. 2,000 with Cash on Delivery across Pakistan.",
  },
  {
    id: "custom",
    path: "/custom-nfc-cards/",
    name: "Custom Design Review Card",
    short: "The same review card in your logo and colours.",
    headline: "A Google review card that looks like your brand",
    summary:
      "We design the card around your logo, name and colours. It opens your Google review page with a tap or a scan, just like our standard card.",
    packs: [
      { sku: "custom-1", label: "1 card", cards: 1, price: 2500, was: 4000 },
      { sku: "custom-2", label: "2 cards", cards: 2, price: 4500, was: 7000 },
      { sku: "custom-3", label: "3 cards", cards: 3, price: 6500, was: 10000, tag: "Best value" },
    ],
    images: [{ src: "/images/custom-card.jpg", alt: "Google review card designed in green with a restaurant's own name" }],
    points: [
      "Designed with your logo, name and colours",
      "4.9 × 4.9 inches, over 3 times the size of a bank card",
      "Set up for your business before it ships",
      "Works with iPhone and Android",
    ],
    specs: [
      ["Size", "4.9 × 4.9 inches (12.4 × 12.4 cm), 0.3 cm thick"],
      ["Material", "Acrylic"],
      ["Works by", "NFC tap and printed QR code"],
    ],
    setup: "google",
    showResults: true,
    metaTitle: "Custom Google Review Card With Your Logo",
    metaDescription:
      "Google review card in your own logo and colours, with NFC and QR code. From Rs. 2,500 with Cash on Delivery across Pakistan.",
  },
  {
    id: "linkedin",
    path: "/products/linkedin-nfc-card/",
    name: "LinkedIn Card",
    short: "Open your LinkedIn profile on any phone.",
    headline: "Share your LinkedIn with one tap",
    summary:
      "A wallet-size card for meetings and events. The other person taps or scans it and your LinkedIn profile opens. No typing, no searching.",
    packs: [{ sku: "linkedin-1", label: "1 card", cards: 1, price: 1500, was: 2500 }],
    images: [{ src: "/images/linkedin-card.jpg", alt: "Front and back of the LinkedIn NFC card with QR code" }],
    points: ["Set up with your profile before it ships", "Fits in your wallet", "Works with iPhone and Android"],
    specs: [
      ["Size", "8.56 × 5.4 cm, like a bank card"],
      ["Material", "PVC"],
      ["Works by", "NFC tap and printed QR code"],
    ],
    setup: "linkedin",
    showResults: false,
    lowStock: true,
    metaTitle: "LinkedIn NFC Business Card in Pakistan",
    metaDescription:
      "Share your LinkedIn profile with one tap or scan. Wallet-size NFC card, set up before dispatch. Rs. 1,500 with Cash on Delivery across Pakistan.",
  },
  {
    id: "instagram",
    path: "/products/instagram-nfc-card/",
    name: "Instagram Card",
    short: "Turn people you meet into followers.",
    headline: "Share your Instagram with one tap",
    summary:
      "A wallet-size card for creators, shops and anyone growing a page. People tap or scan it and your Instagram profile opens, ready to follow.",
    packs: [{ sku: "instagram-1", label: "1 card", cards: 1, price: 1500, was: 2500 }],
    images: [{ src: "/images/instagram-card.jpg", alt: "Front and back of the Instagram NFC card with QR code" }],
    points: ["Set up with your profile before it ships", "Fits in your wallet", "Works with iPhone and Android"],
    specs: [
      ["Size", "8.56 × 5.4 cm, like a bank card"],
      ["Material", "PVC"],
      ["Works by", "NFC tap and printed QR code"],
    ],
    setup: "instagram",
    showResults: false,
    lowStock: true,
    metaTitle: "Instagram NFC Card in Pakistan",
    metaDescription:
      "Share your Instagram profile with one tap or scan. Wallet-size NFC card, set up before dispatch. Rs. 1,500 with Cash on Delivery across Pakistan.",
  },
];

export function getProduct(id: ProductId): Product {
  return PRODUCTS.find((product) => product.id === id)!;
}

export const packSlug = (pack: Pack) => `${pack.cards}-cards`;

/** The main product URL is the single card. Larger packs have a stable, shareable address. */
export function packPath(product: Product, pack: Pack) {
  return product.path + (pack.cards === 1 ? "" : packSlug(pack) + "/");
}

export function findSku(sku: string) {
  for (const product of PRODUCTS) {
    const pack = product.packs.find((item) => item.sku === sku);
    if (pack) return { product, pack };
  }
  return null;
}

/** The space is a non-breaking one, so a price never splits over two lines. */
export const rs = (amount: number) => `Rs.\u00a0${amount.toLocaleString("en-US")}`;

export type CartLine = { sku: string; qty: number };
export type OrderItem = { sku: string; name: string; pack: string; qty: number; price: number; total: number };
export type Quote = { items: OrderItem[]; subtotal: number; delivery: number; discount: number; total: number };

export const deliveryFor = (subtotal: number) => (subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE);

/** Prices a cart. The browser uses it for display; the server uses it for the real charge. */
export function quote(lines: CartLine[], applyCoupon = false): Quote {
  const items = lines.flatMap(({ sku, qty }): OrderItem[] => {
    const match = findSku(sku);
    if (!match) return [];
    const { product, pack } = match;
    return [{ sku, name: product.name, pack: pack.label, qty, price: pack.price, total: pack.price * qty }];
  });
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const delivery = deliveryFor(subtotal);
  const discount = applyCoupon ? Math.round(subtotal * 15 / 100) : 0;
  return { items, subtotal, delivery, discount, total: subtotal - discount + delivery };
}
