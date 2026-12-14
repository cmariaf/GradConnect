"use client";

import { Plus, X } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SubmitButton, useActionToast } from "@/components/client";
import { Alert, Button, Field, Input } from "@/components/ui";
import { sharePaperAction } from "@/lib/actions/highlights";

/** "Share a paper": paste a DOI or link, we fill in the rest. */
export function SharePaperButton() {
  const [open, setOpen] = useState(false);
  // A fresh form state each time the dialog opens.
  const [session, setSession] = useState(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        data-tour="share-paper"
        onClick={() => {
          setSession((s) => s + 1);
          setOpen(true);
        }}
      >
        <Plus className="size-4" aria-hidden /> Share a paper
      </Button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onMouseDown={() => setOpen(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="share-title"
              className="w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-2xl"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <ShareForm key={session} onDone={() => setOpen(false)} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function ShareForm({ onDone }: { onDone: () => void }) {
  const [state, action] = useActionState(sharePaperAction, undefined);
  useActionToast(state);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="share-title" className="text-lg font-semibold text-fg">
            Share a paper
          </h2>
          <p className="mt-1 text-sm text-muted">
            Published something, or saw a great paper from a GSBS student? Paste the link and we&apos;ll fill in the details.
          </p>
        </div>
        <button type="button" onClick={onDone} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-fg">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-4 space-y-4">
        <Field label="DOI or link" htmlFor="link" hint="A DOI (10.xxxx/…), or a link from PubMed, bioRxiv, doi.org or the journal.">
          <Input id="link" name="link" required maxLength={500} placeholder="https://doi.org/10.1038/…" autoFocus />
        </Field>
        <Field label="In one sentence, why it matters" htmlFor="summary" optional>
          <Input id="summary" name="summary" maxLength={220} placeholder="e.g. We found a new way T cells get exhausted in tumors." />
        </Field>
        {state?.error && <Alert>{state.error}</Alert>}
        <div className="flex justify-end">
          <SubmitButton pendingText="Looking it up…">Share</SubmitButton>
        </div>
      </div>
    </form>
  );
}
