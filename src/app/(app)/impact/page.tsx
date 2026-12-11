import { Award, Download, GraduationCap, Handshake, MessagesSquare, Printer } from "lucide-react";
import type { Metadata } from "next";
import { CopyButton } from "@/components/client";
import { Badge, Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getRole } from "@/lib/config";
import { getImpact, impactStatements } from "@/lib/impact";
import { formatDate } from "@/lib/utils";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "My impact" };

export default async function ImpactPage() {
  const me = await requireUser();
  const impact = await getImpact(me.id);
  const statements = impactStatements(impact);
  const empty = impact.given.length === 0 && impact.answers.replies === 0;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="My impact"
        description="A record of the people you've helped. Only meetings confirmed by the person you helped are counted."
        actions={
          !empty && (
            <>
              <a href="/api/impact/export" className={buttonClass("secondary")}>
                <Download className="size-4" /> CSV
              </a>
              <PrintButton />
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={<GraduationCap className="size-5" />} n={impact.mentoring.people} label={impact.mentoring.people === 1 ? "person mentored" : "people mentored"} sub={`${impact.mentoring.total} session${impact.mentoring.total === 1 ? "" : "s"}`} />
        <StatCard icon={<Handshake className="size-5" />} n={impact.collaboration.total} label={impact.collaboration.total === 1 ? "collaboration" : "collaborations"} sub={`with ${impact.collaboration.people} ${impact.collaboration.people === 1 ? "person" : "people"}`} />
        <StatCard icon={<MessagesSquare className="size-5" />} n={impact.answers.replies} label={impact.answers.replies === 1 ? "community answer" : "community answers"} sub={`${impact.answers.accepted} accepted`} />
      </div>

      {empty ? (
        <div className="mt-8">
          <EmptyState icon={<Award className="size-6" />} title="Your impact will show up here">
            When you help someone and they confirm the meeting, it&apos;s recorded here, ready to paste into your CV,
            biosketch or individual development plan.
          </EmptyState>
        </div>
      ) : (
        <>
          {statements.length > 0 && (
            <Card className="mt-8 p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold">For your CV or biosketch</h2>
                <CopyButton text={statements.join("\n\n")} label="Copy text" />
              </div>
              <div className="mt-4 space-y-3 rounded-xl bg-subtle p-4 text-sm leading-relaxed">
                {statements.map((s) => (
                  <p key={s}>{s}</p>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">Edit freely to match the format you need (e.g. NIH biosketch, IDP, fellowship applications).</p>
            </Card>
          )}

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            <TopicCard title="Mentoring by topic" topics={impact.mentoring.topics} />
            <TopicCard title="Collaborations by topic" topics={impact.collaboration.topics} />
          </div>

          <Card className="mt-8 overflow-hidden">
            <h2 className="border-b border-line px-6 py-4 font-semibold">Full history</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-subtle text-left text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-6 py-2.5 font-medium">Date</th>
                    <th className="px-3 py-2.5 font-medium">Type</th>
                    <th className="px-3 py-2.5 font-medium">Topic</th>
                    <th className="px-6 py-2.5 font-medium">Person</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {impact.given.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-6 py-3 tabular-nums text-muted">{formatDate(r.completedAt)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={r.kind === "mentoring" ? "green" : "blue"} className="capitalize">
                          {r.kind}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 font-medium">{r.topic}</td>
                      <td className="px-6 py-3 text-muted">
                        {r.personName} <span className="text-xs">({getRole(r.personRole).label})</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {impact.received.length > 0 && (
        <Card className="mt-8 p-6">
          <h2 className="font-semibold">Help you&apos;ve received</h2>
          <p className="mt-1 text-sm text-muted">The people who helped you — worth a thank-you in your acknowledgments!</p>
          <ul className="mt-4 space-y-2 text-sm">
            {impact.received.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="font-medium">{r.personName}</strong> — {r.topic} ({r.kind})
                </span>
                <span className="text-muted">{formatDate(r.completedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-6 hidden text-xs text-muted print:block">
        <Printer className="inline size-3" /> Generated for {me.name} on {formatDate(new Date())}.
      </p>
    </div>
  );
}

function StatCard({ icon, n, label, sub }: { icon: React.ReactNode; n: number; label: string; sub: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-brand-soft p-2.5 text-brand">{icon}</span>
        <div>
          <div className="text-3xl font-semibold tabular-nums leading-none">{n}</div>
          <div className="mt-1 text-sm text-muted">{label}</div>
        </div>
      </div>
      <div className="mt-3 text-xs text-muted">{sub}</div>
    </Card>
  );
}

function TopicCard({ title, topics }: { title: string; topics: { topic: string; count: number }[] }) {
  const max = Math.max(1, ...topics.map((t) => t.count));
  return (
    <Card className="p-6">
      <h2 className="font-semibold">{title}</h2>
      {topics.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Nothing yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {topics.map((t) => (
            <li key={t.topic}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">{t.topic}</span>
                <span className="tabular-nums text-muted">{t.count}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-subtle">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(t.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
