"use server";

import { cookies } from "next/headers";
import { rpc } from "@/lib/orders";

export async function requestOffer(orderNumber: string): Promise<"requested" | "unavailable" | "error"> {
  const token = (await cookies()).get("tapzypk_order")?.value;
  if (!token || typeof orderNumber !== "string" || !/^TPZ-[A-F0-9]{8}$/.test(orderNumber)) {
    return "unavailable";
  }
  try {
    const accepted = await rpc<boolean>("request_order_offer", {
      receipt_token: token, expected_number: orderNumber,
    });
    return accepted ? "requested" : "unavailable";
  } catch {
    return "error";
  }
}
