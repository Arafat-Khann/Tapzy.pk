import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { rpc } from "@/lib/orders";

export const metadata: Metadata = {
  title: "Email preferences", referrer: "no-referrer", robots: { index: false, follow: false },
};

async function unsubscribe(form: FormData) {
  "use server";
  const id = String(form.get("token") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect("/unsubscribe/");
  await rpc("unsubscribe_offer", { mail_id: id });
  redirect("/unsubscribe/?done=yes");
}

export default async function UnsubscribePage({ searchParams }: {
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const { token, done } = await searchParams;
  return (
    <main className="wrap received">
      <h1>{done === "yes" ? "You’re unsubscribed" : "Email preferences"}</h1>
      {done === "yes" ? <p>You won’t receive any more coupon offers. Order confirmations will still arrive.</p>
        : typeof token === "string" && /^[0-9a-f-]{36}$/.test(token) ? (
          <form action={unsubscribe}>
            <p>Stop coupon offers from Tapzypk? You’ll still get your order confirmations.</p>
            <input type="hidden" name="token" value={token} />
            <button className="button">Unsubscribe from offers</button>
          </form>
        ) : <p>Open the unsubscribe link in your coupon email.</p>}
      <Link className="link" href="/">Back to the shop</Link>
    </main>
  );
}
