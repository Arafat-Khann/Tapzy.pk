import Link from "next/link";
import { GuidePage, guideMetadata } from "@/components/GuidePage";
import { GUIDES } from "@/lib/guides";

export const metadata = guideMetadata("link");

export default function Page() {
  return (
    <GuidePage id="link">
      <h2>Find your link and QR code</h2>
      <ol>
        <li>On a computer, sign in to the Google account that manages your business.</li>
        <li>
          Search Google for{" "}
          <a href="https://www.google.com/search?q=my+business" target="_blank" rel="noopener noreferrer">
            my business
          </a>{" "}
          to open your Business Profile.
        </li>
        <li>Select Read reviews, then Get more reviews.</li>
        <li>Copy the link. To save the QR code, right-click it and choose Save image as.</li>
      </ol>
      <p>
        Google makes the QR code on a computer only, not on a phone. These steps come from{" "}
        <a href="https://support.google.com/business/answer/16334724" target="_blank" rel="noopener noreferrer">
          Google&apos;s own help page
        </a>
        .
      </p>

      <h2>Test it before you print it</h2>
      <p>
        Open the link on a phone that belongs to someone outside your business. The page should show your business name and the stars. Check the name
        carefully if you have more than one branch, because each branch has its own link.
      </p>

      <h2>A WhatsApp message you can send</h2>
      <blockquote>
        Thank you for visiting us today. If you have a minute, we&apos;d love to know what you thought. You can leave a Google review here: [your link]
      </blockquote>
      <p>
        Send it to every customer, not only the happy ones. Google doesn&apos;t allow you to pick. See{" "}
        <Link href={GUIDES.reviews.path}>how to get more reviews</Link> for the other rules.
      </p>

      <h2>If you can&apos;t find the option</h2>
      <ul>
        <li>Check that you&apos;re signed in to the account that manages the Business Profile.</li>
        <li>
          If your business isn&apos;t on Google yet, create a free profile at{" "}
          <a href="https://www.google.com/business/" target="_blank" rel="noopener noreferrer">
            google.com/business
          </a>
          . You need a place customers can visit, or you need to travel to them.
        </li>
      </ul>

      <h2>You don&apos;t need the link to order a card</h2>
      <p>If you order a review card from us, your business name is enough. We find the link and set up the card before it ships.</p>
    </GuidePage>
  );
}
