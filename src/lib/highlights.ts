import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appState, highlights } from "@/db/schema";
import { config } from "@/lib/config";
import { EPMC_SEARCH, epmcQueryFor, keywordQuery, parseEpmcResult, parsePaperInput, type EpmcResult, type Paper } from "@/lib/europepmc";

const REFRESH_EVERY_MS = 12 * 3600 * 1000;
const STATE_KEY = "highlights_last_import";

async function searchEpmc(query: string, pageSize: number, cacheSeconds = 0): Promise<EpmcResult[]> {
  const url = new URL(EPMC_SEARCH);
  url.searchParams.set("query", query);
  url.searchParams.set("resultType", "core");
  url.searchParams.set("format", "json");
  url.searchParams.set("pageSize", String(pageSize));
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10_000),
    headers: { Accept: "application/json" },
    ...(cacheSeconds > 0 ? { next: { revalidate: cacheSeconds } } : { cache: "no-store" as const }),
  });
  if (!res.ok) throw new Error(`Europe PMC responded ${res.status}`);
  const json = (await res.json()) as { resultList?: { result?: EpmcResult[] } };
  return json.resultList?.result ?? [];
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Imports recent papers with a GSBS author affiliation. Existing ones are left alone. */
export async function importRecentHighlights(): Promise<number> {
  const h = config.highlights;
  if (!h.autoImport) return 0;
  const to = new Date();
  const from = new Date(to.getTime() - h.lookbackDays * 24 * 3600 * 1000);
  const results = await searchEpmc(`(${h.affiliationQuery}) AND FIRST_PDATE:[${isoDay(from)} TO ${isoDay(to)}]`, 300);
  const papers = results.map((r) => parseEpmcResult(r, h.affiliationMatch)).filter((p): p is Paper => p !== null);
  if (papers.length === 0) return 0;
  const inserted = await db
    .insert(highlights)
    .values(papers.map((p) => ({ ...p, source: "pubmed" })))
    .onConflictDoNothing({ target: highlights.key })
    .returning({ id: highlights.id });
  return inserted.length;
}

/** Runs the import at most every 12 hours. Safe to call on every home page view (use with after()). */
export async function refreshHighlightsIfStale(): Promise<void> {
  if (!config.highlights.autoImport) return;
  try {
    const [state] = await db.select().from(appState).where(eq(appState.key, STATE_KEY));
    if (state && Date.now() - state.updatedAt.getTime() < REFRESH_EVERY_MS) return;
    // Claim this run first so parallel page views don't all import at once.
    await db
      .insert(appState)
      .values({ key: STATE_KEY, value: "running" })
      .onConflictDoUpdate({ target: appState.key, set: { value: "running", updatedAt: sql`now()` } });
    const n = await importRecentHighlights();
    await db.update(appState).set({ value: `ok: ${n} new` }).where(eq(appState.key, STATE_KEY));
  } catch (err) {
    console.error("Highlights import failed:", err);
    await db
      .update(appState)
      .set({ value: `error: ${String(err).slice(0, 200)}` })
      .where(eq(appState.key, STATE_KEY))
      .catch(() => {});
  }
}

export type LookupResult = { paper: Paper } | { error: string };

/** Finds a paper from a DOI, doi.org/journal/bioRxiv link, or PubMed link/ID that a member pasted. */
export async function lookupPaper(input: string): Promise<LookupResult> {
  const id = parsePaperInput(input);
  if (!id) return { error: "Paste a DOI (like 10.1038/…) or a link to the paper on PubMed, bioRxiv or the journal's site." };
  try {
    const [first] = await searchEpmc(epmcQueryFor(id), 1);
    const paper = first ? parseEpmcResult(first, config.highlights.affiliationMatch) : null;
    if (!paper) {
      return { error: "We couldn't find that paper. Check the DOI or link; brand-new papers can take a few days to show up." };
    }
    return { paper };
  } catch (err) {
    console.error("Paper lookup failed:", err);
    return { error: "We couldn't look that paper up right now. Please try again in a minute." };
  }
}

/**
 * Searches all of PubMed (via Europe PMC) for papers with a GSBS author that match the keywords,
 * from any year. Returns null if the search couldn't run (e.g. the service is down).
 */
export async function searchGsbsPapers(q: string, opts: { since?: string | null } = {}, limit = 25): Promise<Paper[] | null> {
  const keywords = keywordQuery(q);
  const since = opts.since && /^\d{4}-\d{2}-\d{2}$/.test(opts.since) ? opts.since : null;
  if (!keywords && !since) return [];
  const parts = [`(${config.highlights.affiliationQuery})`];
  if (keywords) parts.push(`(${keywords})`);
  if (since) parts.push(`FIRST_PDATE:[${since} TO 3000-12-31]`);
  try {
    const results = await searchEpmc(parts.join(" AND "), limit, 3600);
    return results
      .map((r) => parseEpmcResult(r, config.highlights.affiliationMatch))
      .filter((p): p is Paper => p !== null)
      .sort((a, b) => (b.publishedOn ?? "").localeCompare(a.publishedOn ?? ""));
  } catch (err) {
    console.error("Paper search failed:", err);
    return null;
  }
}
