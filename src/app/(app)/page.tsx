import { ArrowRight, Inbox, MessageCircle, MessagesSquare, Newspaper, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { HighlightCard } from "@/components/highlight-card";
import { SharePaperButton } from "@/components/share-paper-button";
import { Alert, Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { config } from "@/lib/config";
import { navCounts } from "@/lib/counts";
import { refreshHighlightsIfStale } from "@/lib/highlights";
import { listHighlights, questionsForMe } from "@/lib/home";
import { firstName } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };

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
  const [questions, { items, hasMore }] = await Promise.all([questionsForMe(me.id, 3 - forYou.length), listHighlights(5)]);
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
        <form action="/people" className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            name="q"
            type="search"
            aria-label="Search people by skill"
            placeholder="What do you need help with? e.g. flow cytometry, R"
            className="h-12 w-full rounded-2xl border border-line bg-card pl-11 pr-4 text-base text-fg shadow-xs placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
          />
        </form>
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
            <p className="mt-0.5 text-sm text-muted">New papers from {config.institution.shortName} students and labs.</p>
          </div>
          <SharePaperButton />
        </div>
        <form action="/highlights" className="relative mt-4" role="search">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            name="q"
            type="search"
            aria-label="Search papers"
            placeholder="Search papers in your research area…"
            className="h-10 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm text-fg placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
          />
        </form>
        <Card className="mt-3 divide-y divide-line p-5 sm:p-6">
          {items.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted">
              <Newspaper className="mx-auto mb-2 size-6" aria-hidden />
              No papers yet. Recent publications will appear here shortly, or share one yourself!
            </div>
          ) : (
            items.map(({ h, sharer }) => <HighlightCard key={h.id} h={h} sharer={sharer} canHide={me.isAdmin || h.sharedBy === me.id} />)
          )}
        </Card>
        {hasMore && (
          <Link href="/highlights" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
            See all papers <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </section>
    </div>
  );
}
