import type { Metadata } from "next";
import Link from "next/link";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, rs } from "@/lib/catalog";
import { REPLACEMENT_DAYS, SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of service", robots: { index: false }, alternates: { canonical: "/terms/" } };

export default function TermsPage() {
  return (
    <article className="wrap prose">
      <h1>Terms of service</h1>
      <p>Last updated: 12 December 2026</p>
      <h2>Orders</h2>
      <p>
        By placing an order on this website you agree to these terms. When you press &ldquo;Place order&rdquo; we save your order and show you an order
        number. We then contact you to confirm it.
      </p>
      <h2>Prices and delivery</h2>
      <p>
        Prices are in Pakistani rupees. Delivery is {rs(DELIVERY_FEE)}, or free for orders of {rs(FREE_DELIVERY_FROM)} or more. You see the full total before
        you order. Read more on our <Link href="/delivery-returns/">delivery and returns</Link> page.
      </p>
      <h2>Payment</h2>
      <p>You can pay cash on delivery or in advance. We check advance payments before we process the order.</p>
      <h2>Replacement</h2>
      <p>If your card arrives damaged or doesn&apos;t work, tell us within {REPLACEMENT_DAYS} days of receiving your order and we replace it for free.</p>
      <h2>Your details</h2>
      <p>
        We set up your card with the business name, profile or link you give us, so please check that it&apos;s correct. Only order cards for a business or
        profile that you own or are allowed to represent.
      </p>
      <h2>Reviews</h2>
      <p>
        Our review card opens your Google review page. What customers write is up to them, and we don&apos;t promise a number of reviews or a rating. Please
        follow Google&apos;s review policies when you use it.
      </p>
      <h2>Other companies</h2>
      <p>Google, LinkedIn and Instagram are trademarks of their owners. {SITE.name} is independent and is not affiliated with them.</p>
      <h2>Contact</h2>
      <p>Questions? Message us on WhatsApp at {SITE.whatsappDisplay}.</p>
    </article>
  );
}
