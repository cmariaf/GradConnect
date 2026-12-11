"use client";

import { Plus, Search, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Badge } from "./ui";

export type CatalogSkill = { name: string; category: string; aliases: string[] };
export type EditableSkill = {
  name: string;
  category: string;
  level: "familiar" | "proficient" | "expert";
  canMentor: boolean;
  canCollaborate: boolean;
};

export const CATEGORY_LABELS: Record<string, string> = {
  technique: "Techniques",
  model: "Models & organisms",
  area: "Research areas",
  software: "Analysis & software",
  equipment: "Equipment",
  other: "Other",
};
export const CATEGORY_SINGULAR: Record<string, string> = {
  technique: "Technique",
  model: "Model",
  area: "Research area",
  software: "Analysis",
  equipment: "Equipment",
  other: "Other",
};

const LEVELS = [
  { key: "familiar", label: "Familiar" },
  { key: "proficient", label: "Proficient" },
  { key: "expert", label: "Expert" },
] as const;

export function SkillEditor({
  catalog,
  value,
  onChange,
}: {
  catalog: CatalogSkill[];
  value: EditableSkill[];
  onChange: (v: EditableSkill[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [tab, setTab] = useState("technique");
  const [newCategory, setNewCategory] = useState("technique");
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const chosen = useMemo(() => new Set(value.map((s) => s.name.toLowerCase())), [value]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return catalog
      .map((s) => {
        const name = s.name.toLowerCase();
        const alias = s.aliases.find((a) => a.toLowerCase().includes(q));
        const score = name === q ? 0 : name.startsWith(q) ? 1 : name.includes(q) ? 2 : alias ? 3 : 9;
        return { s, score, alias };
      })
      .filter((m) => m.score < 9 && !chosen.has(m.s.name.toLowerCase()))
      .sort((a, b) => a.score - b.score || a.s.name.localeCompare(b.s.name))
      .slice(0, 8);
  }, [catalog, query, chosen]);

  const exact = catalog.some((s) => s.name.toLowerCase() === query.trim().toLowerCase());
  const canCreate = query.trim().length >= 2 && !exact && !chosen.has(query.trim().toLowerCase());

  function add(name: string, category: string) {
    const clean = name.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!clean || chosen.has(clean.toLowerCase())) return;
    onChange([...value, { name: clean, category, level: "proficient", canMentor: true, canCollaborate: true }]);
    setQuery("");
    setActive(0);
    inputRef.current?.focus();
  }

  function update(i: number, patch: Partial<EditableSkill>) {
    onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }

  const optionsCount = matches.length + (canCreate ? 1 : 0);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, optionsCount - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter") {
              e.preventDefault();
              if (active < matches.length) {
                const m = matches[active];
                if (m) add(m.s.name, m.s.category);
              } else if (canCreate) add(query, newCategory);
            } else if (e.key === "Escape") setOpen(false);
          }}
          role="combobox"
          aria-expanded={open && optionsCount > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Add a skill"
          placeholder="Type a technique, model, software, or area… (e.g. IHC, Seurat, zebrafish)"
          className="h-11 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
        />
        {open && optionsCount > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-20 mt-1.5 max-h-80 w-full overflow-auto rounded-xl border border-line bg-card p-1 shadow-lg"
          >
            {matches.map((m, i) => (
              <li
                key={m.s.name}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  add(m.s.name, m.s.category);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm",
                  i === active && "bg-subtle",
                )}
              >
                <span>
                  {m.s.name}
                  {m.alias && m.score === 3 && <span className="ml-2 text-xs text-muted">({m.alias})</span>}
                </span>
                <span className="text-xs text-muted">{CATEGORY_SINGULAR[m.s.category]}</span>
              </li>
            ))}
            {canCreate && (
              <li
                role="option"
                aria-selected={active === matches.length}
                onMouseEnter={() => setActive(matches.length)}
                className={cn(
                  "flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm",
                  active === matches.length && "bg-subtle",
                )}
              >
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    add(query, newCategory);
                  }}
                  className="inline-flex items-center gap-1.5 font-medium text-brand"
                >
                  <Plus className="size-4" /> Add &ldquo;{query.trim()}&rdquo;
                </button>
                <span className="text-xs text-muted">as</span>
                <select
                  value={newCategory}
                  onMouseDown={(e) => e.stopPropagation()}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="rounded-md border border-line bg-card px-1.5 py-0.5 text-xs"
                  aria-label="Category for new skill"
                >
                  {Object.entries(CATEGORY_SINGULAR).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </li>
            )}
          </ul>
        )}
      </div>

      {value.length > 0 ? (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {value.map((s, i) => (
            <li key={s.name} className="flex flex-col gap-3 bg-card p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{s.name}</div>
                <div className="text-xs text-muted">{CATEGORY_SINGULAR[s.category] ?? "Other"}</div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div role="radiogroup" aria-label={`Your level in ${s.name}`} className="inline-flex rounded-lg bg-subtle p-0.5">
                  {LEVELS.map((l) => (
                    <button
                      key={l.key}
                      type="button"
                      role="radio"
                      aria-checked={s.level === l.key}
                      onClick={() => update(i, { level: l.key })}
                      className={cn(
                        "rounded-md px-2.5 py-1 text-xs font-medium transition",
                        s.level === l.key ? "bg-card text-fg shadow-sm" : "text-muted hover:text-fg",
                      )}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={s.canMentor}
                    onChange={(e) => update(i, { canMentor: e.target.checked })}
                    className="size-4 accent-[var(--brand)]"
                  />
                  Mentor
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={s.canCollaborate}
                    onChange={(e) => update(i, { canCollaborate: e.target.checked })}
                    className="size-4 accent-[var(--brand)]"
                  />
                  Collaborate
                </label>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                  className="rounded-lg p-1.5 text-muted hover:bg-subtle hover:text-fg"
                  aria-label={`Remove ${s.name}`}
                >
                  <X className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No skills yet. Search above or tap a suggestion below.
        </p>
      )}

      <div>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {Object.entries(CATEGORY_LABELS)
            .filter(([k]) => k !== "other")
            .map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition",
                  tab === k ? "bg-fg text-bg" : "bg-subtle text-muted hover:text-fg",
                )}
              >
                {label}
              </button>
            ))}
        </div>
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-auto">
          {catalog
            .filter((s) => s.category === tab && !chosen.has(s.name.toLowerCase()))
            .slice(0, 60)
            .map((s) => (
              <button key={s.name} type="button" onClick={() => add(s.name, s.category)}>
                <Badge className="cursor-pointer border border-line bg-card text-fg transition hover:border-brand hover:text-brand">
                  <Plus className="size-3" /> {s.name}
                </Badge>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
