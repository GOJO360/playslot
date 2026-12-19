import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/venues", "/find"],
        disallow: ["/admin", "/account", "/manager", "/bookings", "/ask", "/list-venue", "/auth/", "/api/"],
      },
    ],
    sitemap: "https://playslot-ten.vercel.app/sitemap.xml",
  };
}
