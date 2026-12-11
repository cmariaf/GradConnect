import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { skills } from "@/db/schema";
import { slugify } from "@/db/taxonomy";
import type { SkillInput } from "./validation";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Returns the id of an existing skill (by slug or alias) or creates a new, non-curated one. */
export async function findOrCreateSkill(tx: Tx | typeof db, input: Pick<SkillInput, "name" | "category">) {
  const slug = slugify(input.name);
  if (!slug) throw new Error("Invalid skill name.");

  const [bySlug] = await tx.select({ id: skills.id }).from(skills).where(eq(skills.slug, slug)).limit(1);
  if (bySlug) return bySlug.id;

  // Match an alias of an existing skill (e.g. "IHC" -> Immunohistochemistry).
  const lower = input.name.trim().toLowerCase();
  const [byAlias] = await tx
    .select({ id: skills.id })
    .from(skills)
    .where(sql`EXISTS (SELECT 1 FROM unnest(${skills.aliases}) AS a WHERE lower(a) = ${lower})`)
    .orderBy(sql`${skills.curated} DESC`)
    .limit(1);
  if (byAlias) return byAlias.id;

  const [created] = await tx
    .insert(skills)
    .values({ name: input.name.trim(), slug, category: input.category, curated: false })
    .onConflictDoUpdate({ target: skills.slug, set: { slug } })
    .returning({ id: skills.id });
  return created.id;
}
