import "server-only";
import { asc, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { skills, userSkills, users } from "@/db/schema";
import type { CatalogSkill, EditableSkill } from "@/components/skill-editor";

/** All curated skills plus user-added skills that someone is currently using. */
export async function skillCatalog(): Promise<CatalogSkill[]> {
  return db
    .select({ name: skills.name, category: skills.category, aliases: skills.aliases })
    .from(skills)
    .where(
      or(
        eq(skills.curated, true),
        sql`EXISTS (SELECT 1 FROM ${userSkills} us WHERE us.skill_id = ${skills.id})`,
      ),
    )
    .orderBy(asc(skills.name));
}

export async function userSkillList(userId: string): Promise<(EditableSkill & { id: string })[]> {
  const rows = await db
    .select({
      id: skills.id,
      name: skills.name,
      category: skills.category,
      level: userSkills.level,
      canMentor: userSkills.canMentor,
      canCollaborate: userSkills.canCollaborate,
    })
    .from(userSkills)
    .innerJoin(skills, eq(skills.id, userSkills.skillId))
    .where(eq(userSkills.userId, userId))
    .orderBy(asc(userSkills.createdAt), asc(skills.name));
  return rows;
}

export async function memberCount(): Promise<number> {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(sql`${users.status} = 'active' AND ${users.onboarded}`);
  return r.n;
}
