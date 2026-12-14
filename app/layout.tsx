import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { SITE } from "@/lib/site";
import "./globals.css";

// The closest match to the lettering in the Tapzypk logo.
const font = DM_Sans({ subsets: ["latin"], axes: ["opsz"], variable: "--font", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  description: SITE.description,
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
