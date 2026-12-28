import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { registerHooks } from "node:module";

// Shim `cloudflare:workers` so the booking API route can run under plain Node
// without a real D1 binding (the "no database" local path we exercise).
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "cloudflare:workers") {
      return {
        url: "data:text/javascript,export const env = {}; export default {};",
        shortCircuit: true,
      };
    }
    // Pure lib/*.ts modules import siblings without an extension (bundler
    // style); resolve those to .ts so Node's type stripping can load them.
    if (
      /^\.\.?\//.test(specifier) &&
      !/\.[cm]?[jt]sx?$/.test(specifier) &&
      context.parentURL?.endsWith(".ts")
    ) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

// Node >= 22.18 / 23.6 strips TypeScript types natively; older runtimes skip
// the unit tests that import lib/*.ts directly.
const canImportTs = Boolean(process.features?.typescript);
const tsOnly = canImportTs ? {} : { skip: "requires Node TypeScript type stripping" };
const importLib = (name) => import(new URL(`../lib/${name}.ts`, import.meta.url).href);

const projectRoot = new URL("../", import.meta.url);
const designSystemRoot = new URL("../opendesign/root-ritual/", import.meta.url);

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

async function postBooking(body) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-post`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/api/bookings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the bilingual ROOT / RITUAL site", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<html lang="ru">/i);
  assert.match(html, /<title>OZ SPA/);
  assert.match(html, /class="language-switch"/);
  assert.doesNotMatch(html, /Все материалы|All articles/);
  assert.match(html, /<a class="is-active" href="\/" hrefLang="ru"[^>]*>RU<\/a>/);
  assert.match(html, /<a href="\/\?lang=en" hrefLang="en"[^>]*>EN<\/a>/);
  assert.match(html, /id="services"/);
  assert.match(html, /id="gallery"/);
  assert.match(html, /id="journal"/);
  assert.match(html, /id="home-care"/);
  assert.match(html, /id="booking"/);
  assert.match(html, /class="booking-form"/);
  assert.match(html, /22122 Sherman Way #104, Canoga Park, CA 91303/);
  assert.match(html, /google\.com\/maps\/search\/\?api=1&amp;query=22122%20Sherman%20Way%20%23104/);
  assert.match(html, /id="service-01"/);
  assert.match(html, /class="service-subitems"/);
  assert.match(html, /service-subitem-head/);
});

test("renders the before/after gallery from local photos with aligned alt texts", async () => {
  const expected = [
    "/gallery/golden-long-before-after.webp",
    "/gallery/dark-gloss-before-after.webp",
    "/gallery/dark-long-before-after.webp",
    "/gallery/brown-bob-before-after.webp",
    "/gallery/ash-brown-before-after.webp",
    "/gallery/copper-before-after.webp",
    "/gallery/scalp-before-after.webp",
  ];

  for (const [path, altPrefix] of [["/", "До и после"], ["/?lang=en", "Before and after"]]) {
    const html = await (await render(path)).text();
    const gallery = html.slice(html.indexOf('id="gallery"'), html.indexOf('id="journal"'));
    assert.doesNotMatch(gallery, /В каждой паре слева|In each pair, the left photo/);
    const images = (gallery.match(/<img[^>]*>/g) ?? []).filter((image) => !image.includes('alt=""'));
    assert.deepEqual(images.map((image) => image.match(/\bsrc="([^"]+)"/)?.[1]), expected);
    assert.equal(new Set(images.map((image) => image.match(/\balt="([^"]+)"/)?.[1])).size, expected.length);
    for (const image of images) {
      assert.ok(image.includes(`alt="${altPrefix}`));
      assert.match(image, /width="\d+"/);
      assert.match(image, /height="\d+"/);
    }
  }
});

test("recommends the MONAT home-care shelf and books the consult from it", async () => {
  const html = await (await render()).text();
  const homeCare = html.slice(html.indexOf('id="home-care"'), html.indexOf('id="booking"'));
  assert.ok(homeCare.length > 0, 'the home-care section sits before the booking form');
  assert.match(homeCare, /Уход не заканчивается/);
  assert.match(homeCare, /MONAT/);
  assert.match(
    homeCare,
    /Я работаю с профессиональными средствами MONAT, но не ограничиваюсь одним брендом\./,
  );
  assert.match(homeCare, /Для меня главное — не бренд, а то, насколько средство подходит именно вам\./);
  assert.doesNotMatch(homeCare, /Показываю линейку/);
  assert.match(homeCare, /IR Clinical™ Hair Thinning Defense Serum/);
  assert.match(homeCare, /REJUVENIQE® Oil/);
  assert.match(homeCare, /БАД\. Не является лекарственным средством/);
  // the storefront button points at Olga's MONAT Market Partner shop
  assert.match(homeCare, /href="https:\/\/olgazhgirova\.mymonat\.com"/);
  assert.match(homeCare, /Магазин MONAT/);
  // the closing CTA jumps to the form and preselects the consult there
  assert.match(homeCare, /href="#booking"/);
  assert.match(homeCare, /Записаться на подбор ухода/);
  assert.match(html, /Подбор домашнего ухода/);

  const ap = "(?:'|&#x27;)";
  const en = await (await render("/?lang=en")).text();
  const enProducts = en.slice(en.indexOf('id="home-care"'), en.indexOf('id="booking"'));
  assert.match(enProducts, new RegExp(`Care doesn${ap}t stop`));
  assert.match(
    enProducts,
    new RegExp(`I work with professional MONAT products, but I don${ap}t limit myself to one brand`),
  );
  assert.match(enProducts, /href="https:\/\/olgazhgirova\.mymonat\.com"/);
  assert.match(enProducts, /MONAT store/);
  assert.match(enProducts, new RegExp(`Don${ap}t build a routine by guesswork`));
  assert.match(enProducts, /Book the care consult/);
  assert.match(en, /Home care routine/);
});

test("publishes canonical, hreflang, social cards, and schema.org data", async () => {
  const restore = withEnv({ SITE_URL: "https://oz-spa.example" });
  try {
    const html = await (await render()).text();
    assert.match(html, /<title>OZ SPA — трихолог в Canoga Park, Los Angeles<\/title>/);
    assert.match(html, /<meta name="description" content="Трихолог Ольга Жгирова[^"]*"/);
    assert.match(html, /<meta name="keywords" content="[^"]*Canoga Park[^"]*"/);
    assert.match(html, /<meta name="robots" content="index, follow"/);
    assert.match(html, /<meta name="googlebot" content="[^"]*max-image-preview:large[^"]*"/);
    assert.match(html, /<link rel="canonical" href="https:\/\/oz-spa\.example">/);
    assert.match(html, /<link rel="alternate" href="https:\/\/oz-spa\.example" hreflang="ru">/);
    assert.match(html, /<link rel="alternate" href="https:\/\/oz-spa\.example\/\?lang=en" hreflang="en">/);
    assert.match(html, /<link rel="alternate" href="https:\/\/oz-spa\.example" hreflang="x-default">/);
    assert.match(html, /<meta property="og:locale" content="ru_RU">/);
    assert.match(html, /<meta property="og:image" content="https:\/\/oz-spa\.example\/og\.png">/);
    assert.match(html, /<meta property="og:image:width" content="1200">/);
    assert.match(html, /<meta property="og:image:height" content="630">/);
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/);

    const graph = JSON.parse(
      html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
    )["@graph"];
    const node = (type) => graph.find((entry) => [].concat(entry["@type"]).includes(type));
    const business = node("HairSalon");
    assert.ok(business, "the practice is a HealthAndBeautyBusiness / HairSalon");
    assert.ok([].concat(business["@type"]).includes("HealthAndBeautyBusiness"));
    assert.equal(business.name, "OZ SPA");
    assert.equal(business.address.streetAddress, "22122 Sherman Way #104");
    assert.equal(business.address.addressLocality, "Canoga Park");
    assert.equal(business.address.postalCode, "91303");
    assert.ok(business.sameAs.includes("https://olgazhgirova.mymonat.com"));
    assert.ok(business.sameAs.includes("https://www.instagram.com/olga_zhgirova"));
    assert.ok(business.hasOfferCatalog.itemListElement.length >= 8);
    assert.equal(business.founder["@id"], "https://oz-spa.example/#practitioner");
    assert.equal(node("Person").jobTitle, "Trichologist and hair restoration specialist");
    assert.equal(node("Person").name, "Olga Zhgirova");
    assert.deepEqual(node("WebSite").inLanguage, ["ru", "en"]);

    const en = await (await render("/?lang=en")).text();
    assert.match(en, /<title>OZ SPA — trichologist in Canoga Park, Los Angeles<\/title>/);
    assert.match(en, /<link rel="canonical" href="https:\/\/oz-spa\.example\/\?lang=en">/);
    assert.match(en, /<meta property="og:locale" content="en_US">/);
    assert.match(en, /<main lang="en">/);

    const article = await (await render("/journal/why-hair-loses-freshness")).text();
    assert.match(
      article,
      /<link rel="canonical" href="https:\/\/oz-spa\.example\/journal\/why-hair-loses-freshness">/,
    );
    assert.match(
      article,
      /<link rel="alternate" href="https:\/\/oz-spa\.example\/journal\/why-hair-loses-freshness\?lang=en" hreflang="en">/,
    );
    const posting = JSON.parse(
      article.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
    );
    assert.equal(posting["@type"], "BlogPosting");
    assert.match(posting.headline, /Почему волосы быстро теряют свежесть/);
    assert.equal(posting.author["@type"], "Person");
    assert.equal(posting.publisher.name, "OZ SPA");

    const articleEn = await (await render("/journal/why-hair-loses-freshness?lang=en")).text();
    assert.match(
      articleEn,
      /<link rel="canonical" href="https:\/\/oz-spa\.example\/journal\/why-hair-loses-freshness\?lang=en">/,
    );
    assert.match(articleEn, /<main class="article-page" lang="en">/);

    const privacy = await (await render("/privacy")).text();
    assert.match(privacy, /<link rel="canonical" href="https:\/\/oz-spa\.example\/privacy">/);
  } finally {
    restore();
  }
});

