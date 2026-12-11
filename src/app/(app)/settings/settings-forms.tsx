"use client";

import { useActionState, useState } from "react";
import { SubmitButton, Switch, useActionToast } from "@/components/client";
import { Alert, Input } from "@/components/ui";
import { deleteAccountAction, saveSettingsAction } from "@/lib/actions/profile";

export function NotificationSettings({ emailNotifications, showEmail }: { emailNotifications: boolean; showEmail: boolean }) {
  const [state, action] = useActionState(saveSettingsAction, undefined);
  useActionToast(state);
  const [n, setN] = useState(emailNotifications);
  const [s, setS] = useState(showEmail);
  return (
    <form action={action} className="space-y-4">
      <Switch
        name="emailNotifications"
        checked={n}
        onChange={setN}
        label="Email me about messages, replies and request updates"
        description="Meeting requests addressed to you are always emailed."
      />
      <Switch name="showEmail" checked={s} onChange={setS} label="Show my email address on my profile" />
      <div className="flex justify-end">
        <SubmitButton size="sm" pendingText="Saving…">
          Save
        </SubmitButton>
      </div>
    </form>
  );
}

export function DeleteAccount() {
  const [state, action] = useActionState(deleteAccountAction, undefined);
  const [confirm, setConfirm] = useState("");
  return (
    <form action={action} className="mt-4 space-y-3">
      <label htmlFor="confirm" className="block text-sm">
        Type <strong>delete</strong> to confirm
      </label>
      <div className="flex gap-2">
        <Input id="confirm" name="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="max-w-48" autoComplete="off" />
        <SubmitButton variant="danger" disabled={confirm.trim().toLowerCase() !== "delete"} pendingText="Deleting…">
          Delete my account
        </SubmitButton>
      </div>
      {state?.error && <Alert>{state.error}</Alert>}
    </form>
  );
}
