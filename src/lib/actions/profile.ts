"use server";

import { eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { blocks, conversations, posts, replies, sessions, userSkills, users } from "@/db/schema";
import { actionUser, destroySession } from "@/lib/auth";
import { findOrCreateSkill } from "@/lib/skills";
import { bool, firstError, profileInput, str } from "@/lib/validation";
import type { FormState } from "./auth";

export async function saveProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await actionUser({ allowIncompleteProfile: true });
  let skillsRaw: unknown = [];
  try {
    skillsRaw = JSON.parse(str(form.get("skills")) || "[]");
  } catch {
    return { error: "Your skills list could not be read. Please try again." };
  }

  const parsed = profileInput.safeParse({
    name: str(form.get("name")),
    pronouns: str(form.get("pronouns")),
    role: str(form.get("role")),
    programYear: str(form.get("programYear")),
    program: str(form.get("program")) === "__other" ? str(form.get("programOther")) : str(form.get("program")),
    department: str(form.get("department")),
    lab: str(form.get("lab")),
    bio: str(form.get("bio")),
    bookingUrl: str(form.get("bookingUrl")),
    availableMentoring: bool(form.get("availableMentoring")),
    availableCollaboration: bool(form.get("availableCollaboration")),
    // Only faculty answer "Taking students?"; anyone else is always saved as "no".
    takingStudents: str(form.get("role")) === "faculty" && str(form.get("takingStudents")) === "yes",
    availabilityNote: str(form.get("availabilityNote")),
    showEmail: bool(form.get("showEmail")),
    skills: skillsRaw,
  });
  if (!parsed.success) return { error: firstError(parsed.error) };
  const data = parsed.data;
  const wasOnboarded = user.onboarded;

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        name: data.name,
        pronouns: data.pronouns,
        role: data.role,
        programYear: data.programYear,
        program: data.program,
        department: data.department,
        lab: data.lab,
        bio: data.bio,
        bookingUrl: data.bookingUrl,
        availableMentoring: data.availableMentoring,
        availableCollaboration: data.availableCollaboration,
        takingStudents: data.takingStudents,
        availabilityNote: data.availabilityNote,
        showEmail: data.showEmail,
        onboarded: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await tx.delete(userSkills).where(eq(userSkills.userId, user.id));
    const seen = new Set<string>();
    for (const s of data.skills) {
      const skillId = await findOrCreateSkill(tx, s);
      if (seen.has(skillId)) continue;
      seen.add(skillId);
      await tx.insert(userSkills).values({
        userId: user.id,
        skillId,
        level: s.level,
        canMentor: s.canMentor,
        canCollaborate: s.canCollaborate,
      });
    }
  });

  revalidatePath("/", "layout");
  if (!wasOnboarded) redirect("/?welcome=1");
  return { ok: true, message: "Profile saved." };
}

export async function setAvailabilityAction(kind: "mentoring" | "collaboration", value: boolean) {
  const user = await actionUser();
  if (kind !== "mentoring" && kind !== "collaboration") throw new Error("Invalid option.");
  value = value === true;
  await db
    .update(users)
    .set(kind === "mentoring" ? { availableMentoring: value } : { availableCollaboration: value })
    .where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveSettingsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await actionUser();
  await db
    .update(users)
    .set({ emailNotifications: bool(form.get("emailNotifications")), showEmail: bool(form.get("showEmail")) })
    .where(eq(users.id, user.id));
  revalidatePath("/settings");
  return { ok: true, message: "Settings saved." };
}

export async function unlinkOrcidAction() {
  const user = await actionUser();
  await db.update(users).set({ orcid: null }).where(eq(users.id, user.id));
  revalidatePath("/settings");
}

export async function signOutEverywhereAction() {
  const user = await actionUser({ allowIncompleteProfile: true });
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  await destroySession();
  redirect("/login");
}

/**
 * Deletes the account. Personal data is erased, but the record is kept (anonymised)
 * so that other people's impact history ("mentored X people") stays accurate.
 */
export async function deleteAccountAction(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await actionUser({ allowIncompleteProfile: true });
  if (str(form.get("confirm")).trim().toLowerCase() !== "delete") {
    return { error: 'Type "delete" to confirm.' };
  }
  await db.transaction(async (tx) => {
    await tx.delete(userSkills).where(eq(userSkills.userId, user.id));
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx.delete(blocks).where(or(eq(blocks.blockerId, user.id), eq(blocks.blockedId, user.id)));
    await tx.update(posts).set({ hidden: true }).where(eq(posts.authorId, user.id));
    await tx.update(replies).set({ hidden: true }).where(eq(replies.authorId, user.id));
    await tx
      .delete(conversations)
      .where(or(eq(conversations.userA, user.id), eq(conversations.userB, user.id)));
    await tx
      .update(users)
      .set({
        email: `deleted-${user.id}@deleted.invalid`,
        name: "Former member",
        pronouns: "",
        programYear: null,
        program: "",
        department: "",
        lab: "",
        bio: "",
        orcid: null,
        bookingUrl: "",
        availabilityNote: "",
        availableMentoring: false,
        availableCollaboration: false,
        takingStudents: false,
        showEmail: false,
        emailNotifications: false,
        isAdmin: false,
        status: "deleted",
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));
  });
  await destroySession();
  redirect("/login?deleted=1");
}
