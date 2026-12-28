/**
 * Renders schema.org JSON-LD. "<" is escaped so text from the journal catalog
 * (database or JSON, not necessarily authored in the repo) can never close the
 * script element early.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
