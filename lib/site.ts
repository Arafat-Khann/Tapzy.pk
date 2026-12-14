export const SITE = {
  name: "Tapzypk",
  url: "https://www.tapzypk.me",
  description: "Tapzypk sells NFC and QR cards in Pakistan that open a business's Google review page, or a LinkedIn or Instagram profile, with one tap.",
  city: "Islamabad",
  /** Change this when the Instagram username changes, because the old link stops working. */
  instagram: "https://www.instagram.com/tapzy.pk/",
  whatsapp: "923375392443",
  whatsappDisplay: "+92 337 5392443",
};

/** Days after delivery in which a damaged or faulty card is replaced free. */
export const REPLACEMENT_DAYS = 7;

/** Where customers send advance payments. */
export const ADVANCE_PAYMENT = [
  { method: "JazzCash", number: "03375392447", holder: "Arafat Khan" },
  { method: "UBL Bank", number: "0230377702433", holder: "Arafat Khan" },
];

export function whatsappLink(message: string, number = SITE.whatsapp) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
