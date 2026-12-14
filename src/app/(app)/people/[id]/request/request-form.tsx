"use client";

import { CheckCircle2, GraduationCap, Handshake, Mail } from "lucide-react";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { CharCount, SubmitButton } from "@/components/client";
import { Alert, Card, Field, Input, LinkButton, Select, Textarea } from "@/components/ui";
import { sendRequestAction } from "@/lib/actions/requests";
import { renderRequestEmail } from "@/lib/email-template";
import { cn, firstName } from "@/lib/utils";

const OTHER = "__other";

export function RequestForm({
  me,
  recipient,
  skills,
  initialKind,
  initialTopic,
}: {
  me: { name: string; email: string; role: string; programYear: number | null; program: string; lab: string };
  recipient: { id: string; name: string; availableMentoring: boolean; availableCollaboration: boolean };
  skills: { mentoring: string[]; collaboration: string[] };
  initialKind: "mentoring" | "collaboration";
  initialTopic: string;
}) {
  const [state, action] = useActionState(sendRequestAction, undefined);
  const startKind =
    initialKind === "mentoring" && !recipient.availableMentoring && recipient.availableCollaboration
      ? "collaboration"
      : initialKind === "collaboration" && !recipient.availableCollaboration && recipient.availableMentoring
        ? "mentoring"
        : initialKind;
  const [kind, setKind] = useState<"mentoring" | "collaboration">(startKind);
  const list = skills[kind];
  const [choice, setChoice] = useState(() => {
    if (initialTopic && list.some((s) => s.toLowerCase() === initialTopic.toLowerCase())) return list.find((s) => s.toLowerCase() === initialTopic.toLowerCase())!;
    if (initialTopic) return OTHER;
    return list[0] ?? OTHER;
  });
  const [custom, setCustom] = useState(initialTopic && choice === OTHER ? initialTopic : "");
  const [project, setProject] = useState("");
  const [note, setNote] = useState("");
  const topic = choice === OTHER ? custom : choice;
  const fname = firstName(recipient.name);
  const available = kind === "mentoring" ? recipient.availableMentoring : recipient.availableCollaboration;

  const preview = useMemo(
    () =>
      renderRequestEmail({
        kind,
        requester: { ...me },
        recipient,
        recipientSkills: list,
        topic: topic || "…",
        project: project || "…",
        note,
      }),
    [kind, me, recipient, list, topic, project, note],
  );

  if (state?.ok) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
        <h1 className="mt-4 text-xl font-semibold">Request sent!</h1>
        <p className="mt-2 text-sm text-muted">
          We emailed {fname} and CC&apos;d you at {me.email}. When {fname} replies, it goes straight to your inbox. You can
          follow the request on your Requests page.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <LinkButton href="/requests">View my requests</LinkButton>
          <LinkButton href="/people" variant="secondary">
            Back to search
          </LinkButton>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="p-6">
        <h1 className="text-xl font-semibold">Request a meeting with {fname}</h1>
        <p className="mt-1 text-sm text-muted">Fill in two short things — we&apos;ll write the email for you.</p>

        <form action={action} className="mt-6 space-y-5">
          <input type="hidden" name="recipientId" value={recipient.id} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="topic" value={topic} />

          <div role="radiogroup" aria-label="Type of request" className="grid grid-cols-2 gap-2">
            {(
              [
                { k: "mentoring", label: "Mentoring", sub: "Learn a technique", icon: GraduationCap, ok: recipient.availableMentoring },
                { k: "collaboration", label: "Collaboration", sub: "Use their expertise", icon: Handshake, ok: recipient.availableCollaboration },
              ] as const
            ).map((o) => (
              <button
                key={o.k}
                type="button"
                role="radio"
                aria-checked={kind === o.k}
                disabled={!o.ok}
                onClick={() => {
                  setKind(o.k);
                  const next = skills[o.k];
                  if (choice !== OTHER && !next.includes(choice)) setChoice(next[0] ?? OTHER);
                }}
                className={cn(
                  "rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40",
                  kind === o.k ? "border-brand bg-brand-soft" : "border-line hover:bg-subtle",
                )}
              >
                <o.icon className={cn("size-5", kind === o.k ? "text-brand" : "text-muted")} />
                <div className="mt-1.5 text-sm font-medium">{o.label}</div>
                <div className="text-xs text-muted">{o.ok ? o.sub : "Not available now"}</div>
              </button>
            ))}
          </div>

          <Field label={kind === "mentoring" ? "What would you like to learn?" : "What would you like to collaborate on?"} htmlFor="topicChoice">
            <Select id="topicChoice" value={choice} onChange={(e) => setChoice(e.target.value)}>
              {list.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value={OTHER}>Something else…</option>
            </Select>
          </Field>
          {choice === OTHER && (
            <Field label="Topic or technique" htmlFor="customTopic">
              <Input
                id="customTopic"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                maxLength={80}
                required
                placeholder="e.g. designing a 20-color spectral panel"
              />
            </Field>
          )}

          <Field
            label="Your project in a sentence or two"
            htmlFor="project"
            hint={
              <span className="flex justify-between gap-2">
                <span>Completes the sentence “I am working on …”</span>
                <CharCount value={project} max={400} />
              </span>
            }
          >
            <Textarea
              id="project"
              name="project"
              value={project}
              onChange={(e) => setProject(e.target.value)}
              required
              minLength={10}
              maxLength={400}
              rows={3}
              placeholder="how macrophages shape the tumor microenvironment in pancreatic cancer, using KPC mice"
            />
          </Field>

          <Field label="Anything else?" htmlFor="note" optional hint={<span className="flex justify-end"><CharCount value={note} max={600} /></span>}>
            <Textarea
              id="note"
              name="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={600}
              rows={2}
              placeholder="e.g. timeline, what you've tried, preferred meeting format"
            />
          </Field>

          {state?.error && <Alert>{state.error}</Alert>}
          <SubmitButton size="lg" className="w-full" pendingText="Sending…" disabled={!available || topic.trim().length < 2 || project.trim().length < 10}>
            <Mail className="size-4" /> Send request to {fname}
          </SubmitButton>
          <p className="text-center text-xs text-muted">
            Sent on your behalf. You&apos;ll be CC&apos;d, and replies go to {me.email}.{" "}
            <Link href="/profile/edit" className="underline">
              Fix your details
            </Link>
          </p>
        </form>
      </Card>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <Card className="overflow-hidden">
          <div className="border-b border-line bg-subtle px-5 py-3 text-xs text-muted">
            <div>
              <span className="font-medium text-fg">To:</span> {recipient.name}
            </div>
            <div>
              <span className="font-medium text-fg">CC / Reply-to:</span> {me.name} &lt;{me.email}&gt;
            </div>
            <div className="mt-1 truncate">
              <span className="font-medium text-fg">Subject:</span> {preview.subject}
            </div>
          </div>
          <pre aria-label="Email preview" className="prose-plain max-h-[32rem] overflow-auto px-5 py-4 font-sans text-sm leading-relaxed text-fg">
            {preview.text}
          </pre>
        </Card>
        <p className="mt-2 text-center text-xs text-muted">Live preview of the email {fname} will receive.</p>
      </div>
    </div>
  );
}
