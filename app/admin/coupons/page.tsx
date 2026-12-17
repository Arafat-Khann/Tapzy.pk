import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-auth";
import { rpc } from "@/lib/orders";
import { deliverCustomerMail } from "@/lib/customer-mail";
import { localMail, previewInbox, type Mail } from "@/lib/mail";
import "../admin.css";
import "./coupons.css";

export const metadata: Metadata = { title: "Coupons", robots: { index: false, follow: false } };

type Report = {
  issued: number; redeemed: number; expired: number; total: number;
  rows: { order_number: string; email: string; ending: string; status: string;
    sent_at: string | null; expires_at: string | null; used_on: string | null }[];
};
const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" });
const when = (value: string | null) => value ? date.format(new Date(value)) : "—";

async function runPreview() {
  "use server";
  if (!localMail() || !(await isAdmin())) redirect("/admin/");
  await deliverCustomerMail(null, 20);
  revalidatePath("/admin/coupons/");
}

export default async function Coupons({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!await isAdmin()) redirect("/admin/");
  const page = Math.max(1, Math.min(100000, Number.parseInt((await searchParams).page ?? "1", 10) || 1));
  const report = await rpc<Report>("coupon_report", { requested_page: page }).catch(() => null);
  const inbox: Mail[] | null = localMail() ? await (await previewInbox()).json() : null;

  return (
    <div className="admin">
      <main className="wrap rewards">
        <Link href="/admin/">← Orders</Link>
        <div className="admin__title">
          <h1>Coupons</h1>
          <a href="/admin/coupons/">Refresh</a>
        </div>
        <p>15% off all cards · Single use · 72 hours from sending</p>
        {!report ? <p role="alert">Couldn’t load coupons. Check the customer email migration.</p> : (
          <>
            <div className="reward-counts">
              {[["Issued", report.issued], ["Redeemed", report.redeemed], ["Expired", report.expired]].map(([label, n]) => (
                <div key={label}>{label}<strong>{n}</strong></div>
              ))}
            </div>
            <section className="admin__panel">
              <div className="reward-table">
                <table>
                  <thead><tr><th>Original order</th><th>Customer</th><th>Code ending</th><th>Status</th><th>Sent (PKT)</th><th>Expires (PKT)</th><th>Used on</th></tr></thead>
                  <tbody>
                    {report.rows.map(row => (
                      <tr key={row.order_number}>
                        <th>{row.order_number}</th><td>{row.email}</td><td>•••• {row.ending}</td>
                        <td><span data-state={row.status}>{row.status}</span></td>
                        <td>{when(row.sent_at)}</td><td>{when(row.expires_at)}</td><td>{row.used_on ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!report.rows.length && <div className="admin__empty">No coupons here yet.</div>}
              <div className="admin__pages">
                <span>Page {page} · {report.total} offers</span>
                {page > 1 && <Link href={`?page=${page-1}`}>Previous</Link>}
                {report.total > page*20 && <Link href={`?page=${page+1}`}>Next</Link>}
              </div>
            </section>
          </>
        )}
        <p>Only opted-in orders qualify. The first scheduled run after 10 days checks for delivered and paid status.</p>
        {inbox && (
          <section className="admin__panel preview-mail">
            <h2>Local test inbox</h2>
            <p>No real emails are sent. Try the sample coupon with <strong>demo@example.test</strong> and <strong>03000000004</strong>.</p>
            <form action={runPreview}><button className="button button--small">Process due emails &amp; refresh</button></form>
            {inbox.map((mail, index) => (
              <details key={index + mail.subject}>
                <summary>{mail.subject}<span>{mail.to}</span></summary>
                {mail.html ? <iframe title={mail.subject} sandbox="" srcDoc={mail.html} /> : <pre>{mail.text}</pre>}
              </details>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
