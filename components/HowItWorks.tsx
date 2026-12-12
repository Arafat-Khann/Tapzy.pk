import type { SetupKey } from "@/lib/catalog";

const COPY: Record<SetupKey, { title: string; steps: [string, string][] }> = {
  google: {
    title: "We set it up. You put it on the counter.",
    steps: [
      ["Order your card", "Fill in one short form. Your business name is enough, we can find your Google review link."],
      ["We set it up and send it", "Your link goes on the NFC chip and the QR code before the card ships."],
      ["Customers tap or scan", "Your Google review page opens on their phone while they're still at your counter."],
    ],
  },
  linkedin: {
    title: "It arrives ready to use.",
    steps: [
      ["Order your card", "Fill in one short form and add your LinkedIn profile link, or send it later on WhatsApp."],
      ["We set it up and send it", "Your profile goes on the NFC chip and the QR code before the card ships."],
      ["Tap to connect", "Hold it near someone's phone, or let them scan it, and your profile opens."],
    ],
  },
  instagram: {
    title: "It arrives ready to use.",
    steps: [
      ["Order your card", "Fill in one short form and add your Instagram username, or send it later on WhatsApp."],
      ["We set it up and send it", "Your profile goes on the NFC chip and the QR code before the card ships."],
      ["Tap to follow", "Hold it near someone's phone, or let them scan it, and your profile opens."],
    ],
  },
};

export function HowItWorks({ setup }: { setup: SetupKey }) {
  const { title, steps } = COPY[setup];
  return (
    <section className="section wrap" aria-labelledby="how-title">
      <h2 id="how-title">{title}</h2>
      <ol className="steps">
        {steps.map(([heading, body]) => (
          <li key={heading}>
            <h3>{heading}</h3>
            <p>{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
