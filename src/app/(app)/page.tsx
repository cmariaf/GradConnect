import { ArrowRight, CalendarDays, Inbox, MessageCircle, MessagesSquare, Newspaper, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { SearchChip, SearchForm } from "@/components/search-form";
import { SharePaperButton } from "@/components/share-paper-button";
import { Alert, Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { navCounts } from "@/lib/counts";
import { refreshHighlightsIfStale } from "@/lib/highlights";
import { questionsForMe } from "@/lib/home";
import { firstName } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

const PAPER_SUGGESTIONS = ["immunotherapy", "CRISPR", "single-cell", "metabolism"];

const PAPER_BROWSE = [
  { href: "/highlights?browse=latest", title: "Latest papers", icon: Newspaper, tone: "text-brand" },
  { href: "/highlights?since=1y", title: "This past year", icon: CalendarDays, tone: "text-sky-600" },
  { href: "/highlights?source=shared", title: "Shared by members", icon: Users, tone: "text-accent" },
];

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const me = await requireUser();
  const sp = await searchParams;
  after(refreshHighlightsIfStale);

  const counts = await navCounts(me.id);
  const forYou: { href: string; icon: React.ReactNode; title: string; detail?: string }[] = [];
  if (counts.messages > 0) {
    forYou.push({
      href: "/messages",
      icon: <MessageCircle className="size-4" />,
      title: `${counts.messages} unread ${counts.messages === 1 ? "conversation" : "conversations"}`,
    });
  }
  if (counts.requests > 0) {
    forYou.push({
      href: "/requests",
      icon: <Inbox className="size-4" />,
      title: `${counts.requests} ${counts.requests === 1 ? "request needs" : "requests need"} your reply`,
    });
  }
  const questions = await questionsForMe(me.id, 3 - forYou.length);
  for (const q of questions) {
    forYou.push({ href: `/board/${q.id}`, icon: <MessagesSquare className="size-4" />, title: q.title, detail: `Asks about ${q.tag}, which you know` });
  }

  return (
    <div className="mx-auto max-w-3xl">
      {sp.welcome === "1" && (
        <Alert tone="green" className="mb-6">
          <span className="font-medium">Your profile is live!</span> Find someone who can help you, or ask the whole
          community on the Board.
        </Alert>
      )}

      <section>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hi, {firstName(me.name)} 👋</h1>
        <SearchForm
          action="/people"
          ariaLabel="Search people by skill"
          placeholder="What do you need help with? e.g. flow cytometry, R"
          className="mt-4"
        />
        <Link href="/people" className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
          Browse everyone <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </section>

      {forYou.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">For you</h2>
          <Card className="mt-3 divide-y divide-line overflow-hidden">
            {forYou.map((f) => (
              <Link key={f.href} href={f.href} className="flex items-center gap-3 px-4 py-3 hover:bg-subtle">
                <span className="rounded-xl bg-brand-soft p-2 text-brand">{f.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-fg">{f.title}</span>
                  {f.detail && <span className="block truncate text-xs text-muted">{f.detail}</span>}
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
              </Link>
            ))}
          </Card>
        </section>
      )}

      <section className="mt-10">
        <div className="flex items-end justify-between gap-3" data-tour="highlights">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{config.highlights.title}</h2>
            <p className="mt-0.5 text-sm text-muted">Find papers by {config.institution.shortName} students and labs in your research area.</p>
          </div>
          <SharePaperButton />
        </div>
        <SearchForm action="/highlights" size="sm" ariaLabel="Search papers" placeholder="Search papers in your research area…" className="mt-4" />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Try:</span>
          {PAPER_SUGGESTIONS.map((s) => (
            <SearchChip key={s} href={`/highlights?q=${encodeURIComponent(s)}`}>
              {s}
            </SearchChip>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {PAPER_BROWSE.map((b) => (
            <Link
              key={b.href}
              href={b.href}
              className="group flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-sm font-medium shadow-xs transition hover:border-brand"
            >
              <b.icon className={`size-4 shrink-0 ${b.tone}`} aria-hidden />
              <span className="flex-1">{b.title}</span>
              <ArrowRight className="size-3.5 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
