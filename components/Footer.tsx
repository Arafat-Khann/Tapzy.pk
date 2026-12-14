import Image from "next/image";
import Link from "next/link";
import { PRODUCTS } from "@/lib/catalog";
import { SITE, whatsappLink } from "@/lib/site";

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer__grid">
        <div className="footer__about">
          <Image src="/brand/logo.webp" alt={SITE.name} width={142} height={38} unoptimized />
          <p>
            NFC and QR cards, designed and set up in {SITE.city} for shops, restaurants and professionals across Pakistan.
          </p>
          <a className="link" href={whatsappLink(`Assalam o Alaikum ${SITE.name}, I have a question.`)} target="_blank" rel="noopener noreferrer">
            WhatsApp {SITE.whatsappDisplay}
          </a>
          <a className="link" href={SITE.instagram} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
        </div>
        <nav aria-label="Cards">
          <h2>Cards</h2>
          {PRODUCTS.map((product) => (
            <Link key={product.id} href={product.path}>
              {product.name}
            </Link>
          ))}
        </nav>
        <nav aria-label="Information">
          <h2>Information</h2>
          <Link href="/about/">About and contact</Link>
          <Link href="/guides/">Guides</Link>
          <Link href="/delivery-returns/">Delivery and returns</Link>
          <Link href="/terms/">Terms of service</Link>
          <Link href="/privacy/">Privacy policy</Link>
        </nav>
      </div>
      <p className="wrap footer__legal">
        © {new Date().getFullYear()} {SITE.name}. Google, LinkedIn and Instagram are trademarks of their owners. {SITE.name} is an independent business and is
        not affiliated with them.
      </p>
    </footer>
  );
}
