"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { blocks, conversations, messages, posts, replies, reports, users } from "@/db/schema";
import { actionUser } from "@/lib/auth";
import { appUrl, config } from "@/lib/config";
import { footer, trySendMail } from "@/lib/mailer";
import { assertUuid, isUuid } from "@/lib/ids";
import { notifyMessage, notifyUsers } from "@/lib/notify";
import { isBlockedBetween } from "@/lib/relations";
import { firstName } from "@/lib/utils";
import { firstError, messageInput, postInput, replyInput, reportInput, str } from "@/lib/validation";
import type { FormState } from "./auth";

// ---------------------------------------------------------------------------
// Community board
// ---------------------------------------------------------------------------

export async function createPostAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await actionUser();
  const tags = str(form.get("tags"))
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const parsed = postInput.safeParse({ title: str(form.get("title")), body: str(form.get("body")), tags });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .where(and(eq(posts.authorId, me.id), gt(posts.createdAt, dayAgo)));
  if (count >= config.limits.postsPerDay) return { error: "You've reached today's posting limit." };

  const [post] = await db
    .insert(posts)
    .values({ authorId: me.id, ...parsed.data, tags: [...new Set(parsed.data.tags)] })
    .returning({ id: posts.id });

  // Tell members whose listed skills match one of the question's tags.
  const tagsLower = [...new Set(parsed.data.tags.map((t) => t.toLowerCase()))];
  if (tagsLower.length > 0) {
    const tagList = sql.join(
      tagsLower.map((t) => sql`${t}`),
      sql`, `,
    );
    const matches = await db.execute<{ user_id: string }>(sql`
      SELECT DISTINCT us.user_id
      FROM user_skills us
      JOIN skills s ON s.id = us.skill_id
      JOIN users u ON u.id = us.user_id
      WHERE u.status = 'active' AND u.onboarded AND u.id <> ${me.id}
        AND (lower(s.name) IN (${tagList}) OR EXISTS (SELECT 1 FROM unnest(s.aliases) a WHERE lower(a) IN (${tagList})))
        AND NOT EXISTS (
          SELECT 1 FROM blocks b
          WHERE (b.blocker_id = ${me.id} AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = ${me.id})
        )
      LIMIT 500`);
    await notifyUsers(
      matches.rows.map((r) => r.user_id),
      {
        kind: "new_post",
        actorId: me.id,
        title: `New question for you: ${parsed.data.title.slice(0, 80)}`,
        body: `${me.name} asked about ${parsed.data.tags.join(", ")}`,
        link: `/board/${post.id}`,
        postId: post.id,
      },
    );
  }
  revalidatePath("/board");
  redirect(`/board/${post.id}`);
}

export async function createReplyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await actionUser();
  const parsed = replyInput.safeParse({ postId: str(form.get("postId")), body: str(form.get("body")) });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const post = await db.query.posts.findFirst({ where: eq(posts.id, parsed.data.postId) });
  if (!post || post.hidden) return { error: "This post is no longer available." };

  const minuteAgo = new Date(Date.now() - 60 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(replies)
    .where(and(eq(replies.authorId, me.id), gt(replies.createdAt, minuteAgo)));
  if (count >= 5) return { error: "You're replying very quickly — please wait a moment." };

  await db.insert(replies).values({ postId: post.id, authorId: me.id, body: parsed.data.body });
  await db.update(posts).set({ lastActivityAt: new Date() }).where(eq(posts.id, post.id));

  // Bell + push: the question's author, and everyone else who has replied in this thread.
  const title = post.title.slice(0, 80);
  const recipients = async (ids: string[]) => {
    const ok: string[] = [];
    for (const id of new Set(ids)) {
      if (id === me.id) continue;
      const u = await db.query.users.findFirst({ where: eq(users.id, id), columns: { status: true } });
      if (u?.status === "active" && !(await isBlockedBetween(me.id, id))) ok.push(id);
    }
    return ok;
  };
  await notifyUsers(await recipients([post.authorId]), {
    kind: "reply",
    actorId: me.id,
    title: `${me.name} replied to "${title}"`,
    body: parsed.data.body,
    link: `/board/${post.id}`,
    postId: post.id,
  });
  const others = await db
    .selectDistinct({ id: replies.authorId })
    .from(replies)
    .where(and(eq(replies.postId, post.id), eq(replies.hidden, false)));
  await notifyUsers(await recipients(others.map((o) => o.id).filter((id) => id !== post.authorId)), {
    kind: "thread_reply",
    actorId: me.id,
    title: `${me.name} also replied to "${title}"`,
    body: parsed.data.body,
    link: `/board/${post.id}`,
    postId: post.id,
  });

  if (post.authorId !== me.id) {
    const author = await db.query.users.findFirst({ where: eq(users.id, post.authorId) });
    if (author && author.status === "active" && author.emailNotifications && !(await isBlockedBetween(me.id, author.id))) {
      await trySendMail({
        to: author.email,
        kind: "board-reply",
        subject: `${config.appName}: ${me.name} replied to "${post.title.slice(0, 60)}"`,
        text: `Hi ${firstName(author.name)},\n\n${me.name} replied to your question "${post.title}":\n\n${parsed.data.body.slice(0, 1200)}\n\nSee the conversation:\n${appUrl()}/board/${post.id}${footer()}`,
      });
    }
  }
  revalidatePath(`/board/${post.id}`);
  revalidatePath("/board");
  return { ok: true };
}

