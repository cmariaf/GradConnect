"use client";

import { Loader2, Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { SearchingIndicator } from "./search-form";
import { Button, Select } from "./ui";

type Initial = { q: string; kind: string; role: string; program: string; all: boolean; students: boolean };

export function SearchBar({
  initial,
  roles,
  programs,
}: {
  initial: Initial;
  roles: { key: string; label: string }[];
  programs: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(initial.q);
  const [kind, setKind] = useState(initial.kind);
  const [role, setRole] = useState(initial.role);
  const [program, setProgram] = useState(initial.program);
  const [all, setAll] = useState(initial.all);
  const [students, setStudents] = useState(initial.students);
  const [showFilters, setShowFilters] = useState(Boolean(initial.role || initial.program || initial.all || initial.students));

  function go(next: Partial<Initial> = {}) {
    const v = { q, kind, role, program, all, students, ...next };
    const params = new URLSearchParams();
    if (v.q.trim()) params.set("q", v.q.trim());
    if (v.kind) params.set("kind", v.kind);
    if (v.role) params.set("role", v.role);
    if (v.program) params.set("program", v.program);
    if (v.all) params.set("all", "1");
    if (v.students) params.set("students", "1");
    const s = params.toString();
    start(() => router.push(s ? `/people?${s}` : "/people"));
  }

  return (
    <div className="space-y-3">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur(); // hides the phone keyboard
          go();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            enterKeyHint="search"
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. flow cytometry, zebrafish, Seurat, Chen lab, immunology…"
            aria-label="Search people"
            maxLength={200}
            className="h-14 w-full rounded-2xl border border-line bg-card pl-12 pr-4 text-base shadow-sm placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15"
          />
        </div>
        <Button type="submit" size="lg" className="h-14 rounded-2xl px-6" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {pending ? "Searching…" : "Search"}
        </Button>
        <SearchingIndicator active={pending} />
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Looking for" className="inline-flex rounded-xl border border-line bg-card p-1">
          {[
            { k: "any", label: "Anyone" },
            { k: "mentoring", label: "Mentoring" },
            { k: "collaboration", label: "Collaboration" },
          ].map((o) => (
            <button
              key={o.k}
              type="button"
              role="radio"
              aria-checked={kind === o.k}
              onClick={() => {
                setKind(o.k);
                go({ kind: o.k });
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                kind === o.k ? "bg-brand text-brand-fg shadow-sm" : "text-muted hover:text-fg",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
          <SlidersHorizontal className="size-4" /> Filters
        </Button>
      </div>

      {showFilters && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-card p-4 sm:grid-cols-2">
          <Select
            aria-label="Position"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              go({ role: e.target.value });
            }}
          >
            <option value="">Any position</option>
            {roles.map((r) => (
              <option key={r.key} value={r.key}>
                {r.label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Program"
            value={program}
            onChange={(e) => {
              setProgram(e.target.value);
              go({ program: e.target.value });
            }}
          >
            <option value="">Any program</option>
            {programs.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={all}
              onChange={(e) => {
                setAll(e.target.checked);
                go({ all: e.target.checked });
              }}
              className="size-4 accent-[var(--brand)]"
            />
            Include people not taking requests
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={students}
              onChange={(e) => {
                setStudents(e.target.checked);
                go({ students: e.target.checked });
              }}
              className="size-4 accent-[var(--brand)]"
            />
            Only faculty accepting students
          </label>
        </div>
      )}
    </div>
  );
}
