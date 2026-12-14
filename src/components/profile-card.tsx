import { GraduationCap, Handshake, School } from "lucide-react";
import Link from "next/link";
import { getRole } from "@/lib/config";
import { ordinal } from "@/lib/utils";
import { Avatar, Badge } from "./ui";

export function roleLine(p: { role: string; programYear: number | null; program: string }) {
  const role = getRole(p.role);
  const parts = [role.hasYear && p.programYear ? `${ordinal(p.programYear)}-year ${role.label}` : role.label];
  if (p.program) parts.push(p.program);
  return parts.join(" · ");
}

export function ProfileCard({
  p,
}: {
  p: {
    id: string;
    name: string;
    pronouns: string;
    role: string;
    programYear: number | null;
    program: string;
    department: string;
    lab: string;
    availableMentoring: boolean;
    availableCollaboration: boolean;
    takingStudents?: boolean;
    skills: { name: string; matched?: boolean; level: string }[];
  };
}) {
  const shown = p.skills.slice(0, 6);
  const more = p.skills.length - shown.length;
  return (
    <Link
      href={`/people/${p.id}`}
      className="group flex h-full flex-col rounded-2xl border border-line bg-card p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md"
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={p.name} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="truncate font-semibold text-fg group-hover:text-brand">{p.name}</h3>
            {p.pronouns && <span className="text-xs text-muted">{p.pronouns}</span>}
          </div>
          <p className="truncate text-sm text-muted">{roleLine(p)}</p>
          {(p.lab || p.department) && (
            <p className="truncate text-sm text-muted">
              {[p.lab && (/\blab\b/i.test(p.lab) ? p.lab : `${p.lab} lab`), p.department].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {shown.map((s) => (
          <Badge key={s.name} tone={s.matched ? "brand" : "neutral"}>
            {s.name}
          </Badge>
        ))}
        {more > 0 && <Badge>+{more} more</Badge>}
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-4 text-xs">
        {isTakingStudents(p) && <TakingStudentsLabel />}
        {p.availableMentoring || p.availableCollaboration ? (
          <>
            {p.availableMentoring && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <GraduationCap className="size-3.5" /> Mentoring
              </span>
            )}
            {p.availableCollaboration && (
              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400">
                <Handshake className="size-3.5" /> Collaborations
              </span>
            )}
          </>
        ) : isTakingStudents(p) ? null : (
          <span className="text-muted">Not taking requests right now</span>
        )}
      </div>
    </Link>
  );
}

export function isTakingStudents(p: { role: string; takingStudents?: boolean }) {
  return p.role === "faculty" && Boolean(p.takingStudents);
}

/** Orange "Accepting students" label for faculty whose labs are taking students. */
export function TakingStudentsLabel({ large = false }: { large?: boolean }) {
  return (
    <span
      className={
        large
          ? "inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1 text-sm font-medium text-accent"
          : "inline-flex items-center gap-1 font-medium text-accent"
      }
    >
      <School className={large ? "size-4" : "size-3.5"} aria-hidden /> Accepting students
    </span>
  );
}
