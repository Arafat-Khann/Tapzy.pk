import type { Metadata } from "next";
import { Checkout } from "@/components/Checkout";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Enter your details to place your Tapzypk order.",
  robots: { index: false },
};

export default function CheckoutPage() {
  return (
    <div className="wrap checkout">
      <h1>Place your order</h1>
      <Checkout />
    </div>
  );
}
