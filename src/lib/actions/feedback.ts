"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { feedback, users } from "@/db/schema";
import { actionUser } from "@/lib/auth";
import { appUrl, config } from "@/lib/config";
import { trySendMail } from "@/lib/mailer";
import { notifyUsers } from "@/lib/notify";
import { assertUuid } from "@/lib/ids";

export async function sendFeedbackAction(message: string, page: string) {
  const me = await actionUser({ allowIncompleteProfile: true });
  const text = typeof message === "string" ? message.trim() : "";
  if (text.length < 3) return { error: "Please write a little more." };
  if (text.length > 3000) return { error: "Please keep it under 3,000 characters." };
  const path = typeof page === "string" && page.startsWith("/") ? page.slice(0, 300) : "";

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(feedback)
    .where(and(eq(feedback.userId, me.id), gt(feedback.createdAt, dayAgo)));
  if (count >= 20) return { error: "Thanks for all the feedback today! Please email us for anything else." };

  const userAgent = ((await headers()).get("user-agent") ?? "").slice(0, 300);
  await db.insert(feedback).values({ userId: me.id, message: text, page: path, userAgent });

  // Let the team know: an email to the contact address, and a bell item for admins.
  await trySendMail({
    to: config.contactEmail,
    replyTo: me.email,
    kind: "feedback",
    subject: `${config.appName} feedback from ${me.name || me.email}`,
    text: `${me.name || "(no name yet)"} <${me.email}> sent feedback${path ? ` from ${path}` : ""}:\n\n${text}\n\nDevice: ${userAgent || "unknown"}\n\nAll feedback: ${appUrl()}/admin?tab=feedback`,
  });
  const admins = await db.select({ id: users.id }).from(users).where(and(eq(users.isAdmin, true), eq(users.status, "active")));
  await notifyUsers(
    admins.map((a) => a.id),
    { kind: "feedback", actorId: me.id, title: `Feedback from ${me.name || me.email}`, body: text, link: "/admin?tab=feedback" },
  );
  return { ok: true };
}

export async function setFeedbackResolvedAction(id: string, resolved: boolean) {
  const me = await actionUser();
  if (!me.isAdmin) throw new Error("Administrators only.");
  assertUuid(id);
  await db.update(feedback).set({ resolved: resolved === true }).where(eq(feedback.id, id));
  revalidatePath("/admin");
  return { ok: true };
}
