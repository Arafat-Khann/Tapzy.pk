"use server";

import type { Filters } from "@/lib/admin-orders";
import { headers } from "next/headers";
import { allowRequest } from "@/lib/request-limit";
import { redirect } from "next/navigation";
import { isAdmin, signIn, signOut } from "@/lib/admin-auth";
import { listOrders, ORDER_STATUSES, PAYMENT_STATUSES, updateOrder } from "@/lib/orders";

export async function loadOrdersAction(filters: Filters) {
  if (!(await isAdmin())) redirect("/admin/");
  try {
    return await listOrders(filters);
  } catch {
    console.error("Order list unavailable");
    return null;
  }
}

export async function signInAction(_: string | null, form: FormData) {
  if (!(await allowRequest("login", await headers()))) return "Too many sign-in attempts. Try again in 10 minutes.";
  if (!(await signIn(String(form.get("password") ?? "")))) return "That password is not right.";
  redirect("/admin/");
}

export async function signOutAction() {
  await signOut();
  redirect("/admin/");
}

export async function updateOrderAction(form: FormData) {
  if (!(await isAdmin())) redirect("/admin/");
  const order_status = ORDER_STATUSES.find((status) => status === form.get("order_status"));
  const payment_status = PAYMENT_STATUSES.find((status) => status === form.get("payment_status"));
  if (!order_status || !payment_status) return "Choose a status first.";
  const updatedAt = form.get("updated_at");
  if (typeof updatedAt !== "string" || !updatedAt) return "Refresh the page before saving.";
  try {
    const saved = await updateOrder(String(form.get("id")), updatedAt, { order_status, payment_status });
    if (!saved) {
      return "Not saved. This order changed elsewhere. Review the latest values before saving again.";
    }
  } catch {
    console.error("Order could not be updated");
    return "Not saved. Please try again.";
  }
  return "Saved";
}
