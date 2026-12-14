import { and, asc, eq, sql } from "drizzle-orm";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar, Badge, Card } from "@/components/ui";
import { db } from "@/db";
import { posts, replies, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/relations";
import { formatDate, timeAgo } from "@/lib/utils";
import { PostControls, ReplyControls, ReplyForm } from "./post-client";
import { markNotificationsRead } from "@/lib/notify";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const [row] = await db
    .select({ post: posts, author: { id: users.id, name: users.name, status: users.status } })
    .from(posts)
    .innerJoin(users, eq(users.id, posts.authorId))
    .where(and(eq(posts.id, id), eq(posts.hidden, false)))
    .limit(1);
  return row ?? null;
}

export async function generateMetadata({ params }: PageProps<"/board/[id]">): Promise<Metadata> {
  const { id } = await params;
  const row = await load(id);
  return { title: row?.post.title ?? "Question" };
}

export default async function PostPage({ params }: PageProps<"/board/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const row = await load(id);
  if (!row || row.author.status !== "active") notFound();
  if (row.author.id !== me.id && (await isBlockedBetween(me.id, row.author.id))) notFound();
  const { post, author } = row;
  await markNotificationsRead(me.id, { postId: post.id });

  const list = await db
    .select({ reply: replies, author: { id: users.id, name: users.name, status: users.status } })
    .from(replies)
    .innerJoin(users, eq(users.id, replies.authorId))
    .where(
      and(
        eq(replies.postId, post.id),
        eq(replies.hidden, false),
        sql`NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ${me.id} AND b.blocked_id = ${replies.authorId}) OR (b.blocked_id = ${me.id} AND b.blocker_id = ${replies.authorId}))`,
      ),
    )
    .orderBy(asc(replies.createdAt));
  const sorted = [...list].sort(
    (a, b) => Number(b.reply.id === post.acceptedReplyId) - Number(a.reply.id === post.acceptedReplyId),
  );
  const isAuthor = author.id === me.id;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/board" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> All questions
      </Link>
      <Card className="p-6 sm:p-8">
        <div className="flex items-start gap-3">
          <Avatar name={author.name} size={44} />
          <div className="min-w-0 flex-1">
            <Link href={`/people/${author.id}`} className="font-medium hover:text-brand">
              {author.name}
            </Link>
            <div className="text-xs text-muted" title={formatDate(post.createdAt)}>
              {timeAgo(post.createdAt)}
            </div>
          </div>
          <PostControls postId={post.id} isAuthor={isAuthor} isAdmin={me.isAdmin} solved={post.solved} />
        </div>
        <h1 className="mt-5 text-xl font-semibold leading-snug sm:text-2xl">{post.title}</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {post.solved && (
            <Badge tone="green">
              <CheckCircle2 className="size-3" /> Solved
            </Badge>
          )}
          {post.tags.map((t) => (
            <Link key={t} href={`/people?q=${encodeURIComponent(t)}`} title={`Find people who know ${t}`}>
              <Badge className="hover:text-brand">{t}</Badge>
            </Link>
          ))}
        </div>
        <p className="prose-plain mt-5 leading-relaxed">{post.body}</p>
      </Card>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-muted">
        {list.length} {list.length === 1 ? "reply" : "replies"}
      </h2>
      <ul className="space-y-3">
        {sorted.map(({ reply, author: ra }) => {
          const accepted = reply.id === post.acceptedReplyId;
          return (
            <li key={reply.id}>
              <Card className={accepted ? "border-emerald-500/50 p-5 ring-2 ring-emerald-500/10" : "p-5"}>
                <div className="flex items-start gap-3">
                  <Avatar name={ra.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {ra.status === "active" ? (
                        <Link href={`/people/${ra.id}`} className="text-sm font-medium hover:text-brand">
                          {ra.name}
                        </Link>
                      ) : (
                        <span className="text-sm font-medium">{ra.name}</span>
                      )}
                      <span className="text-xs text-muted">{timeAgo(reply.createdAt)}</span>
                      {accepted && (
                        <Badge tone="green">
                          <CheckCircle2 className="size-3" /> Accepted answer
                        </Badge>
                      )}
                    </div>
                    <p className="prose-plain mt-1.5 text-sm leading-relaxed">{reply.body}</p>
                    <ReplyControls
                      postId={post.id}
                      replyId={reply.id}
                      authorId={ra.id}
                      canAccept={isAuthor && ra.id !== me.id}
                      accepted={accepted}
                      canDelete={ra.id === me.id || me.isAdmin}
                      isMine={ra.id === me.id}
                    />
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>

      <Card className="mt-6 p-5">
        <ReplyForm postId={post.id} />
      </Card>
    </div>
  );
}