export async function markSolvedAction(postId: string, replyId: string | null) {
  const me = await actionUser();
  assertUuid(postId);
  if (replyId !== null) assertUuid(replyId);
  const post = await db.query.posts.findFirst({ where: eq(posts.id, postId) });
  if (!post || post.authorId !== me.id) return { error: "Only the author can do that." };
  if (replyId) {
    const reply = await db.query.replies.findFirst({ where: and(eq(replies.id, replyId), eq(replies.postId, postId)) });
    if (!reply) return { error: "Reply not found." };
  }
  await db
    .update(posts)
    .set({ solved: replyId !== null || !post.solved, acceptedReplyId: replyId })
    .where(eq(posts.id, postId));
  revalidatePath(`/board/${postId}`);
  revalidatePath("/board");
  return { ok: true };
}

export async function deletePostAction(postId: string) {
  const me = await actionUser();
  assertUuid(postId);
  const post = await db.query.posts.findFirst({ where: eq(posts.id, postId) });
  if (!post || (post.authorId !== me.id && !me.isAdmin)) return { error: "Not allowed." };
  await db.update(posts).set({ hidden: true }).where(eq(posts.id, postId));
  revalidatePath("/board");
  redirect("/board");
}

export async function deleteReplyAction(replyId: string) {
  const me = await actionUser();
  assertUuid(replyId);
  const reply = await db.query.replies.findFirst({ where: eq(replies.id, replyId) });
  if (!reply || (reply.authorId !== me.id && !me.isAdmin)) return { error: "Not allowed." };
  await db.update(replies).set({ hidden: true }).where(eq(replies.id, replyId));
  revalidatePath(`/board/${reply.postId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Direct messages
// ---------------------------------------------------------------------------

function orderPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function startConversationAction(otherUserId: string) {
  const me = await actionUser();
  if (!isUuid(otherUserId) || otherUserId === me.id) redirect("/messages");
  const other = await db.query.users.findFirst({ where: eq(users.id, otherUserId) });
  if (!other || other.status !== "active") redirect("/messages");
  if (await isBlockedBetween(me.id, other.id)) redirect("/messages?blocked=1");
  const [userA, userB] = orderPair(me.id, other.id);
  const [conv] = await db
    .insert(conversations)
    .values({ userA, userB })
    .onConflictDoUpdate({ target: [conversations.userA, conversations.userB], set: { userA } })
    .returning({ id: conversations.id });
  redirect(`/messages/${conv.id}`);
}

export async function sendMessageAction(conversationId: string, body: string) {
  const me = await actionUser();
  const parsed = messageInput.safeParse({ conversationId, body });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const conv = await db.query.conversations.findFirst({ where: eq(conversations.id, conversationId) });
  if (!conv || (conv.userA !== me.id && conv.userB !== me.id)) return { error: "Conversation not found." };
  const otherId = conv.userA === me.id ? conv.userB : conv.userA;
  if (await isBlockedBetween(me.id, otherId)) return { error: "You can't message this person." };
  const other = await db.query.users.findFirst({ where: eq(users.id, otherId) });
  if (!other || other.status !== "active") return { error: "This person is no longer available." };

  const minuteAgo = new Date(Date.now() - 60 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .where(and(eq(messages.senderId, me.id), gt(messages.createdAt, minuteAgo)));
  if (count >= config.limits.messagesPerMinute) return { error: "You're sending messages very quickly — please wait a moment." };

  const now = new Date();
  const [msg] = await db
    .insert(messages)
    .values({ conversationId, senderId: me.id, body: parsed.data.body })
    .returning();
  const iAmA = conv.userA === me.id;
  await db
    .update(conversations)
    .set(iAmA ? { lastMessageAt: now, aLastReadAt: now } : { lastMessageAt: now, bLastReadAt: now })
    .where(eq(conversations.id, conversationId));

  await notifyMessage(other.id, {
    kind: "message",
    actorId: me.id,
    title: `Message from ${me.name}`,
    body: parsed.data.body,
    link: `/messages/${conversationId}`,
    conversationId,
  });

  // Email the other person once per unread streak (not for every message).
  const otherLastRead = iAmA ? conv.bLastReadAt : conv.aLastReadAt;
  const otherNotified = iAmA ? conv.bNotifiedAt : conv.aNotifiedAt;
  if (other.emailNotifications && (!otherNotified || otherNotified < otherLastRead)) {
    await db
      .update(conversations)
      .set(iAmA ? { bNotifiedAt: now } : { aNotifiedAt: now })
      .where(eq(conversations.id, conversationId));
    await trySendMail({
      to: other.email,
      kind: "message",
      subject: `${config.appName}: new message from ${me.name}`,
      text: `Hi ${firstName(other.name)},\n\n${me.name} sent you a message:\n\n${parsed.data.body.slice(0, 800)}\n\nReply on ${config.appName}:\n${appUrl()}/messages/${conversationId}${footer()}`,
    });
  }
  revalidatePath("/messages");
  return {
    ok: true,
    message: { id: msg.id, body: msg.body, senderId: msg.senderId, createdAt: msg.createdAt.toISOString() },
  };
}

// ---------------------------------------------------------------------------
// Safety: reports and blocks
// ---------------------------------------------------------------------------

export async function reportAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await actionUser();
  const parsed = reportInput.safeParse({
    targetType: str(form.get("targetType")),
    targetId: str(form.get("targetId")),
    reason: str(form.get("reason")),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reports)
    .where(and(eq(reports.reporterId, me.id), gt(reports.createdAt, dayAgo)));
  if (count >= 20) return { error: "You've sent many reports today. Please contact the administrators directly." };
  await db.insert(reports).values({ reporterId: me.id, ...parsed.data });

  const admins = await db.query.users.findMany({ where: and(eq(users.isAdmin, true), eq(users.status, "active")) });
  for (const admin of admins) {
    await trySendMail({
      to: admin.email,
      kind: "report",
      subject: `${config.appName}: new ${parsed.data.targetType} report`,
      text: `A ${parsed.data.targetType} was reported.\n\nReason: ${parsed.data.reason}\n\nReview it at ${appUrl()}/admin${footer()}`,
    });
  }
  return { ok: true, message: "Thanks — the administrators will review this." };
}

export async function blockUserAction(userId: string, block: boolean) {
  const me = await actionUser();
  assertUuid(userId);
  const target = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!target) return { error: "Member not found." };
  block = block === true;
  if (userId === me.id) return { error: "You can't block yourself." };
  if (block) {
    await db.insert(blocks).values({ blockerId: me.id, blockedId: userId }).onConflictDoNothing();
  } else {
    await db.delete(blocks).where(and(eq(blocks.blockerId, me.id), eq(blocks.blockedId, userId)));
  }
  revalidatePath(`/people/${userId}`);
  return { ok: true };
}
