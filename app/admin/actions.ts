"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin, signIn, signOut } from "@/lib/admin-auth";
import { ORDER_STATUSES, PAYMENT_STATUSES, updateOrder } from "@/lib/orders";

export async function signInAction(_: string | null, form: FormData) {
  if (!(await signIn(String(form.get("password") ?? "")))) return "That password is not right.";
  redirect("/admin/");
}

export async function signOutAction() {
  await signOut();
  redirect("/admin/");
}

export async function updateOrderAction(_: string | null, form: FormData) {
  if (!(await isAdmin())) redirect("/admin/");
  const order_status = ORDER_STATUSES.find((status) => status === form.get("order_status"));
  const payment_status = PAYMENT_STATUSES.find((status) => status === form.get("payment_status"));
  if (!order_status || !payment_status) return "Choose a status first.";
  try {
    await updateOrder(String(form.get("id")), { order_status, payment_status });
  } catch (error) {
    console.error("Order could not be updated", error);
    return "Not saved. Please try again.";
  }
  revalidatePath("/admin");
  return "Saved";
}
