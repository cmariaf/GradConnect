"use client";

import { RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

const MY_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
const CHECK_EVERY_MS = 5 * 60 * 1000;

/** Shows "New update available" when a newer version of the site has been deployed since this page loaded. */
export function UpdateBanner() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!MY_VERSION) return;
    let last = 0;
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 30_000) return;
      last = Date.now();
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { version } = (await res.json()) as { version: string };
        if (version && version !== MY_VERSION) setAvailable(true);
      } catch {
        // Offline: try again later.
      }
    };
    void check();
    const id = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  if (!available) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-0 z-50 flex justify-center px-4"
      style={{ top: "calc(env(safe-area-inset-top) + 76px)" }}
    >
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-card py-2 pl-4 pr-2 text-sm shadow-lg">
        <Sparkles className="size-4 shrink-0 text-accent" aria-hidden />
        <span className="font-medium text-fg">New update available</span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 font-medium text-brand-fg hover:bg-brand-strong"
        >
          <RefreshCw className="size-3.5" aria-hidden /> Refresh
        </button>
      </div>
    </div>
  );
}
