import "server-only";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { blocks, skills, userSkills } from "@/db/schema";

export async function isBlockedBetween(a: string, b: string): Promise<boolean> {
  const rows = await db
    .select({ x: blocks.blockerId })
    .from(blocks)
    .where(
      or(and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)), and(eq(blocks.blockerId, b), eq(blocks.blockedId, a))),
    )
    .limit(1);
  return rows.length > 0;
}

export async function recipientSkillNames(recipientId: string, kind: "mentoring" | "collaboration") {
  const rows = await db
    .select({ name: skills.name, canMentor: userSkills.canMentor, canCollaborate: userSkills.canCollaborate, level: userSkills.level })
    .from(userSkills)
    .innerJoin(skills, eq(skills.id, userSkills.skillId))
    .where(eq(userSkills.userId, recipientId));
  const order = { expert: 0, proficient: 1, familiar: 2 } as const;
  return rows
    .filter((r) => (kind === "mentoring" ? r.canMentor : r.canCollaborate))
    .sort((a, b) => order[a.level] - order[b.level])
    .map((r) => r.name);
}

