"use client";

import { MessageSquareHeart, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { sendFeedbackAction } from "@/lib/actions/feedback";
import { cn } from "@/lib/utils";

/** "Feedback" button in the top bar: opens a small form that sends a note to the GradConnect team. */
export function FeedbackButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const send = () =>
    start(async () => {
      try {
        const res = await sendFeedbackAction(text, pathname);
        if ("error" in res && res.error) return void toast.error(res.error);
        toast.success("Thank you! Your feedback was sent. 💛");
        setText("");
        setOpen(false);
      } catch {
        toast.error("Couldn't send that. Please try again.");
      }
    });

  return (
    <>
      <button
        type="button"
        data-tour="feedback"
        onClick={() => setOpen(true)}
        aria-label="Send feedback"
        className={cn(
          "flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium transition-colors sm:px-3",
          open ? "bg-brand-soft text-brand" : "text-muted hover:bg-subtle hover:text-fg",
        )}
      >
        <MessageSquareHeart className="size-5" aria-hidden />
        <span className="hidden xl:inline">Feedback</span>
      </button>

      {/* Rendered at the page level: the top bar's blur effect would otherwise trap the pop-up inside it. */}
      {open &&
        createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onMouseDown={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedback-title"
            className="w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-2xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="feedback-title" className="text-lg font-semibold text-fg">
                  Send feedback
                </h2>
                <p className="mt-1 text-sm text-muted">Found a bug? Have an idea? Anything confusing? We read everything.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-fg">
                <X className="size-4" />
              </button>
            </div>
            <textarea
              ref={box}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={3000}
              rows={5}
              placeholder="e.g. The search didn't find “ImageJ”, or: it would be great if…"
              className="mt-4 w-full rounded-xl border border-line bg-card px-3 py-2.5 text-sm text-fg placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-muted">We&apos;ll see which page you were on, to help find bugs.</span>
              <button
                type="button"
                onClick={send}
                disabled={pending || text.trim().length < 3}
                className="shrink-0 rounded-xl bg-brand px-4 py-2 text-sm font-medium text-brand-fg hover:bg-brand-strong disabled:opacity-50"
              >
                {pending ? "Sending…" : "Send"}
              </button>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
