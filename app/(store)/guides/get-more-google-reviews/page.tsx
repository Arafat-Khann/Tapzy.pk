import Link from "next/link";
import { GuidePage, guideMetadata } from "@/components/GuidePage";
import { GUIDES } from "@/lib/guides";
import { RESULTS } from "@/lib/results";

export const metadata = guideMetadata("reviews");

export default function Page() {
  return (
    <GuidePage id="reviews">
      <h2>1. Ask every customer in one sentence</h2>
      <p>Many customers don&apos;t think of leaving a review until someone asks. Pick one sentence and have everyone at the counter use it.</p>
      <ul>
        <li lang="ur-Latn">&ldquo;Agar waqt ho to Google par apni raye zaroor dein. Bas phone is card par tap karein.&rdquo;</li>
        <li>&ldquo;If you have a minute, please leave us a Google review. Just tap your phone on this card.&rdquo;</li>
      </ul>
      <p>Ask for their opinion, not for five stars. Google doesn&apos;t allow you to influence the rating or what people write.</p>

      <h2>2. Take away the searching</h2>
      <p>
        Finding your business on Google and then finding the review button takes several steps, and it&apos;s easy to give up. Send them straight to your review page
        with your <Link href={GUIDES.link.path}>Google review link or QR code</Link>, or with an NFC card they tap.
      </p>

      <h2>3. Put it where people already wait</h2>
      <ul>
        <li>Restaurants and cafes: the cash counter, or with the bill</li>
        <li>Salons and clinics: the reception desk</li>
        <li>Shops: beside the card machine</li>
        <li>Home services: show the card or send the link when the job is finished</li>
      </ul>

      <h2>4. Reply to your reviews</h2>
      <p>Google recommends replying, because it shows customers that their feedback matters. For a bad review, stay polite and say what you&apos;ll fix.</p>

      <h2>What Google doesn&apos;t allow</h2>
      <ul>
        <li>Giving money, discounts or free items for a review, or for changing or removing one</li>
        <li>Asking only happy customers, or discouraging bad reviews</li>
        <li>Pressuring people to write a review while they&apos;re in your shop</li>
        <li>Telling staff to collect a set number of reviews</li>
      </ul>
      <p>
        You can read the full rules in{" "}
        <a href="https://support.google.com/contributionpolicy/answer/7400114" target="_blank" rel="noopener noreferrer">
          Google&apos;s policy on prohibited content
        </a>
        .
      </p>

      <h2>What changed for three businesses in Islamabad</h2>
      <p>These are their Google reviews before they used our card and 30 days after.</p>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th scope="col">Business</th>
              <th scope="col">Reviews before</th>
              <th scope="col">Reviews after</th>
              <th scope="col">Rating</th>
            </tr>
          </thead>
          <tbody>
            {RESULTS.map((shop) => (
              <tr key={shop.name}>
                <th scope="row">{shop.name}</th>
                <td>{shop.before}</td>
                <td>{shop.after}</td>
                <td>{shop.from ? `${shop.from} to ${shop.to}` : `${shop.to}, from none`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Your results depend on how many customers you serve and how often you ask.</p>
    </GuidePage>
  );
}
