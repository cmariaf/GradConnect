import { and, eq } from "drizzle-orm";
import { Award, CalendarClock, ExternalLink, GraduationCap, Handshake, Mail, MessageCircle, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AvailabilityToggles, ProfileMenu } from "@/components/profile-actions";
import { isTakingStudents, roleLine, TakingStudentsLabel } from "@/components/profile-card";
import { CATEGORY_LABELS } from "@/components/skill-editor";
import { Avatar, Badge, buttonClass, Card, LinkButton } from "@/components/ui";
import { db } from "@/db";
import { blocks, users } from "@/db/schema";
import { startConversationAction } from "@/lib/actions/community";
import { requireUser } from "@/lib/auth";
import { userSkillList } from "@/lib/catalog";
import { getImpact } from "@/lib/impact";
import { isBlockedBetween } from "@/lib/relations";
import { firstName } from "@/lib/utils";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const p = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!p || p.status !== "active" || !p.onboarded) return null;
  return p;
}

export async function generateMetadata({ params }: PageProps<"/people/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = await load(id);
  return { title: p?.name ?? "Profile" };
}

const LEVEL_TONE = { expert: "brand", proficient: "blue", familiar: "neutral" } as const;

export default async function PersonPage({ params }: PageProps<"/people/[id]">) {
  const me = await requireUser();
  const { id } = await params;
  const p = await load(id);
  if (!p) notFound();
  const isMe = p.id === me.id;
  const iBlocked = isMe
    ? false
    : Boolean(await db.query.blocks.findFirst({ where: and(eq(blocks.blockerId, me.id), eq(blocks.blockedId, p.id)) }));
  // If they blocked me, behave as if the profile doesn't exist.
  if (!isMe && !iBlocked && (await isBlockedBetween(me.id, p.id))) notFound();

  const [skills, impact] = await Promise.all([userSkillList(p.id), getImpact(p.id)]);
  const grouped = new Map<string, typeof skills>();
  for (const s of skills) grouped.set(s.category, [...(grouped.get(s.category) ?? []), s]);
  const order = ["technique", "model", "software", "equipment", "area", "other"];
  const fname = firstName(p.name);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <Card className="p-6 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Avatar name={p.name} size={88} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{p.name}</h1>
                {p.pronouns && <span className="text-sm text-muted">{p.pronouns}</span>}
              </div>
              <p className="mt-1 text-muted">{roleLine(p)}</p>
              {(p.lab || p.department) && (
                <p className="text-muted">
                  {[p.lab && (/\blab\b/i.test(p.lab) ? p.lab : `${p.lab} lab`), p.department].filter(Boolean).join(" · ")}
                </p>
              )}
              {isTakingStudents(p) && (
                <div className="mt-3">
                  <TakingStudentsLabel large />
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {(p.showEmail || isMe) && (
                  <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1.5 text-brand hover:underline">
                    <Mail className="size-4" /> {p.email}
                    {isMe && !p.showEmail && <span className="text-xs text-muted">(only you see this)</span>}
                  </a>
                )}
                {p.orcid && (
                  <a
                    href={`https://orcid.org/${p.orcid}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-brand hover:underline"
                  >
                    ORCID {p.orcid} <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            </div>
            {!isMe && <ProfileMenu userId={p.id} name={p.name} blocked={iBlocked} />}
          </div>
          {p.bio && <p className="prose-plain mt-6 leading-relaxed text-fg">{p.bio}</p>}
        </Card>

        <Card className="p-6 sm:p-8">
          <h2 className="text-lg font-semibold">Skills &amp; expertise</h2>
          {skills.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              {isMe ? (
                <>
                  You haven&apos;t added any skills yet. <Link href="/profile/edit" className="text-brand hover:underline">Add some</Link> so people can find you.
                </>
              ) : (
                `${fname} hasn't listed any skills yet.`
              )}
            </p>
          ) : (
            <div className="mt-4 space-y-5">
              {order
                .filter((c) => grouped.has(c))
                .map((c) => (
                  <div key={c}>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{CATEGORY_LABELS[c]}</h3>
                    <ul className="flex flex-wrap gap-2">
                      {grouped.get(c)!.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-1.5 text-sm"
                        >
                          <Link href={`/people?q=${encodeURIComponent(s.name)}`} className="font-medium hover:text-brand">
                            {s.name}
                          </Link>
                          <Badge tone={LEVEL_TONE[s.level]} className="capitalize">
                            {s.level}
                          </Badge>
                          {s.canMentor && <GraduationCap className="size-4 text-emerald-600" aria-label="Open to mentoring" />}
                          {s.canCollaborate && <Handshake className="size-4 text-sky-600" aria-label="Open to collaborating" />}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              <p className="flex flex-wrap gap-4 text-xs text-muted">
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="size-3.5 text-emerald-600" /> mentors in this
                </span>
                <span className="inline-flex items-center gap-1">
                  <Handshake className="size-3.5 text-sky-600" /> collaborates on this
                </span>
              </p>
            </div>
          )}
        </Card>
      </div>

      <aside className="space-y-6">
        <Card className="p-6">
          {isMe ? (
            <>
              <h2 className="font-semibold">Your availability</h2>
              <p className="mt-1 text-sm text-muted">Turn off when you&apos;re busy. You&apos;ll stay searchable.</p>
              <div className="mt-4">
                <AvailabilityToggles mentoring={p.availableMentoring} collaboration={p.availableCollaboration} />
              </div>
              <LinkButton href="/profile/edit" variant="secondary" className="mt-5 w-full">
                <Pencil className="size-4" /> Edit profile
              </LinkButton>
            </>
          ) : (
            <>
              <h2 className="font-semibold">Work with {fname}</h2>
              {p.availabilityNote && (
                <p className="mt-2 flex gap-2 text-sm text-muted">
                  <CalendarClock className="mt-0.5 size-4 shrink-0" /> {p.availabilityNote}
                </p>
              )}
              <div className="mt-4 space-y-2.5">
                <RequestButton href={`/people/${p.id}/request?kind=mentoring`} enabled={p.availableMentoring && !iBlocked} icon={<GraduationCap className="size-4" />}>
                  Request mentoring
                </RequestButton>
                <RequestButton href={`/people/${p.id}/request?kind=collaboration`} enabled={p.availableCollaboration && !iBlocked} icon={<Handshake className="size-4" />} variant="soft">
                  Request collaboration
                </RequestButton>
                {!iBlocked && (
                  <form action={startConversationAction.bind(null, p.id)}>
                    <button type="submit" className={buttonClass("secondary", "md", "w-full")}>
                      <MessageCircle className="size-4" /> Send a message
                    </button>
                  </form>
                )}
                {p.bookingUrl && (
                  <a href={p.bookingUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost", "md", "w-full")}>
                    <CalendarClock className="size-4" /> Book a time <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
              {!p.availableMentoring && !p.availableCollaboration && (
                <p className="mt-3 text-xs text-muted">{fname} isn&apos;t taking requests right now, but you can still send a message.</p>
              )}
            </>
          )}
        </Card>

        {(impact.mentoring.total > 0 || impact.collaboration.total > 0 || impact.answers.replies > 0) && (
          <Card className="p-6">
            <h2 className="flex items-center gap-2 font-semibold">
              <Award className="size-4 text-brand" /> Community impact
            </h2>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              <Stat n={impact.mentoring.people} label="mentored" />
              <Stat n={impact.collaboration.total} label="collabs" />
              <Stat n={impact.answers.replies} label="answers" />
            </dl>
            {impact.mentoring.topics.length > 0 && (
              <p className="mt-4 text-xs text-muted">
                Mentored in {impact.mentoring.topics.slice(0, 4).map((t) => t.topic).join(", ")}
              </p>
            )}
          </Card>
        )}
      </aside>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-xl bg-subtle px-2 py-3">
      <dt className="sr-only">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{n}</dd>
      <dd className="text-xs text-muted">{label}</dd>
    </div>
  );
}

function RequestButton({
  href,
  enabled,
  icon,
  children,
  variant = "primary",
}: {
  href: string;
  enabled: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
  variant?: "primary" | "soft";
}) {
  if (!enabled) {
    return (
      <span aria-disabled className={buttonClass(variant, "md", "w-full cursor-not-allowed opacity-45")} title="Not available right now">
        {icon} {children}
      </span>
    );
  }
  return (
    <LinkButton href={href} variant={variant} className="w-full">
      {icon} {children}
    </LinkButton>
  );
}
