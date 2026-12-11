import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, getCurrentUser, sanitizeNext } from "@/lib/auth";
import { appUrl } from "@/lib/config";
import { exchangeOrcidCode } from "@/lib/orcid";

function back(path: string) {
  return NextResponse.redirect(`${appUrl()}${path}`);
}

export async function GET(req: NextRequest) {
  const jar = await cookies();
  const raw = jar.get("gc_orcid")?.value;
  jar.delete({ name: "gc_orcid", path: "/api/orcid" });
  let saved: { state: string; mode: "login" | "link"; next: string } | null = null;
  try {
    saved = raw ? JSON.parse(raw) : null;
  } catch {
    saved = null;
  }
  const state = req.nextUrl.searchParams.get("state");
  const code = req.nextUrl.searchParams.get("code");
  const failPath = saved?.mode === "login" ? "/login?error=" : "/settings?orcid=";
  if (!saved || !state || state !== saved.state || !code) {
    return back(`${failPath}${encodeURIComponent(saved?.mode === "login" ? "ORCID sign-in was cancelled or expired." : "cancelled")}`);
  }

  const result = await exchangeOrcidCode(code).catch(() => null);
  if (!result) return back(`${failPath}${encodeURIComponent(saved.mode === "login" ? "Could not verify your ORCID. Please try again." : "failed")}`);

  if (saved.mode === "link") {
    const me = await getCurrentUser();
    if (!me) return back("/login");
    const taken = await db.query.users.findFirst({ where: and(eq(users.orcid, result.orcid), ne(users.id, me.id)) });
    if (taken) return back("/settings?orcid=taken");
    await db.update(users).set({ orcid: result.orcid }).where(eq(users.id, me.id));
    return back("/settings?orcid=linked");
  }

  const user = await db.query.users.findFirst({ where: eq(users.orcid, result.orcid) });
  if (!user || user.status !== "active") {
    return back(
      `/login?error=${encodeURIComponent("No account is linked to this ORCID yet. Sign in with your institutional email first, then link ORCID in Settings.")}`,
    );
  }
  await createSession(user.id);
  return back(user.onboarded ? sanitizeNext(saved.next) : "/onboarding");
}
