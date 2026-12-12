import "server-only";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversations, notifications, requests } from "@/db/schema";

export async function navCounts(userId: string) {
  const [req] = await db
    .select({
      count: sql<number>`count(*)::int`,
    })
    .from(requests)
    .where(
      or(
        and(eq(requests.recipientId, userId), eq(requests.status, "pending")),
        and(eq(requests.requesterId, userId), eq(requests.status, "awaiting_confirmation")),
      ),
    );
  const [unread] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(conversations)
    .where(
      sql`(
        (${conversations.userA} = ${userId} AND ${conversations.lastMessageAt} > ${conversations.aLastReadAt})
        OR (${conversations.userB} = ${userId} AND ${conversations.lastMessageAt} > ${conversations.bLastReadAt})
      ) AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = ${conversations.id} AND m.sender_id <> ${userId})`,
    );
  return { requests: req.count, messages: unread.count, notifications: await unreadNotificationCount(userId) };
}

export async function unreadNotificationCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return row.count;
}
