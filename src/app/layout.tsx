import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://playslot-ten.vercel.app"),
  title: {
    default: "PlaySlot — Own the Night. Book the Court. (Lahore)",
    template: "%s",
  },
  description:
    "Floodlit indoor sports venues across Lahore, exact consecutive PKR totals, and Ask PlaySlot AI in English, Urdu, or Roman Urdu.",
  openGraph: {
    type: "website",
    siteName: "PlaySlot",
    title: "PlaySlot — After Hours Elite",
    description:
      "Discover indoor sports venues in Lahore, compare open slots, and coordinate team court bookings effortlessly.",
    images: [{ url: "/arena/hero-padel.jpg", width: 1200, height: 675, alt: "Illustrative indoor padel arena" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PlaySlot — Indoor Sports Venues in Lahore",
    description: "Find available courts and coordinate team bookings in English, Urdu, or Roman Urdu.",
    images: ["/arena/hero-padel.jpg"],
  },
  alternates: { canonical: "/" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${barlowCondensed.variable}`}>
      <body className="bg-ice font-sans text-navy antialiased selection:bg-volt selection:text-obsidian">
        {children}
      </body>
    </html>
  );
}
