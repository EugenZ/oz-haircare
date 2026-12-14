// Journal writer. Authorization: Bearer $ADMIN_API_TOKEN.
// POST appends, PATCH edits, PUT reorders, and DELETE removes an article.
import { hasBearer, unauthorized } from "@/lib/http";
import {
  appendJournalArticle,
  deleteJournalArticle,
  reorderJournalArticles,
  updateJournalArticle,
  type JournalWriteError,
  type JournalWriteFailure,
} from "@/lib/journal-store";

const STATUS: Record<JournalWriteError, number> = {
  invalid: 400,
  duplicate: 409,
  not_found: 404,
  catalog_unwritable: 503,
};

// `invalid` carries the offending field so the admin form can say what to fix.
function failure(result: JournalWriteFailure) {
  return Response.json(
    {
      ok: false,
      error: result.error,
      ...(result.field ? { field: result.field } : {}),
      ...(result.message ? { message: result.message } : {}),
    },
    { status: STATUS[result.error] },
  );
}

export async function GET(request: Request) {
  if (!hasBearer(request, "ADMIN_API_TOKEN")) return unauthorized();
  return Response.json({ ok: true });
}

export async function POST(request: Request) {
  if (!hasBearer(request, "ADMIN_API_TOKEN")) return unauthorized();
  const body = await request.json().catch(() => null);
  const result = await appendJournalArticle(body);
  if (!result.ok) {
    return failure(result);
  }
  return Response.json({ ok: true, slug: result.article.slug }, { status: 201 });
}

export async function PUT(request: Request) {
  if (!hasBearer(request, "ADMIN_API_TOKEN")) return unauthorized();
  const body = (await request.json().catch(() => null)) as { slugs?: unknown } | null;
  const result = await reorderJournalArticles(body?.slugs);
  if (!result.ok) {
    return failure(result);
  }
  return Response.json({ ok: true });
}

export async function PATCH(request: Request) {
  if (!hasBearer(request, "ADMIN_API_TOKEN")) return unauthorized();
  const body = (await request.json().catch(() => null)) as { slug?: unknown; article?: unknown } | null;
  const result = await updateJournalArticle(body?.slug, body?.article);
  if (!result.ok) {
    return failure(result);
  }
  return Response.json({ ok: true, slug: result.article.slug });
}

export async function DELETE(request: Request) {
  if (!hasBearer(request, "ADMIN_API_TOKEN")) return unauthorized();
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const slug = String(body?.slug ?? "").trim();
  const result = await deleteJournalArticle(slug);
  if (!result.ok) {
    return failure(result);
  }
  return Response.json({ ok: true, slug });
}
