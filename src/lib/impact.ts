import "server-only";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { posts, replies, requests, users } from "@/db/schema";
import { config, getRole } from "./config";
import { joinList } from "./utils";

export interface ImpactRow {
  id: string;
  kind: "mentoring" | "collaboration";
  topic: string;
  completedAt: Date;
  personName: string;
  personRole: string;
}

export interface TopicSummary {
  topic: string;
  count: number;
  first: Date;
  last: Date;
}

export interface Impact {
  given: ImpactRow[];
  received: ImpactRow[];
  mentoring: { total: number; people: number; topics: TopicSummary[]; roles: Record<string, number> };
  collaboration: { total: number; people: number; topics: TopicSummary[] };
  answers: { replies: number; accepted: number };
}

const other = alias(users, "other");

export async function getImpact(userId: string): Promise<Impact> {
  const givenRows = await db
    .select({
      id: requests.id,
      kind: requests.kind,
      topic: requests.topic,
      completedAt: requests.completedAt,
      personId: requests.requesterId,
      personName: other.name,
      personRole: other.role,
    })
    .from(requests)
    .innerJoin(other, eq(other.id, requests.requesterId))
    .where(and(eq(requests.recipientId, userId), eq(requests.status, "completed"), isNotNull(requests.completedAt)))
    .orderBy(sql`${requests.completedAt} DESC`);

  const receivedRows = await db
    .select({
      id: requests.id,
      kind: requests.kind,
      topic: requests.topic,
      completedAt: requests.completedAt,
      personName: other.name,
      personRole: other.role,
    })
    .from(requests)
    .innerJoin(other, eq(other.id, requests.recipientId))
    .where(and(eq(requests.requesterId, userId), eq(requests.status, "completed"), isNotNull(requests.completedAt)))
    .orderBy(sql`${requests.completedAt} DESC`);

  const [replyStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      accepted: sql<number>`count(*) FILTER (WHERE ${posts.acceptedReplyId} = ${replies.id})::int`,
    })
    .from(replies)
    .innerJoin(posts, eq(posts.id, replies.postId))
    .where(and(eq(replies.authorId, userId), eq(replies.hidden, false), sql`${posts.authorId} <> ${userId}`));

  const summarize = (rows: typeof givenRows) => {
    const map = new Map<string, TopicSummary>();
    for (const r of rows) {
      const key = r.topic.trim().toLowerCase();
      const at = r.completedAt!;
      const t = map.get(key);
      if (t) {
        t.count++;
        if (at < t.first) t.first = at;
        if (at > t.last) t.last = at;
      } else map.set(key, { topic: r.topic.trim(), count: 1, first: at, last: at });
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
  };

  const mentoringRows = givenRows.filter((r) => r.kind === "mentoring");
  const collabRows = givenRows.filter((r) => r.kind === "collaboration");
  const roles: Record<string, number> = {};
  const seenPeople = new Set<string>();
  for (const r of mentoringRows) {
    if (seenPeople.has(r.personId)) continue;
    seenPeople.add(r.personId);
    roles[r.personRole] = (roles[r.personRole] ?? 0) + 1;
  }

  const toRow = (r: (typeof givenRows)[number] | (typeof receivedRows)[number]): ImpactRow => ({
    id: r.id,
    kind: r.kind,
    topic: r.topic,
    completedAt: r.completedAt!,
    personName: r.personName,
    personRole: r.personRole,
  });

  return {
    given: givenRows.map(toRow),
    received: receivedRows.map(toRow),
    mentoring: {
      total: mentoringRows.length,
      people: new Set(mentoringRows.map((r) => r.personId)).size,
      topics: summarize(mentoringRows),
      roles,
    },
    collaboration: {
      total: collabRows.length,
      people: new Set(collabRows.map((r) => r.personId)).size,
      topics: summarize(collabRows),
    },
    answers: { replies: replyStats?.total ?? 0, accepted: replyStats?.accepted ?? 0 },
  };
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function yearSpan(topics: TopicSummary[]): string {
  if (!topics.length) return "";
  const first = Math.min(...topics.map((t) => t.first.getFullYear()));
  const last = Math.max(...topics.map((t) => t.last.getFullYear()));
  return first === last ? `${first}` : `${first}–${last}`;
}

const ROLE_PLURALS: Record<string, [string, string]> = {
  masters: ["master's student", "master's students"],
  phd: ["PhD student", "PhD students"],
  mdphd: ["MD/PhD student", "MD/PhD students"],
  md: ["medical student", "medical students"],
  postdoc: ["postdoctoral fellow", "postdoctoral fellows"],
  tech: ["research technician", "research technicians"],
  staff: ["staff member", "staff members"],
  faculty: ["faculty member", "faculty members"],
  other: ["researcher", "researchers"],
};

/** CV / biosketch-ready sentences. */
export function impactStatements(impact: Impact): string[] {
  const where = `${config.appName}, ${config.institution.name}`;
  const lines: string[] = [];
  const m = impact.mentoring;
  if (m.total > 0) {
    const roleParts = Object.entries(m.roles)
      .sort((a, b) => b[1] - a[1])
      .map(([role, n]) => {
        const [one, many] = ROLE_PLURALS[role] ?? [getRole(role).label.toLowerCase(), `${getRole(role).label.toLowerCase()}s`];
        return `${n} ${n === 1 ? one : many}`;
      });
    const topics = m.topics.map((t) => (t.count > 1 ? `${t.topic} (${t.count})` : t.topic));
    lines.push(
      `Peer mentor (${yearSpan(m.topics)}), ${where}: mentored ${plural(m.people, "trainee")}${roleParts.length ? ` (${joinList(roleParts)})` : ""} across ${plural(m.total, "session")} in ${joinList(topics)}.`,
    );
  }
  const c = impact.collaboration;
  if (c.total > 0) {
    const topics = c.topics.map((t) => (t.count > 1 ? `${t.topic} (${t.count})` : t.topic));
    lines.push(
      `Research collaborations (${yearSpan(c.topics)}), ${where}: provided expertise to ${plural(c.people, "colleague")} on ${plural(c.total, "project")} in ${joinList(topics)}.`,
    );
  }
  if (impact.answers.replies > 0) {
    const accepted = impact.answers.accepted > 0 ? ` (${impact.answers.accepted} marked as the accepted solution)` : "";
    lines.push(
      `Community support, ${where}: contributed ${plural(impact.answers.replies, "answer")} to peers' technical questions${accepted}.`,
    );
  }
  return lines;
}
