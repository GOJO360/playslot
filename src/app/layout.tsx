import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "PlaySlot | Indoor sports venues",
  description: "Compare indoor venues, browse courts and request a time to play.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-ice text-navy antialiased">{children}</body>
    </html>
  );
}
