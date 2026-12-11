"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { messages, posts, replies, reports, sessions, skills, users } from "@/db/schema";
import { slugify } from "@/db/taxonomy";
import { actionUser } from "@/lib/auth";
import { assertUuid } from "@/lib/ids";
import { SKILL_CATEGORIES, str } from "@/lib/validation";
import type { FormState } from "./auth";

async function admin() {
  const me = await actionUser();
  if (!me.isAdmin) throw new Error("Administrators only.");
  return me;
}

export async function resolveReportAction(reportId: string, outcome: "resolved" | "dismissed") {
  await admin();
  assertUuid(reportId);
  if (outcome !== "resolved" && outcome !== "dismissed") throw new Error("Invalid outcome.");
  await db.update(reports).set({ status: outcome, resolvedAt: new Date() }).where(eq(reports.id, reportId));
  revalidatePath("/admin");
  return { ok: true };
}

export async function setContentHiddenAction(type: "post" | "reply" | "message", id: string, hidden: boolean) {
  await admin();
  assertUuid(id);
  hidden = hidden === true;
  if (type === "post") await db.update(posts).set({ hidden }).where(eq(posts.id, id));
  if (type === "reply") await db.update(replies).set({ hidden }).where(eq(replies.id, id));
  if (type === "message") await db.update(messages).set({ hidden }).where(eq(messages.id, id));
  revalidatePath("/admin");
  revalidatePath("/board");
  return { ok: true };
}

export async function setUserSuspendedAction(userId: string, suspended: boolean) {
  const me = await admin();
  assertUuid(userId);
  suspended = suspended === true;
  if (userId === me.id) return { error: "You can't suspend yourself." };
  await db.update(users).set({ status: suspended ? "suspended" : "active" }).where(eq(users.id, userId));
  if (suspended) await db.delete(sessions).where(eq(sessions.userId, userId));
  revalidatePath("/admin");
  return { ok: true };
}

export async function setUserAdminAction(userId: string, isAdmin: boolean) {
  const me = await admin();
  assertUuid(userId);
  isAdmin = isAdmin === true;
  if (userId === me.id && !isAdmin) return { error: "You can't remove your own admin role." };
  await db.update(users).set({ isAdmin }).where(eq(users.id, userId));
  revalidatePath("/admin");
  return { ok: true };
}

export async function saveSkillAction(_prev: FormState, form: FormData): Promise<FormState> {
  await admin();
  const id = str(form.get("id"));
  if (id) assertUuid(id);
  const name = str(form.get("name")).trim().replace(/\s+/g, " ");
  const category = str(form.get("category")) as (typeof SKILL_CATEGORIES)[number];
  const aliases = str(form.get("aliases"))
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean)
    .slice(0, 20);
  if (name.length < 1 || name.length > 60) return { error: "Name must be 1–60 characters." };
  if (!SKILL_CATEGORIES.includes(category)) return { error: "Choose a category." };
  const slug = slugify(name);
  const clash = await db.query.skills.findFirst({ where: eq(skills.slug, slug) });
  if (clash && clash.id !== id) return { error: `A skill named "${clash.name}" already exists.` };

  if (id) {
    await db.update(skills).set({ name, slug, category, aliases, curated: true }).where(eq(skills.id, id));
  } else {
    await db.insert(skills).values({ name, slug, category, aliases, curated: true });
  }
  revalidatePath("/admin");
  return { ok: true, message: "Skill saved." };
}

export async function deleteSkillAction(id: string) {
  await admin();
  assertUuid(id);
  await db.delete(skills).where(eq(skills.id, id));
  revalidatePath("/admin");
  return { ok: true };
}
