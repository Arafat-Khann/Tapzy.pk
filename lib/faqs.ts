import { DELIVERY_FEE, DELIVERY_TIME, deliveryFor, FREE_DELIVERY_FROM, getProduct, rs, type Product, type ProductId } from "./catalog";
import { REPLACEMENT_DAYS, SITE } from "./site";

export type FaqItem = { q: string; a: string };

const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`);
const packPrices = (product: Product) => list(product.packs.map((pack) => `${pack.label} for ${rs(pack.price)}`));
const deliveryRule = `Delivery is ${rs(DELIVERY_FEE)} anywhere in Pakistan, or free on orders of ${rs(FREE_DELIVERY_FROM)} or more.`;

const PAYMENT: FaqItem = {
  q: "Can I pay cash on delivery?",
  a: "Yes, anywhere in Pakistan. You can also send an advance payment by JazzCash or UBL bank transfer.",
};
const PHONES: FaqItem = {
  q: "Which phones does it work with?",
  a: "iPhone XS, XR and newer, and Android phones with NFC switched on, open the page with a tap. On any other phone, scan the printed QR code with the camera. It opens the same page.",
};
const DELIVERY: FaqItem = {
  q: "How long does delivery take?",
  a: `Delivery takes ${DELIVERY_TIME}, anywhere in Pakistan. We ship from ${SITE.city}.`,
};
const MONTHLY_FEE: FaqItem = { q: "Is there a monthly fee?", a: "No. You pay once for the card. There's no app, subscription or battery." };
const CHANGE_LINK = (what: string): FaqItem => ({
  q: `Can I change the ${what} later?`,
  a: "The NFC chip can be reprogrammed. Message us on WhatsApp and we'll help you do it.",
});
const REPLACEMENT: FaqItem = {
  q: "What if my card arrives damaged or doesn't work?",
  a: `We replace it for free. Message us on WhatsApp within ${REPLACEMENT_DAYS} days of receiving your order, with your order number and a photo or video of the problem.`,
};
const GOOGLE_RULES: FaqItem = {
  q: "Does Google allow review cards?",
  a: "Google lets you ask customers for reviews and share a review link or QR code. You can't offer anything in return, ask only happy customers, or pressure people to write one.",
};

/** The home page answers questions about the shop as a whole. */
export const STORE_FAQS: FaqItem[] = [
  {
    q: "What is a Google review card?",
    a: "It's a card for your counter with an NFC chip and a printed QR code. Ours is acrylic and measures 4.9 × 4.9 inches. When a customer taps it with their phone or scans the code, your Google review page opens, so they can leave a review without searching for your business.",
  },
  {
    q: "How much does a Google review card cost in Pakistan?",
    a: `At ${SITE.name} you can buy ${packPrices(getProduct("review"))}. A card in your own logo and colours starts at ${rs(getProduct("custom").packs[0].price)}. ${deliveryRule}`,
  },
  {
    q: "Will it get me more reviews?",
    a: "It makes leaving a review quicker, because nobody has to search for you. How many you get depends on how many customers you serve and how often you ask.",
  },
  GOOGLE_RULES,
  PHONES,
  DELIVERY,
  PAYMENT,
];

const reviewFaqs = (id: "review" | "custom"): FaqItem[] => [
  {
    q: "How much is it with delivery?",
    a: `You can buy ${packPrices(getProduct(id))}. ${deliveryRule} So one card comes to ${rs(getProduct(id).packs[0].price + deliveryFor(getProduct(id).packs[0].price))} in total.`,
  },
  DELIVERY,
  {
    q: "Where do I get my Google review link?",
    a: "You don't need it to order. Send us your business name on WhatsApp and we'll find the link and set up your card before it ships.",
  },
  PHONES,
  GOOGLE_RULES,
  MONTHLY_FEE,
  CHANGE_LINK("link"),
  PAYMENT,
  REPLACEMENT,
];

const profileFaqs = (id: "linkedin" | "instagram", network: string): FaqItem[] => {
  const { price } = getProduct(id).packs[0];
  return [
    { q: "How much is it with delivery?", a: `The card is ${rs(price)}. ${deliveryRule} So one card comes to ${rs(price + deliveryFor(price))} in total.` },
    DELIVERY,
    { q: "Does the other person need an app?", a: `No. They tap the card with their phone or scan the QR code, and your ${network} profile opens.` },
    PHONES,
    MONTHLY_FEE,
    CHANGE_LINK("profile"),
    PAYMENT,
    REPLACEMENT,
  ];
};

export const PRODUCT_FAQS: Record<ProductId, FaqItem[]> = {
  review: reviewFaqs("review"),
  custom: [
    { q: "How do I send my logo?", a: "Place your order first, then send your logo and colours to us on WhatsApp with your order number." },
    ...reviewFaqs("custom"),
  ],
  linkedin: profileFaqs("linkedin", "LinkedIn"),
  instagram: profileFaqs("instagram", "Instagram"),
};
