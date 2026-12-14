import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { CATEGORY_SINGULAR } from "@/components/skill-editor";
import { Badge, Card, PageHeader } from "@/components/ui";
import { db } from "@/db";
import { feedback, messages, posts, replies, reports, requests, skills, userSkills, users } from "@/db/schema";
import {
  deleteSkillAction,
  resolveReportAction,
  setContentHiddenAction,
  setUserAdminAction,
  setUserSuspendedAction,
} from "@/lib/actions/admin";
import { setFeedbackResolvedAction } from "@/lib/actions/feedback";
import { requireAdmin } from "@/lib/auth";
import { emailConfigured } from "@/lib/mailer";
import { orcidConfigured } from "@/lib/orcid";
import { cn, formatDate, timeAgo } from "@/lib/utils";
import { SkillForm } from "./skill-form";

export const metadata: Metadata = { title: "Admin" };

const TABS = ["reports", "feedback", "users", "skills"] as const;

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.includes(sp.tab as never) ? (sp.tab as (typeof TABS)[number]) : "reports";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";

  const [stats] = await db
    .select({
      members: sql<number>`(SELECT count(*)::int FROM users WHERE status = 'active' AND onboarded)`,
      requests: sql<number>`(SELECT count(*)::int FROM requests)`,
      completed: sql<number>`(SELECT count(*)::int FROM requests WHERE status = 'completed')`,
      posts: sql<number>`(SELECT count(*)::int FROM posts WHERE NOT hidden)`,
      openReports: sql<number>`(SELECT count(*)::int FROM reports WHERE status = 'open')`,
      newFeedback: sql<number>`(SELECT count(*)::int FROM feedback WHERE NOT resolved)`,
    })
    .from(sql`(SELECT 1) AS one`);

  return (
    <div>
      <PageHeader title="Admin" description="Moderation, members and the skills vocabulary." />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Members", stats.members],
          ["Requests", stats.requests],
          ["Completed", stats.completed],
          ["Board posts", stats.posts],
          ["Open reports", stats.openReports],
        ].map(([label, n]) => (
          <Card key={label as string} className="p-4">
            <div className="text-2xl font-semibold tabular-nums">{n}</div>
            <div className="text-xs text-muted">{label}</div>
          </Card>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap gap-2 text-xs">
        <Badge tone={emailConfigured() ? "green" : "amber"}>Email: {emailConfigured() ? "configured" : "NOT configured (dev mailbox)"}</Badge>
        <Badge tone={orcidConfigured() ? "green" : "neutral"}>ORCID: {orcidConfigured() ? "enabled" : "disabled"}</Badge>
      </div>

      <div className="mb-6 inline-flex rounded-xl border border-line bg-card p-1">
        {TABS.map((t) => (
          <Link
            key={t}
            href={`/admin?tab=${t}`}
            className={cn("rounded-lg px-4 py-1.5 text-sm font-medium capitalize", tab === t ? "bg-brand text-brand-fg" : "text-muted hover:text-fg")}
          >
            {t}
            {t === "feedback" && stats.newFeedback > 0 && (
              <span className="ml-1.5 rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">{stats.newFeedback}</span>
            )}
          </Link>
        ))}
      </div>

      {tab === "reports" && <Reports />}
      {tab === "feedback" && <Feedback />}
      {tab === "users" && <Users q={q} meId={me.id} />}
      {tab === "skills" && <Skills q={q} />}
    </div>
  );
}

