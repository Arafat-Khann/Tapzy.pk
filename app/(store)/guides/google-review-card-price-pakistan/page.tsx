import Link from "next/link";
import { GuidePage, guideMetadata } from "@/components/GuidePage";
import { deliveryFor, getProduct, packPath, rs } from "@/lib/catalog";
import { REPLACEMENT_DAYS, SITE } from "@/lib/site";

export const metadata = guideMetadata("price");

const products = [getProduct("review"), getProduct("custom")];

export default function Page() {
  return (
    <GuidePage id="price">
      <h2>{SITE.name} prices with delivery</h2>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th scope="col">Card</th>
              <th scope="col">Price</th>
              <th scope="col">Delivery</th>
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {products.flatMap((product) =>
              product.packs.map((pack) => {
                const delivery = deliveryFor(pack.price);
                return (
                  <tr key={pack.sku}>
                    <th scope="row">
                      <Link href={packPath(product, pack)}>
                        {pack.label.replace(" ", product.id === "custom" ? " custom " : " standard ")}
                      </Link>
                    </th>
                    <td>{rs(pack.price)}</td>
                    <td>{delivery ? rs(delivery) : "Free"}</td>
                    <td>{rs(pack.price + delivery)}</td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
      <p>
        See the <Link href={products[0].path}>standard card</Link> or the <Link href={products[1].path}>custom design card</Link>.
      </p>

      <h2>Why some cards cost less</h2>
      <p>
        Many cards sold in Pakistan are thin plastic (PVC), the size of a bank card. They cost less, and they suit a wallet or a waiter&apos;s pocket. Ours
        is a 4.9 × 4.9 inch acrylic card, over 3 times the size of a bank card, so customers can see it on the counter and read what to do.
      </p>
      <p>Choose by where you&apos;ll use it: plastic if staff carry it around, acrylic if it stays on the counter.</p>

      <h2>Six things to check before you buy from anyone</h2>
      <ol>
        <li>The size and material. Ask if the page doesn&apos;t say.</li>
        <li>The total with delivery, not only the card price.</li>
        <li>Whether it has a QR code too, for phones without NFC.</li>
        <li>Whether the seller sets up your Google link, or you have to do it.</li>
        <li>Whether there&apos;s a monthly fee or a charge to change the link later.</li>
        <li>What happens if it arrives damaged or doesn&apos;t work.</li>
      </ol>
      <p>
        Our answers: the card has NFC and a QR code, we set up the link before it ships, there&apos;s no monthly fee, and we replace it for free if you tell
        us within {REPLACEMENT_DAYS} days that it arrived damaged or doesn&apos;t work.
      </p>
    </GuidePage>
  );
}
