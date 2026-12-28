// /privacy — the privacy policy. Russian by default, English via ?lang=en —
// the same language model as the journal articles. Describes only what the
// site actually does: the booking form is the sole data collection point.
import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { SiteHeader } from "@/app/site-header";
import {
  homeHref,
  pickArticleLanguage,
  privacyHref,
  type ArticleLanguage,
} from "@/lib/i18n";
import { OG_IMAGE, SITE_NAME } from "@/lib/seo";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type PrivacySection = {
  heading: string;
  text: string[];
  list?: string[];
  link?: { href: string; label: string };
};

const privacyCopy: Record<
  ArticleLanguage,
  {
    title: string;
    updated: string;
    back: string;
    description: string;
    sections: PrivacySection[];
  }
> = {
  ru: {
    title: "Политика конфиденциальности",
    updated: "Редакция от 6 декабря 2026 года",
    back: "На главную",
    description:
      "Что сайт OZ SPA собирает, зачем это нужно и как управлять своими данными.",
    sections: [
      {
        heading: "Коротко",
        text: [
          "Сайт собирает только минимум данных, необходимый для записи: то, что вы указываете в форме записи. Мы не используем cookie для отслеживания, рекламу и аналитику.",
        ],
      },
      {
        heading: "Какие данные мы собираем",
        text: ["Только то, что вы указываете в форме записи:"],
        list: [
          "имя;",
          "номер телефона или ник в Instagram — для подтверждения записи;",
          "email — по желанию;",
          "выбранные дату, время, процедуру и сообщение.",
        ],
      },
      {
        heading: "Зачем мы это используем",
        text: [
          "Чтобы обработать вашу заявку, связаться с вами, подтвердить запись или предложить другое время, отправить приглашение в календарь и вести запись посещений. Отправляя форму, вы соглашаетесь на обработку этих данных для цели записи.",
        ],
      },
      {
        heading: "Где хранятся данные",
        text: [
          "Заявки хранятся в базе данных практики. Письма отправляются через почтовый сервис, а после подтверждения визита создаётся событие в Google Calendar. SMS- и Instagram-сообщения отправляются с телефона практика. Сайт размещён на Cloudflare. Мы не продаём ваши данные и не передаём их третьим лицам для рекламы.",
        ],
      },
      {
        heading: "Cookie и кеш",
        text: [
          "Сайт не использует cookie для отслеживания. Служебный файл (service worker) может хранить копию страниц на вашем устройстве, чтобы сайт быстрее открывался — очистить её можно в настройках браузера.",
        ],
      },
      {
        heading: "Сколько мы храним данные",
        text: [
          "Столько, сколько нужно для работы с записями и выполнения законных требований. Вы можете попросить удалить данные в любой момент.",
        ],
      },
      {
        heading: "Ваши права",
        text: [
          "Вы можете попросить показать, исправить или удалить свои данные, а также отозвать согласие на обработку — напишите нам в Instagram:",
        ],
        link: { href: "https://www.instagram.com/olga_zhgirova", label: "@olga_zhgirova" },
      },
      {
        heading: "Изменения",
        text: [
          "Мы можем обновлять эту страницу. Актуальная версия всегда доступна по этому адресу.",
        ],
      },
    ],
  },
  en: {
    title: "Privacy Policy",
    updated: "Last updated: December 6, 2026",
    back: "Back to home",
    description:
      "What the OZ SPA site collects, why we need it, and how to manage your data.",
    sections: [
      {
        heading: "In short",
        text: [
          "The site collects only the minimum of data needed for a booking: what you enter in the booking form. We use no tracking cookies, advertising, or analytics.",
        ],
      },
      {
        heading: "What data we collect",
        text: ["Only what you provide in the booking form:"],
        list: [
          "your name;",
          "a phone number or an Instagram username — to confirm your visit;",
          "an email address — optional;",
          "the date, time, treatment, and message you choose.",
        ],
      },
      {
        heading: "Why we need it",
        text: [
          "To process your request, contact you, confirm your visit or suggest another time, send a calendar invite, and keep a record of visits. By submitting the form, you consent to this data being processed for the purpose of the booking.",
        ],
      },
      {
        heading: "Where the data is stored",
        text: [
          "Booking requests are stored in the practice's database. Emails are sent through an email service, and once a visit is confirmed, an event is created in Google Calendar. SMS and Instagram messages are sent from the practitioner's phone. The site is hosted on Cloudflare. We do not sell your data and do not share it with third parties for advertising.",
        ],
      },
      {
        heading: "Cookies and cache",
        text: [
          "The site uses no tracking cookies. A service worker may keep a cached copy of pages on your device so the site loads faster — you can clear it in your browser settings.",
        ],
      },
      {
        heading: "How long we keep data",
        text: [
          "As long as needed to manage the booking relationship and meet legal requirements. You can ask us to delete your data at any time.",
        ],
      },
      {
        heading: "Your rights",
        text: [
          "You can ask to see, correct, or delete your data, or withdraw your consent — write to us on Instagram:",
        ],
        link: { href: "https://www.instagram.com/olga_zhgirova", label: "@olga_zhgirova" },
      },
      {
        heading: "Changes",
        text: [
          "We may update this page. The latest version is always available at this address.",
        ],
      },
    ],
  },
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const lang = pickArticleLanguage((await searchParams).lang);
  const t = privacyCopy[lang];
  return {
    title: `${t.title} · OZ SPA`,
    description: t.description,
    alternates: {
      canonical: privacyHref(lang),
      languages: { ru: privacyHref("ru"), en: privacyHref("en"), "x-default": privacyHref("ru") },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: lang === "en" ? "en_US" : "ru_RU",
      title: `${t.title} · OZ SPA`,
      description: t.description,
      url: privacyHref(lang),
      images: [OG_IMAGE],
    },
  };
}

export default async function PrivacyPage({ searchParams }: Props) {
  const lang = pickArticleLanguage((await searchParams).lang);
  const t = privacyCopy[lang];

  return (
    <main className="article-page">
      <SiteHeader
        language={lang}
        languageHrefs={{ ru: privacyHref("ru"), en: privacyHref("en") }}
      />
      <div className="article-page-content">
        <article className="article-read">
          <div lang={lang}>
            <p className="eyebrow">OZ SPA</p>
            <h1>{t.title}</h1>
            <p className="article-byline">{t.updated}</p>
            <div className="article-body">
              {t.sections.map((section) => (
                <Fragment key={section.heading}>
                  <h2>{section.heading}</h2>
                  {section.text.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                  {section.list ? (
                    <ul>
                      {section.list.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                  {section.link ? (
                    <p>
                      <a href={section.link.href} target="_blank" rel="noreferrer">
                        {section.link.label}
                      </a>
                    </p>
                  ) : null}
                </Fragment>
              ))}
            </div>
          </div>
          <p className="article-back">
            <Link className="text-link" href={homeHref(lang)}>
              {t.back} <span aria-hidden="true">↗</span>
            </Link>
          </p>
        </article>
      </div>
    </main>
  );
}