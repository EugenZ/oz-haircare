// Pure validation for journal writes, shared by the API route and the admin
// form. Nothing here touches the database or the filesystem, so the client can
// reject a draft with the same message the server would return.
import type { JournalArticle, Localized } from "./articles";

export const JOURNAL_LIMITS = {
  tag: 80,
  title: 200,
  text: 500,
  time: 80,
  byline: 120,
  paragraphs: 40,
  paragraphChars: 8000,
} as const;

export type JournalField =
  | "slug"
  | "tag"
  | "title"
  | "text"
  | "time"
  | "byline"
  | "body.ru"
  | "body.en";

export type JournalValidation =
  | { ok: true; article: JournalArticle }
  | { ok: false; field: JournalField; message: string };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const fallbackByline: Localized = {
  ru: "Ольга · трихолог OZ SPA",
  en: "Olga · OZ SPA trichologist",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function fail(field: JournalField, message: string): JournalValidation {
  return { ok: false, field, message };
}

function checkLocalized(
  value: unknown,
  field: "tag" | "title" | "text" | "time" | "byline",
  name: string,
  max: number,
  allowMissingEnglish: boolean,
): { ok: true; value: Localized } | { ok: false; field: JournalField; message: string } {
  if (!isRecord(value)) return { ok: false, field, message: `${name} is missing.` };
  const ru = String(value.ru ?? "").trim();
  const en = String(value.en ?? "").trim();
  if (!ru) return { ok: false, field, message: `${name} (RU) is required.` };
  if (!en && !allowMissingEnglish) return { ok: false, field, message: `${name} (EN) is required.` };
  if (ru.length > max || en.length > max) {
    return { ok: false, field, message: `${name} must be ${max} characters or fewer.` };
  }
  return { ok: true, value: { ru, en } };
}

function checkBody(
  value: unknown,
  lang: "ru" | "en",
  allowMissingEnglish: boolean,
): { ok: true; value: string[] } | { ok: false; field: JournalField; message: string } {
  const field: JournalField = `body.${lang}`;
  const name = `Body (${lang.toUpperCase()})`;
  const raw = value ?? [];
  if (!Array.isArray(raw)) return { ok: false, field, message: `${name} is missing.` };
  const emptyAllowed = lang === "en" && allowMissingEnglish;
  if (raw.length === 0) {
    return emptyAllowed
      ? { ok: true, value: [] }
      : { ok: false, field, message: `${name} needs at least one paragraph.` };
  }
  if (raw.length > JOURNAL_LIMITS.paragraphs) {
    return {
      ok: false,
      field,
      message: `${name} can have at most ${JOURNAL_LIMITS.paragraphs} paragraphs — this draft has ${raw.length}. Separate paragraphs with a blank line.`,
    };
  }
  const lines = raw.map((line) => String(line ?? "").trim());
  const empty = lines.findIndex((line) => !line);
  if (empty >= 0) {
    return { ok: false, field, message: `${name} paragraph ${empty + 1} is empty.` };
  }
  const tooLong = lines.findIndex((line) => line.length > JOURNAL_LIMITS.paragraphChars);
  if (tooLong >= 0) {
    return {
      ok: false,
      field,
      message: `${name} paragraph ${tooLong + 1} is ${lines[tooLong].length.toLocaleString("en-US")} characters — the limit is ${JOURNAL_LIMITS.paragraphChars.toLocaleString("en-US")}. Put a blank line between paragraphs.`,
    };
  }
  return { ok: true, value: lines };
}

export function validateJournalArticle(value: unknown, allowMissingEnglish = false): JournalValidation {
  if (!isRecord(value)) return fail("slug", "The article data is missing.");
  const slug = String(value.slug ?? "").trim();
  if (!SLUG.test(slug)) {
    return fail("slug", "Slug must use lowercase letters, numbers, and hyphens only.");
  }

  const tag = checkLocalized(value.tag, "tag", "Tag", JOURNAL_LIMITS.tag, allowMissingEnglish);
  if (!tag.ok) return tag;
  const title = checkLocalized(value.title, "title", "Title", JOURNAL_LIMITS.title, allowMissingEnglish);
  if (!title.ok) return title;
  const text = checkLocalized(value.text, "text", "Teaser", JOURNAL_LIMITS.text, allowMissingEnglish);
  if (!text.ok) return text;
  const time = checkLocalized(value.time, "time", "Reading time", JOURNAL_LIMITS.time, allowMissingEnglish);
  if (!time.ok) return time;

  let byline: Localized = fallbackByline;
  if (value.byline != null) {
    const checked = checkLocalized(
      value.byline,
      "byline",
      "Author",
      JOURNAL_LIMITS.byline,
      allowMissingEnglish,
    );
    if (!checked.ok) return checked;
    byline = checked.value;
  }

  if (!isRecord(value.body)) return fail("body.ru", "Body (RU) is missing.");
  const ru = checkBody(value.body.ru, "ru", allowMissingEnglish);
  if (!ru.ok) return ru;
  const en = checkBody(value.body.en, "en", allowMissingEnglish);
  if (!en.ok) return en;

  return {
    ok: true,
    article: {
      slug,
      tag: tag.value,
      title: title.value,
      text: text.value,
      time: time.value,
      byline,
      body: { ru: ru.value, en: en.value },
    },
  };
}

export function parseJournalArticle(value: unknown, allowMissingEnglish = false): JournalArticle | null {
  const result = validateJournalArticle(value, allowMissingEnglish);
  return result.ok ? result.article : null;
}