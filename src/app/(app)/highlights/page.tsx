import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { HighlightCard } from "@/components/highlight-card";
import { SharePaperButton } from "@/components/share-paper-button";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { SearchChip, SearchForm } from "@/components/search-form";
import { refreshHighlightsIfStale, searchGsbsPapers } from "@/lib/highlights";
import { listHighlights } from "@/lib/home";

export const metadata: Metadata = { title: config.highlights.title };

const SUGGESTIONS = ["immunotherapy", "CRISPR", "single-cell", "metabolism", "neuroscience", "machine learning"];

export default async function HighlightsPage({ searchParams }: PageProps<"/highlights">) {
  const me = await requireUser();
  after(refreshHighlightsIfStale);
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 120);

  const [{ items }, pubmed] = await Promise.all([listHighlights(q ? 30 : 60, q), q ? searchGsbsPapers(q) : Promise.resolve([])]);
  const shownUrls = new Set(items.map(({ h }) => h.url));
  const more = (pubmed ?? []).filter((p) => !shownUrls.has(p.url));

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="mb-4 inline-block text-sm text-muted hover:text-fg">
        ← Home
      </Link>
      <PageHeader
        title={config.highlights.title}
        description={`Papers from ${config.institution.shortName} students and labs, from PubMed and shared by members.`}
        actions={<SharePaperButton />}
      />

      <SearchForm
        key={q}
        action="/highlights"
        defaultValue={q}
        ariaLabel="Search papers"
        placeholder="Search papers by topic, technique or author…"
        className="mb-3"
      />
      {!q ? (
        <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Try:</span>
          {SUGGESTIONS.map((s) => (
            <SearchChip key={s} href={`/highlights?q=${encodeURIComponent(s)}`}>
              {s}
            </SearchChip>
          ))}
        </div>
      ) : (
        <div className="mb-6 flex items-center justify-between text-sm text-muted">
          <span aria-live="polite">
            {items.length + more.length} {items.length + more.length === 1 ? "paper" : "papers"} for “{q}”
          </span>
          <Link href="/highlights" className="font-medium text-brand hover:underline">
            Clear search
          </Link>
        </div>
      )}

      {(items.length > 0 || !q) && (
        <section>
          {q && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">On GradConnect</h2>}
          <Card className="divide-y divide-line p-5 sm:p-6">
            {items.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No papers yet.</p>
            ) : (
              items.map(({ h, sharer }) => <HighlightCard key={h.id} h={h} sharer={sharer} canHide={me.isAdmin || h.sharedBy === me.id} />)
            )}
          </Card>
        </section>
      )}

      {q && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">More {config.institution.shortName} papers from PubMed</h2>
          <p className="mb-3 mt-0.5 text-xs text-muted">Any year, with at least one {config.institution.shortName}-affiliated author.</p>
          <Card className="divide-y divide-line p-5 sm:p-6">
            {pubmed === null ? (
              <p className="py-4 text-center text-sm text-muted">PubMed search isn&apos;t available right now. Please try again later.</p>
            ) : more.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted">No other matches. Try a broader or different term.</p>
            ) : (
              more.map((p) => <HighlightCard key={p.key} h={p} />)
            )}
          </Card>
        </section>
      )}
    </div>
  );
}
