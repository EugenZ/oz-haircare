// Create, edit, reorder, and delete journal articles. Writes Postgres when it is reachable.
import { readJournalCatalog, writeJournalCatalog } from "./journal-catalog";
import type { JournalArticle } from "./articles";
import { validateJournalArticle, type JournalField } from "./journal-validation";

export type JournalWriteError = "invalid" | "duplicate" | "not_found" | "catalog_unwritable";

export type JournalWriteFailure = {
  ok: false;
  error: JournalWriteError;
  // Set for `invalid` so the admin form can say which field blocked the save.
  field?: JournalField;
  message?: string;
};

export type JournalWriteResult =
  | { ok: true; article: JournalArticle }
  | JournalWriteFailure;

function invalid(field: JournalField, message: string): JournalWriteFailure {
  return { ok: false, error: "invalid", field, message };
}

export async function appendJournalArticle(value: unknown): Promise<JournalWriteResult> {
  const parsed = validateJournalArticle(value);
  if (!parsed.ok) return invalid(parsed.field, parsed.message);
  const article = parsed.article;
  try {
    const catalog = await readJournalCatalog();
    if (catalog.articles.some((entry) => entry.slug === article.slug)) {
      return { ok: false, error: "duplicate" };
    }
    catalog.articles.push(article);
    await writeJournalCatalog(catalog);
    return { ok: true, article };
  } catch {
    return { ok: false, error: "catalog_unwritable" };
  }
}

export async function updateJournalArticle(slug: unknown, value: unknown): Promise<JournalWriteResult> {
  const parsed = validateJournalArticle(value, true);
  if (!parsed.ok) return invalid(parsed.field, parsed.message);
  const article = parsed.article;
  if (typeof slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || article.slug !== slug) {
    return invalid("slug", "The article link cannot be changed.");
  }
  try {
    const catalog = await readJournalCatalog();
    const index = catalog.articles.findIndex((entry) => entry.slug === slug);
    if (index < 0) return { ok: false, error: "not_found" };
    catalog.articles[index] = { ...catalog.articles[index], ...article };
    await writeJournalCatalog(catalog);
    return { ok: true, article: catalog.articles[index] };
  } catch {
    return { ok: false, error: "catalog_unwritable" };
  }
}

export async function reorderJournalArticles(
  slugs: unknown,
): Promise<{ ok: true } | JournalWriteFailure> {
  if (!Array.isArray(slugs)) return invalid("slug", "The article order is missing.");
  const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const order = slugs.filter((slug): slug is string => typeof slug === "string" && SLUG.test(slug));
  if (order.length !== slugs.length || new Set(order).size !== order.length) {
    return invalid("slug", "The article order contains an invalid link.");
  }
  try {
    const catalog = await readJournalCatalog();
    const bySlug = new Map(catalog.articles.map((article) => [article.slug, article]));
    if (order.length !== bySlug.size || order.some((slug) => !bySlug.has(slug))) {
      return invalid("slug", "The article order does not match the journal.");
    }
    const articles: JournalArticle[] = [];
    for (const slug of order) {
      const article = bySlug.get(slug);
      if (!article) return invalid("slug", "The article order does not match the journal.");
      articles.push(article);
    }
    const unchanged = articles.every((article, index) => article.slug === catalog.articles[index]?.slug);
    if (!unchanged) await writeJournalCatalog({ articles });
    return { ok: true };
  } catch {
    return { ok: false, error: "catalog_unwritable" };
  }
}

export async function deleteJournalArticle(
  slug: string,
): Promise<{ ok: true } | JournalWriteFailure> {
  const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!SLUG.test(slug)) return invalid("slug", "That article link is invalid.");
  try {
    const catalog = await readJournalCatalog();
    const articles = catalog.articles.filter((entry) => entry.slug !== slug);
    if (articles.length === catalog.articles.length) return { ok: false, error: "not_found" };
    await writeJournalCatalog({ articles });
    return { ok: true };
  } catch {
    return { ok: false, error: "catalog_unwritable" };
  }
}