import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SignInForm } from "@/components/AdminForms";
import { AdminOrders } from "@/components/AdminOrders";
import { AdminIcon } from "@/components/AdminIcon";
import { isAdmin, isAdminConfigured } from "@/lib/admin-auth";
import { DEFAULTS, type Filters } from "@/lib/admin-orders";
import { ORDER_STATUSES } from "@/lib/orders";
import { SITE } from "@/lib/site";
import { loadOrdersAction, signOutAction } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: "Orders", robots: { index: false, follow: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const brand = <Image src="/brand/logo.webp" alt={SITE.name} width={126} height={34} unoptimized />;
  if (!(await isAdmin())) {
    return (
      <main className="admin admin--signin">
        <section>
          {brand}
          <h1>Admin sign in</h1>
          {isAdminConfigured() ? <SignInForm /> : <p>This page is locked. Set ADMIN_PASSWORD (at least 12 characters) in your hosting settings to open it.</p>}
          <Link href="/">Back to store</Link>
        </section>
      </main>
    );
  }

  const { status } = await searchParams;
  const filters: Filters = { ...DEFAULTS, status: ORDER_STATUSES.find(value => value === status) ?? "" };
  const initial = await loadOrdersAction(filters);
  return (
    <div className="admin">
      <header className="admin__bar">
        <div className="wrap">
          {brand}<span>Admin</span>
          <Link href="/admin/coupons/">Coupons</Link>
          <a href="/" target="_blank" rel="noopener noreferrer">View store <AdminIcon name="external" /></a>
          <form action={signOutAction}>
            <button><AdminIcon name="exit" /> Sign out</button>
          </form>
        </div>
      </header>
      <AdminOrders key={filters.status} initial={initial} initialFilters={filters} />
    </div>
  );
}
