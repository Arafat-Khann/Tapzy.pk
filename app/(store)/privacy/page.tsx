import type { Metadata } from "next";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", robots: { index: false }, alternates: { canonical: "/privacy/" } };

export default function PrivacyPage() {
  return (
    <article className="wrap prose">
      <h1>Privacy policy</h1>
      <p>Last updated 17 December 2026</p>
      <h2>What we collect</h2>
      <p>
        When you place an order we save your name, email address, mobile number, city, address, what you ordered, how you want to pay, and any link, username or note you
        add. Your cart is kept in your own browser until you order.
      </p>
      <h2>How we use it</h2>
      <p>We use these details to make, set up and deliver your order, to contact you about it, and to help you afterwards.</p>
      <h2>Order emails and coupons</h2>
      <p>We require your email address to send your order confirmation. After checkout, you can ask for a one-time offer on the confirmation page. We record your request for that order and email you a coupon once the order qualifies. We check your original email and mobile number and send a verification code when you use it.</p>
      <p>Use the unsubscribe link in any offer to stop future offers. We keep your email on an opt-out list to respect that choice. You’ll still receive order confirmations and verification codes you request.</p>
      <h2>Who else handles it</h2>
      <p>
        Our website host, orders database and email service process your details for us. The delivery company receives what it needs to reach you. If you
        message us on WhatsApp, WhatsApp&apos;s own privacy policy applies.
      </p>
      <h2>Advertising</h2>
      <p>
        We advertise on Facebook and Instagram. The Meta Pixel may use cookies to record which pages you visit and whether you order, so that we can see which
        ads work. When you order, we may also send Meta the order value with your name, mobile number and city in scrambled (hashed) form, along with your IP
        address and browser type. You can limit this in your Facebook or Instagram ad settings.
      </p>
      <h2>Your choices</h2>
      <p>To see, correct or delete the details we hold about you, message us on WhatsApp at {SITE.whatsappDisplay}.</p>
    </article>
  );
}
