"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { markUpdateSeenAction } from "@/lib/actions/whats-new";
import type { Tour } from "@/lib/whats-new";

type Rect = { top: number; left: number; width: number; height: number };

const PAD = 6; // space around the highlighted element
const CARD_W = 340;
const ARROW_GAP = 46; // room for the bouncing arrow between target and card

/** The first element with data-tour=name that is actually visible (desktop and mobile menus differ). */
function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
  }
  return null;
}

/** A short guided tour of what changed in the latest update, shown once per member. */
export function WhatsNewTour({ release }: { release: Tour }) {
  // Tours start on the home page, where everything they point at is on screen.
  const onHome = usePathname() === "/";
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [ready, setReady] = useState(false);
  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const nextRef = useRef<HTMLButtonElement>(null);
  const current = release.steps[step];
  const last = step === release.steps.length - 1;

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = current.target ? findTarget(current.target) : null;
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [current.target]);

  useLayoutEffect(() => {
    if (!open || !onHome) return;
    const el = current.target ? findTarget(current.target) : null;
    if (el) {
      const r = el.getBoundingClientRect();
      // Bring it on screen, below the sticky top bar.
      if (r.top < 72 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: "center" });
    }
    const raf = requestAnimationFrame(() => {
      measure();
      setReady(true);
    });
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, onHome, current.target, measure]);

  useEffect(() => {
    if (ready) nextRef.current?.focus();
  }, [ready, step]);

  const finish = useCallback(() => {
    setOpen(false);
    void markUpdateSeenAction(release.id).catch(() => {});
  }, [release.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight" && !last) setStep((s) => s + 1);
      if (e.key === "ArrowLeft" && step > 0) setStep((s) => s - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, finish, last, step]);

  if (!open || !ready || !onHome) return null;

  // Where the card goes: below the target if there's room, otherwise above. Centered with no target.
  const cardW = Math.min(CARD_W, viewport.w - 32);
  let cardStyle: React.CSSProperties;
  let arrow: { x: number; y: number; up: boolean } | null = null;
  if (rect) {
    const centerX = rect.left + rect.width / 2;
    const left = Math.max(16, Math.min(viewport.w - cardW - 16, centerX - cardW / 2));
    const CARD_H = 230; // roughly, enough for the longest step on a phone
    const fitsBelow = rect.top + rect.height + ARROW_GAP + CARD_H <= viewport.h;
    const fitsAbove = rect.top - ARROW_GAP - CARD_H >= 0;
    if (fitsBelow) {
      cardStyle = { top: rect.top + rect.height + ARROW_GAP, left, width: cardW };
      arrow = { x: centerX, y: rect.top + rect.height + 6, up: true };
    } else if (fitsAbove) {
      cardStyle = { bottom: viewport.h - rect.top + ARROW_GAP, left, width: cardW };
      arrow = { x: centerX, y: rect.top - ARROW_GAP + 4, up: false };
    } else {
      // Too tall to fit either way: dock the card at the bottom of the screen.
      cardStyle = { bottom: 16, left, width: cardW };
    }
  } else {
    cardStyle = { top: "50%", left: "50%", width: cardW, transform: "translate(-50%, -50%)" };
  }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Dimmed page with a "spotlight" hole around the target. Clicking the dim area does nothing. */}
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-accent transition-all duration-300"
          style={{ ...rect, boxShadow: "0 0 0 9999px rgba(8, 18, 38, 0.62)" }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(8,18,38,0.62)]" />
      )}

      {arrow && (
        <div aria-hidden className="absolute -translate-x-1/2 animate-bounce text-accent" style={{ left: arrow.x, top: arrow.y }}>
          {arrow.up ? <ArrowUp className="size-9 drop-shadow" strokeWidth={2.6} /> : <ArrowDown className="size-9 drop-shadow" strokeWidth={2.6} />}
        </div>
      )}

      <div className="absolute rounded-2xl border border-line bg-card p-5 shadow-2xl" style={cardStyle}>
        <button
          type="button"
          onClick={finish}
          aria-label="Close tour"
          className="absolute right-3 top-3 rounded-lg p-1 text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="size-4" />
        </button>
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">
          {step === 0 ? release.label : `${step} of ${release.steps.length - 1}`}
        </div>
        <h2 id="tour-title" className="mt-1.5 pr-6 text-lg font-semibold text-fg">
          {current.title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{current.body}</p>
        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex gap-1.5" aria-hidden>
            {release.steps.map((_, i) => (
              <span key={i} className={i === step ? "h-1.5 w-4 rounded-full bg-brand" : "size-1.5 rounded-full bg-line"} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 ? (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-subtle hover:text-fg">
                Back
              </button>
            ) : (
              <button type="button" onClick={finish} className="rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-subtle hover:text-fg">
                Skip
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (last ? finish() : setStep(step + 1))}
              className="rounded-xl bg-brand px-4 py-2 text-sm font-medium text-brand-fg hover:bg-brand-strong"
            >
              {step === 0 ? "Show me" : last ? "Got it" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
