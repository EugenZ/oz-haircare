// Canonical URLs and schema.org structured data for the public site.
//
// SITE_URL is the same public origin the booking emails use (lib/env.ts).
// Canonical tags, the sitemap, robots.txt, and the absolute URLs inside
// structured data all resolve against it. The fallback is the live domain, so
// a missing variable degrades to the correct public URLs rather than localhost.
import { envValue } from "./env";
import { journalArticlePath, type ArticleLanguage } from "./i18n";
import { PRACTICE_NAME } from "./messages";
import { SERVICES } from "./services";

export const SITE_ORIGIN_FALLBACK = "https://oz-haircare.com";
export const SITE_NAME = PRACTICE_NAME;
export const INSTAGRAM_URL = "https://www.instagram.com/olga_zhgirova";
// Olga's MONAT Market Partner storefront, kept in structured data as a profile.
export const MONAT_SHOP_URL = "https://olgazhgirova.mymonat.com";
export const PRACTITIONER_NAME: Record<ArticleLanguage, string> = {
  ru: "Ольга Жгирова",
  en: "Olga Zhgirova",
};
export const PRACTITIONER_JOB_TITLE: Record<ArticleLanguage, string> = {
  ru: "Трихолог, специалист по восстановлению волос",
  en: "Trichologist and hair restoration specialist",
};

// The social preview card shipped in public/ — Olga in the practice, with the
// site's ivory / forest / terracotta palette. 1200×630 is the size every major
// network recommends for a landscape card.
export const OG_IMAGE = {
  url: "/og.png",
  width: 1200,
  height: 630,
  alt: "OZ SPA — трихология и восстановление волос",
} as const;

// Home-page title/description/keywords per language. Titles stay under ~60
// characters so Google does not truncate them; the description carries the
// service and location keywords.
export const HOME_SEO: Record<
  ArticleLanguage,
  { title: string; description: string; keywords: string[] }
> = {
  ru: {
    title: "OZ SPA — трихолог в Canoga Park, Los Angeles",
    description:
      "Трихолог Ольга Жгирова в Canoga Park, Los Angeles: диагностика кожи головы и волос, восстановление волос, детокс кожи головы и подбор профессионального домашнего ухода. Онлайн-запись.",
    keywords: [
      "трихолог",
      "трихология",
      "Canoga Park",
      "Los Angeles",
      "выпадение волос",
      "кожа головы",
      "восстановление волос",
      "уход за волосами",
      "OZ SPA",
      "Ольга Жгирова",
    ],
  },
  en: {
    title: "OZ SPA — trichologist in Canoga Park, Los Angeles",
    description:
      "Olga Zhgirova, trichologist in Canoga Park, Los Angeles: scalp and hair diagnostics, hair restoration, scalp detox, and professional home-care routines. Book online.",
    keywords: [
      "trichologist",
      "trichology",
      "Canoga Park",
      "Los Angeles",
      "hair loss",
      "scalp care",
      "hair restoration",
      "hair treatment",
      "OZ SPA",
      "Olga Zhgirova",
    ],
  },
};

export function siteOrigin(): string {
  const configured = envValue("SITE_URL")?.trim().replace(/\/+$/, "");
  return configured || SITE_ORIGIN_FALLBACK;
}

/** Absolute URL for a site path ("/", "/?lang=en", "/journal/slug"). */
export function absoluteUrl(path = "/"): string {
  return new URL(path, `${siteOrigin()}/`).toString();
}

/** Canonical + hreflang pair for the home page in the current language. */
export function homeAlternates(language: ArticleLanguage) {
  return {
    canonical: language === "en" ? "/?lang=en" : "/",
    languages: { ru: "/", en: "/?lang=en", "x-default": "/" },
  };
}

/** Canonical + hreflang pair for a journal article in the current language. */
export function articleAlternates(slug: string, language: ArticleLanguage) {
  return {
    canonical: journalArticlePath(slug, language),
    languages: {
      ru: journalArticlePath(slug, "ru"),
      en: journalArticlePath(slug, "en"),
      "x-default": journalArticlePath(slug, "ru"),
    },
  };
}

type JsonLdValue = Record<string, unknown>;

