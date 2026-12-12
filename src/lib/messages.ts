import "server-only";
import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { conversations, messages, users } from "@/db/schema";
import { markNotificationsRead } from "@/lib/notify";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadConversation(id: string, meId: string) {
  if (!UUID.test(id)) return null;
  const conv = await db.query.conversations.findFirst({ where: eq(conversations.id, id) });
  if (!conv || (conv.userA !== meId && conv.userB !== meId)) return null;
  const otherId = conv.userA === meId ? conv.userB : conv.userA;
  const other = await db.query.users.findFirst({ where: eq(users.id, otherId) });
  if (!other) return null;
  return { conv, other };
}

export async function listMessages(conversationId: string, after?: Date) {
  const rows = await db
    .select({ id: messages.id, body: messages.body, senderId: messages.senderId, createdAt: messages.createdAt, hidden: messages.hidden })
    .from(messages)
    .where(after ? and(eq(messages.conversationId, conversationId), gt(messages.createdAt, after)) : eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt))
    .limit(after ? 200 : 500);
  return rows.map((m) => ({
    id: m.id,
    body: m.hidden ? "This message was removed by a moderator." : m.body,
    senderId: m.senderId,
    createdAt: m.createdAt.toISOString(),
    hidden: m.hidden,
  }));
}

export async function markRead(conversationId: string, meId: string, isA: boolean) {
  const now = new Date();
  await db
    .update(conversations)
    .set(isA ? { aLastReadAt: now } : { bLastReadAt: now })
    .where(eq(conversations.id, conversationId));
  await markNotificationsRead(meId, { conversationId });
}
