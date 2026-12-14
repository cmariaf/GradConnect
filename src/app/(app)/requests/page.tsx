import { and, desc, eq, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { GraduationCap, Handshake, Inbox, Send, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/client";
import { Avatar, Badge, Card, EmptyState, PageHeader, type BadgeTone } from "@/components/ui";
import { db } from "@/db";
import { requests, users } from "@/db/schema";
import { deleteRequestAction } from "@/lib/actions/requests";
import { requireUser } from "@/lib/auth";
import { cn, firstName, formatDate, timeAgo } from "@/lib/utils";
import { RequestActions } from "./request-actions";

export const metadata: Metadata = { title: "Requests" };

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: "Pending", tone: "amber" },
  accepted: { label: "Accepted", tone: "blue" },
  declined: { label: "Declined", tone: "neutral" },
  awaiting_confirmation: { label: "Awaiting confirmation", tone: "amber" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

const requester = alias(users, "requester");
const recipient = alias(users, "recipient");

export default async function RequestsPage({ searchParams }: PageProps<"/requests">) {
  const me = await requireUser();
  const sp = await searchParams;
  const tab = sp.tab === "sent" ? "sent" : "received";

  const rows = await db
    .select({
      r: requests,
      requester: { id: requester.id, name: requester.name, email: requester.email, status: requester.status },
      recipient: { id: recipient.id, name: recipient.name, email: recipient.email, status: recipient.status, bookingUrl: recipient.bookingUrl },
    })
    .from(requests)
    .innerJoin(requester, eq(requester.id, requests.requesterId))
    .innerJoin(recipient, eq(recipient.id, requests.recipientId))
    .where(
      or(
        and(eq(requests.requesterId, me.id), eq(requests.requesterHidden, false)),
        and(eq(requests.recipientId, me.id), eq(requests.recipientHidden, false)),
      ),
    )
    .orderBy(desc(requests.createdAt))
    .limit(300);

  const received = rows.filter((x) => x.r.recipientId === me.id);
  const sent = rows.filter((x) => x.r.requesterId === me.id);
  const needsMe = (x: (typeof rows)[number]) =>
    (x.r.recipientId === me.id && x.r.status === "pending") || (x.r.requesterId === me.id && x.r.status === "awaiting_confirmation");
  const list = (tab === "sent" ? sent : received).sort((a, b) => Number(needsMe(b)) - Number(needsMe(a)));
  const receivedAction = received.filter(needsMe).length;
  const sentAction = sent.filter(needsMe).length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Requests" description="Mentoring and collaboration requests you've received and sent." />
      <div role="tablist" className="mb-6 inline-flex rounded-xl border border-line bg-card p-1">
        {(
          [
            { k: "received", label: "Received", icon: Inbox, n: receivedAction },
            { k: "sent", label: "Sent", icon: Send, n: sentAction },
          ] as const
        ).map((t) => (
          <Link
            key={t.k}
            role="tab"
            aria-selected={tab === t.k}
            href={t.k === "received" ? "/requests" : "/requests?tab=sent"}
            className={cn(
              "flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium",
              tab === t.k ? "bg-brand text-brand-fg" : "text-muted hover:text-fg",
            )}
          >
            <t.icon className="size-4" /> {t.label}
            {t.n > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[11px] text-white">{t.n}</span>}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState icon={tab === "sent" ? <Send className="size-6" /> : <Inbox className="size-6" />} title={tab === "sent" ? "No requests sent yet" : "No requests yet"}>
          {tab === "sent" ? (
            <>
              Find someone on the <Link href="/people" className="text-brand hover:underline">Find people</Link> and press “Request mentoring”.
            </>
          ) : (
            "When someone asks you for help, it will show up here. Make sure your profile lists your skills!"
          )}
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {list.map(({ r, requester: from, recipient: to }) => {
            const incoming = r.recipientId === me.id;
            const other = incoming ? from : to;
            const st = STATUS[r.status];
            return (
              <li key={r.id}>
                <Card className={cn("p-5", needsMe({ r, requester: from, recipient: to }) && "border-brand/50 ring-2 ring-brand/10")}>
                  <div className="flex items-start gap-3">
                    <Avatar name={other.name} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {other.status === "active" ? (
                          <Link href={`/people/${other.id}`} className="font-semibold hover:text-brand">
                            {other.name}
                          </Link>
                        ) : (
                          <span className="font-semibold">{other.name}</span>
                        )}
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                        {r.kind === "mentoring" ? <GraduationCap className="size-4" /> : <Handshake className="size-4" />}
                        {incoming ? (r.kind === "mentoring" ? "Wants to learn" : "Wants to collaborate on") : r.kind === "mentoring" ? "You asked to learn" : "You asked to collaborate on"}{" "}
                        <strong className="font-medium text-fg">{r.topic}</strong>
                      </p>
                    </div>
                    <time className="shrink-0 text-xs text-muted" dateTime={r.createdAt.toISOString()} title={formatDate(r.createdAt)}>
                      {timeAgo(r.createdAt)}
                    </time>
                  </div>
                  <div className="mt-3 space-y-2 pl-[52px] text-sm">
                    <p>
                      <span className="text-muted">Project: </span>
                      {r.project}
                    </p>
                    {r.note && <p className="prose-plain text-muted">“{r.note}”</p>}
                    {r.responseNote && (
                      <p className="prose-plain rounded-lg bg-subtle px-3 py-2">
                        <span className="text-muted">{incoming ? "Your reply" : `${firstName(to.name)}'s reply`}: </span>
                        {r.responseNote}
                      </p>
                    )}
                    {r.status === "completed" && r.completedAt && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-400">
                        Completed {formatDate(r.completedAt)}
                        {incoming && r.kind === "mentoring" ? " · counts toward your mentoring record" : ""}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap items-start justify-between gap-2 pl-[52px]">
                    <RequestActions
                      id={r.id}
                      status={r.status}
                      incoming={incoming}
                      otherName={firstName(other.name)}
                      otherEmail={other.status === "active" ? other.email : ""}
                      topic={r.topic}
                      bookingUrl={incoming ? "" : to.bookingUrl}
                    />
                    {["accepted", "declined", "completed", "cancelled"].includes(r.status) && (
                      <ActionButton
                        action={deleteRequestAction.bind(null, r.id)}
                        variant="ghost"
                        title="Remove from my list"
                        confirm={`Delete this request from your list?${r.status === "completed" ? " It will still count on your Impact page." : ""} ${firstName(other.name)} will still see it.`}
                        success="Request deleted."
                      >
                        <Trash2 className="size-4" aria-hidden /> Delete
                      </ActionButton>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