test("serves a multilingual sitemap and a crawler policy that blocks admin paths", async () => {
  const restore = withEnv({ SITE_URL: "https://oz-spa.example" });
  try {
    const sitemap = await render("/sitemap.xml");
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get("content-type") ?? "", /^application\/xml\b/i);
    const xml = await sitemap.text();
    assert.match(xml, /<loc>https:\/\/oz-spa\.example\/<\/loc>/);
    assert.match(xml, /<loc>https:\/\/oz-spa\.example\/journal\/why-hair-loses-freshness<\/loc>/);
    assert.match(xml, /<loc>https:\/\/oz-spa\.example\/privacy<\/loc>/);
    assert.match(
      xml,
      /<xhtml:link rel="alternate" hreflang="en" href="https:\/\/oz-spa\.example\/\?lang=en" \/>/,
    );
    // every journal article in the bundled catalog is listed
    const catalog = JSON.parse(readFileSync(new URL("../content/journal.json", import.meta.url), "utf8"));
    for (const article of catalog.articles) {
      assert.ok(xml.includes(`<loc>https://oz-spa.example/journal/${article.slug}</loc>`), article.slug);
    }

    const robots = await render("/robots.txt");
    assert.equal(robots.status, 200);
    const text = await robots.text();
    assert.match(text, /User-Agent: \*/);
    assert.match(text, /Allow: \//);
    assert.match(text, /Disallow: \/api\//);
    assert.match(text, /Disallow: \/booking\//);
    assert.match(text, /Disallow: \/journal\/admin/);
    assert.match(text, /Host: oz-spa\.example/);
    assert.match(text, /Sitemap: https:\/\/oz-spa\.example\/sitemap\.xml/);
  } finally {
    restore();
  }
});

test("renders a full journal article page from content/journal.json", async () => {
  const response = await render("/journal/why-hair-loses-freshness");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Почему волосы быстро теряют свежесть/);
  assert.match(html, /class="article-read"/);
  assert.match(html, /class="article-body"/);
  assert.match(html, /К журналу/);
  assert.doesNotMatch(html, /Все материалы|article-page-footer/);
  assert.match(html, /Ольга · трихолог OZ SPA/);
});

test("renders home and journal from the bundled catalog when neither the database nor the file is readable", async () => {
  const restore = withEnv({
    JOURNAL_CATALOG_PATH: join(tmpdir(), "oz-journal-missing", "journal.json"),
  });
  try {
    const home = await render("/");
    assert.equal(home.status, 200);
    assert.match(await home.text(), /\/journal\/why-hair-loses-freshness/);

    const article = await render("/journal/why-hair-loses-freshness");
    assert.equal(article.status, 200);
    assert.match(await article.text(), /Почему волосы быстро теряют свежесть/);
  } finally {
    restore();
  }
});

function languageSwitch(html) {
  return html.match(/<div class="language-switch"[\s\S]*?<\/div>/)?.[0] ?? "";
}

test("journal articles share the home header and its RU / EN switch", async () => {
  const home = await (await render("/")).text();
  const article = await (await render("/journal/why-hair-loses-freshness")).text();
  const stripHrefs = (html) => html.replace(/href="[^"]*"/g, 'href=""');

  assert.match(article, /<header class="site-header site-header--flow">/);
  assert.match(article, /class="menu-toggle"/);
  assert.match(article, /<a href="\/#about">Обо мне<\/a>/);
  assert.doesNotMatch(article, /article-lang|article-page-tools/);
  assert.equal(stripHrefs(languageSwitch(article)), stripHrefs(languageSwitch(home)));
  assert.match(languageSwitch(article), /<a class="is-active" href="\/journal\/why-hair-loses-freshness" hrefLang="ru"/);
  assert.match(languageSwitch(article), /href="\/journal\/why-hair-loses-freshness\?lang=en" hrefLang="en"/);
});

test("renders the home page and journal articles in English via ?lang=en", async () => {
  const home = await (await render("/?lang=en")).text();
  assert.match(home, /Hair you want to/);
  assert.match(home, /<a class="is-active" href="\/\?lang=en" hrefLang="en"/);
  assert.match(home, /href="\/journal\/why-hair-loses-freshness\?lang=en"/);
  assert.match(home, /Why hair loses freshness so quickly/);

  const response = await render("/journal/why-hair-loses-freshness?lang=en");
  assert.equal(response.status, 200);
  const article = await response.text();
  assert.match(article, /<title>Why hair loses freshness so quickly · OZ SPA<\/title>/);
  assert.match(article, /<div lang="en"><p class="eyebrow">/);
  assert.match(article, /<h1>Why hair loses freshness so quickly<\/h1>/);
  assert.match(article, /Olga · OZ SPA trichologist/);
  assert.match(article, /Reading time/);
  assert.doesNotMatch(article, /Почему волосы быстро теряют свежесть|article-language-note/);
  assert.match(article, /<a href="\/\?lang=en#about">About<\/a>/);
  assert.match(article, /href="\/\?lang=en#journal"[^>]*>Back to journal/);
  assert.match(languageSwitch(article), /<a class="is-active" href="\/journal\/why-hair-loses-freshness\?lang=en" hrefLang="en"/);
});

test("renders the bilingual privacy policy at /privacy and links it from home", async () => {
  const ru = await render("/privacy");
  assert.equal(ru.status, 200);
  const ruHtml = await ru.text();
  assert.match(ruHtml, /<title>Политика конфиденциальности · OZ SPA<\/title>/);
  assert.match(ruHtml, /<h1>Политика конфиденциальности<\/h1>/);
  assert.match(ruHtml, /Какие данные мы собираем/);
  assert.match(ruHtml, /Редакция от 6 декабря 2026 года/);
  assert.match(languageSwitch(ruHtml), /<a class="is-active" href="\/privacy" hrefLang="ru"/);
  assert.match(languageSwitch(ruHtml), /href="\/privacy\?lang=en" hrefLang="en"/);

  const en = await render("/privacy?lang=en");
  assert.equal(en.status, 200);
  const enHtml = await en.text();
  assert.match(enHtml, /<title>Privacy Policy · OZ SPA<\/title>/);
  assert.match(enHtml, /<h1>Privacy Policy<\/h1>/);
  assert.match(enHtml, /What data we collect/);
  assert.doesNotMatch(enHtml, /Какие данные мы собираем/);

  const home = await (await render("/")).text();
  assert.match(home, /class="form-privacy-link" href="\/privacy">персональных данных/);
  assert.match(home, /class="footer-privacy" href="\/privacy">Политика конфиденциальности/);

  const homeEn = await (await render("/?lang=en")).text();
  assert.match(homeEn, /class="form-privacy-link" href="\/privacy\?lang=en">personal data/);
  assert.match(homeEn, /class="footer-privacy" href="\/privacy\?lang=en">Privacy policy/);
});

test("ships English copy for every bundled journal article", async () => {
  const { articles } = JSON.parse(await readFile(new URL("content/journal.json", projectRoot), "utf8"));
  for (const article of articles) {
    for (const field of ["tag", "title", "text", "time"]) {
      assert.ok(article[field].en.trim(), `${article.slug}.${field}.en`);
      assert.notEqual(article[field].en, article[field].ru, `${article.slug}.${field}.en`);
    }
    assert.ok(article.body.en.length > 0, `${article.slug}.body.en`);
  }
});

test("journal validation names the field and limit that blocks a save", tsOnly, async () => {
  const { validateJournalArticle, JOURNAL_LIMITS } = await importLib("journal-validation");
  const article = {
    slug: "valid-article",
    tag: { ru: "Уход", en: "Care" },
    title: { ru: "Заголовок", en: "Title" },
    text: { ru: "Описание", en: "Teaser" },
    time: { ru: "3 минуты", en: "3 min" },
    byline: { ru: "Автор", en: "Author" },
    body: { ru: ["Текст."], en: ["Text."] },
  };
  assert.deepEqual(validateJournalArticle(article), { ok: true, article });

  const longTeaser = validateJournalArticle({
    ...article,
    text: { ru: "я".repeat(JOURNAL_LIMITS.text + 1), en: "x".repeat(JOURNAL_LIMITS.text + 1) },
  });
  assert.equal(longTeaser.ok, false);
  assert.equal(longTeaser.field, "text");
  assert.match(longTeaser.message, /Teaser must be 500 characters or fewer/);

  const tooMany = validateJournalArticle({
    ...article,
    body: {
      ru: Array.from({ length: JOURNAL_LIMITS.paragraphs + 1 }, (_, index) => `Абзац ${index}.`),
      en: Array.from({ length: JOURNAL_LIMITS.paragraphs + 1 }, (_, index) => `Paragraph ${index}.`),
    },
  });
  assert.equal(tooMany.field, "body.ru");
  assert.match(tooMany.message, /at most 40 paragraphs — this draft has 41/);

  const longParagraph = validateJournalArticle({
    ...article,
    body: { ru: ["я".repeat(JOURNAL_LIMITS.paragraphChars + 1)], en: ["Text."] },
  });
  assert.equal(longParagraph.field, "body.ru");
  assert.match(longParagraph.message, /the limit is 8,000/);

  const missingEnglish = validateJournalArticle({ ...article, title: { ru: "Только", en: "" } });
  assert.equal(missingEnglish.field, "title");
  assert.match(missingEnglish.message, /Title \(EN\) is required/);

  assert.equal(
    validateJournalArticle(
      { ...article, title: { ru: "Только", en: "" }, body: { ru: ["Абзац"], en: [] } },
      true,
    ).ok,
    true,
  );
});

test("localizeArticle falls back to Russian when English copy is missing", tsOnly, async () => {
  const { localizeArticle, homeHref, journalArticlePath } = await importLib("i18n");
  const article = {
    slug: "ru-only",
    tag: { ru: "Волосы", en: "" },
    title: { ru: "Только по-русски", en: "" },
    text: { ru: "Анонс", en: "" },
    time: { ru: "3 минуты", en: "" },
    byline: { ru: "Ольга", en: "Olga" },
    body: { ru: ["Абзац"], en: [] },
  };
  assert.deepEqual(localizeArticle(article, "en"), {
    lang: "ru",
    tag: "Волосы",
    title: "Только по-русски",
    text: "Анонс",
    time: "3 минуты",
    byline: "Ольга",
    body: ["Абзац"],
  });
  const full = { ...article, title: { ru: "Т", en: "T" }, body: { ru: ["А"], en: ["A"] } };
  assert.equal(localizeArticle(full, "en").lang, "en");
  assert.equal(localizeArticle(full, "en").title, "T");
  assert.equal(homeHref("en", "#journal"), "/?lang=en#journal");
  assert.equal(homeHref("ru", "#journal"), "/#journal");
  assert.equal(journalArticlePath("a", "en"), "/journal/a?lang=en");
  assert.equal(journalArticlePath("a", "ru"), "/journal/a");
});

test("shows a Russian-only journal article with a note when English is requested", async () => {
  const dir = mkdtempSync(join(tmpdir(), "oz-journal-ru-only-"));
  const catalogPath = join(dir, "journal.json");
  writeFileSync(
    catalogPath,
    JSON.stringify({
      articles: [
        {
          slug: "ru-only",
          tag: { ru: "Волосы", en: "" },
          title: { ru: "Только по-русски", en: "" },
          text: { ru: "Анонс", en: "" },
          time: { ru: "3 минуты", en: "" },
          byline: { ru: "Ольга · трихолог OZ SPA", en: "Olga · OZ SPA trichologist" },
          body: { ru: ["Русский абзац"], en: [] },
        },
      ],
    }),
  );
  const restore = withEnv({ JOURNAL_CATALOG_PATH: catalogPath });
  try {
    const article = await (await render("/journal/ru-only?lang=en")).text();
    assert.match(article, /class="article-language-note" role="note">This article is not yet available in English/);
    assert.match(article, /<div lang="ru"><p class="eyebrow">Волосы<\/p><h1>Только по-русски<\/h1>/);
    assert.match(article, /Время чтения/);
    assert.match(article, /Back to journal/);

    const home = await (await render("/?lang=en")).text();
    assert.match(home, /<div lang="ru"><div class="article-meta">/);
    assert.match(home, /href="\/journal\/ru-only\?lang=en"/);
  } finally {
    restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("parses headings, lists, line breaks and bold in article bodies", tsOnly, async () => {
  const { parseArticleBlocks, parseInline } = await importLib("article-format");
  assert.deepEqual(
    parseArticleBlocks([
      "## Как проводить ритуал?",
      "Первая строка.\nВторая строка.",
      "1. Нанесите масло.\n2. Сделайте массаж.",
      "* смягчить кожу;\n- уменьшить сухость;\nВажно помнить: это не лечение.",
      "Абзац\n\nещё абзац",
    ]),
    [
      { type: "heading", level: 2, text: "Как проводить ритуал?" },
      { type: "paragraph", lines: ["Первая строка.", "Вторая строка."] },
      { type: "list", ordered: true, start: 1, items: ["Нанесите масло.", "Сделайте массаж."] },
      { type: "list", ordered: false, start: 1, items: ["смягчить кожу;", "уменьшить сухость;"] },
      { type: "paragraph", lines: ["Важно помнить: это не лечение."] },
      { type: "paragraph", lines: ["Абзац"] },
      { type: "paragraph", lines: ["ещё абзац"] },
    ],
  );
  assert.deepEqual(parseInline("a **b** c"), [
    { text: "a ", bold: false },
    { text: "b", bold: true },
    { text: " c", bold: false },
  ]);
});

test("renders formatted article bodies and links to the neighbouring articles", async () => {
  const dir = mkdtempSync(join(tmpdir(), "oz-journal-format-"));
  const catalogPath = join(dir, "journal.json");
  const entry = (slug, title, body) => ({
    slug,
    tag: { ru: "Волосы", en: "Hair" },
    title: { ru: title, en: `${title} EN` },
    text: { ru: "Анонс", en: "Teaser" },
    time: { ru: "3 минуты", en: "3 min" },
    byline: { ru: "Ольга · трихолог OZ SPA", en: "Olga · OZ SPA trichologist" },
    body: { ru: body, en: body },
  });
  writeFileSync(
    catalogPath,
    JSON.stringify({
      articles: [
        entry("first", "Первая", ["Текст."]),
        entry("middle", "Средняя", [
          "## Что даёт замасливание?",
          "Строка один\nстрока два с **акцентом**",
          "3. Оставьте на ночь.\n4. Вымойте голову.",
          "* смягчить кожу;\n* уменьшить сухость;",
        ]),
        entry("last", "Последняя", ["Текст."]),
      ],
    }),
  );
  const restore = withEnv({ JOURNAL_CATALOG_PATH: catalogPath });
  try {
    const html = await (await render("/journal/middle")).text();
    assert.match(html, /<h2>Что даёт замасливание\?<\/h2>/);
    assert.match(html, /<p>Строка один<br\/>строка два с <strong>акцентом<\/strong><\/p>/);
    assert.match(html, /<ol start="3"><li>Оставьте на ночь\.<\/li><li>Вымойте голову\.<\/li><\/ol>/);
    assert.match(html, /<ul><li>смягчить кожу;<\/li><li>уменьшить сухость;<\/li><\/ul>/);
    assert.match(html, /<nav class="article-pager" aria-label="Другие статьи журнала">/);
    assert.match(html, /href="\/journal\/first"[^>]*>.*Предыдущая статья.*Первая<\/span>/);
    assert.match(html, /href="\/journal\/last"[^>]*>.*Следующая статья.*Последняя<\/span>/);

    const english = await (await render("/journal/first?lang=en")).text();
    assert.match(english, /href="\/journal\/middle\?lang=en"[^>]*>.*Next article.*Средняя EN<\/span>/);
    assert.doesNotMatch(english, /Previous article/);
  } finally {
    restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("journal admin previews drafts and links to published articles", async () => {
  const [form, dashboard] = await Promise.all([
    readFile(new URL("app/journal/admin/journal-article-form.tsx", projectRoot), "utf8"),
    readFile(new URL("app/journal/admin/journal-admin-dashboard.tsx", projectRoot), "utf8"),
  ]);
  assert.match(form, /className="journal-admin-preview"/);
  assert.match(form, /<ArticleBody body=\{previewBody\} \/>/);
  assert.match(form, /setDraft\(readDraft\(event\.currentTarget\)\)/);
  assert.match(form, /setPreviewLang\(lang\)/);
  assert.match(dashboard, /className="journal-admin-open"/);
  assert.match(dashboard, /href=\{journalArticlePath\(entry\.slug\)\}/);
  assert.match(dashboard, /onClick=\{\(\) => setEditingArticle\(entry\)\}/);
  assert.match(dashboard, /initialArticle=\{editingArticle\}/);
});

test("the about carousel photo follows the pointer while it is dragged", async () => {
  const [page, css] = await Promise.all([
    readFile(new URL("app/home-client.tsx", projectRoot), "utf8"),
    readFile(new URL("app/globals.css", projectRoot), "utf8"),
  ]);
  assert.match(page, /onPointerMove=\{handleAboutPointerMove\}/);
  assert.match(page, /style\.setProperty\("--dx"/);
  assert.match(css, /\.about-photo\.is-active \{ transform: translateX\(var\(--dx, 0px\)\)/);
  assert.match(css, /\.about-photo\.is-dragging \{ transition: none; \}/);
  assert.match(css, /\.about-photos \{[^}]*touch-action: pan-y/);
});

test("keeps core client interactions wired", async () => {
  const [page, header, css] = await Promise.all([
    readFile(new URL("app/home-client.tsx", projectRoot), "utf8"),
    readFile(new URL("app/site-header.tsx", projectRoot), "utf8"),
    readFile(new URL("app/globals.css", projectRoot), "utf8"),
  ]);

  assert.match(page, /type Language = "ru" \| "en"/);
  assert.match(page, /onLanguageChange=\{changeLanguage\}/);
  assert.match(page, /url\.searchParams\.set\("lang", "en"\)/);
  assert.match(page, /window\.history\.replaceState/);
  assert.match(header, /onLanguageChange\(next\)/);
  assert.match(header, /setMenuOpen/);
  assert.match(header, /aria-expanded/);
  assert.match(header, /document\.documentElement\.lang = language/);
  assert.match(page, /setOpenService/);
  assert.match(page, /aboutPhotos/);
  assert.match(page, /setAboutPhotoIndex/);
  assert.match(page, /Дипломы и сертификаты/);
  assert.match(page, /setCertificateIndex/);
  assert.match(page, /articlesGridRef/);
  assert.match(page, /scrollJournal/);
  assert.match(page, /journal-nav/);
  assert.match(page, /journalArticlePath\(article\.slug, language\)/);
  assert.match(page, /from "@\/lib\/articles"/);
  assert.match(page, /SiteBrand/);
  assert.match(page, /<SiteHeader/);
  assert.match(page, /event\.preventDefault\(\)/);
  assert.match(page, /name="date"/);
  assert.match(page, /name="time"/);
  assert.match(page, /className="floating-note floating-note-bottom"/);
  assert.match(page, /href=\{"#service-"/);
  assert.match(page, /setOpenService\(services\[0\]\.number\)/);
  assert.match(page, /function ServiceSubItem/);
  assert.match(page, /service-subitems/);
  assert.match(page, /extraServices\.map/);
  assert.match(page, /Выбрать время и дату/);
  assert.match(css, /\.journal-carousel/);
  assert.match(css, /\.articles-grid/);
  assert.match(css, /scroll-snap-type: x mandatory/);
  assert.match(css, /@media \(max-width: 650px\)/);
  assert.match(css, /@import "\.\.\/opendesign\/root-ritual\/tokens\.css"/);
});

test("ships a complete OpenDesign design-system package", async () => {
  const [manifestText, design, tokens] = await Promise.all([
    readFile(new URL("manifest.json", designSystemRoot), "utf8"),
    readFile(new URL("DESIGN.md", designSystemRoot), "utf8"),
    readFile(new URL("tokens.css", designSystemRoot), "utf8"),
  ]);
  const manifest = JSON.parse(manifestText);

  assert.equal(manifest.schemaVersion, "od-design-system-project/v1");
  assert.equal(manifest.id, "root-ritual");
  assert.equal(manifest.files.design, "DESIGN.md");
  assert.equal(manifest.files.tokens, "tokens.css");
  assert.ok((design.match(/^## /gm) ?? []).length >= 7);

  const requiredTokens = [
    "--bg", "--surface", "--surface-warm", "--fg", "--fg-2", "--muted",
    "--meta", "--border", "--border-soft", "--accent", "--accent-on",
    "--accent-hover", "--accent-active", "--success", "--warn", "--danger",
    "--font-display", "--font-body", "--font-mono", "--text-xs", "--text-sm",
    "--text-base", "--text-lg", "--text-xl", "--text-2xl", "--text-3xl",
    "--text-4xl", "--leading-body", "--leading-tight", "--tracking-display",
    "--space-1", "--space-2", "--space-3", "--space-4", "--space-5",
    "--space-6", "--space-8", "--space-12", "--section-y-desktop",
    "--section-y-tablet", "--section-y-phone", "--radius-sm", "--radius-md",
    "--radius-lg", "--radius-pill", "--elev-flat", "--elev-ring",
    "--elev-raised", "--focus-ring", "--motion-fast", "--motion-base",
    "--ease-standard", "--container-max", "--container-gutter-desktop",
    "--container-gutter-tablet", "--container-gutter-phone",
  ];
  for (const token of requiredTokens) {
    assert.match(tokens, new RegExp(`${token.replaceAll("-", "\\-")}\\s*:`));
  }
});

// A slot safely in the future (Mondays at 10:00, Los Angeles).
const FUTURE_DATE = "2030-11-04";

test("accepts a booking request as pending without a calendar event", async () => {
  const response = await postBooking({
    name: "Test Person",
    contactType: "phone",
    contact: "+1 555 000 0000",
    email: "test@example.com",
    date: FUTURE_DATE,
    time: "10:00",
    service: "Full hair restoration ritual",
    message: "hello",
    language: "en",
  });

  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "pending");
  assert.equal(body.contactType, "phone");
  assert.equal(body.persisted, false); // no DATABASE_URL in tests
  assert.equal(body.calendarUrl, undefined);
  assert.equal(body.calendarEvent, undefined);
});

test("validates the phone / Instagram contact and the slot", async () => {
  const base = {
    name: "Test Person",
    date: FUTURE_DATE,
    time: "10:00",
    language: "en",
  };

  const badHandle = await postBooking({ ...base, contactType: "instagram", contact: "not a handle!" });
  assert.equal(badHandle.status, 400);
  const badHandleBody = await badHandle.json();
  assert.equal(badHandleBody.field, "contact");
  assert.match(badHandleBody.error, /Instagram/);

  const badPhone = await postBooking({ ...base, contactType: "phone", contact: "12" });
  assert.equal(badPhone.status, 400);
  assert.match((await badPhone.json()).error, /phone/);

  const badEmail = await postBooking({ ...base, contact: "@olga.client", email: "nope" });
  assert.equal(badEmail.status, 400);

  const past = await postBooking({ ...base, contact: "+13105550123", date: "2020-01-06" });
  assert.equal(past.status, 400);

  const instagram = await postBooking({ ...base, contactType: "instagram", contact: "https://instagram.com/Olga.Client" });
  assert.equal(instagram.status, 201);
  assert.equal((await instagram.json()).contactType, "instagram");
});

test("rejects an incomplete booking request", async () => {
  const response = await postBooking({ name: "Only a name" });

  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.error, /required/);
});

// Saturday visits are by request (no fixed slot); Sunday is a day off.
const SATURDAY_DATE = "2030-11-02";
const SUNDAY_DATE = "2030-11-03";

test("accepts a Saturday by-request booking and rejects fixed Saturday slots", async () => {
  const base = {
    name: "Test Person",
    contactType: "phone",
    contact: "+13105550123",
    service: "Full hair restoration ritual",
    language: "en",
  };

  const request = await postBooking({
    ...base,
    date: SATURDAY_DATE,
    time: "",
    preferredWindow: "morning",
  });
  assert.equal(request.status, 201);
  const body = await request.json();
  assert.equal(body.ok, true);
  assert.equal(body.status, "pending");

  // No window is fine too.
  const anyWindow = await postBooking({ ...base, date: SATURDAY_DATE, time: "" });
  assert.equal(anyWindow.status, 201);

  const withTime = await postBooking({ ...base, date: SATURDAY_DATE, time: "10:00" });
  assert.equal(withTime.status, 400);
  assert.match((await withTime.json()).error, /by request/);

  const sunday = await postBooking({ ...base, date: SUNDAY_DATE, time: "10:00" });
  assert.equal(sunday.status, 400);
  assert.match((await sunday.json()).error, /day off/);

  const weekdayNoTime = await postBooking({ ...base, date: FUTURE_DATE, time: "" });
  assert.equal(weekdayNoTime.status, 400);

  const badWindow = await postBooking({
    ...base,
    date: SATURDAY_DATE,
    time: "",
    preferredWindow: "night",
  });
  assert.equal(badWindow.status, 400);

  const pastSaturday = await postBooking({ ...base, date: "2020-01-04", time: "" });
  assert.equal(pastSaturday.status, 400);
});

test("wires the booking form to the pending flow and the contact toggle", async () => {
  const [page, route, bookingsLib, email] = await Promise.all([
    readFile(new URL("app/home-client.tsx", projectRoot), "utf8"),
    readFile(new URL("app/api/bookings/route.ts", projectRoot), "utf8"),
    readFile(new URL("lib/bookings.ts", projectRoot), "utf8"),
    readFile(new URL("lib/email.ts", projectRoot), "utf8"),
  ]);

  assert.match(page, /fetch\("\/api\/bookings"/);
  assert.match(page, /name="email"/);
  assert.match(page, /name="contactType"/);
  assert.match(page, /setContactType\(type\)/);
  assert.match(page, /role="radiogroup"/);
  assert.match(page, /aria-checked=\{contactType === type\}/);
  assert.match(page, /onKeyDown=\{handleContactTypeKey\}/);
  assert.match(page, /contactType === "phone" \? "tel" : "text"/);
  assert.match(page, /t\.booking\.emailHint/);
  assert.match(page, /t\.booking\.successInstagram/);
  assert.match(page, /t\.booking\.successPhone/);
  assert.doesNotMatch(page, /inviteUrl/);
  // Saturday by-request flow: window select instead of the slot grid, the
  // updated schedule, and the shared address constant (with USA).
  assert.match(page, /name="preferredWindow"/);
  assert.match(page, /t\.booking\.saturdayNote/);
  assert.match(page, /t\.booking\.successTextSaturday/);
  assert.match(page, /saturdaySelected/);
  assert.match(page, /Сб — по запросу/);
  assert.match(page, /Sat by request/);
  assert.match(page, /address: ADDRESS/);
  assert.match(route, /export async function POST/);
  assert.match(route, /createBooking/);
  assert.match(route, /parseContact/);
  assert.match(route, /preferredWindow/);
  assert.match(route, /dayOfWeek/);
  assert.doesNotMatch(route, /createCalendarEvent/);
  assert.match(bookingsLib, /getDb\(\)/);
  assert.match(bookingsLib, /status: "pending"/);
  assert.match(email, /buildCalendarInviteUrl/);
  assert.match(email, /buildIcs/);
  assert.match(email, /attachments/);
});

test("a submitted booking emails Olga and the client but creates no calendar event", async () => {
  process.env.GOOGLE_OAUTH_CLIENT_ID = "test-client";
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = "test-secret";
  process.env.GOOGLE_OAUTH_REFRESH_TOKEN = "test-refresh";
  process.env.GOOGLE_CALENDAR_ID = "primary";
  process.env.BOOKING_NOTIFY_EMAIL = "olga@example.com";
  process.env.EMAIL_API_URL = "https://mail.example.test/emails";
  process.env.EMAIL_API_KEY = "k";
  process.env.EMAIL_FROM = "OZ SPA <booking@example.com>";
  process.env.ADMIN_ALERT_EMAIL = "admin@example.com";
  const errors = [];
  const realError = console.error;
  console.error = (...args) => errors.push(args.join(" "));

  let tokenHits = 0;
  let eventHits = 0;
  let availabilityHits = 0;
  let emailHits = 0;
  const emails = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    if (u.includes("oauth2.googleapis.com/token")) {
      tokenHits += 1;
      return new Response(
        JSON.stringify({ access_token: "test-access", token_type: "Bearer" }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("events?")) {
      availabilityHits += 1;
      return new Response(
        JSON.stringify({ items: [] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("calendar/v3/calendars/")) {
      eventHits += 1;
      return new Response(
        JSON.stringify({
          id: "evt-123",
          htmlLink: "https://calendar.google.com/event?eid=evt-123&source=oz",
          icalLink: "https://www.google.com/calendar/ical/primary/events/basic",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    if (u.includes("mail.example.test")) {
      emailHits += 1;
      emails.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response(JSON.stringify({ id: "mail-1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response("not found", { status: 404 });
  };
  try {
    const response = await postBooking({
      name: "Test Person",
      contactType: "instagram",
      contact: "@test.person",
      email: "client@example.com",
      date: FUTURE_DATE,
      time: "10:00",
      service: "Consultation",
      message: "hello",
      language: "en",
    });

    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.status, "pending");
    assert.equal(tokenHits, 1); // only the availability guard talks to Google
    assert.equal(availabilityHits, 1);
    assert.equal(eventHits, 0); // the event is created on Olga's confirmation
    assert.equal(emailHits, 3); // Olga + client "request received" + admin alert
    assert.equal(body.notify.practitioner.ok, true);
    assert.equal(body.notify.client.ok, true);
    assert.equal(body.notify.alert.ok, true);
    assert.equal(body.persisted, false);
    assert.equal(body.dbError, "not_configured");

    const olga = emails.find((mail) => mail.to === "olga@example.com");
    const client = emails.find((mail) => mail.to === "client@example.com");
    const alert = emails.find((mail) => mail.to === "admin@example.com");
    assert.match(olga.subject, /свяжитесь с клиентом сами/);
    assert.match(olga.html, /Instagram: @test\.person/);
    // Not saved: no manage link, but everything Olga needs to act by herself.
    assert.doesNotMatch(olga.html, /booking\/manage/);
    assert.doesNotMatch(olga.html, /[Бб]аз[аы] данных|database/i);
    assert.match(olga.html, /не сохранилась в системе из-за технической ошибки/);
    assert.match(olga.html, /href="https:\/\/ig\.me\/m\/test\.person"/);
    assert.match(olga.html, /href="mailto:client@example\.com"/);
    assert.match(olga.html, /href="https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
    assert.match(olga.html, /Добавить в мой календарь/);
    assert.match(client.subject, /Request received/);
    assert.equal(client.attachments, undefined);
    assert.match(alert.subject, /Booking not saved: not_configured/);
    assert.match(alert.html, /DATABASE_URL/);
    assert.ok(
      errors.some((line) => line.includes("[bookings] could not save booking request") && line.includes("not_configured")),
      "the save failure is logged with console.error",
    );
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
    for (const key of [
      "ADMIN_ALERT_EMAIL",
      "GOOGLE_OAUTH_CLIENT_ID",
      "GOOGLE_OAUTH_CLIENT_SECRET",
      "GOOGLE_OAUTH_REFRESH_TOKEN",
      "GOOGLE_CALENDAR_ID",
      "BOOKING_NOTIFY_EMAIL",
      "EMAIL_API_URL",
      "EMAIL_API_KEY",
      "EMAIL_FROM",
    ]) {
      delete process.env[key];
    }
  }
});

// A small helper to drive any API route through the built worker (with the
// per-call cache-bust trick the booking tests already use).
async function callApi(path, init) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}-api`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, init ?? {}),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

function mockCalendar({ busyEvents = [] } = {}) {
  let tokenHits = 0;
  let eventHits = 0;
  let availabilityHits = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("oauth2.googleapis.com/token")) {
      tokenHits += 1;
      return new Response(
        JSON.stringify({ access_token: "test-access", token_type: "Bearer" }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    // The availability guard lists a day's events (GET .../events?timeMin=…).
    if (u.includes("events?")) {
      availabilityHits += 1;
      return new Response(
        JSON.stringify({ items: busyEvents }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    // The server-created event is a POST to .../events with no query string.
    if (u.includes("calendar/v3/calendars/")) {
      eventHits += 1;
      return new Response(
        JSON.stringify({
          id: "evt-123",
          htmlLink: "https://calendar.google.com/event?eid=evt-123&source=oz",
          icalLink: "https://www.google.com/calendar/ical/primary/events/basic",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }
    return new Response("not found", { status: 404 });
  };
  return {
    restore() {
      globalThis.fetch = realFetch;
    },
    stats: () => ({ tokenHits, eventHits, availabilityHits }),
  };
}

// 2030-11-04 08:00–12:00 local (America/Los_Angeles, PST) → slots 10:00 & 11:00 busy.
const busyEvent = {
  start: { dateTime: "2030-11-04T16:00:00Z" },
  end: { dateTime: "2030-11-04T20:00:00Z" },
  status: "confirmed",
  summary: "existing appointment",
};

test("rejects a booking when the slot is already busy on Olya's calendar", async () => {
  process.env.GOOGLE_OAUTH_CLIENT_ID = "test-client";
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = "test-secret";
  process.env.GOOGLE_OAUTH_REFRESH_TOKEN = "test-refresh";
  process.env.GOOGLE_CALENDAR_ID = "primary";

  const mock = mockCalendar({ busyEvents: [busyEvent] });
  try {
    const response = await postBooking({
      name: "Test Person",
      contact: "+1 555 000 0000",
      email: "client@example.com",
      date: FUTURE_DATE,
      time: "10:00",
      service: "Consultation",
      message: "hello",
      language: "en",
    });

    assert.equal(response.status, 409);
    const body = await response.json();
    assert.equal(body.ok, false);
    assert.match(String(body.error), /already booked|занято/i);
    // The guard must stop the server event from being created.
    assert.equal(mock.stats().eventHits, 0);
    assert.ok(mock.stats().availabilityHits >= 1);
  } finally {
    mock.restore();
    for (const key of [
      "GOOGLE_OAUTH_CLIENT_ID",
      "GOOGLE_OAUTH_CLIENT_SECRET",
      "GOOGLE_OAUTH_REFRESH_TOKEN",
      "GOOGLE_CALENDAR_ID",
    ]) {
      delete process.env[key];
    }
  }
});

test("exposes calendar availability for a chosen date", async () => {
  process.env.GOOGLE_OAUTH_CLIENT_ID = "test-client";
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = "test-secret";
  process.env.GOOGLE_OAUTH_REFRESH_TOKEN = "test-refresh";
  process.env.GOOGLE_CALENDAR_ID = "primary";

  const mock = mockCalendar({ busyEvents: [busyEvent] });
  try {
    const response = await callApi(
      `/api/bookings/availability?date=${FUTURE_DATE}&slots=10:00,11:00,12:00`,
      { method: "GET" },
    );

    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.ok(body.busy.includes("10:00"));
    assert.ok(body.busy.includes("11:00"));
    assert.ok(!body.busy.includes("12:00"));
    assert.ok(mock.stats().availabilityHits >= 1);
  } finally {
    mock.restore();
    for (const key of [
      "GOOGLE_OAUTH_CLIENT_ID",
      "GOOGLE_OAUTH_CLIENT_SECRET",
      "GOOGLE_OAUTH_REFRESH_TOKEN",
      "GOOGLE_CALENDAR_ID",
    ]) {
      delete process.env[key];
    }
  }
});

test("checks calendar availability against the selected treatment's duration", async () => {
  process.env.GOOGLE_OAUTH_CLIENT_ID = "test-client";
  process.env.GOOGLE_OAUTH_CLIENT_SECRET = "test-secret";
  process.env.GOOGLE_OAUTH_REFRESH_TOKEN = "test-refresh";
  process.env.GOOGLE_CALENDAR_ID = "primary";

  // 2030-11-04 13:00–14:00 local (PST) — next to the morning busyEvent.
  const afternoonEvent = {
    start: { dateTime: "2030-11-04T21:00:00Z" },
    end: { dateTime: "2030-11-04T22:00:00Z" },
    status: "confirmed",
  };
  const mock = mockCalendar({ busyEvents: [busyEvent, afternoonEvent] });
  try {
    // A one-hour visit at 12:00 ends exactly when the afternoon event starts.
    const hour = await callApi(
      `/api/bookings/availability?date=${FUTURE_DATE}&slots=12:00`,
      { method: "GET" },
    );
    assert.equal(hour.status, 200);
    assert.deepEqual((await hour.json()).busy, []);

    // The same start for a 3-hour treatment (12:00–15:00) overlaps it.
    const ritual = await callApi(
      `/api/bookings/availability?date=${FUTURE_DATE}&slots=12:00&minutes=180`,
      { method: "GET" },
    );
    assert.equal(ritual.status, 200);
    assert.deepEqual((await ritual.json()).busy, ["12:00"]);

    // POST refuses a start where the treatment can't fit before 18:00 …
    const late = await postBooking({
      name: "Test Person",
      contactType: "phone",
      contact: "+1 555 000 0000",
      date: FUTURE_DATE,
      time: "17:00",
      service: "Full hair restoration ritual",
      language: "en",
    });
    assert.equal(late.status, 400);
    assert.match(String((await late.json()).error), /10AM to 6PM/);

    // … and refuses a start whose duration overlaps a busy event (11:00–14:00
    // runs into the 08:00–12:00 appointment).
    const overlap = await postBooking({
      name: "Test Person",
      contactType: "phone",
      contact: "+1 555 000 0000",
      date: FUTURE_DATE,
      time: "11:00",
      service: "Полный ритуал восстановления волос",
      language: "ru",
    });
    assert.equal(overlap.status, 409);
    assert.match(String((await overlap.json()).error), /занято/i);
    assert.equal(mock.stats().eventHits, 0); // never creates an event
  } finally {
    mock.restore();
    for (const key of [
      "GOOGLE_OAUTH_CLIENT_ID",
      "GOOGLE_OAUTH_CLIENT_SECRET",
      "GOOGLE_OAUTH_REFRESH_TOKEN",
      "GOOGLE_CALENDAR_ID",
    ]) {
      delete process.env[key];
    }
  }
});

test("booking form greys out busy slots from the availability endpoint", async () => {
  const [page, route, availability, google] = await Promise.all([
    readFile(new URL("app/home-client.tsx", projectRoot), "utf8"),
    readFile(new URL("app/api/bookings/route.ts", projectRoot), "utf8"),
    readFile(
      new URL("app/api/bookings/availability/route.ts", projectRoot),
      "utf8",
    ),
    readFile(new URL("lib/google.ts", projectRoot), "utf8"),
  ]);

  assert.match(page, /fetch\(`\/api\/bookings\/availability\?/);
  assert.match(page, /busySlots/);
  assert.match(page, /t\.booking\.busy/);
  assert.match(page, /disabled=\{busy\}/);
  assert.match(route, /slotAvailability/);
  assert.match(route, /status: 409/);
  assert.match(availability, /fetchBusySlotsForDay/);
  assert.match(availability, /confirmedIntervalsForDay/);
  assert.match(google, /fetchBusySlotsForDay/);
  assert.match(google, /events\?/);
});

test("the booking form picks the treatment first and checks the calendar for its duration", async () => {
  const [page, route, availability, google, services, slots] = await Promise.all([
    readFile(new URL("app/home-client.tsx", projectRoot), "utf8"),
    readFile(new URL("app/api/bookings/route.ts", projectRoot), "utf8"),
    readFile(
      new URL("app/api/bookings/availability/route.ts", projectRoot),
      "utf8",
    ),
    readFile(new URL("lib/google.ts", projectRoot), "utf8"),
    readFile(new URL("lib/services.ts", projectRoot), "utf8"),
    readFile(new URL("lib/slots.ts", projectRoot), "utf8"),
  ]);

  // The treatment select drives the offered times and the availability check.
  assert.match(page, /selectedService/);
  assert.match(page, /serviceDuration/);
  assert.match(page, /minutes: String\(serviceDuration\)/);
  assert.match(page, /pickServiceFirst/);
  // The form renders the treatment before the date/time inputs.
  const html = await (await render("/")).text();
  const serviceAt = html.indexOf('name="service"');
  const dateAt = html.indexOf('name="date"');
  const timeAt = html.indexOf('name="time"');
  assert.ok(serviceAt >= 0 && dateAt >= 0 && timeAt >= 0);
  assert.ok(serviceAt < dateAt, "treatment must come before date");
  assert.ok(serviceAt < timeAt, "treatment must come before time");
  assert.match(html, /Подравнивание кончиков · 30 мин/);
  // Server side: duration-aware availability, working-day guard, overlap.
  assert.match(availability, /parseMinutes/);
  assert.match(google, /slotMinutes/);
  assert.match(route, /serviceMinutes\(service\)/);
  assert.match(route, /fitsWorkingDay/);
  assert.match(services, /DEFAULT_SERVICE_MINUTES/);
  assert.match(slots, /slotsForDuration/);
});

test("maps every treatment to its duration and generates fitting slots", tsOnly, async () => {
  const {
    DEFAULT_SERVICE_MINUTES,
    SERVICES,
    findService,
    formatDuration,
    serviceMinutes,
  } = await importLib("services");
  const { TIME_SLOTS, fitsWorkingDay, slotsForDuration } = await importLib("slots");

  // The practice's published treatment durations.
  const expected = {
    "Диагностика кожи головы и волос": 60,
    "Scalp and hair diagnosis": 60,
    "Детокс кожи головы и балансирующий ритуал": 90,
    "Scalp detox and balancing ritual": 90,
    "Полный ритуал восстановления волос": 180,
    "Full hair restoration ritual": 180,
    "Базовое восстановление": 120,
    "Окрашивание в один тон + базовый уход": 240,
    "Single-tone colour and basic care": 240,
    "Окрашивание в один тон + полное восстановление": 240,
    "Single-tone colour and full restoration": 240,
    "Мытьё и укладка по типу волос": 90,
    "Подравнивание кончиков": 30,
    Trim: 30,
    "Укладка": 90,
    Styling: 90,
    "Пока не знаю": DEFAULT_SERVICE_MINUTES,
  };
  for (const [label, minutes] of Object.entries(expected)) {
    assert.equal(serviceMinutes(label), minutes, label);
  }
  // Matching tolerates case / "ё" / whitespace but stays exact — no prefixes.
  assert.equal(serviceMinutes("  УКЛАДКА "), 90);
  assert.equal(serviceMinutes("Диагностика"), DEFAULT_SERVICE_MINUTES);
  assert.equal(serviceMinutes("Something else"), DEFAULT_SERVICE_MINUTES);
  assert.equal(findService("Full hair restoration ritual")?.id, "full-ritual");
  assert.equal(findService("Nope"), null);
  assert.equal(formatDuration(30, "ru"), "30 мин");
  assert.equal(formatDuration(90, "ru"), "1,5 ч");
  assert.equal(formatDuration(60, "en"), "1 hr");
  assert.equal(formatDuration(90, "en"), "1.5 hrs");

  // Starts run 10:00–18:00 in 30-minute steps, only where the whole treatment
  // still fits the working day.
  assert.deepEqual(slotsForDuration(60), TIME_SLOTS);
  assert.equal(TIME_SLOTS[0], "10:00");
  assert.equal(TIME_SLOTS.at(-1), "17:00");
  assert.deepEqual(slotsForDuration(240), [
    "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00",
  ]);
  assert.equal(slotsForDuration(30).at(-1), "17:30");
  assert.equal(fitsWorkingDay("17:00", 60), true);
  assert.equal(fitsWorkingDay("17:30", 60), false);
  assert.equal(fitsWorkingDay("14:00", 240), true);
  assert.equal(fitsWorkingDay("14:30", 240), false);
  assert.equal(fitsWorkingDay("09:30", 30), false);
  for (const service of SERVICES) {
    assert.ok(slotsForDuration(service.minutes).length > 0, service.id);
  }
});

function withEnv(values) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    process.env[key] = value;
  }
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

test("protects the bookings inbox with ADMIN_API_TOKEN", async () => {
  const unset = await callApi("/api/bookings", { method: "GET" });
  assert.equal(unset.status, 401); // deny by default when the token is not configured

  const restore = withEnv({ ADMIN_API_TOKEN: "admin-secret" });
  try {
    const wrong = await callApi("/api/bookings", {
      method: "GET",
      headers: { authorization: "Bearer nope" },
    });
    assert.equal(wrong.status, 401);

    const right = await callApi("/api/bookings", {
      method: "GET",
      headers: { authorization: "Bearer admin-secret" },
    });
    assert.equal(right.status, 200);
    assert.ok(Array.isArray((await right.json()).bookings));
  } finally {
    restore();
  }
});

test("journal admin key creates, reorders, and deletes entries", async () => {
  const dashboard = readFileSync(
    new URL("../app/journal/admin/journal-admin-dashboard.tsx", import.meta.url),
    "utf8",
  );
  assert.match(dashboard, /onPointerDown/);
  assert.match(dashboard, /Save this order\./);
  const realCatalog = readFileSync(new URL("../content/journal.json", import.meta.url));
  const sample = {
    slug: "temp-admin-article",
    tag: { ru: "Черновик", en: "Draft" },
    title: { ru: "Временная статья", en: "Temporary article" },
    text: { ru: "Коротко.", en: "Short." },
    time: { ru: "4 минуты чтения", en: "4 min read" },
    body: { ru: ["Абзац."], en: ["Paragraph."] },
  };
  const dir = mkdtempSync(join(tmpdir(), "oz-journal-"));
  const catalogPath = join(dir, "journal.json");
  writeFileSync(
    catalogPath,
    JSON.stringify({
      articles: [
        { ...sample, slug: "keep-me" },
        { ...sample, slug: "drop-me" },
      ],
    }),
  );
  const restore = withEnv({
    ADMIN_API_TOKEN: "admin-secret",
    JOURNAL_CATALOG_PATH: catalogPath,
  });
  const jsonHeaders = {
    "content-type": "application/json",
    authorization: "Bearer admin-secret",
  };
  const slugs = () => {
    const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
    return catalog.articles.map((entry) => entry.slug);
  };
  try {
    const unlockMissing = await callApi("/api/journal", { method: "GET" });
    assert.equal(unlockMissing.status, 401);

    const unlockWrong = await callApi("/api/journal", {
      method: "GET",
      headers: { authorization: "Bearer nope" },
    });
    assert.equal(unlockWrong.status, 401);

    const unlock = await callApi("/api/journal", {
      method: "GET",
      headers: { authorization: "Bearer admin-secret" },
    });
    assert.equal(unlock.status, 200);
    assert.equal((await unlock.json()).ok, true);

    const missing = await callApi("/api/journal", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug: "drop-me" }),
    });
    assert.equal(missing.status, 401);

    const wrong = await callApi("/api/journal", {
      method: "DELETE",
      headers: { ...jsonHeaders, authorization: "Bearer nope" },
      body: JSON.stringify({ slug: "drop-me" }),
    });
    assert.equal(wrong.status, 401);

    const removed = await callApi("/api/journal", {
      method: "DELETE",
      headers: jsonHeaders,
      body: JSON.stringify({ slug: "drop-me" }),
    });
    assert.equal(removed.status, 200);
    assert.deepEqual(slugs(), ["keep-me"]);

    const created = await callApi("/api/journal", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify(sample),
    });
    assert.equal(created.status, 201);
    assert.deepEqual(slugs(), ["keep-me", "temp-admin-article"]);

    const invalid = await callApi("/api/journal", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({
        ...sample,
        slug: "temp-invalid-article",
        text: { ru: "я".repeat(501), en: "x".repeat(501) },
      }),
    });
    assert.equal(invalid.status, 400);
    const invalidBody = await invalid.json();
    assert.equal(invalidBody.field, "text");
    assert.match(invalidBody.message, /Teaser must be 500 characters or fewer/);
    assert.deepEqual(slugs(), ["keep-me", "temp-admin-article"]);

    const duplicate = await callApi("/api/journal", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify(sample),
    });
    assert.equal(duplicate.status, 409);

    const reorderMissing = await callApi("/api/journal", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slugs: ["temp-admin-article", "keep-me"] }),
    });
    assert.equal(reorderMissing.status, 401);

    const reorderInvalid = await callApi("/api/journal", {
      method: "PUT",
      headers: jsonHeaders,
      body: JSON.stringify({ slugs: ["keep-me"] }),
    });
    assert.equal(reorderInvalid.status, 400);
    assert.deepEqual(slugs(), ["keep-me", "temp-admin-article"]);

    const reordered = await callApi("/api/journal", {
      method: "PUT",
      headers: jsonHeaders,
      body: JSON.stringify({ slugs: ["temp-admin-article", "keep-me"] }),
    });
    assert.equal(reordered.status, 200);
    assert.equal((await reordered.json()).ok, true);
    assert.deepEqual(slugs(), ["temp-admin-article", "keep-me"]);
  } finally {
    restore();
    rmSync(dir, { recursive: true, force: true });
    assert.equal(readFileSync(new URL("../content/journal.json", import.meta.url)).equals(realCatalog), true);
  }
});

test("journal edits require the admin key and preserve article URLs and order", async () => {
  const article = {
    slug: "edit-me",
    tag: { ru: "Уход", en: "Care" },
    title: { ru: "Заголовок", en: "Title" },
    text: { ru: "Описание", en: "Teaser" },
    time: { ru: "3 минуты", en: "3 min" },
    byline: { ru: "Автор", en: "Author" },
    body: { ru: ["Старый текст."], en: ["Old text."] },
  };
  const untouched = { ...article, slug: "leave-me" };
  const updated = {
    ...article,
    title: { ru: "Новый заголовок", en: "New title" },
    byline: { ru: "Новый автор", en: "New author" },
    body: { ru: ["Новый текст."], en: ["New text."] },
  };
  const dir = mkdtempSync(join(tmpdir(), "oz-journal-edit-"));
  const catalogPath = join(dir, "journal.json");
  writeFileSync(catalogPath, JSON.stringify({ articles: [untouched, article] }));
  const restore = withEnv({ ADMIN_API_TOKEN: "admin-secret", JOURNAL_CATALOG_PATH: catalogPath });
  const headers = { "content-type": "application/json", authorization: "Bearer admin-secret" };
  const patch = (slug, next, customHeaders = headers) => callApi("/api/journal", {
    method: "PATCH",
    headers: customHeaders,
    body: JSON.stringify({ slug, article: next }),
  });
  const articles = () => JSON.parse(readFileSync(catalogPath, "utf8")).articles;

  try {
    assert.equal((await patch(article.slug, updated, { "content-type": "application/json" })).status, 401);
    assert.equal((await patch(article.slug, updated, { ...headers, authorization: "Bearer wrong" })).status, 401);
    assert.equal((await patch(article.slug, { ...updated, slug: "renamed" })).status, 400);
    assert.equal((await patch(article.slug, { ...updated, title: { ru: "", en: "Title" } })).status, 400);
    assert.equal((await patch("missing", { ...updated, slug: "missing" })).status, 404);
    assert.deepEqual(articles(), [untouched, article]);

    assert.equal((await patch(article.slug, updated)).status, 200);
    assert.deepEqual(articles(), [untouched, updated]);
    const russian = await (await render("/journal/edit-me")).text();
    const english = await (await render("/journal/edit-me?lang=en")).text();
    assert.match(russian, /Новый заголовок/);
    assert.match(russian, /Новый текст\./);
    assert.match(english, /New title/);
    assert.match(english, /New text\./);

    const russianOnly = {
      ...updated,
      tag: { ru: "Уход", en: "" },
      title: { ru: "Только по-русски", en: "" },
      text: { ru: "Описание", en: "" },
      time: { ru: "3 минуты", en: "" },
      byline: { ru: "Автор", en: "" },
      body: { ru: ["Русский текст."], en: [] },
    };
    assert.equal((await patch(article.slug, russianOnly)).status, 200);
    assert.deepEqual(articles(), [untouched, russianOnly]);
    const fallback = await (await render("/journal/edit-me?lang=en")).text();
    assert.match(fallback, /Только по-русски/);
    assert.match(fallback, /This article is not yet available in English/);
  } finally {
    restore();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("outbox claim / ack require OUTBOX_API_TOKEN and validate the channel", async () => {
  const json = { "content-type": "application/json" };
  const unset = await callApi("/api/outbox/claim", { method: "POST", headers: json, body: "{}" });
  assert.equal(unset.status, 401);

  const restore = withEnv({ OUTBOX_API_TOKEN: "outbox-secret" });
  try {
    const auth = { ...json, authorization: "Bearer outbox-secret" };
    const missing = await callApi("/api/outbox/claim", { method: "POST", headers: json, body: "{}" });
    assert.equal(missing.status, 401);

    const badChannel = await callApi("/api/outbox/claim", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ channel: "fax" }),
    });
    assert.equal(badChannel.status, 400);

    // Authorized, but no database in tests -> 503 rather than a crash.
    const claim = await callApi("/api/outbox/claim", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ channel: "sms", limit: 5 }),
    });
    assert.equal(claim.status, 503);

    const ackNoAuth = await callApi("/api/outbox/1/ack", {
      method: "POST",
      headers: json,
      body: JSON.stringify({ claim: "x", result: "sent" }),
    });
    assert.equal(ackNoAuth.status, 401);

    const ack = await callApi("/api/outbox/1/ack", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ claim: "x", result: "sent" }),
    });
    assert.equal(ack.status, 503);
  } finally {
    restore();
  }
});

test("booking pages only render on GET; actions are POSTs that redirect back", async () => {
  const manage = await callApi("/booking/manage?id=1&t=abc", {
    method: "GET",
    headers: { accept: "text/html" },
  });
  assert.equal(manage.status, 200);
  assert.match(await manage.text(), /База данных недоступна/);

  const view = await callApi("/booking/view?id=1&v=abc", {
    method: "GET",
    headers: { accept: "text/html" },
  });
  assert.equal(view.status, 200);
  assert.match(await view.text(), /temporarily unavailable/);

  const formPost = await callApi("/api/bookings/1/confirm", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: "token=abc",
  });
  assert.equal(formPost.status, 303);
  const location = new URL(formPost.headers.get("location"));
  assert.equal(location.pathname, "/booking/manage");
  assert.equal(location.searchParams.get("id"), "1");
  assert.equal(location.searchParams.get("t"), "abc");
  assert.equal(location.searchParams.get("error"), "unavailable");

  const jsonPost = await callApi("/api/bookings/1/decline", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: "abc" }),
  });
  assert.equal(jsonPost.status, 503);
  assert.equal((await jsonPost.json()).error, "unavailable");

  const badDecision = await callApi("/api/bookings/1/respond", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: "abc", decision: "maybe" }),
  });
  assert.equal(badDecision.status, 400);

  const badSlot = await callApi("/api/bookings/1/propose", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: "abc", date: "soon", time: "10:00" }),
  });
  assert.equal(badSlot.status, 400);

  const ics = await callApi("/api/bookings/1/ics", { method: "GET" });
  assert.equal(ics.status, 404); // no view token

  const [managePage, viewPage, sw] = await Promise.all([
    readFile(new URL("app/booking/manage/page.tsx", projectRoot), "utf8"),
    readFile(new URL("app/booking/view/page.tsx", projectRoot), "utf8"),
    readFile(new URL("public/sw.js", projectRoot), "utf8"),
  ]);
  for (const source of [managePage, viewPage]) {
    assert.doesNotMatch(source, /confirmBooking|declineBooking|proposeBooking|respondToProposal/);
  }
  assert.match(managePage, /action=\{`\/api\/bookings\/\$\{row\.id\}\/confirm`\}/);
  assert.match(managePage, /action=\{`\/api\/bookings\/\$\{row\.id\}\/decline`\}/);
  assert.match(managePage, /action=\{`\/api\/bookings\/\$\{row\.id\}\/propose`\}/);
  assert.match(managePage, /disabled=\{!canConfirm\}/);
  assert.match(viewPage, /name="decision" value="accept"/);
  assert.match(viewPage, /name="decision" value="decline"/);
  assert.match(sw, /startsWith\("\/booking\/"\)/);
});

