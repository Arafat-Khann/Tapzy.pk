import { findSku, type SetupKey } from "./catalog";
import type { Receipt, OrderStatus } from "./orders";

const headlines: Record<OrderStatus, string> = {
  pending: "We have your order.",
  confirmed: "Your order is confirmed.",
  processing: "We’re making your cards.",
  shipped: "Your order is on its way.",
  completed: "Your order was delivered.",
  cancelled: "Your order was cancelled.",
};

const prompts: Record<SetupKey, string> = {
  google: "your business name or Google Maps link",
  linkedin: "your LinkedIn profile link",
  instagram: "your Instagram username",
};

export function confirmation(order: Receipt) {
  const status = order.order_status;
  const needsDetails = status === "pending" || status === "confirmed" || status === "processing";
  const advance = order.payment_method === "bank_transfer";
  const failed = order.payment_status === "failed";
  const paid = order.payment_status === "paid";
  const showTransfer = needsDetails && advance && !paid && !failed;
  const toSend: string[] = [];

  if (needsDetails) {
    if (order.items?.some((item) => item.sku.startsWith("custom-"))) toSend.push("your logo and colours");
    const keys = new Set(order.items?.map((item) => findSku(item.sku)?.product.setup));
    for (const key of keys) {
      if (key && !order.setup?.[key]?.trim()) toSend.push(prompts[key]);
    }
    if (showTransfer) toSend.push("your payment screenshot");
  }

  let payment = advance ? "Advance payment" : "Cash on delivery";
  if (paid) payment = "Paid";
  else if (status === "cancelled") payment = "No payment needed";
  else if (failed) payment = "Payment failed";
  else if (showTransfer) payment = "Awaiting verification";

  return {
    headline: headlines[status],
    payment,
    showTransfer,
    checkPayment: failed && needsDetails,
    showDelivery: status !== "completed" && status !== "cancelled",
    toSend,
  };
}
