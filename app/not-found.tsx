import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { CartProvider } from "@/components/CartDrawer";
import { ProductCard } from "@/components/ProductCard";
import { PRODUCTS } from "@/lib/catalog";
import "./(store)/cart.css";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <CartProvider>
        <Header />
        <main className="wrap missing">
          <p className="product__name">404</p>
          <h1>Page not found</h1>
          <p className="lead">This link may be out of date. Pick a card below or <Link href="/" className="link">go back home</Link>.</p>
          <div className="cards">
            {PRODUCTS.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
        </main>
      </CartProvider>
      <Footer />
    </>
  );
}
