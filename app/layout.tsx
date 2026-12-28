import type { Metadata, Viewport } from "next";
import { OG_IMAGE, PRACTITIONER_NAME, SITE_NAME, siteOrigin } from "@/lib/seo";
import { PwaRegister } from "./pwa-register";
import "./globals.css";

// Next 16 keeps themeColor in the viewport export (not in metadata).
export const viewport: Viewport = {
  themeColor: "#c66d4e",
  width: "device-width",
  initialScale: 1,
};

// Defaults shared by every page. Home, journal articles, and the privacy page
// override title/description/canonical with their own `generateMetadata`; the
// booking and admin pages set `robots: { index: false }`.
export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(siteOrigin()),
    title: "OZ SPA — trichology · восстановление волос",
    description:
      "Scalp care and hair restoration. Бережная работа с кожей головы и длиной волос.",
    applicationName: SITE_NAME,
    authors: [{ name: PRACTITIONER_NAME.en, url: "/" }],
    creator: PRACTITIONER_NAME.ru,
    publisher: SITE_NAME,
    category: "trichology",
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "ru_RU",
      alternateLocale: ["en_US"],
      siteName: SITE_NAME,
      title: "OZ SPA — trichology · восстановление волос",
      description: "Scalp care and hair restoration. Бережная работа с кожей головы и длиной волос.",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: "OZ SPA — trichology · восстановление волос",
      description: "Scalp care and hair restoration.",
      images: [OG_IMAGE.url],
    },
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="antialiased">{children}<PwaRegister /></body>
    </html>
  );
}
