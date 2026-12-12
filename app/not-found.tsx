import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

export default function NotFound() {
  return (
    <>
      <Header />
      <main className="wrap received">
        <h1>This page doesn&apos;t exist</h1>
        <p className="lead">The link may be old. All our cards are on the home page.</p>
        <Link href="/" className="button">
          Go to the shop
        </Link>
      </main>
      <Footer />
    </>
  );
}
