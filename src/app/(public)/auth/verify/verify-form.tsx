"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/client";
import { Alert } from "@/components/ui";
import { verifyLinkAction } from "@/lib/actions/auth";

export function VerifyForm({ token, next }: { token: string; next: string }) {
  const [state, action] = useActionState(verifyLinkAction, undefined);
  if (!token) {
    return (
      <div className="mt-6 space-y-4">
        <Alert>This link is incomplete. Please use the code from the email, or request a new one.</Alert>
        <Link href="/login" className="text-sm font-medium text-brand hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="next" value={next} />
      {state?.error && <Alert className="text-left">{state.error}</Alert>}
      <SubmitButton size="lg" className="w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
      {state?.error && (
        <Link href="/login" className="block text-sm font-medium text-brand hover:underline">
          Request a new code
        </Link>
      )}
    </form>
  );
}