// The street address is stored as one display string in lib/messages.ts; the
// schema.org PostalAddress needs it split. ADDRESS is the single source of
// truth for what clients see, so the parts below mirror it.
const POSTAL_ADDRESS = {
  "@type": "PostalAddress",
  streetAddress: "22122 Sherman Way #104",
  addressLocality: "Canoga Park",
  addressRegion: "CA",
  postalCode: "91303",
  addressCountry: "US",
};

// Home page: the practice (LocalBusiness / HealthAndBeautyBusiness), Olga as a
// Person, and the site itself. One @graph so the nodes can reference each other
// by @id instead of repeating the address and name.
export function homeJsonLd(): JsonLdValue {
  const origin = siteOrigin();
  const businessId = `${origin}/#business`;
  const personId = `${origin}/#practitioner`;
  const websiteId = `${origin}/#website`;
  const services = SERVICES.filter((service) => !service.hideDuration);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["HealthAndBeautyBusiness", "HairSalon"],
        "@id": businessId,
        name: SITE_NAME,
        alternateName: ["OZ SPA Trichology", "OZ SPA трихология"],
        description:
          "Trichology practice in Canoga Park, Los Angeles: scalp and hair diagnostics, hair restoration rituals, scalp detox, and professional home-care routines.",
        url: `${origin}/`,
        image: absoluteUrl(OG_IMAGE.url),
        logo: absoluteUrl("/oz-spa-logo.png"),
        priceRange: "$30–$280",
        currenciesAccepted: "USD",
        paymentAccepted: "Cash, credit card",
        address: POSTAL_ADDRESS,
        areaServed: [
          { "@type": "City", name: "Canoga Park" },
          { "@type": "City", name: "Los Angeles" },
          { "@type": "AdministrativeArea", name: "San Fernando Valley" },
        ],
        // Reception hours. Saturdays are by request, so no standard Saturday
        // opening is published — the form handles those individually.
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            opens: "10:00",
            closes: "18:00",
          },
        ],
        founder: { "@id": personId },
        employee: { "@id": personId },
        sameAs: [INSTAGRAM_URL, MONAT_SHOP_URL],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Treatments",
          itemListElement: services.map((service) => ({
            "@type": "Offer",
            itemOffered: {
              "@type": "Service",
              name: service.title.ru,
              alternateName: service.title.en,
              serviceType: "Hair and scalp care",
              provider: { "@id": businessId },
              areaServed: "Canoga Park, Los Angeles",
            },
          })),
        },
      },
      {
        "@type": "Person",
        "@id": personId,
        name: PRACTITIONER_NAME.en,
        alternateName: PRACTITIONER_NAME.ru,
        jobTitle: PRACTITIONER_JOB_TITLE.en,
        description:
          "Certified trichologist and hair restoration specialist. Works with scalp condition, hair structure, and professional home care, including MONAT products.",
        image: absoluteUrl("/about-olga.png"),
        worksFor: { "@id": businessId },
        sameAs: [INSTAGRAM_URL],
        knowsAbout: [
          "Trichology",
          "Scalp health",
          "Hair loss",
          "Hair restoration",
          "Professional hair care",
        ],
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: `${origin}/`,
        name: SITE_NAME,
        inLanguage: ["ru", "en"],
        publisher: { "@id": businessId },
      },
    ],
  };
}

// A journal article as BlogPosting, linked to the site and to Olga as author.
export function articleJsonLd(input: {
  slug: string;
  language: ArticleLanguage;
  title: string;
  description: string;
  section?: string;
}): JsonLdValue {
  const url = absoluteUrl(journalArticlePath(input.slug, input.language));
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: input.title,
    description: input.description,
    inLanguage: input.language,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: absoluteUrl(OG_IMAGE.url),
    ...(input.section ? { articleSection: input.section } : {}),
    author: {
      "@type": "Person",
      name: PRACTITIONER_NAME.en,
      alternateName: PRACTITIONER_NAME.ru,
      url: absoluteUrl("/#about"),
      sameAs: [INSTAGRAM_URL],
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: { "@type": "ImageObject", url: absoluteUrl("/oz-spa-logo.png") },
    },
  };
}

