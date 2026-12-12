import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { OrderStatusForm, SignInForm } from "@/components/AdminForms";
import { isAdmin, isAdminConfigured } from "@/lib/admin-auth";
import { rs } from "@/lib/catalog";
import { listOrders, ORDER_STATUSES, type Order, type OrderStatus } from "@/lib/orders";
import { SITE, whatsappLink } from "@/lib/site";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "Orders", robots: { index: false, follow: false } };

const FILTERS: [string, OrderStatus | undefined][] = [
  ["All", undefined],
  ["New", "pending"],
  ["Confirmed", "confirmed"],
  ["Being made", "processing"],
  ["Shipped", "shipped"],
  ["Delivered", "completed"],
  ["Cancelled", "cancelled"],
];

const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!(await isAdmin())) {
    return (
      <main className="wrap admin admin--signin">
        <Image src="/brand/logo.webp" alt={SITE.name} width={142} height={38} unoptimized />
        <h1>Orders</h1>
        {isAdminConfigured() ? <SignInForm /> : <p>This page is locked. Set ADMIN_PASSWORD (at least 12 characters) in your hosting settings to open it.</p>}
      </main>
    );
  }

  const { status } = await searchParams;
  const active = ORDER_STATUSES.find((item) => item === status);
  let orders: Order[] | null = null;
  try {
    orders = await listOrders(active);
  } catch (error) {
    console.error("Orders could not be loaded", error);
  }

  return (
    <main className="wrap admin">
      <div className="admin__top">
        <h1>Orders</h1>
        <form action={signOutAction}>
          <button className="link">Sign out</button>
        </form>
      </div>
      <nav className="admin__filters" aria-label="Filter orders">
        {FILTERS.map(([label, value]) => (
          <Link key={label} href={value ? `/admin/?status=${value}` : "/admin/"} aria-current={value === active ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      {!orders && <p className="failure">The orders database isn&apos;t responding. Open Supabase and check that your project is running, then refresh this page.</p>}
      {orders?.length === 0 && <p>No orders here yet.</p>}
      <ul className="admin__list">
        {orders?.map((order) => (
          <li key={order.id}>
            <div className="admin__head">
              <h2>{order.order_number}</h2>
              <time dateTime={order.created_at}>{when.format(new Date(order.created_at))}</time>
              <strong>{rs(order.total_amount)}</strong>
            </div>
            <div className="admin__body">
              <ul>
                {order.items?.map((item) => (
                  <li key={item.sku}>
                    {item.qty} × {item.name} ({item.pack})
                  </li>
                )) ?? <li>{order.package?.replace(/_/g, " ")}</li>}
                <li>{order.payment_method === "cod" ? "Cash on Delivery" : "Advance payment"}</li>
              </ul>
              <p>
                <strong>{order.customer_name}</strong>
                {order.business_name && `, ${order.business_name}`}
                <br />
                {order.complete_address}, {order.city}
                <br />
                <a
                  className="link"
                  href={whatsappLink(
                    `Assalam o Alaikum ${order.customer_name}, this is ${SITE.name} about your order ${order.order_number}.`,
                    order.phone.replace(/\D/g, "").replace(/^(0092|92|0)?/, "92"),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp {order.phone}
                </a>
              </p>
              {(order.setup || order.google_review_url || order.customer_notes) && (
                <ul>
                  {order.setup ? (
                    Object.entries(order.setup).map(([name, value]) => (
                      <li key={name}>
                        <span className="admin__key">{name}</span> {value}
                      </li>
                    ))
                  ) : (
                    <li>{order.google_review_url}</li>
                  )}
                  {order.customer_notes && (
                    <li>
                      <span className="admin__key">Note</span> {order.customer_notes}
                    </li>
                  )}
                </ul>
              )}
            </div>
            <OrderStatusForm id={order.id} order={order.order_status} payment={order.payment_status} />
          </li>
        ))}
      </ul>
    </main>
  );
}
