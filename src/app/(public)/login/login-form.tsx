"use client";

import { ArrowLeft, Mail } from "lucide-react";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/client";
import { Alert, Field, Input } from "@/components/ui";
import { requestLoginAction, verifyCodeAction } from "@/lib/actions/auth";

export function LoginForm({
  next,
  domains,
  orcid,
  initialError,
  deleted,
}: {
  next: string;
  domains: string[];
  orcid: boolean;
  initialError?: string;
  deleted?: boolean;
}) {
  const [sendState, sendAction] = useActionState(requestLoginAction, undefined);
  const [codeState, codeAction] = useActionState(verifyCodeAction, undefined);
  const [restart, setRestart] = useState(0);
  const sentTo = sendState?.ok && sendState.email && restart === 0 ? sendState.email : null;

  if (sentTo) {
    return (
      <div>
        <div className="mb-5 inline-flex rounded-2xl bg-brand-soft p-3 text-brand">
          <Mail className="size-6" aria-hidden />
        </div>
        <h2 className="text-xl font-semibold">Check your email</h2>
        <p className="mt-1.5 text-sm text-muted">
          We sent a 6-digit code and a sign-in link to <strong className="text-fg">{sentTo}</strong>. It can take a
          minute or two to arrive. If you don&apos;t see it, check your Junk folder or Outlook&apos;s Quarantine
          (security hold) folder.
        </p>
        <form action={codeAction} className="mt-6 space-y-4">
          <input type="hidden" name="email" value={sentTo} />
          <input type="hidden" name="next" value={next} />
          <Field label="Sign-in code" htmlFor="code">
            <Input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9 ]{6,7}"
              maxLength={7}
              placeholder="123456"
              required
              autoFocus
              className="h-12 text-center font-mono text-2xl tracking-[0.4em]"
            />
          </Field>
          {codeState?.error && <Alert>{codeState.error}</Alert>}
          <SubmitButton className="w-full" size="lg" pendingText="Signing in…">
            Sign in
          </SubmitButton>
        </form>
        <button
          type="button"
          onClick={() => setRestart((n) => n + 1)}
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
        >
          <ArrowLeft className="size-4" /> Use a different email
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-semibold">Sign in or create your account</h2>
      <p className="mt-1.5 text-sm text-muted">No password needed — we&apos;ll email you a one-time code.</p>
      {deleted && (
        <Alert tone="green" className="mt-4">
          Your account was deleted. Thanks for being part of the community.
        </Alert>
      )}
      {initialError && <Alert className="mt-4">{initialError}</Alert>}
      <form
        action={(fd) => {
          setRestart(0);
          return sendAction(fd);
        }}
        className="mt-6 space-y-4"
      >
        <input type="hidden" name="next" value={next} />
        <Field label="Institutional email" htmlFor="email" hint={`Accepted: ${domains.map((d) => `@${d}`).join(", ")}`}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={`you@${domains[0] ?? "university.edu"}`}
            defaultValue={sendState?.email ?? ""}
            required
            autoFocus
          />
        </Field>
        {sendState?.error && <Alert>{sendState.error}</Alert>}
        <SubmitButton className="w-full" size="lg" pendingText="Sending…">
          Email me a sign-in code
        </SubmitButton>
      </form>
      {orcid && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
          </div>
          <a
            href={`/api/orcid/start?mode=login&next=${encodeURIComponent(next)}`}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-card text-sm font-medium hover:bg-subtle"
          >
            <OrcidIcon /> Sign in with ORCID
          </a>
          <p className="mt-2 text-center text-xs text-muted">Works after you&apos;ve linked ORCID in Settings.</p>
        </>
      )}
      <p className="mt-8 text-xs text-muted">
        By continuing you agree to the{" "}
        <a href="/guidelines" className="underline hover:text-fg">
          community guidelines
        </a>{" "}
        and{" "}
        <a href="/privacy" className="underline hover:text-fg">
          privacy notice
        </a>
        .
      </p>
    </div>
  );
}

export function OrcidIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 256 256" aria-hidden>
      <circle cx="128" cy="128" r="128" fill="#A6CE39" />
      <path fill="#fff" d="M86.3 186.2H70.9V79.1h15.4v107.1zM108.9 79.1h41.6c39.6 0 57 28.3 57 53.6 0 27.5-21.5 53.6-56.8 53.6h-41.8V79.1zm15.4 93.3h24.5c34.9 0 42.9-26.5 42.9-39.7C191.7 111.2 178 93 148 93h-23.7v79.4zM88.7 56.8c0 5.5-4.5 10.1-10.1 10.1s-10.1-4.6-10.1-10.1c0-5.6 4.5-10.1 10.1-10.1s10.1 4.6 10.1 10.1z" />
    </svg>
  );
}
