import { ArrowRight, GraduationCap, Handshake, School, SearchX, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { ProfileCard } from "@/components/profile-card";
import { SearchBar } from "@/components/search-bar";
import { Alert, EmptyState, LinkButton } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { memberCount, userSkillList } from "@/lib/catalog";
import { config, ROLES } from "@/lib/config";
import { searchProfiles } from "@/lib/search";

const BROWSE = [
  { href: "/people?kind=any", title: "Everyone", body: "All members taking requests", icon: Users, tone: "bg-brand/10 text-brand" },
  {
    href: "/people?kind=mentoring",
    title: "Mentors",
    body: "People happy to teach a technique",
    icon: GraduationCap,
    tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  {
    href: "/people?kind=collaboration",
    title: "Collaborators",
    body: "People open to joining a project",
    icon: Handshake,
    tone: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  },
  { href: "/people?students=1", title: "Labs accepting students", body: "Faculty looking for rotation or thesis students", icon: School, tone: "bg-accent/10 text-accent" },
];

const SUGGESTIONS = ["Flow cytometry", "Single-cell RNA-seq", "Mouse surgery", "CRISPR", "R programming", "Confocal", "Organoids", "Grant writing"];

function one(v: string | string[] | undefined) {
  return typeof v === "string" ? v : Array.isArray(v) ? (v[0] ?? "") : "";
}

export const metadata = { title: "Find people" };

export default async function SearchPage({ searchParams }: PageProps<"/people">) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = one(sp.q).slice(0, 200);
  // "" means the member hasn't picked Anyone / Mentoring / Collaboration yet.
  const kindPicked = ["any", "mentoring", "collaboration"].includes(one(sp.kind)) ? one(sp.kind) : "";
  const kind = kindPicked === "mentoring" || kindPicked === "collaboration" ? kindPicked : "any";
  const role = ROLES.some((r) => r.key === one(sp.role)) ? one(sp.role) : "";
  const programs: readonly string[] = config.programs;
  const program = programs.includes(one(sp.program)) ? one(sp.program) : "";
  const includeUnavailable = one(sp.all) === "1";
  const students = one(sp.students) === "1";
  const page = Math.max(1, Number.parseInt(one(sp.page) || "1", 10) || 1);

  // Nobody is listed until the member searches or picks something to browse, so the page
  // opens as a clean starting point instead of a wall of profiles.
  const hasFilters = Boolean(q || role || program || kindPicked || includeUnavailable || students);
  const [{ results, total, pageCount }, members, mySkills] = await Promise.all([
    hasFilters
      ? searchProfiles(user.id, { q, kind, role, program, includeUnavailable, students, page })
      : { results: [], total: 0, pageCount: 0 },
    memberCount(),
    userSkillList(user.id),
  ]);

  const pageHref = (n: number, all = includeUnavailable) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (kindPicked) params.set("kind", kindPicked);
    if (role) params.set("role", role);
    if (program) params.set("program", program);
    if (all) params.set("all", "1");
    if (students) params.set("students", "1");
    if (n > 1) params.set("page", String(n));
    const s = params.toString();
    return s ? `/people?${s}` : "/people";
  };

  return (
    <div>
      {mySkills.length === 0 && (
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
            initial={{ q, kind: kindPicked || (hasFilters ? "any" : ""), role, program, all: includeUnavailable, students }}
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
                href={`/people?q=${encodeURIComponent(s)}`}
                className="rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-fg hover:border-brand hover:text-brand"
              >
                {s}
              </Link>
            ))}
          </div>
        )}
      </section>

      {!hasFilters ? (
        <section aria-labelledby="browse-heading">
          <h2 id="browse-heading" className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
            Or browse
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <span aria-live="polite">
          {q ? `${total} ${total === 1 ? "result" : "results"} for “${q}”` : `${total} ${total === 1 ? "person" : "people"}${includeUnavailable ? "" : " available"}`}
        </span>
        {hasFilters && (
          <Link href="/people" className="font-medium text-brand hover:underline">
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
      </>
      )}
    </div>
  );
}
