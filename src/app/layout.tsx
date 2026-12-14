import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "PlaySlot | Indoor sports for teams",
  description: "Find indoor sports slots that fit your team’s schedule and request a time from the venue.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-ice text-navy antialiased">{children}</body>
    </html>
  );
}
