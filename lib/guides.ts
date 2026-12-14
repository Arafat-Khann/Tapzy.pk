import { DELIVERY_FEE, FREE_DELIVERY_FROM, getProduct, rs } from "./catalog";
import { SITE } from "./site";

const [oneCard] = getProduct("review").packs;

export type Guide = {
  path: string;
  /** The page heading, worded as people ask it. */
  title: string;
  metaTitle: string;
  description: string;
  /** The short answer, shown first on the page. */
  answer: string;
  published: string;
  /** Change this only when the guide itself changes. */
  updated: string;
};

export const GUIDES = {
  reviews: {
    path: "/guides/get-more-google-reviews/",
    title: "How do I get more Google reviews for my business?",
    metaTitle: "How to Get More Google Reviews in Pakistan",
    description: "Simple ways for shops, restaurants and salons in Pakistan to get more Google reviews, with words your staff can use and what Google doesn't allow.",
    answer:
      "Ask every customer in person, and give them a way to open your review page without searching for you: a link, a QR code or a card they tap. Reply to the reviews you get, and never offer anything in return, because Google doesn't allow it.",
    published: "2026-12-15",
    updated: "2026-12-15",
  },
  link: {
    path: "/guides/google-review-link/",
    title: "How do I find my Google review link and QR code?",
    metaTitle: "How to Find Your Google Review Link and QR Code",
    description: "Where to find your Google review link and free QR code in your Business Profile, how to test them, and a WhatsApp message you can copy and send.",
    answer:
      "On a computer, open your Google Business Profile, select Read reviews, then Get more reviews. Google shows a link you can copy and a QR code you can save. Both open the page where customers write a review.",
    published: "2026-12-15",
    updated: "2026-12-15",
  },
  price: {
    path: "/guides/google-review-card-price-pakistan/",
    title: "How much does a Google review card cost in Pakistan?",
    metaTitle: "Google Review Card Price in Pakistan",
    description: "Google review card prices with delivery included, why some cards cost less than others, and six things to check before you buy from any seller.",
    answer: `At ${SITE.name}, an acrylic Google review card costs ${rs(oneCard.price)}, or ${rs(oneCard.price + DELIVERY_FEE)} with delivery anywhere in Pakistan. A card in your own logo and colours costs ${rs(getProduct("custom").packs[0].price)}. Delivery is free on orders of ${rs(FREE_DELIVERY_FROM)} or more.`,
    published: "2026-12-15",
    updated: "2026-12-15",
  },
  nfcOrQr: {
    path: "/guides/nfc-or-qr-code-for-reviews/",
    title: "Is NFC or a QR code better for Google reviews?",
    metaTitle: "NFC or QR Code for Google Reviews?",
    description: "How NFC and QR codes compare for collecting Google reviews, which iPhone and Android phones can tap, and how to check whether a phone has NFC.",
    answer:
      "Use both. A tap is quicker on phones that have NFC, and a QR code works on any phone with a camera. With both on one card, no customer is left out.",
    published: "2026-12-15",
    updated: "2026-12-15",
  },
} satisfies Record<string, Guide>;

export type GuideId = keyof typeof GUIDES;
export const GUIDE_IDS = Object.keys(GUIDES) as GuideId[];