test("schema, migration and outbox enforce the booking invariants", async () => {
  const [schema, outboxLib, bookingsLib, journal] = await Promise.all([
    readFile(new URL("db/schema.ts", projectRoot), "utf8"),
    readFile(new URL("lib/outbox.ts", projectRoot), "utf8"),
    readFile(new URL("lib/bookings.ts", projectRoot), "utf8"),
    readFile(new URL("drizzle/meta/_journal.json", projectRoot), "utf8"),
  ]);
  const migrations = JSON.parse(journal).entries.map((entry) => entry.tag);
  const bookingMigration = (
    await Promise.all(
      migrations.map(async (tag) => {
        const sqlText = await readFile(new URL(`drizzle/${tag}.sql`, projectRoot), "utf8");
        return sqlText.includes('CREATE TABLE "outbox"') ? sqlText : "";
      }),
    )
  ).find(Boolean);
  const latest = bookingMigration ?? "";

  assert.match(schema, /bookings_confirmed_slot_idx/);
  assert.match(schema, /\$\{table\.status\} = 'confirmed'/);
  assert.match(schema, /pgTable\(\s*"outbox"/);
  assert.match(latest, /CREATE TABLE "outbox"/);
  assert.match(latest, /CREATE UNIQUE INDEX "bookings_confirmed_slot_idx"[^;]*WHERE[^;]*'confirmed'/);
  assert.match(latest, /UPDATE "bookings" SET "status" = 'pending' WHERE "status" = 'new'/);

  assert.match(outboxLib, /skipLocked: true/);
  assert.match(outboxLib, /MAX_ATTEMPTS = 2/);
  assert.match(outboxLib, /LEASE_HOURS = 2/);
  // Pending requests never block a slot: only confirmed bookings are checked.
  assert.match(bookingsLib, /eq\(bookings\.status, "confirmed"\)/);
  assert.match(bookingsLib, /hashToken\(manageToken\)/);
});

test("parses phone and Instagram contacts", tsOnly, async () => {
  const { parseContact, normalizePhone, normalizeInstagram } = await importLib("contact");

  assert.equal(normalizePhone("(310) 555-0123"), "+13105550123");
  assert.equal(normalizePhone("+7 916 123-45-67"), "+79161234567");
  assert.equal(normalizePhone("8 916 123 45 67", "RU"), "+79161234567");
  assert.equal(normalizePhone("12"), null);
  assert.equal(normalizePhone("call me"), null);
  assert.equal(normalizeInstagram("@Olga.Zhgirova"), "olga.zhgirova");
  assert.equal(normalizeInstagram("https://www.instagram.com/olga_zhgirova/?hl=en"), "olga_zhgirova");
  assert.equal(normalizeInstagram("no spaces allowed"), null);

  assert.deepEqual(parseContact("phone", "+1 310 555 0123"), {
    ok: true,
    type: "phone",
    normalized: "+13105550123",
  });
  assert.equal(parseContact(undefined, "@client").type, "instagram");
  assert.equal(parseContact(undefined, "310 555 0123").type, "phone");
  assert.equal(parseContact("instagram", "bad handle!").ok, false);
});

test("builds a UTC .ics invite and a Resend attachment", tsOnly, async () => {
  const { buildIcs, buildInviteFromPayload, clientConfirmedEmail, toBase64 } =
    await importLib("email");

  const winter = buildInviteFromPayload({
    name: "Анна",
    contact: "+13105550123",
    date: "2026-11-02",
    time: "10:00",
    service: "Полный ритуал восстановления волос и очень длинное название услуги",
    language: "ru",
  });
  const ics = buildIcs(winter, "booking-7", { url: "https://oz.example/booking/view?id=7&v=x" });
  assert.match(ics, /METHOD:PUBLISH/);
  assert.match(ics, /DTSTART:20261102T180000Z/); // 10:00 PST
  assert.match(ics, /DTEND:20261102T190000Z/);
  assert.match(ics, /UID:booking-7@oz-spa/);
  for (const line of ics.split("\r\n")) {
    assert.ok(new TextEncoder().encode(line).length <= 75, `line too long: ${line}`);
  }
  assert.match(winter.calendarUrl, /dates=20261102T180000Z%2F20261102T190000Z/);

  // An exact catalog match makes the event last as long as the treatment
  // itself (3 h for the full restoration ritual); unknown labels keep the
  // one-hour default above.
  const ritual = buildInviteFromPayload({
    name: "Анна",
    contact: "+13105550123",
    date: "2026-11-02",
    time: "10:00",
    service: "Полный ритуал восстановления волос",
    language: "ru",
  });
  assert.match(buildIcs(ritual), /DTEND:20261102T210000Z/); // 10:00 + 3 h PST
  assert.match(ritual.calendarUrl, /dates=20261102T180000Z%2F20261102T210000Z/);
  assert.match(ritual.description, /Длительность: 3 ч/);

  const summer = buildInviteFromPayload({
    name: "Ann",
    contact: "@ann",
    date: "2026-07-01",
    time: "10:00",
    language: "en",
  });
  assert.match(buildIcs(summer), /DTSTART:20260701T170000Z/); // 10:00 PDT

  const email = clientConfirmedEmail(
    { name: "Ann", contact: "@ann", date: "2026-07-01", time: "10:00", language: "en" },
    { viewUrl: "https://v", googleUrl: summer.calendarUrl, icsUrl: "https://ics" },
    "BEGIN:VCALENDAR",
  );
  assert.match(email.subject, /confirmed/);
  assert.deepEqual(email.attachments, [
    { filename: "oz-spa-booking.ics", content: toBase64("BEGIN:VCALENDAR") },
  ]);
  assert.match(email.html, /Apple Calendar/);
  assert.match(email.html, /Google Calendar/);
});

test("summarizes database failures and builds Olga's manual follow-up email", tsOnly, async () => {
  const { describeDbError } = await importLib("errors");
  const { practitionerRequestEmail, adminSaveFailedEmail } = await importLib("email");

  const pgError = Object.assign(new Error('column "contact_type" of relation "bookings" does not exist'), {
    code: "42703",
  });
  const wrapped = new Error("Failed query: insert into bookings ...\nparams: Анна,+13105550123", {
    cause: pgError,
  });
  const failure = describeDbError(wrapped);
  assert.deepEqual(failure, {
    kind: "query_failed",
    code: "42703",
    message: 'column "contact_type" of relation "bookings" does not exist',
  });
  assert.equal(describeDbError(new Error("No database configured. Set DATABASE_URL")).kind, "not_configured");
  assert.doesNotMatch(describeDbError(new Error("Failed query: x\nparams: secret")).message, /secret/);

  const payload = {
    name: "Анна",
    contact: "+1 310 555 0123",
    contactType: "phone",
    contactNormalized: "+13105550123",
    date: "2026-11-02",
    time: "10:00",
    service: "Диагностика",
    language: "ru",
  };
  const manual = practitionerRequestEmail(payload, {});
  assert.match(manual.html, /href="tel:\+13105550123"/);
  assert.match(manual.html, /href="sms:\+13105550123"/);
  assert.doesNotMatch(manual.html, /mailto:/);
  assert.match(manual.html, /dates=20261102T180000Z%2F20261102T190000Z/);
  assert.doesNotMatch(manual.html, /[Бб]аз[аы] данных/);

  const managed = practitionerRequestEmail({ ...payload, id: 7 }, { manageUrl: "https://oz.example/booking/manage?id=7&t=x" });
  assert.match(managed.html, /booking\/manage\?id=7/);
  assert.doesNotMatch(managed.html, /технической ошибки/);

  const alert = adminSaveFailedEmail(payload, failure);
  assert.match(alert.subject, /42703/);
  assert.match(alert.html, /apply the pending drizzle\/\*\.sql migrations/);
  assert.doesNotMatch(alert.html, /\+13105550123/);
});

test("hashes tokens and derives a valid Google event id", tsOnly, async () => {
  const { generateToken, hashToken, safeEqual, calendarEventIdFor } = await importLib("tokens");

  const token = generateToken();
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(token, generateToken());
  const hash = await hashToken(token);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hash, await hashToken(token));
  assert.ok(safeEqual(hash, await hashToken(token)));
  assert.ok(!safeEqual(hash, await hashToken("other")));

  const eventId = await calendarEventIdFor(42, hash);
  assert.match(eventId, /^[a-v0-9]{5,1024}$/);
  assert.equal(eventId, await calendarEventIdFor(42, hash));
});

