import "server-only";
import { and, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import { db } from "@/db";
import { highlights, users } from "@/db/schema";

/** Up to `limit` recent unanswered Board questions tagged with one of this member's skills. */
export async function questionsForMe(userId: string, limit: number) {
  if (limit <= 0) return [];
  const rows = await db.execute<{ id: string; title: string; tag: string }>(sql`
    SELECT p.id, p.title, m.tag
    FROM posts p
    CROSS JOIN LATERAL (
      SELECT t AS tag
      FROM unnest(p.tags) t
      JOIN skills s ON lower(t) = lower(s.name) OR EXISTS (SELECT 1 FROM unnest(s.aliases) a WHERE lower(a) = lower(t))
      JOIN user_skills us ON us.skill_id = s.id AND us.user_id = ${userId}
      LIMIT 1
    ) m
    JOIN users u ON u.id = p.author_id AND u.status = 'active'
    WHERE NOT p.hidden AND NOT p.solved AND p.author_id <> ${userId}
      AND p.created_at > now() - interval '30 days'
      AND NOT EXISTS (SELECT 1 FROM replies r WHERE r.post_id = p.id AND r.author_id = ${userId})
      AND NOT EXISTS (
        SELECT 1 FROM blocks b
        WHERE (b.blocker_id = ${userId} AND b.blocked_id = p.author_id) OR (b.blocker_id = p.author_id AND b.blocked_id = ${userId})
      )
    ORDER BY p.created_at DESC
    LIMIT ${limit}`);
  return rows.rows;
}

/** Visible highlights, newest first, with the name of whoever shared each one. */
export async function listHighlights(limit: number, q = "", opts: { since?: string | null; sharedOnly?: boolean } = {}) {
  // Every word must appear somewhere in the title, authors, journal or note.
  const words = q.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}\-+.']*/gu)?.slice(0, 8) ?? [];
  const haystack = sql`lower(${highlights.title} || ' ' || ${highlights.authors} || ' ' || ${highlights.journal} || ' ' || ${highlights.summary} || ' ' || array_to_string(${highlights.gsbsAuthors}, ' '))`;
  const conditions: SQL[] = [eq(highlights.hidden, false)];
  if (opts.sharedOnly) conditions.push(eq(highlights.source, "member"));
  if (opts.since) conditions.push(sql`${highlights.publishedOn} >= ${opts.since}`);
  for (const w of words) conditions.push(sql`${haystack} LIKE ${`%${w.replace(/[\\%_]/g, (c) => `\\${c}`)}%`}`);
  const rows = await db
    .select()
    .from(highlights)
    .where(and(...conditions))
    .orderBy(sql`${highlights.publishedOn} DESC NULLS LAST`, desc(highlights.createdAt))
    .limit(limit + 1);
  const sharerIds = [...new Set(rows.map((r) => r.sharedBy).filter((x): x is string => Boolean(x)))];
  const sharers = sharerIds.length
    ? await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(and(inArray(users.id, sharerIds), eq(users.status, "active")))
    : [];
  const byId = new Map(sharers.map((s) => [s.id, s]));
  return {
    items: rows.slice(0, limit).map((h) => ({ h, sharer: h.sharedBy ? (byId.get(h.sharedBy) ?? null) : null })),
    hasMore: rows.length > limit,
  };
}
