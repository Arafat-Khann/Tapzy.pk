import type { Metadata } from "next";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, rs } from "@/lib/catalog";
import { SITE, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Delivery and returns",
  description: "Delivery charges, payment options and what to do if something is wrong with your Tapzypk order.",
  alternates: { canonical: "/delivery-returns/" },
};

export default function DeliveryReturnsPage() {
  return (
    <article className="wrap prose">
      <h1>Delivery and returns</h1>
      <h2>Delivery</h2>
      <p>
        We deliver across Pakistan for a flat {rs(DELIVERY_FEE)}. Orders of {rs(FREE_DELIVERY_FROM)} or more are delivered free. The charge is always shown
        before you place your order.
      </p>
      <p>Each card is set up for you before it ships, so we may contact you for your Google, LinkedIn or Instagram details first.</p>
      <h2>Payment</h2>
      <p>Pay cash when your order arrives, or send an advance payment by JazzCash or UBL bank transfer.</p>
      <h2>If something is wrong</h2>
      <p>
        If your card arrives damaged, doesn&apos;t work or isn&apos;t what you ordered, send us your order number and a photo on WhatsApp at{" "}
        <a href={whatsappLink(`Assalam o Alaikum ${SITE.name}, there is a problem with my order.`)} target="_blank" rel="noopener noreferrer">
          {SITE.whatsappDisplay}
        </a>
        .
      </p>
    </article>
  );
}