test("renders RU/EN SMS and Instagram message templates", tsOnly, async () => {
  const { clientMessageText, formatSlot } = await importLib("messages");

  const slot = formatSlot("2026-11-02", "10:00", "ru");
  assert.match(slot, /10:00/);
  assert.match(slot, /ноябр/);
  const confirmed = clientMessageText("confirmed", {
    name: "Анна",
    language: "ru",
    slot,
    url: "https://oz.example/booking/view?id=1&v=t",
  });
  assert.match(confirmed, /подтвердила/);
  assert.match(confirmed, /https:\/\/oz\.example\/booking\/view\?id=1&v=t/);

  const proposed = clientMessageText("proposed", {
    name: "Ann",
    language: "en",
    slot: formatSlot("2026-11-03", "12:00", "en"),
    previousSlot: formatSlot("2026-11-02", "10:00", "en"),
    url: "https://v",
  });
  assert.match(proposed, /suggests/);
  assert.match(proposed, /accept or decline/);
  assert.match(clientMessageText("declined", { name: "Ann", language: "en", slot, url: "https://site/#booking" }), /another time/);
});

test("formats by-request days and proposals without a previous slot", tsOnly, async () => {
  const { clientMessageText, formatSlot, formatByRequestDay } = await importLib("messages");

  // An empty time formats as the day alone (no trailing comma / clock).
  const day = formatSlot("2030-11-02", "", "ru");
  assert.match(day, /ноябр/);
  assert.doesNotMatch(day, /\d{1,2}:\d{2}/);
  assert.doesNotMatch(day, /,\s*$/);

  assert.match(formatByRequestDay("2030-11-02", "morning", "ru"), /по запросу \(утро\)/);
  assert.match(formatByRequestDay("2030-11-02", "evening", "en"), /by request \(evening\)/);
  const noWindow = formatByRequestDay("2030-11-02", "", "en");
  assert.match(noWindow, /by request/);
  assert.doesNotMatch(noWindow, /\(/);

  // A by-request proposal has no previous slot to reject.
  const proposed = clientMessageText("proposed", {
    name: "Ann",
    language: "en",
    slot: formatSlot("2030-11-02", "11:00", "en"),
    url: "https://v",
  });
  assert.match(proposed, /suggests a time for your request/);
  assert.doesNotMatch(proposed, /doesn't work/);
  const proposedRu = clientMessageText("proposed", {
    name: "Анна",
    language: "ru",
    slot: formatSlot("2030-11-02", "11:00", "ru"),
    url: "https://v",
  });
  assert.match(proposedRu, /предлагает время для вашей заявки/);
  assert.doesNotMatch(proposedRu, /не получится/);
});

test("emails a by-request booking without a fixed slot", tsOnly, async () => {
  const { clientReceivedEmail, clientProposalEmail, practitionerRequestEmail } =
    await importLib("email");

  const payload = {
    name: "Анна",
    contact: "+1 310 555 0123",
    contactType: "phone",
    contactNormalized: "+13105550123",
    date: "2030-11-02",
    time: "",
    preferredWindow: "morning",
    service: "Диагностика",
    language: "ru",
  };

  const received = clientReceivedEmail(payload);
  assert.match(received.subject, /по запросу \(утро\)/);
  assert.match(received.html, /предложит время/);
  assert.doesNotMatch(received.html, /\d{1,2}:\d{2}/);

  const proposal = clientProposalEmail(payload, { date: "2030-11-02", time: "11:00" }, "https://v");
  assert.match(proposal.html, /рассмотрела вашу заявку/);
  assert.doesNotMatch(proposal.html, /не получится/);
  assert.match(proposal.html, /11:00/);

  // Without a stored row Olga gets the manual email — no calendar link for a
  // booking that has no time yet.
  const manual = practitionerRequestEmail(payload, {});
  assert.match(manual.subject, /по запросу/);
  assert.doesNotMatch(manual.html, /calendar\.google\.com/);
  const managed = practitionerRequestEmail(payload, { manageUrl: "https://oz.example/m" });
  assert.match(managed.html, /предложите клиенту конкретное время/);
});
