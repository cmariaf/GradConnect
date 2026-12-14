import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { hideHighlightAction } from "@/lib/actions/highlights";
import { citationAuthors } from "@/lib/europepmc";

/** What a card needs. Saved highlights have an id; live PubMed search results don't. */
export type HighlightCardData = {
  id?: string;
  title: string;
  authors: string;
  gsbsAuthors: string[];
  journal: string;
  publishedOn: string | null;
  url: string;
  summary?: string;
};

const monthYear = (d: string | null) =>
  d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) : "";

/** One paper in "GSBS Scientific Highlights". Authors are listed as in a citation, with GSBS authors in bold. */
export function HighlightCard({
  h,
  sharer,
  canHide,
}: {
  h: HighlightCardData;
  sharer?: { id: string; name: string } | null;
  canHide?: boolean;
}) {
  const cite = citationAuthors(h.authors, h.gsbsAuthors);
  return (
    <article className="group py-5 first:pt-0 last:pb-0">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">
        {[h.journal, monthYear(h.publishedOn)].filter(Boolean).join(" · ")}
      </div>
      <h3 className="mt-1.5 text-base font-semibold leading-snug text-fg">
        <a href={h.url} target="_blank" rel="noopener noreferrer" className="hover:text-brand">
          {h.title}
        </a>
      </h3>
      {cite.shown.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          {cite.shown.map((a, i) => (
            <span key={`${a.name}-${i}`}>
              {i > 0 && ", "}
              {a.gsbs ? <strong className="font-semibold text-fg">{a.name}</strong> : a.name}
            </span>
          ))}
          {cite.etAl && <span>, et al.</span>}
          {cite.moreGsbs.length > 0 && (
            <span className="block text-xs">
              GSBS: <strong className="font-semibold text-fg">{cite.moreGsbs.join(", ")}</strong>
            </span>
          )}
        </p>
      )}
      {h.summary && <p className="mt-2 text-sm text-fg">“{h.summary}”</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <a href={h.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
          Read paper <ExternalLink className="size-3.5" aria-hidden />
        </a>
        {sharer && (
          <span className="text-xs text-muted">
            Shared by{" "}
            <Link href={`/people/${sharer.id}`} className="hover:text-brand hover:underline">
              {sharer.name}
            </Link>
          </span>
        )}
        {canHide && h.id && (
          <span className="ml-auto opacity-60 transition-opacity group-hover:opacity-100">
            <ActionButton action={hideHighlightAction.bind(null, h.id!)} variant="ghost" confirm="Remove this paper from the highlights?" success="Removed.">
              Remove
            </ActionButton>
          </span>
        )}
      </div>
    </article>
  );
}
