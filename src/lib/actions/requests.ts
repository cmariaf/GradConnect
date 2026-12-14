"use server";

import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { requests, skills, users, type User } from "@/db/schema";
import { actionUser } from "@/lib/auth";
import { appUrl, config } from "@/lib/config";
import { renderRequestEmail } from "@/lib/email-template";
import { footer, sendMail, trySendMail } from "@/lib/mailer";
import { assertUuid } from "@/lib/ids";
import { isBlockedBetween, recipientSkillNames } from "@/lib/relations";
import { firstName } from "@/lib/utils";
import { firstError, multilineNote, requestInput, str } from "@/lib/validation";
import type { FormState } from "./auth";

export async function sendRequestAction(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await actionUser();
  const parsed = requestInput.safeParse({
    recipientId: str(form.get("recipientId")),
    kind: str(form.get("kind")),
    topic: str(form.get("topic")),
    project: str(form.get("project")),
    note: str(form.get("note")),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const data = parsed.data;

  if (data.recipientId === me.id) return { error: "You can't send a request to yourself." };
  const recipient = await db.query.users.findFirst({ where: eq(users.id, data.recipientId) });
  if (!recipient || recipient.status !== "active" || !recipient.onboarded) return { error: "This person is no longer available." };
  const available = data.kind === "mentoring" ? recipient.availableMentoring : recipient.availableCollaboration;
  if (!available) return { error: `${firstName(recipient.name)} is not currently accepting ${data.kind} requests.` };
  if (await isBlockedBetween(me.id, recipient.id)) return { error: "You can't send requests to this person." };

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(requests)
    .where(and(eq(requests.requesterId, me.id), gt(requests.createdAt, dayAgo)));
  if (count >= config.limits.requestsPerDay) {
    return { error: "You've reached today's request limit. Please try again tomorrow." };
  }
  const duplicate = await db.query.requests.findFirst({
    where: and(
      eq(requests.requesterId, me.id),
      eq(requests.recipientId, recipient.id),
      inArray(requests.status, ["pending"]),
    ),
  });
  if (duplicate) return { error: `You already have a pending request with ${firstName(recipient.name)}. Check your Requests page.` };

  const skillNames = await recipientSkillNames(recipient.id, data.kind);
  const matchedSkill = await db.query.skills.findFirst({
    where: sql`lower(${skills.name}) = ${data.topic.toLowerCase()}`,
  });

  const email = renderRequestEmail({
    kind: data.kind,
    requester: me,
    recipient,
    recipientSkills: skillNames,
    topic: data.topic,
    project: data.project,
    note: data.note,
  });

  const [created] = await db
    .insert(requests)
    .values({
      kind: data.kind,
      requesterId: me.id,
      recipientId: recipient.id,
      skillId: matchedSkill?.id ?? null,
      topic: data.topic,
      project: data.project,
      note: data.note,
    })
    .returning({ id: requests.id });

  try {
    await sendMail({
      to: recipient.email,
      cc: me.email,
      replyTo: me.email,
      kind: "request",
      subject: email.subject,
      text: `${email.text}\n\n—\nReply to this email to answer ${firstName(me.name)} directly, or accept/decline on ${config.appName}:\n${appUrl()}/requests${footer()}`,
    });
  } catch (err) {
    console.error("[request] email failed", err);
    await db.delete(requests).where(eq(requests.id, created.id));
    return { error: "We couldn't send the email right now, so the request was not saved. Please try again." };
  }

  revalidatePath("/requests");
  return { ok: true, message: `Request sent to ${firstName(recipient.name)}. You were CC'd on the email.` };
}

async function loadRequestFor(me: User, id: string) {
  assertUuid(id);
  const r = await db.query.requests.findFirst({ where: eq(requests.id, id) });
  if (!r || (r.requesterId !== me.id && r.recipientId !== me.id)) throw new Error("Request not found.");
  return r;
}

async function person(id: string) {
  const u = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!u) throw new Error("User not found.");
  return u;
}

export async function respondToRequestAction(id: string, accept: boolean, note: string) {
  const me = await actionUser();
  accept = accept === true;
  const r = await loadRequestFor(me, id);
  if (r.recipientId !== me.id || r.status !== "pending") return { error: "This request can no longer be answered." };
  const responseNote = multilineNote(note);
  await db
    .update(requests)
    .set({ status: accept ? "accepted" : "declined", respondedAt: new Date(), responseNote })
    .where(and(eq(requests.id, id), eq(requests.status, "pending")));

  const requester = await person(r.requesterId);
  if (requester.status === "active") {
    const lines = accept
      ? [
          `Good news — ${me.name} accepted your ${r.kind} request about "${r.topic}".`,
          responseNote ? `\nTheir note:\n${responseNote}` : "",
          `\nReply to this email to reach ${firstName(me.name)} and set up a time.`,
          me.bookingUrl ? `You can also book a time directly: ${me.bookingUrl}` : "",
          `\nAfter you meet, please mark the meeting as completed on ${config.appName} so it counts toward ${firstName(me.name)}'s mentoring record:\n${appUrl()}/requests`,
        ]
      : [
          `${me.name} isn't able to help with your ${r.kind} request about "${r.topic}" right now.`,
          responseNote ? `\nTheir note:\n${responseNote}` : "",
          `\nYou can search ${config.appName} for other people with this expertise or ask on the community board:\n${appUrl()}/?q=${encodeURIComponent(r.topic)}`,
        ];
    await trySendMail({
      to: requester.email,
      replyTo: me.email,
      kind: accept ? "request-accepted" : "request-declined",
      subject: `${config.appName}: ${me.name} ${accept ? "accepted" : "declined"} your request`,
      text: `Hi ${firstName(requester.name)},\n\n${lines.filter(Boolean).join("\n")}${footer()}`,
    });
  }
  revalidatePath("/requests");
  return { ok: true };
}

export async function cancelRequestAction(id: string) {
  const me = await actionUser();
  const r = await loadRequestFor(me, id);
  if (r.requesterId !== me.id || !["pending", "accepted"].includes(r.status)) return { error: "This request can't be cancelled." };
  await db.update(requests).set({ status: "cancelled" }).where(eq(requests.id, id));
  revalidatePath("/requests");
  return { ok: true };
}

/** Statuses that are dealt with, so the request can be removed from someone's list. */
const DELETABLE = ["accepted", "declined", "completed", "cancelled"];

/**
 * Removes a request from my own Requests list only. The other person still sees it, and
 * completed mentoring still counts on the Impact page.
 */
export async function deleteRequestAction(id: string) {
  const me = await actionUser();
  const r = await loadRequestFor(me, id);
  if (!DELETABLE.includes(r.status)) return { error: "Please respond to this request before deleting it." };
  await db
    .update(requests)
    .set(r.recipientId === me.id ? { recipientHidden: true } : { requesterHidden: true })
    .where(eq(requests.id, id));
  revalidatePath("/requests");
  return { ok: true };
}

/** Either side can log that the meeting happened. The person who received help confirms it. */
export async function logMeetingAction(id: string) {
  const me = await actionUser();
  const r = await loadRequestFor(me, id);
  if (r.status !== "accepted") return { error: "Only accepted requests can be marked as completed." };

  if (r.requesterId === me.id) {
    await db.update(requests).set({ status: "completed", completedAt: new Date() }).where(eq(requests.id, id));
  } else {
    await db.update(requests).set({ status: "awaiting_confirmation" }).where(eq(requests.id, id));
    const requester = await person(r.requesterId);
    if (requester.status === "active") {
      await trySendMail({
        to: requester.email,
        kind: "confirm-meeting",
        subject: `${config.appName}: please confirm your meeting with ${me.name}`,
        text: `Hi ${firstName(requester.name)},\n\n${me.name} marked your ${r.kind} meeting about "${r.topic}" as completed. Please confirm it so it's added to their mentoring record (it only takes a click):\n${appUrl()}/requests${footer()}`,
      });
    }
  }
  revalidatePath("/requests");
  revalidatePath("/impact");
  return { ok: true };
}

export async function confirmMeetingAction(id: string, happened: boolean) {
  const me = await actionUser();
  happened = happened === true;
  const r = await loadRequestFor(me, id);
  if (r.requesterId !== me.id || r.status !== "awaiting_confirmation") return { error: "Nothing to confirm." };
  await db
    .update(requests)
    .set(happened ? { status: "completed", completedAt: new Date() } : { status: "accepted" })
    .where(eq(requests.id, id));
  revalidatePath("/requests");
  revalidatePath("/impact");
  return { ok: true };
}
