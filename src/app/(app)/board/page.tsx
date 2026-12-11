import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { CheckCircle2, MessageSquare, MessagesSquare, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Badge, Card, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { posts, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Ask the community" };

export default async function BoardPage({ searchParams }: PageProps<"/board">) {
  const me = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const filter = sp.filter === "open" || sp.filter === "solved" || sp.filter === "mine" ? sp.filter : "all";

  const where: SQL[] = [eq(posts.hidden, false), eq(users.status, "active")];
  if (q) {
    const p = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(or(ilike(posts.title, p), ilike(posts.body, p), sql`array_to_string(${posts.tags}, ' ') ILIKE ${p}`)!);
  }
  if (filter === "open") where.push(eq(posts.solved, false));
  if (filter === "solved") where.push(eq(posts.solved, true));
  if (filter === "mine") where.push(eq(posts.authorId, me.id));
  where.push(
    sql`NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ${me.id} AND b.blocked_id = ${posts.authorId}) OR (b.blocked_id = ${me.id} AND b.blocker_id = ${posts.authorId}))`,
  );

  const rows = await db
    .select({
      id: posts.id,
      title: posts.title,
      body: posts.body,
      tags: posts.tags,
      solved: posts.solved,
      createdAt: posts.createdAt,
      lastActivityAt: posts.lastActivityAt,
      authorName: users.name,
      replies: sql<number>`(SELECT count(*)::int FROM replies r WHERE r.post_id = ${posts.id} AND NOT r.hidden)`,
    })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(and(...where))
    .orderBy(desc(posts.lastActivityAt))
    .limit(100);

  const tabs = [
    { k: "all", label: "All" },
    { k: "open", label: "Unanswered" },
    { k: "solved", label: "Solved" },
    { k: "mine", label: "My posts" },
  ];
  const href = (f: string) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (f !== "all") params.set("filter", f);
    const s = params.toString();
    return s ? `/board?${s}` : "/board";
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Ask the community"
        description="Stuck on a protocol, an analysis or a piece of equipment? Ask everyone at once."
        actions={
          <LinkButton href="/board/new">
            <Plus className="size-4" /> Ask a question
          </LinkButton>
        }
      />
      <form className="relative mb-4" role="search" action="/board">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search questions…"
          aria-label="Search questions"
          className="h-11 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-sm focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
        />
        {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
      </form>
      <div className="mb-5 flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <Link
            key={t.k}
            href={href(t.k)}
            className={cn(
              "rounded-full px-3 py-1 text-sm font-medium",
              filter === t.k ? "bg-fg text-bg" : "bg-card text-muted ring-1 ring-line hover:text-fg",
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<MessagesSquare className="size-6" />} title={q ? "No matching questions" : "No questions yet"}>
          Be the first to ask — someone in the community probably knows.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id}>
              <Link href={`/board/${p.id}`} className="block">
                <Card className="p-5 transition hover:border-brand/40 hover:shadow-md">
                  <div className="flex items-start gap-3">
                    <Avatar name={p.authorName} size={36} />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold leading-snug text-fg">{p.title}</h2>
                      <p className="mt-1 line-clamp-2 text-sm text-muted">{p.body}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                        {p.solved && (
                          <Badge tone="green">
                            <CheckCircle2 className="size-3" /> Solved
                          </Badge>
                        )}
                        {p.tags.map((t) => (
                          <Badge key={t}>{t}</Badge>
                        ))}
                        <span>
                          {p.authorName} · {timeAgo(p.createdAt)}
                        </span>
                        <span className="ml-auto inline-flex items-center gap-1">
                          <MessageSquare className="size-3.5" /> {p.replies}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
