import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { sendPushToUsers } from "@/lib/push";

export type NotificationKind = "message" | "reply" | "thread_reply" | "new_post" | "feedback";

type NewNotification = {
  kind: NotificationKind;
  actorId: string;
  title: string;
  body: string;
  link: string;
  postId?: string;
  conversationId?: string;
};

const preview = (text: string, max = 140) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

/** Adds a bell notification for each user and sends them a phone push (after the response). */
export async function notifyUsers(userIds: string[], n: NewNotification): Promise<void> {
  const ids = [...new Set(userIds)].filter((id) => id !== n.actorId);
  if (ids.length === 0) return;
  const body = preview(n.body);
  try {
    await db.insert(notifications).values(
      ids.map((userId) => ({
        userId,
        actorId: n.actorId,
        kind: n.kind,
        title: n.title,
        body,
        link: n.link,
        postId: n.postId ?? null,
        conversationId: n.conversationId ?? null,
      })),
    );
  } catch (err) {
    console.error("Could not save notifications:", err);
  }
  after(() => sendPushToUsers(ids, { title: n.title, body, url: n.link, tag: n.postId ? `post-${n.postId}` : undefined }));
}

/**
 * DMs: keep at most one unread bell item per conversation (updated with the latest message),
 * and push every message (the phone groups them by conversation).
 */
export async function notifyMessage(recipientId: string, n: NewNotification & { conversationId: string }): Promise<void> {
  const body = preview(n.body);
  try {
    const updated = await db
      .update(notifications)
      .set({ title: n.title, body, actorId: n.actorId, createdAt: sql`now()` })
      .where(
        and(
          eq(notifications.userId, recipientId),
          eq(notifications.conversationId, n.conversationId),
          isNull(notifications.readAt),
        ),
      )
      .returning({ id: notifications.id });
    if (updated.length === 0) {
      await db.insert(notifications).values({
        userId: recipientId,
        actorId: n.actorId,
        kind: "message",
        title: n.title,
        body,
        link: n.link,
        conversationId: n.conversationId,
      });
    }
  } catch (err) {
    console.error("Could not save notification:", err);
  }
  after(() => sendPushToUsers([recipientId], { title: n.title, body, url: n.link, tag: `conv-${n.conversationId}` }));
}

/** Marks bell items as read once the person has seen the thing they point to. */
export async function markNotificationsRead(userId: string, target: { postId?: string; conversationId?: string }) {
  const cond = target.postId
    ? eq(notifications.postId, target.postId)
    : target.conversationId
      ? eq(notifications.conversationId, target.conversationId)
      : undefined;
  if (!cond) return;
  await db
    .update(notifications)
    .set({ readAt: sql`now()` })
    .where(and(eq(notifications.userId, userId), cond, isNull(notifications.readAt)));
}
