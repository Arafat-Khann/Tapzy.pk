import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { CartProvider } from "@/components/CartDrawer";
import { PackFocusProvider } from "@/components/PackFocus";
import { MetaPixel } from "@/components/MetaPixel";
import "./cart.css";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <CartProvider>
        <Header />
        <main id="main"><PackFocusProvider>{children}</PackFocusProvider></main>
      </CartProvider>
      <Footer />
      <MetaPixel />
    </>
  );
}
