import { SearchX, Sparkles } from "lucide-react";
import Link from "next/link";
import { ProfileCard } from "@/components/profile-card";
import { SearchBar } from "@/components/search-bar";
import { Alert, EmptyState, LinkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { memberCount, userSkillList } from "@/lib/catalog";
import { config, ROLES } from "@/lib/config";
import { searchProfiles } from "@/lib/search";

const SUGGESTIONS = ["Flow cytometry", "Single-cell RNA-seq", "Mouse surgery", "CRISPR", "R programming", "Confocal", "Organoids", "Grant writing"];

function one(v: string | string[] | undefined) {
  return typeof v === "string" ? v : Array.isArray(v) ? (v[0] ?? "") : "";
}

export default async function SearchPage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 200);
  const kindRaw = one(sp.kind);
  const kind = kindRaw === "mentoring" || kindRaw === "collaboration" ? kindRaw : "any";
  const role = ROLES.some((r) => r.key === one(sp.role)) ? one(sp.role) : "";
  const programs: readonly string[] = config.programs;
  const program = programs.includes(one(sp.program)) ? one(sp.program) : "";
  const includeUnavailable = one(sp.all) === "1";
  const page = Math.max(1, Number.parseInt(one(sp.page) || "1", 10) || 1);

  const [{ results, total, pageCount }, members, mySkills] = await Promise.all([
    searchProfiles(user.id, { q, kind, role, program, includeUnavailable, page }),
    memberCount(),
    userSkillList(user.id),
  ]);
  const hasFilters = Boolean(q || role || program || kind !== "any" || includeUnavailable);

  const pageHref = (n: number, all = includeUnavailable) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (kind !== "any") params.set("kind", kind);
    if (role) params.set("role", role);
    if (program) params.set("program", program);
    if (all) params.set("all", "1");
    if (n > 1) params.set("page", String(n));
    const s = params.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <div>
      {one(sp.welcome) === "1" && (
        <Alert tone="green" className="mb-6">
          <span className="font-medium">Your profile is live!</span> Search for anyone who can help you, or browse the
          community board.
        </Alert>
      )}
      {one(sp.welcome) !== "1" && mySkills.length === 0 && (
        <Alert tone="blue" className="mb-6">
          Your profile doesn&apos;t list any skills yet, so nobody can find you by technique.{" "}
          <Link href="/profile/edit" className="font-medium underline">
            Add your skills
          </Link>
        </Alert>
      )}
      <section className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Who can help with…</h1>
        <p className="mt-1.5 text-sm text-muted sm:text-base">
          Search {members} {members === 1 ? "member" : "members"} by technique, model, software, research area, name, lab
          or department.
        </p>
        <div className="mt-5">
          <SearchBar
            initial={{ q, kind, role, program, all: includeUnavailable }}
            roles={ROLES.map((r) => ({ key: r.key, label: r.label }))}
            programs={[...programs]}
          />
        </div>
        {!q && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Try:</span>
            {SUGGESTIONS.map((s) => (
              <Link
                key={s}
                href={`/?q=${encodeURIComponent(s)}`}
                className="rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-fg hover:border-brand hover:text-brand"
              >
                {s}
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <span aria-live="polite">
          {q ? `${total} ${total === 1 ? "result" : "results"} for “${q}”` : `${total} ${total === 1 ? "person" : "people"}${includeUnavailable ? "" : " available"}`}
        </span>
        {hasFilters && (
          <Link href="/" className="font-medium text-brand hover:underline">
            Clear search
          </Link>
        )}
      </div>

      {results.length === 0 ? (
        <EmptyState icon={<SearchX className="size-6" />} title="No one found yet">
          <p>
            Try a broader term or a synonym{!includeUnavailable && ", or include people who aren't taking requests right now"}.
            You can also ask everyone at once on the community board.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!includeUnavailable && (
              <LinkButton variant="secondary" href={pageHref(1, true)}>
                Include unavailable
              </LinkButton>
            )}
            <LinkButton href={`/board/new${q ? `?title=${encodeURIComponent(`Anyone know about ${q}?`)}` : ""}`}>
              <Sparkles className="size-4" /> Ask the community
            </LinkButton>
          </div>
        </EmptyState>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((p) => (
              <li key={p.id}>
                <ProfileCard p={p} />
              </li>
            ))}
          </ul>
          {pageCount > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-2">
              {page > 1 && (
                <LinkButton variant="secondary" href={pageHref(page - 1)}>
                  Previous
                </LinkButton>
              )}
              <span className="px-3 text-sm text-muted">
                Page {page} of {pageCount}
              </span>
              {page < pageCount && (
                <LinkButton variant="secondary" href={pageHref(page + 1)}>
                  Next
                </LinkButton>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
