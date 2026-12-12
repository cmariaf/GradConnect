"use client";

import { RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const THRESHOLD = 70; // px of (dampened) pull needed to refresh
const MAX_PULL = 110;

/** True if the touch started inside something that scrolls on its own and isn't at its top (e.g. a chat thread). */
function insideScrolledArea(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  while (el && el !== document.body) {
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight && el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

/**
 * Pull down at the top of the page to reload it, with a spinning circle.
 * Only active when GradConnect is opened from the home screen: Safari and Chrome tabs already
 * have their own pull-to-refresh, and two at once would fight.
 */
export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ y: number; x: number } | null>(null);
  const pullRef = useRef(0);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!standalone) return;

    const atTop = () => (document.scrollingElement?.scrollTop ?? window.scrollY) <= 0;
    const set = (v: number) => {
      pullRef.current = v;
      setPull(v);
    };

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || !atTop() || insideScrolledArea(e.target)) {
        start.current = null;
        return;
      }
      start.current = { y: e.touches[0].clientY, x: e.touches[0].clientX };
      setDragging(true);
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = Math.abs(e.touches[0].clientX - start.current.x);
      if (dy <= 0 || dx > dy || !atTop()) {
        if (pullRef.current) set(0);
        return;
      }
      e.preventDefault(); // stop the page bouncing while we show the circle
      set(Math.min(MAX_PULL, dy * 0.5));
    };
    const onEnd = () => {
      if (!start.current) return;
      start.current = null;
      setDragging(false);
      if (pullRef.current >= THRESHOLD) {
        setRefreshing(true);
        set(THRESHOLD);
        window.location.reload();
      } else {
        set(0);
      }
    };

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  if (pull === 0 && !refreshing) return null;
  const progress = Math.min(1, pull / THRESHOLD);
  return (
    <div
      aria-hidden={!refreshing}
      role={refreshing ? "status" : undefined}
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center"
      style={{
        top: "calc(env(safe-area-inset-top) + 64px)",
        transform: `translateY(${pull - 24}px)`,
        transition: dragging ? "none" : "transform 200ms ease",
      }}
    >
      <span
        className="flex size-10 items-center justify-center rounded-full border border-line bg-card text-brand shadow-lg"
        style={{ opacity: refreshing ? 1 : 0.4 + progress * 0.6 }}
      >
        <RefreshCw
          className={refreshing ? "size-5 animate-spin" : "size-5"}
          style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
        />
        {refreshing && <span className="sr-only">Refreshing…</span>}
      </span>
    </div>
  );
}
