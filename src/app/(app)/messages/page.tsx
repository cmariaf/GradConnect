import { desc, eq, or, sql } from "drizzle-orm";
import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Avatar, Card, EmptyState, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { conversations, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: PageProps<"/messages">) {
  const me = await requireUser();
  const sp = await searchParams;
  const rows = await db
    .select({
      id: conversations.id,
      userA: conversations.userA,
      lastMessageAt: conversations.lastMessageAt,
      aLastReadAt: conversations.aLastReadAt,
      bLastReadAt: conversations.bLastReadAt,
      otherName: users.name,
      otherStatus: users.status,
      last: sql<{ body: string; sender: string; hidden: boolean } | null>`(
        SELECT json_build_object('body', m.body, 'sender', m.sender_id, 'hidden', m.hidden) FROM messages m
        WHERE m.conversation_id = ${conversations.id} ORDER BY m.created_at DESC LIMIT 1)`,
    })
    .from(conversations)
    .innerJoin(
      users,
      sql`${users.id} = CASE WHEN ${conversations.userA} = ${me.id} THEN ${conversations.userB} ELSE ${conversations.userA} END`,
    )
    .where(or(eq(conversations.userA, me.id), eq(conversations.userB, me.id)))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(200);
  const list = rows.filter((r) => r.last);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Messages" description="Private conversations with other members." />
      {sp.blocked === "1" && <Alert className="mb-4">You can&apos;t message this person.</Alert>}
      {list.length === 0 ? (
        <EmptyState icon={<MessageCircle className="size-6" />} title="No messages yet">
          Open someone&apos;s profile and press “Send a message” to start a conversation.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {list.map((c) => {
            const myRead = c.userA === me.id ? c.aLastReadAt : c.bLastReadAt;
            const unread = c.last!.sender !== me.id && c.lastMessageAt > myRead;
            return (
              <Link key={c.id} href={`/messages/${c.id}`} className="flex items-center gap-3 px-5 py-4 transition hover:bg-subtle">
                <Avatar name={c.otherName} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate", unread ? "font-semibold" : "font-medium")}>{c.otherName}</span>
                    <span className="shrink-0 text-xs text-muted">{timeAgo(c.lastMessageAt)}</span>
                  </div>
                  <p className={cn("truncate text-sm", unread ? "text-fg" : "text-muted")}>
                    {c.last!.sender === me.id && "You: "}
                    {c.last!.hidden ? "Message removed" : c.last!.body}
                  </p>
                </div>
                {unread && <span className="size-2.5 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
              </Link>
            );
          })}
        </Card>
      )}
    </div>
  );
}
