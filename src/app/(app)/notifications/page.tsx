import { desc, eq } from "drizzle-orm";
import { Bell, MessageCircle, MessagesSquare, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { PushToggle } from "@/components/push-toggle";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { markAllNotificationsReadAction } from "@/lib/actions/notifications";
import { requireUser } from "@/lib/auth";
import { vapidPublicKey } from "@/lib/push";
import { cn, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

const ICONS = { message: MessageCircle, reply: MessagesSquare, thread_reply: MessagesSquare, new_post: Sparkles } as const;

export default async function NotificationsPage() {
  const me = await requireUser();
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, me.id))
    .orderBy(desc(notifications.createdAt))
    .limit(60);
  const unread = rows.filter((r) => !r.readAt).length;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="Notifications"
        description="New messages, replies to your questions, and questions that match your skills."
        actions={
          unread > 0 ? (
            <ActionButton action={markAllNotificationsReadAction} success="All caught up.">
              Mark all as read
            </ActionButton>
          ) : undefined
        }
      />

      <Card className="mb-6 p-4">
        <PushToggle publicKey={vapidPublicKey()} />
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={<Bell className="size-6" />} title="Nothing yet">
          When someone messages you, replies to your question, or asks about one of your skills, it&apos;ll show up here.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {rows.map((n) => {
            const Icon = ICONS[n.kind as keyof typeof ICONS] ?? Bell;
            return (
              <Link
                key={n.id}
                href={n.link}
                className={cn("flex gap-3 px-4 py-3.5 transition-colors hover:bg-subtle", !n.readAt && "bg-brand-soft/60")}
              >
                <span className={cn("mt-0.5 h-fit rounded-xl p-2", n.readAt ? "bg-subtle text-muted" : "bg-brand-soft text-brand")}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", n.readAt ? "text-fg" : "font-semibold text-fg")}>{n.title}</span>
                  {n.body && <span className="mt-0.5 block truncate text-sm text-muted">{n.body}</span>}
                  <span className="mt-1 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
                </span>
                {!n.readAt && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
              </Link>
            );
          })}
        </Card>
      )}
    </div>
  );
}
