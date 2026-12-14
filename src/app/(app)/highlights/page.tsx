import { ArrowRight, CalendarDays, Newspaper, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { HighlightCard } from "@/components/highlight-card";
import { PaperFilters } from "@/components/paper-filters";
import { SearchChip, SearchForm } from "@/components/search-form";
import { SharePaperButton } from "@/components/share-paper-button";
import { Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { refreshHighlightsIfStale, searchGsbsPapers } from "@/lib/highlights";
import { listHighlights } from "@/lib/home";

export const metadata: Metadata = { title: config.highlights.title };

const SUGGESTIONS = ["immunotherapy", "CRISPR", "single-cell", "metabolism", "neuroscience", "machine learning"];

const BROWSE = [
  { href: "/highlights?browse=latest", title: "Latest papers", body: "The newest GSBS publications", icon: Newspaper, tone: "bg-brand/10 text-brand" },
  { href: "/highlights?since=1y", title: "This past year", body: "Everything from the last 12 months", icon: CalendarDays, tone: "bg-sky-500/10 text-sky-700 dark:text-sky-400" },
  { href: "/highlights?source=shared", title: "Shared by members", body: "Papers people posted here", icon: Users, tone: "bg-accent/10 text-accent" },
];

/** "1y" → the date one year ago (YYYY-MM-DD). */
function sinceDate(since: string) {
  const years = since === "1y" ? 1 : since === "5y" ? 5 : 0;
  if (!years) return null;
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
}

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function HighlightsPage({ searchParams }: PageProps<"/highlights">) {
  const me = await requireUser();
  after(refreshHighlightsIfStale);
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 120);
  const since = ["1y", "5y"].includes(one(sp.since)) ? one(sp.since) : "";
  const source = one(sp.source) === "shared" ? "shared" : "";
  const latest = one(sp.browse) === "latest";

  // Nothing is listed until the member searches, filters or picks something to browse.
  const active = Boolean(q || since || source || latest);
  const sinceOn = sinceDate(since);
  const askPubmed = Boolean((q || sinceOn) && !source);
  const [{ items }, pubmed] = active
    ? await Promise.all([
        listHighlights(q ? 30 : 60, q, { since: sinceOn, sharedOnly: source === "shared" }),
        askPubmed ? searchGsbsPapers(q, { since: sinceOn }) : Promise.resolve([]),
      ])
    : [{ items: [] }, []];
  const shownUrls = new Set(items.map(({ h }) => h.url));
  const more = (pubmed ?? []).filter((p) => !shownUrls.has(p.url));
  const total = items.length + more.length;
  const what = q ? `for “${q}”` : source ? "shared by members" : since ? `from the past ${since === "1y" ? "year" : "5 years"}` : "";

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/" className="mb-4 inline-block text-sm text-muted hover:text-fg">
        ← Home
      </Link>
      <PageHeader
        title={config.highlights.title}
        description={`Search every ${config.institution.shortName} paper on PubMed, from any year, by topic, technique, gene, disease or author, plus papers members shared here.`}
        actions={<SharePaperButton />}
      />

      <SearchForm
        key={q}
        action="/highlights"
        defaultValue={q}
        ariaLabel="Search papers"
        placeholder="e.g. T cell exhaustion, CRISPR, glioblastoma, Chen…"
        keep={{ since, source }}
        className="mb-3"
      />
      <PaperFilters key={`${q}|${since}|${source}`} q={q} since={since} source={source} />
      {!q && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Try:</span>
          {SUGGESTIONS.map((s) => (
            <SearchChip key={s} href={`/highlights?q=${encodeURIComponent(s)}`}>
              {s}
            </SearchChip>
          ))}
        </div>
      )}

      {!active ? (
        <section aria-labelledby="browse-heading" className="mt-8">
          <h2 id="browse-heading" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
            Or browse
          </h2>
          <ul className="grid grid-cols-1 gap-3">
            {BROWSE.map((b) => (
              <li key={b.href}>
                <Link
                  href={b.href}
                  className="group flex items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-sm transition hover:border-brand hover:shadow-md"
                >
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${b.tone}`}>
                    <b.icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{b.title}</span>
                    <span className="block text-sm text-muted">{b.body}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <div className="mb-4 mt-6 flex items-center justify-between text-sm text-muted">
            <span aria-live="polite">{latest && !what ? "Latest papers" : `${total} ${total === 1 ? "paper" : "papers"} ${what}`}</span>
            <Link href="/highlights" className="font-medium text-brand hover:underline">
              Clear search
            </Link>
          </div>

          {(items.length > 0 || !askPubmed) && (
            <section>
              {askPubmed && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">On GradConnect</h2>}
              <Card className="divide-y divide-line p-5 sm:p-6">
                {items.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    {source ? "No shared papers match yet. Share one with the button above!" : "No papers found. Try a broader or different term."}
                  </p>
                ) : (
                  items.map(({ h, sharer }) => <HighlightCard key={h.id} h={h} sharer={sharer} canHide={me.isAdmin || h.sharedBy === me.id} />)
                )}
              </Card>
            </section>
          )}

          {askPubmed && (
            <section className="mt-8">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">More {config.institution.shortName} papers from PubMed</h2>
              <p className="mb-3 mt-0.5 text-xs text-muted">
                {since ? "In the time range you picked" : "Any year"}, with at least one {config.institution.shortName}-affiliated author.
              </p>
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
        </>
      )}
    </div>
  );
}
