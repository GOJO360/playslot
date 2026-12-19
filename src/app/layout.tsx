import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://playslot-ten.vercel.app"),
  title: {
    default: "PlaySlot — Indoor Sports Venues & Team Slot Booking in Lahore",
    template: "%s",
  },
  description:
    "Discover indoor sports venues across Lahore, compare open court times and total prices, or ask PlaySlot AI in English, Urdu, or Roman Urdu to find a slot your whole team can make.",
  openGraph: {
    type: "website",
    siteName: "PlaySlot",
    title: "PlaySlot — Your city. Your sport. Your slot.",
    description:
      "Discover indoor sports venues in Lahore, compare open slots, and coordinate team court bookings effortlessly.",
    images: [{ url: "/padel.webp", width: 1200, height: 675, alt: "PlaySlot indoor sports marketplace" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PlaySlot — Indoor Sports Venues in Lahore",
    description: "Find available courts and coordinate team bookings in English, Urdu, or Roman Urdu.",
    images: ["/padel.webp"],
  },
  alternates: { canonical: "/" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable}`}>
      <body className="bg-ice font-sans text-navy antialiased selection:bg-lime selection:text-navy">
        {children}
      </body>
    </html>
  );
}
