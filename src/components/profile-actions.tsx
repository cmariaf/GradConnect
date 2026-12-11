"use client";

import { Ban, Flag, MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { blockUserAction, reportAction } from "@/lib/actions/community";
import { setAvailabilityAction } from "@/lib/actions/profile";
import { SubmitButton, Switch } from "./client";
import { Alert, Button, Textarea } from "./ui";

export function AvailabilityToggles({ mentoring, collaboration }: { mentoring: boolean; collaboration: boolean }) {
  return (
    <div className="space-y-4">
      <AvailabilitySwitch kind="mentoring" initial={mentoring} label="Open to mentoring" />
      <AvailabilitySwitch kind="collaboration" initial={collaboration} label="Open to collaborations" />
    </div>
  );
}

function AvailabilitySwitch({ kind, initial, label }: { kind: "mentoring" | "collaboration"; initial: boolean; label: string }) {
  const [value, setValue] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Switch
      checked={value}
      disabled={pending}
      label={label}
      onChange={(v) => {
        setValue(v);
        start(async () => {
          try {
            await setAvailabilityAction(kind, v);
            toast.success(v ? `You're now open to ${kind}.` : `${kind === "mentoring" ? "Mentoring" : "Collaboration"} requests paused.`);
            router.refresh();
          } catch {
            setValue(!v);
            toast.error("Couldn't update availability. Please try again.");
          }
        });
      }}
    />
  );
}

export function ProfileMenu({ userId, name, blocked }: { userId: string; name: string; blocked: boolean }) {
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <Button variant="ghost" size="sm" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <MoreHorizontal className="size-5" />
      </Button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-52 rounded-xl border border-line bg-card p-1 shadow-lg">
          <button
            role="menuitem"
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-subtle"
            onClick={() => {
              setOpen(false);
              setReporting(true);
            }}
          >
            <Flag className="size-4" /> Report profile
          </button>
          <button
            role="menuitem"
            type="button"
            disabled={pending}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-subtle"
            onClick={() => {
              const msg = blocked
                ? `Unblock ${name}?`
                : `Block ${name}? They won't be able to message you or send you requests, and you won't see each other in search.`;
              if (!window.confirm(msg)) return;
              start(async () => {
                await blockUserAction(userId, !blocked);
                setOpen(false);
                toast.success(blocked ? "Unblocked." : "Blocked.");
                router.refresh();
              });
            }}
          >
            <Ban className="size-4" /> {blocked ? "Unblock" : "Block"}
          </button>
        </div>
      )}
      {reporting && <ReportDialog targetType="user" targetId={userId} onClose={() => setReporting(false)} />}
    </div>
  );
}

export function ReportDialog({
  targetType,
  targetId,
  onClose,
}: {
  targetType: "user" | "post" | "reply" | "message";
  targetId: string;
  onClose: () => void;
}) {
  const [state, action] = useActionState(reportAction, undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Report sent.");
      onClose();
    }
  }, [state, onClose]);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-line bg-card p-0 text-fg shadow-xl backdrop:bg-black/40"
    >
      <form action={action} className="space-y-4 p-6">
        <h2 className="text-lg font-semibold">Report {targetType === "user" ? "this profile" : `this ${targetType}`}</h2>
        <p className="text-sm text-muted">
          Reports go to the site administrators only. The person won&apos;t know who reported them.
        </p>
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <Textarea name="reason" required minLength={5} maxLength={500} placeholder="What's wrong?" aria-label="Reason" autoFocus />
        {state?.error && <Alert>{state.error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <SubmitButton variant="danger" pendingText="Sending…">
            Send report
          </SubmitButton>
        </div>
      </form>
    </dialog>
  );
}
