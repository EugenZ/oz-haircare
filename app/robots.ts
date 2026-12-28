import type { MetadataRoute } from "next";
import { absoluteUrl, siteOrigin } from "@/lib/seo";

// Everything public is crawlable; only the admin/API surfaces and the
// token-protected booking pages (which also send noindex) are kept out.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/booking/", "/journal/admin"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    // The Host directive (Yandex) wants a bare hostname, not an origin.
    host: new URL(siteOrigin()).host,
  };
}
