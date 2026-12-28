import type { Metadata } from "next";
import Home from "./home-client";
import { JsonLd } from "./json-ld";
import { pickArticleLanguage } from "@/lib/i18n";
import { readJournalCatalog } from "@/lib/journal-catalog";
import { HOME_SEO, OG_IMAGE, SITE_NAME, homeAlternates, homeJsonLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const lang = pickArticleLanguage((await searchParams).lang);
  const seo = HOME_SEO[lang];
  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    alternates: homeAlternates(lang),
    openGraph: {
      type: "website",
      locale: lang === "en" ? "en_US" : "ru_RU",
      alternateLocale: lang === "en" ? ["ru_RU"] : ["en_US"],
      siteName: SITE_NAME,
      title: seo.title,
      description: seo.description,
      url: lang === "en" ? "/?lang=en" : "/",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function Page({ searchParams }: Props) {
  const [{ articles }, { lang }] = await Promise.all([readJournalCatalog(), searchParams]);
  return (
    <>
      <JsonLd data={homeJsonLd()} />
      <Home articles={articles} initialLanguage={pickArticleLanguage(lang)} />
    </>
  );
}
