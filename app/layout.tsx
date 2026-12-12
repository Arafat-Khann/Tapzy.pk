import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { SITE } from "@/lib/site";
import "./globals.css";

// The closest match to the lettering in the Tapzypk logo.
const font = DM_Sans({ subsets: ["latin"], axes: ["opsz"], variable: "--font", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Google Review NFC Cards in Pakistan | Tapzypk", template: "%s | Tapzypk" },
  description:
    "NFC and QR cards that open your Google reviews, LinkedIn or Instagram with one tap. Set up before dispatch, with Cash on Delivery across Pakistan.",
  openGraph: { siteName: SITE.name, type: "website", locale: "en_PK" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The data attribute makes a new page open at the top at once; smooth scrolling is only for links within a page.
    <html lang="en" className={font.variable} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
