"use client";

import { SearchingIndicator, useSearchNavigation } from "@/components/search-form";
import { Select } from "@/components/ui";

export const SINCE_OPTIONS = [
  { k: "", label: "Any time" },
  { k: "1y", label: "Past year" },
  { k: "5y", label: "Past 5 years" },
] as const;

/** "Published" and "From" filters on the papers page. Changing one searches right away. */
export function PaperFilters({ q, since, source }: { q: string; since: string; source: string }) {
  const { pending, go } = useSearchNavigation();
  const update = (next: { since?: string; source?: string }) => {
    const v = { since, source, ...next };
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (v.since) params.set("since", v.since);
    if (v.source) params.set("source", v.source);
    const s = params.toString();
    go(s ? `/highlights?${s}` : "/highlights");
  };
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      <Select aria-label="Published" value={since} onChange={(e) => update({ since: e.target.value })} className="sm:w-auto">
        {SINCE_OPTIONS.map((o) => (
          <option key={o.k} value={o.k}>
            {o.label}
          </option>
        ))}
      </Select>
      <Select aria-label="From" value={source} onChange={(e) => update({ source: e.target.value })} className="sm:w-auto">
        <option value="">All papers</option>
        <option value="shared">Shared by members</option>
      </Select>
      <SearchingIndicator active={pending} />
    </div>
  );
}
