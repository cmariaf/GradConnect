"use client";

import { Loader2, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/**
 * Shown while a search is loading: a thin bar sliding across the top of the screen and a small
 * "Searching…" pill in the middle. The pill fades in after a moment, so quick searches don't flash.
 * Rendered into <body> so the blurred top bar can't trap it.
 */
export function SearchingIndicator({ active, label = "Searching…" }: { active: boolean; label?: string }) {
  if (!active || typeof document === "undefined") return null;
  return createPortal(
    <div role="status" aria-live="polite">
      <div className="fixed inset-x-0 top-0 z-[70] h-[3px] overflow-hidden bg-accent/15">
        <div className="search-progress h-full w-1/3 rounded-full bg-accent" />
      </div>
      <div className="search-pill pointer-events-none fixed inset-x-0 top-1/2 z-[70] flex -translate-y-1/2 justify-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card/95 px-4 py-2 text-sm font-medium text-fg shadow-lg backdrop-blur">
          <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
          {label}
        </span>
      </div>
    </div>,
    document.body,
  );
}

/** Go to a URL inside a transition, so we know when the new results have arrived. */
export function useSearchNavigation() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return { pending, go: (href: string) => start(() => router.push(href)) };
}

/**
 * A search box with a Search button. Pressing Enter (or "Search" on a phone keyboard) or tapping
 * the button closes the keyboard and searches right away, with a loading indicator.
 */
export function SearchForm({
  action,
  placeholder,
  ariaLabel,
  defaultValue = "",
  size = "lg",
  className,
  keep,
}: {
  /** Other URL settings to keep when searching, e.g. active filters. */
  keep?: Record<string, string>;
  /** Page to search, e.g. "/highlights". The text is sent as ?q=… */
  action: string;
  placeholder: string;
  ariaLabel: string;
  defaultValue?: string;
  size?: "lg" | "sm";
  className?: string;
}) {
  const { pending, go } = useSearchNavigation();
  const input = useRef<HTMLInputElement>(null);
  const big = size === "lg";
  return (
    <form
      action={action}
      role="search"
      className={cn("flex gap-2", className)}
      onSubmit={(e) => {
        e.preventDefault();
        input.current?.blur(); // hides the phone keyboard
        const params = new URLSearchParams();
        const q = (input.current?.value ?? "").trim();
        if (q) params.set("q", q);
        for (const [k, v] of Object.entries(keep ?? {})) if (v) params.set(k, v);
        const s = params.toString();
        go(s ? `${action}?${s}` : action);
      }}
    >
      <div className="relative min-w-0 flex-1">
        <Search
          className={cn("pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted", big ? "left-3.5 size-5" : "left-3 size-4")}
          aria-hidden
        />
        <input
          ref={input}
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={defaultValue}
          aria-label={ariaLabel}
          placeholder={placeholder}
          maxLength={200}
          className={cn(
            "w-full border border-line bg-card text-fg shadow-xs placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15",
            big ? "h-12 rounded-2xl pl-11 pr-4 text-base" : "h-10 rounded-xl pl-9 pr-3 text-base sm:text-sm",
          )}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        aria-label="Search"
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-1.5 bg-brand font-medium text-brand-fg shadow-sm transition hover:opacity-90 disabled:opacity-70",
          big ? "h-12 rounded-2xl px-4 text-base sm:px-5" : "h-10 rounded-xl px-3 text-sm sm:px-4",
        )}
      >
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4 sm:hidden" aria-hidden />}
        <span className="hidden sm:inline">Search</span>
      </button>
      <SearchingIndicator active={pending} />
    </form>
  );
}

/** A suggestion chip ("Try: CRISPR") that shows the loading indicator while its results load. */
export function SearchChip({ href, children }: { href: string; children: ReactNode }) {
  const { pending, go } = useSearchNavigation();
  return (
    <>
      <a
        href={href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          go(href);
        }}
        className="rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-fg hover:border-brand hover:text-brand"
      >
        {children}
      </a>
      <SearchingIndicator active={pending} />
    </>
  );
}
