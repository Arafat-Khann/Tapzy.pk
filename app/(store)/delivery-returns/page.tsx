import type { Metadata } from "next";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, rs } from "@/lib/catalog";
import { REPLACEMENT_DAYS, SITE, whatsappLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Delivery and returns",
  description: `Delivery charges, payment options and ${REPLACEMENT_DAYS}-day free replacement if your Tapzypk card arrives damaged or doesn't work.`,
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
      <h2>{REPLACEMENT_DAYS}-day free replacement</h2>
      <p>
        If your card arrives damaged or doesn&apos;t work, we&apos;ll replace it for free. Within {REPLACEMENT_DAYS} days of receiving your
        order, send us your order number and a photo or video of the problem on WhatsApp at{" "}
        <a href={whatsappLink(`Assalam o Alaikum ${SITE.name}, there is a problem with my order.`)} target="_blank" rel="noopener noreferrer">
          {SITE.whatsappDisplay}
        </a>
        .
      </p>
    </article>
  );
}