async function Reports() {
  const rows = await db
    .select({ r: reports, reporter: users.name })
    .from(reports)
    .innerJoin(users, eq(users.id, reports.reporterId))
    .orderBy(sql`${reports.status} = 'open' DESC`, desc(reports.createdAt))
    .limit(100);

  const ids = (t: string) => rows.filter((x) => x.r.targetType === t).map((x) => x.r.targetId);
  const [postRows, replyRows, msgRows, userRows] = await Promise.all([
    ids("post").length ? db.select({ id: posts.id, text: posts.title, hidden: posts.hidden, authorId: posts.authorId }).from(posts).where(inArray(posts.id, ids("post"))) : [],
    ids("reply").length ? db.select({ id: replies.id, text: replies.body, hidden: replies.hidden, authorId: replies.authorId, postId: replies.postId }).from(replies).where(inArray(replies.id, ids("reply"))) : [],
    ids("message").length ? db.select({ id: messages.id, text: messages.body, hidden: messages.hidden, authorId: messages.senderId }).from(messages).where(inArray(messages.id, ids("message"))) : [],
    ids("user").length ? db.select({ id: users.id, text: users.name, status: users.status }).from(users).where(inArray(users.id, ids("user"))) : [],
  ]);
  const content = new Map<string, { text: string; hidden?: boolean; authorId?: string; link?: string; status?: string }>();
  for (const p of postRows) content.set(p.id, { ...p, link: `/board/${p.id}` });
  for (const p of replyRows) content.set(p.id, { ...p, link: `/board/${p.postId}` });
  for (const p of msgRows) content.set(p.id, p);
  for (const u of userRows) content.set(u.id, { text: u.text, authorId: u.id, link: `/people/${u.id}`, status: u.status });

  if (rows.length === 0) return <Card className="p-8 text-center text-sm text-muted">No reports. 🎉</Card>;
  return (
    <ul className="space-y-3">
      {rows.map(({ r, reporter }) => {
        const c = content.get(r.targetId);
        return (
          <li key={r.id}>
            <Card className={cn("p-5", r.status === "open" && "border-amber-500/40")}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={r.status === "open" ? "amber" : "neutral"}>{r.status}</Badge>
                <Badge>{r.targetType}</Badge>
                <span className="text-muted">
                  by {reporter} · {timeAgo(r.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-sm">
                <span className="text-muted">Reason:</span> {r.reason}
              </p>
              <blockquote className="prose-plain mt-2 max-h-40 overflow-auto rounded-lg bg-subtle p-3 text-sm">
                {c ? c.text : <em className="text-muted">Content no longer exists.</em>}
                {c?.hidden && <Badge className="ml-2">hidden</Badge>}
              </blockquote>
              <div className="mt-3 flex flex-wrap gap-2">
                {c?.link && (
                  <Link href={c.link} className="text-sm text-brand hover:underline">
                    Open
                  </Link>
                )}
                {c && r.targetType !== "user" && (
                  <ActionButton action={setContentHiddenAction.bind(null, r.targetType as "post" | "reply" | "message", r.targetId, !c.hidden)} success={c.hidden ? "Restored." : "Hidden."}>
                    {c.hidden ? "Unhide content" : "Hide content"}
                  </ActionButton>
                )}
                {c?.authorId && (
                  <ActionButton action={setUserSuspendedAction.bind(null, c.authorId, true)} variant="secondary" confirm="Suspend this member? They'll be signed out and can't sign back in." success="Member suspended.">
                    Suspend author
                  </ActionButton>
                )}
                {r.status === "open" && (
                  <>
                    <ActionButton action={resolveReportAction.bind(null, r.id, "resolved")} variant="primary" success="Resolved.">
                      Mark resolved
                    </ActionButton>
                    <ActionButton action={resolveReportAction.bind(null, r.id, "dismissed")} variant="ghost" success="Dismissed.">
                      Dismiss
                    </ActionButton>
                  </>
                )}
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

async function Feedback() {
  const rows = await db
    .select({ f: feedback, name: users.name, email: users.email })
    .from(feedback)
    .leftJoin(users, eq(users.id, feedback.userId))
    .orderBy(asc(feedback.resolved), desc(feedback.createdAt))
    .limit(200);
  if (rows.length === 0) return <Card className="p-8 text-center text-sm text-muted">No feedback yet.</Card>;
  return (
    <ul className="space-y-3">
      {rows.map(({ f, name, email }) => (
        <li key={f.id}>
          <Card className={cn("p-5", !f.resolved && "border-amber-500/40")}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge tone={f.resolved ? "neutral" : "amber"}>{f.resolved ? "done" : "new"}</Badge>
              <span className="font-medium">{name || email || "Former member"}</span>
              {email && (
                <a href={`mailto:${email}`} className="text-muted hover:text-brand hover:underline">
                  {email}
                </a>
              )}
              <span className="text-muted">· {timeAgo(f.createdAt)}</span>
              {f.page && <span className="text-xs text-muted">on {f.page}</span>}
            </div>
            <p className="prose-plain mt-2 text-sm">{f.message}</p>
            {f.userAgent && <p className="mt-2 truncate text-xs text-muted" title={f.userAgent}>{f.userAgent}</p>}
            <div className="mt-3">
              <ActionButton action={setFeedbackResolvedAction.bind(null, f.id, !f.resolved)} variant={f.resolved ? "ghost" : "secondary"}>
                {f.resolved ? "Mark as new" : "Mark as done"}
              </ActionButton>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

async function Users({ q, meId }: { q: string; meId: string }) {
  const p = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select()
    .from(users)
    .where(and(sql`${users.status} <> 'deleted'`, q ? or(ilike(users.name, p), ilike(users.email, p)) : undefined))
    .orderBy(desc(users.createdAt))
    .limit(200);
  return (
    <>
      <form className="mb-4" action="/admin">
        <input type="hidden" name="tab" value="users" />
        <input name="q" defaultValue={q} placeholder="Search name or email…" className="h-10 w-full max-w-sm rounded-xl border border-line bg-card px-3 text-sm" />
      </form>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-subtle text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-2.5">Member</th>
              <th className="px-4 py-2.5">Joined</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <Link href={`/people/${u.id}`} className="font-medium hover:text-brand">
                    {u.name || "(no name yet)"}
                  </Link>
                  <div className="text-xs text-muted">{u.email}</div>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={u.status === "active" ? "green" : "red"}>{u.status}</Badge>
                    {u.isAdmin && <Badge tone="brand">admin</Badge>}
                    {!u.onboarded && <Badge>no profile</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3">
                  {u.id !== meId && (
                    <div className="flex justify-end gap-1">
                      <ActionButton action={setUserSuspendedAction.bind(null, u.id, u.status === "active")} variant="ghost" confirm={u.status === "active" ? `Suspend ${u.name || u.email}?` : `Reactivate ${u.name || u.email}?`}>
                        {u.status === "active" ? "Suspend" : "Reactivate"}
                      </ActionButton>
                      <ActionButton action={setUserAdminAction.bind(null, u.id, !u.isAdmin)} variant="ghost" confirm={u.isAdmin ? "Remove admin role?" : "Make this member an admin?"}>
                        {u.isAdmin ? "Remove admin" : "Make admin"}
                      </ActionButton>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

async function Skills({ q }: { q: string }) {
  const p = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db
    .select({
      id: skills.id,
      name: skills.name,
      category: skills.category,
      aliases: skills.aliases,
      curated: skills.curated,
      users: sql<number>`(SELECT count(*)::int FROM ${userSkills} us WHERE us.skill_id = ${skills.id})`,
      requests: sql<number>`(SELECT count(*)::int FROM ${requests} r WHERE r.skill_id = ${skills.id})`,
    })
    .from(skills)
    .where(q ? or(ilike(skills.name, p), sql`array_to_string(${skills.aliases}, ' ') ILIKE ${p}`) : undefined)
    .orderBy(asc(skills.curated), asc(skills.name))
    .limit(500);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <form className="mb-4" action="/admin">
          <input type="hidden" name="tab" value="skills" />
          <input name="q" defaultValue={q} placeholder="Search skills…" className="h-10 w-full max-w-sm rounded-xl border border-line bg-card px-3 text-sm" />
        </form>
        <p className="mb-3 text-xs text-muted">
          Member-added skills (not curated) are listed first. Review them: add aliases, fix the category, or delete duplicates.
        </p>
        <Card className="divide-y divide-line">
          {rows.map((s) => (
            <details key={s.id} className="group px-4 py-3">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm">
                <span className="font-medium">{s.name}</span>
                <Badge>{CATEGORY_SINGULAR[s.category]}</Badge>
                {!s.curated && <Badge tone="amber">member-added</Badge>}
                <span className="ml-auto text-xs text-muted">{s.users} members</span>
              </summary>
              <div className="mt-3 space-y-3">
                <SkillForm skill={{ id: s.id, name: s.name, category: s.category, aliases: s.aliases.join(", ") }} />
                <ActionButton
                  action={deleteSkillAction.bind(null, s.id)}
                  variant="ghost"
                  confirm={`Delete "${s.name}"? It will be removed from ${s.users} profile(s).`}
                  success="Skill deleted."
                >
                  Delete skill
                </ActionButton>
              </div>
            </details>
          ))}
        </Card>
      </div>
      <Card className="h-fit p-5">
        <h2 className="mb-3 font-semibold">Add a curated skill</h2>
        <SkillForm />
      </Card>
    </div>
  );
}
