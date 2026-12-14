import "server-only";
import { and, asc, eq, inArray, notInArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { blocks, skills, userSkills, users } from "@/db/schema";
import { scoreProfile, tokenize, type ScoredSkill } from "./search-score";

export interface SearchParams {
  q?: string;
  role?: string;
  program?: string;
  kind?: "mentoring" | "collaboration" | "any";
  includeUnavailable?: boolean;
  /** Only faculty whose labs are taking students. */
  students?: boolean;
  page?: number;
}

export interface SearchResult {
  id: string;
  name: string;
  pronouns: string;
  role: string;
  programYear: number | null;
  program: string;
  department: string;
  lab: string;
  bio: string;
  availableMentoring: boolean;
  availableCollaboration: boolean;
  takingStudents: boolean;
  skills: (ScoredSkill & { matched: boolean })[];
  score: number;
}

export const PAGE_SIZE = 24;

function like(token: string) {
  return `%${token.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export async function searchProfiles(viewerId: string, params: SearchParams) {
  const tokens = tokenize(params.q ?? "");
  const page = Math.max(1, Math.min(50, params.page ?? 1));
  const where: SQL[] = [eq(users.status, "active"), eq(users.onboarded, true)];

  if (params.role) where.push(eq(users.role, params.role));
  if (params.program) where.push(eq(users.program, params.program));

  const kind = params.kind ?? "any";
  if (params.students) {
    // A PI taking students counts as available even if their request switches are off.
    where.push(eq(users.role, "faculty"), eq(users.takingStudents, true));
  } else if (!params.includeUnavailable) {
    if (kind === "mentoring") where.push(eq(users.availableMentoring, true));
    else if (kind === "collaboration") where.push(eq(users.availableCollaboration, true));
    else
      where.push(
        or(
          eq(users.availableMentoring, true),
          eq(users.availableCollaboration, true),
          and(eq(users.role, "faculty"), eq(users.takingStudents, true)),
        )!,
      );
  }

  // Hide people in a block relationship with the viewer (either direction).
  const blocked = await db
    .select({ a: blocks.blockerId, b: blocks.blockedId })
    .from(blocks)
    .where(or(eq(blocks.blockerId, viewerId), eq(blocks.blockedId, viewerId)));
  const hiddenIds = blocked.map((r) => (r.a === viewerId ? r.b : r.a));
  if (hiddenIds.length) where.push(notInArray(users.id, hiddenIds));

  if (tokens.length) {
    const tokenConditions = tokens.map((t) => {
      const p = like(t);
      return sql`(
        ${users.name} ILIKE ${p} OR ${users.department} ILIKE ${p} OR ${users.lab} ILIKE ${p}
        OR ${users.program} ILIKE ${p} OR ${users.bio} ILIKE ${p}
        OR EXISTS (
          SELECT 1 FROM ${userSkills} us JOIN ${skills} s ON s.id = us.skill_id
          WHERE us.user_id = ${users.id}
            AND (s.name ILIKE ${p} OR array_to_string(s.aliases, ' ') ILIKE ${p})
        )
      )`;
    });
    where.push(or(...tokenConditions)!);
  }

  const candidates = await db
    .select({
      id: users.id,
      name: users.name,
      pronouns: users.pronouns,
      role: users.role,
      programYear: users.programYear,
      program: users.program,
      department: users.department,
      lab: users.lab,
      bio: users.bio,
      availableMentoring: users.availableMentoring,
      availableCollaboration: users.availableCollaboration,
      takingStudents: users.takingStudents,
    })
    .from(users)
    .where(and(...where))
    .orderBy(asc(users.name))
    .limit(500);

  if (candidates.length === 0) return { results: [] as SearchResult[], total: 0, page, pageCount: 0, tokens };

  const skillRows = await db
    .select({
      userId: userSkills.userId,
      name: skills.name,
      category: skills.category,
      aliases: skills.aliases,
      level: userSkills.level,
      canMentor: userSkills.canMentor,
      canCollaborate: userSkills.canCollaborate,
    })
    .from(userSkills)
    .innerJoin(skills, eq(skills.id, userSkills.skillId))
    .where(
      inArray(
        userSkills.userId,
        candidates.map((c) => c.id),
      ),
    );

  const byUser = new Map<string, ScoredSkill[]>();
  for (const s of skillRows) {
    const list = byUser.get(s.userId) ?? [];
    list.push(s);
    byUser.set(s.userId, list);
  }

  const scored: SearchResult[] = candidates
    .map((c) => {
      const userSkillList = byUser.get(c.id) ?? [];
      const { score, matchedSkills } = scoreProfile(c, userSkillList, tokens, params.q ?? "", kind);
      return {
        ...c,
        score,
        skills: userSkillList
          .map((s) => ({ ...s, matched: matchedSkills.has(s.name) }))
          .sort((a, b) => Number(b.matched) - Number(a.matched) || a.name.localeCompare(b.name)),
      };
    })
    .filter((r) => tokens.length === 0 || r.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const total = scored.length;
  return {
    results: scored.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total,
    page,
    pageCount: Math.ceil(total / PAGE_SIZE),
    tokens,
  };
}
