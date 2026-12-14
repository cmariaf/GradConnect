"use client";

import { Award, Bell, House, Inbox, LogOut, MessageCircle, MessagesSquare, Search, Settings, Shield, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";
import { FeedbackButton } from "./feedback-button";
import { Avatar } from "./ui";
import config from "../../gradconnect.config";

const LINKS = [
  { href: "/", label: "Home", short: "Home", icon: House, match: (p: string) => p === "/" || p.startsWith("/highlights") },
  { href: "/people", label: "Find people", short: "Search", icon: Search, match: (p: string) => p.startsWith("/people") },
  { href: "/board", label: "Ask the community", short: "Board", icon: MessagesSquare, match: (p: string) => p.startsWith("/board") },
  { href: "/messages", label: "Messages", short: "Messages", icon: MessageCircle, match: (p: string) => p.startsWith("/messages"), count: "messages" as const },
  { href: "/requests", label: "Requests", short: "Requests", icon: Inbox, match: (p: string) => p.startsWith("/requests"), count: "requests" as const },
];

export function AppNav({
  user,
  counts,
}: {
  user: { id: string; name: string; isAdmin: boolean; onboarded: boolean };
  counts: { requests: number; messages: number; notifications: number };
}) {
  const pathname = usePathname();
  // The bell count comes from the server on each page load and is refreshed every minute in between.
  const [polled, setPolled] = useState<{ path: string; n: number } | null>(null);
  const bellCount = polled?.path === pathname ? polled.n : counts.notifications;
  useEffect(() => {
    if (!user.onboarded) return;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/notifications/count", { cache: "no-store" });
        if (res.ok) {
          const { count } = (await res.json()) as { count: number };
          setPolled({ path: pathname, n: count });
        }
      } catch {
        // Offline or signed out: keep the last count.
      }
    };
    const id = window.setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [pathname, user.onboarded]);
  const [openAt, setOpenAt] = useState<string | null>(null);
  // The menu closes automatically on navigation because it's tied to the path it was opened on.
  const menuOpen = openAt === pathname;
  const setMenuOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setOpenAt((prev) => ((typeof v === "function" ? v(prev === pathname) : v) ? pathname : null));
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenAt(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <>
      <header data-tour="header" className="sticky top-0 z-30 border-b border-line bg-card/85 backdrop-blur supports-[backdrop-filter]:bg-card/70">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2 font-semibold tracking-tight text-fg sm:gap-2.5">
            <Logo />
            <span className="text-base min-[400px]:text-lg">{config.appName}</span>
            <span className="hidden shrink-0 rounded-md bg-subtle px-1.5 py-0.5 text-xs font-medium text-muted min-[360px]:inline">
              {config.institution.shortName}
            </span>
          </Link>

          {user.onboarded && (
            <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
              {LINKS.map((l) => {
                const active = l.match(pathname);
                const count = l.count ? counts[l.count] : 0;
                return (
                  <Link
                    key={l.href}
                    data-tour={l.href === "/board" ? "board" : l.href === "/people" ? "people" : undefined}
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-brand-soft text-brand" : "text-muted hover:bg-subtle hover:text-fg",
                    )}
                  >
                    <l.icon className="size-4" aria-hidden />
                    {l.label}
                    {count > 0 && <CountBadge n={count} />}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-1">
            <FeedbackButton />
            {user.onboarded && (
            <Link
              data-tour="bell"
              href="/notifications"
              aria-label={bellCount > 0 ? `Notifications (${bellCount} unread)` : "Notifications"}
              aria-current={pathname.startsWith("/notifications") ? "page" : undefined}
              className={cn(
                "relative flex size-10 items-center justify-center rounded-full transition-colors",
                pathname.startsWith("/notifications") ? "bg-brand-soft text-brand" : "text-muted hover:bg-subtle hover:text-fg",
              )}
            >
              <Bell className="size-5" aria-hidden />
              {bellCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5">
                  <CountBadge n={bellCount} />
                </span>
              )}
            </Link>
            )}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account menu"
              className="flex items-center gap-2 rounded-full p-0.5 transition hover:ring-4 hover:ring-subtle"
            >
              <Avatar name={user.name} size={36} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-card p-1.5 shadow-lg"
              >
                <div className="truncate px-3 py-2 text-sm font-medium text-fg">{user.name}</div>
                <div className="my-1 h-px bg-line" />
                {user.onboarded && (
                  <MenuLink href={`/people/${user.id}`} icon={<UserRound className="size-4" />}>
                    My profile
                  </MenuLink>
                )}
                {user.onboarded && (
                  <MenuLink href="/impact" icon={<Award className="size-4" />}>
                    My impact
                  </MenuLink>
                )}
                {user.onboarded && (
                  <MenuLink href="/settings" icon={<Settings className="size-4" />}>
                    Settings
                  </MenuLink>
                )}
                {user.isAdmin && (
                  <MenuLink href="/admin" icon={<Shield className="size-4" />}>
                    Admin
                  </MenuLink>
                )}
                <form action={signOutAction}>
                  <button
                    type="submit"
                    role="menuitem"
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-fg hover:bg-subtle"
                  >
                    <LogOut className="size-4" /> Sign out
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </header>

      {user.onboarded && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-5">
            {LINKS.map((l) => {
              const active = l.match(pathname);
              const count = l.count ? counts[l.count] : 0;
              return (
                <Link
                  key={l.href}
                  data-tour={l.href === "/board" ? "board" : l.href === "/people" ? "people" : undefined}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                    active ? "text-brand" : "text-muted",
                  )}
                >
                  <span className="relative">
                    <l.icon className="size-5" aria-hidden />
                    {count > 0 && (
                      <span className="absolute -right-2.5 -top-1.5">
                        <CountBadge n={count} />
                      </span>
                    )}
                  </span>
                  {l.short}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link href={href} role="menuitem" className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-fg hover:bg-subtle">
      {icon}
      {children}
    </Link>
  );
}

function CountBadge({ n }: { n: number }) {
  return (
    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold leading-5 text-white">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> new</span>
    </span>
  );
}

export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="9" fill="var(--brand-light)" />
      <circle cx="11" cy="12" r="3.6" fill="white" />
      <circle cx="21" cy="12" r="3.6" fill="var(--accent)" />
      <path d="M5.5 24.5c.8-3.6 3-5.6 5.5-5.6s4.7 2 5.5 5.6" stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M15.5 24.5c.8-3.6 3-5.6 5.5-5.6s4.7 2 5.5 5.6" stroke="var(--accent)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}
