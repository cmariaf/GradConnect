import { z } from "zod";
import { ROLES } from "./config";
import { clean, safeUrl } from "./utils";

const line = (min: number, max: number, label: string) =>
  z
    .string()
    .transform((v) => clean(v))
    .pipe(
      z
        .string()
        .min(min, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
        .max(max, `${label} must be at most ${max} characters.`),
    );

const multiline = (min: number, max: number, label: string) =>
  z
    .string()
    .transform((v) => clean(v, true))
    .pipe(
      z
        .string()
        .min(min, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
        .max(max, `${label} must be at most ${max} characters.`),
    );

export const SKILL_CATEGORIES = ["technique", "model", "area", "software", "equipment", "other"] as const;
export const SKILL_LEVELS = ["familiar", "proficient", "expert"] as const;

export const skillInput = z.object({
  name: line(1, 60, "Skill name"),
  category: z.enum(SKILL_CATEGORIES).catch("other"),
  level: z.enum(SKILL_LEVELS).catch("proficient"),
  canMentor: z.boolean().catch(true),
  canCollaborate: z.boolean().catch(true),
});
export type SkillInput = z.infer<typeof skillInput>;

const roleKeys = ROLES.map((r) => r.key) as [string, ...string[]];

export const profileInput = z.object({
  name: line(2, 80, "Name"),
  pronouns: line(0, 30, "Pronouns"),
  role: z.enum(roleKeys, { message: "Please choose your position." }),
  programYear: z
    .union([z.literal(""), z.coerce.number().int().min(1, "Year must be 1–10.").max(10, "Year must be 1–10.")])
    .transform((v) => (v === "" ? null : v)),
  program: line(0, 100, "Program"),
  department: line(0, 100, "Department"),
  lab: line(0, 100, "Lab"),
  bio: multiline(0, 1000, "About you"),
  bookingUrl: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v === "" || safeUrl(v) !== "", "Booking link must be a valid http(s) URL.")
    .transform((v) => (v ? safeUrl(v) : "")),
  availableMentoring: z.boolean(),
  availableCollaboration: z.boolean(),
  takingStudents: z.boolean(),
  availabilityNote: line(0, 200, "Availability note"),
  showEmail: z.boolean(),
  skills: z.array(skillInput).max(40, "You can list up to 40 skills."),
});
export type ProfileInput = z.infer<typeof profileInput>;

export const requestInput = z.object({
  recipientId: z.uuid(),
  kind: z.enum(["mentoring", "collaboration"]),
  topic: line(2, 80, "Topic"),
  project: multiline(10, 400, "Project description"),
  note: multiline(0, 600, "Additional note"),
});

export const postInput = z.object({
  title: line(5, 140, "Title"),
  body: multiline(10, 4000, "Details"),
  tags: z.array(line(1, 40, "Tag")).max(5, "Use at most 5 tags."),
});

export const replyInput = z.object({ postId: z.uuid(), body: multiline(1, 4000, "Reply") });
export const messageInput = z.object({ conversationId: z.uuid(), body: multiline(1, 2000, "Message") });
export const reportInput = z.object({
  targetType: z.enum(["user", "post", "reply", "message"]),
  targetId: z.uuid(),
  reason: multiline(5, 500, "Reason"),
});

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Please check the form and try again.";
}

export function bool(v: FormDataEntryValue | null): boolean {
  return v === "on" || v === "true" || v === "1";
}

export function str(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v : "";
}

/** Cleans a short optional free-text note (max 600 chars). */
export function multilineNote(v: unknown): string {
  return typeof v === "string" ? clean(v, true).slice(0, 600) : "";
}
