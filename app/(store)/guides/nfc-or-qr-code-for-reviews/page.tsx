import Link from "next/link";
import { GuidePage, guideMetadata } from "@/components/GuidePage";
import { GUIDES } from "@/lib/guides";

export const metadata = guideMetadata("nfcOrQr");

const ROWS = [
  ["What the customer does", "Holds the phone to the card", "Opens the camera and points it at the code"],
  ["Phones it works on", "Phones with NFC", "Any phone with a camera and internet"],
  ["Needs an app", "No", "No"],
  ["Works from a distance", "No, it must almost touch", "Yes, useful on a wall or a bill"],
  ["Cost", "You need an NFC card or tag", "Free to make, you only print it"],
];

export default function Page() {
  return (
    <GuidePage id="nfcOrQr">
      <h2>NFC and QR side by side</h2>
      <div className="table">
        <table>
          <thead>
            <tr>
              <td />
              <th scope="col">NFC tap</th>
              <th scope="col">QR code</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, nfc, qr]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{nfc}</td>
                <td>{qr}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Which phones can tap</h2>
      <ul>
        <li>iPhone XS, XR and newer read an NFC card without an app. The screen must be on.</li>
        <li>Android phones can tap if they have NFC and it&apos;s switched on. Many lower-priced models don&apos;t have it, so check the phone.</li>
      </ul>

      <h2>How to check an Android phone for NFC</h2>
      <ol>
        <li>Open Settings.</li>
        <li>Search for NFC.</li>
        <li>If it appears, switch it on. If nothing appears, the phone doesn&apos;t have NFC and can use the QR code.</li>
      </ol>

      <h2>If a tap doesn&apos;t work</h2>
      <ul>
        <li>Move the phone slowly over the card. On an iPhone the reader is near the top edge, and on most Android phones it&apos;s on the back.</li>
        <li>Unlock the phone and close the camera.</li>
        <li>Take off a metal or very thick case.</li>
        <li>Scan the QR code instead. It opens the same page.</li>
      </ul>

      <h2>If you only want a QR code</h2>
      <p>
        Google makes one for free. Our guide shows <Link href={GUIDES.link.path}>where to find your review link and QR code</Link>.
      </p>
    </GuidePage>
  );
}
