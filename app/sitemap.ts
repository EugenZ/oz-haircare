import type { MetadataRoute } from "next";
import { journalArticlePath } from "@/lib/i18n";
import { readJournalCatalog } from "@/lib/journal-catalog";
import { absoluteUrl } from "@/lib/seo";

// The journal catalog lives in the database (or content/journal.json), so the
// sitemap is built per request rather than baked at deploy time.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { articles } = await readJournalCatalog();
  const homeLanguages = { ru: absoluteUrl("/"), en: absoluteUrl("/?lang=en") };

  return [
    {
      url: homeLanguages.ru,
      changeFrequency: "weekly",
      priority: 1,
      alternates: { languages: homeLanguages },
    },
    ...articles.map((article) => {
      const ru = absoluteUrl(journalArticlePath(article.slug, "ru"));
      const en = absoluteUrl(journalArticlePath(article.slug, "en"));
      return {
        url: ru,
        changeFrequency: "monthly" as const,
        priority: 0.7,
        alternates: { languages: { ru, en } },
      };
    }),
    {
      url: absoluteUrl("/privacy"),
      changeFrequency: "yearly" as const,
      priority: 0.2,
      alternates: {
        languages: { ru: absoluteUrl("/privacy"), en: absoluteUrl("/privacy?lang=en") },
      },
    },
  ];
}
