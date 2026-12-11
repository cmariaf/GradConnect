import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { isBlockedBetween, recipientSkillNames } from "@/lib/relations";
import { firstName } from "@/lib/utils";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Request a meeting" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RequestPage({ params, searchParams }: PageProps<"/people/[id]/request">) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id) || id === me.id) notFound();
  const p = await db.query.users.findFirst({ where: eq(users.id, id) });
  if (!p || p.status !== "active" || !p.onboarded) notFound();
  if (await isBlockedBetween(me.id, p.id)) notFound();

  const [mentoringSkills, collabSkills] = await Promise.all([
    recipientSkillNames(p.id, "mentoring"),
    recipientSkillNames(p.id, "collaboration"),
  ]);
  const requested = sp.kind === "collaboration" ? "collaboration" : "mentoring";
  const topic = typeof sp.topic === "string" ? sp.topic.slice(0, 80) : "";

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={`/people/${p.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Back to {firstName(p.name)}&apos;s profile
      </Link>
      <RequestForm
        me={{ name: me.name, email: me.email, role: me.role, programYear: me.programYear, program: me.program, lab: me.lab }}
        recipient={{
          id: p.id,
          name: p.name,
          availableMentoring: p.availableMentoring,
          availableCollaboration: p.availableCollaboration,
        }}
        skills={{ mentoring: mentoringSkills, collaboration: collabSkills }}
        initialKind={requested}
        initialTopic={topic}
      />
    </div>
  );
}
