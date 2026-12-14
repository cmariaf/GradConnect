/**
 * Turning Europe PMC search results into highlight cards. Europe PMC mirrors PubMed (plus
 * preprints such as bioRxiv) and, unlike the PubMed summary API, returns each author's
 * affiliation as JSON. No secrets needed. Pure functions so they can be unit tested.
 */

export type Paper = {
  key: string;
  title: string;
  authors: string;
  gsbsAuthors: string[];
  journal: string;
  publishedOn: string | null;
  url: string;
};

type EpmcAuthor = {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  authorAffiliationDetailsList?: { authorAffiliation?: { affiliation?: string }[] };
};

export type EpmcResult = {
  id?: string;
  source?: string;
  pmid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  authorList?: { author?: EpmcAuthor[] };
  journalInfo?: { journal?: { title?: string } };
  bookOrReportDetails?: { publisher?: string };
  firstPublicationDate?: string;
};

export const EPMC_SEARCH = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";

const stripTags = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const titleCase = (s: string) => s.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a: string, b: string) => a + b.toLowerCase());

export function parseEpmcResult(r: EpmcResult, affiliationMatch: string): Paper | null {
  const title = stripTags(r.title ?? "").replace(/\.$/, "");
  if (!title) return null;
  const doi = r.doi?.trim().toLowerCase();
  const pmid = r.pmid?.trim();
  const key = doi ? `doi:${doi}` : pmid ? `pmid:${pmid}` : r.id ? `epmc:${r.source ?? ""}${r.id}` : null;
  if (!key) return null;

  const match = affiliationMatch.toLowerCase();
  const gsbsAuthors = (r.authorList?.author ?? [])
    .filter((a) =>
      (a.authorAffiliationDetailsList?.authorAffiliation ?? []).some((x) => (x.affiliation ?? "").toLowerCase().includes(match)),
    )
    .map((a) => (a.firstName && a.lastName ? `${titleCase(a.firstName)} ${titleCase(a.lastName)}` : (a.fullName ?? "")))
    .filter(Boolean)
    .slice(0, 10);

  let authors = stripTags(r.authorString ?? "").replace(/\.$/, "");
  if (authors.length > 240) authors = `${authors.slice(0, authors.lastIndexOf(",", 230))}, et al`;

  const date = r.firstPublicationDate && /^\d{4}-\d{2}-\d{2}$/.test(r.firstPublicationDate) ? r.firstPublicationDate : null;
  const url = doi
    ? `https://doi.org/${doi}`
    : pmid
      ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
      : `https://europepmc.org/article/${r.source ?? "MED"}/${r.id}`;

  return {
    key,
    title: title.slice(0, 500),
    authors,
    gsbsAuthors,
    journal: stripTags(r.journalInfo?.journal?.title ?? r.bookOrReportDetails?.publisher ?? "").slice(0, 200),
    publishedOn: date,
    url,
  };
}

/** Reads a DOI or PubMed ID out of whatever a member pastes: a DOI, a doi.org/journal/bioRxiv link, or a PubMed link or ID. */
export function parsePaperInput(input: string): { doi: string } | { pmid: string } | null {
  const text = input.trim();
  if (!text) return null;
  const pubmed = /pubmed\.ncbi\.nlm\.nih\.gov\/(\d{1,9})/i.exec(text) ?? /^(?:pmid:?\s*)?(\d{5,9})$/i.exec(text);
  if (pubmed) return { pmid: pubmed[1] };
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // keep as is
  }
  const doi = /\b(10\.\d{4,9}\/[^\s"<>?#]+)/i.exec(decoded);
  if (!doi) return null;
  // Links often end with things that aren't part of the DOI.
  let clean = doi[1].replace(/[.,;)\]]+$/, "");
  clean = clean.replace(/(\.full|\.abstract|\.pdf|\/full|\/abstract|\/pdf|\.full-text|\.supplementary-material)$/i, "");
  // bioRxiv/medRxiv links add a version ("…592345v2"); the DOI itself has none.
  if (clean.startsWith("10.1101/")) clean = clean.replace(/v\d+$/i, "");
  return { doi: clean };
}

export function epmcQueryFor(id: { doi: string } | { pmid: string }): string {
  return "doi" in id ? `DOI:"${id.doi.replace(/"/g, "")}"` : `EXT_ID:${id.pmid} AND SRC:MED`;
}

/**
 * Turns what someone typed into a safe Europe PMC keyword query: every word must appear.
 * Quotes, brackets, colons and boolean words are dropped so user text can't change the query.
 */
export function keywordQuery(input: string): string | null {
  const words = (input.match(/[\p{L}\p{N}][\p{L}\p{N}\-+.']*/gu) ?? [])
    .map((w) => w.replace(/[.']+$/, ""))
    .filter((w) => w && !/^(and|or|not)$/i.test(w))
    .slice(0, 8);
  return words.length ? words.map((w) => `"${w}"`).join(" AND ") : null;
}

export type CitationAuthor = { name: string; gsbs: boolean };

/**
 * Formats an author list the way a citation does (AMA style): up to 6 authors are all listed,
 * longer lists show the first 3 followed by "et al." Authors matching a GSBS author are flagged
 * so they can be shown in bold; GSBS authors cut off by "et al." are returned in `moreGsbs`.
 */
export function citationAuthors(authors: string, gsbsAuthors: string[]) {
  let names = authors
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  let etAl = false;
  if (names.length && /^et al\.?$/i.test(names[names.length - 1])) {
    names = names.slice(0, -1);
    etAl = true;
  }
  if (names.length > 6) {
    names = names.slice(0, 3);
    etAl = true;
  }
  const matches = (citation: string, full: string) => {
    const parts = full.trim().split(/\s+/);
    if (parts.length < 2) return citation.toLowerCase() === full.toLowerCase();
    const last = parts[parts.length - 1].toLowerCase();
    const initial = parts[0][0].toLowerCase();
    const c = citation.toLowerCase();
    if (!c.startsWith(`${last} `)) return false;
    return c.slice(last.length + 1).startsWith(initial);
  };
  const shown: CitationAuthor[] = names.map((name) => ({ name, gsbs: gsbsAuthors.some((g) => matches(name, g)) }));
  const moreGsbs = gsbsAuthors.filter((g) => !names.some((n) => matches(n, g)));
  return { shown, etAl, moreGsbs };
}
