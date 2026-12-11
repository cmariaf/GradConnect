import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { loginTokens, sessions, users, type User } from "@/db/schema";
import { adminEmails, appUrl, config, isAllowedEmail, isProduction, normalizeEmail } from "./config";
import { footer, sendMail } from "./mailer";

export const SESSION_COOKIE = isProduction ? "__Host-gc_session" : "gc_session";
const SESSION_DAYS = 90;
const LOGIN_TOKEN_MINUTES = 15;
const MAX_CODE_ATTEMPTS = 5;

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

// ---------------------------------------------------------------------------
// Login: email link + 6-digit code
// ---------------------------------------------------------------------------

export type StartLoginResult = { ok: true } | { ok: false; error: string };

export async function startEmailLogin(rawEmail: string, next = "/"): Promise<StartLoginResult> {
  const email = normalizeEmail(rawEmail);
  if (!isAllowedEmail(email)) {
    return { ok: false, error: "Please use your institutional email address." };
  }

  const existing = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (existing?.status === "suspended") {
    return { ok: false, error: "This account has been suspended. Please contact the site administrators." };
  }

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(loginTokens)
    .where(and(eq(loginTokens.email, email), gt(loginTokens.createdAt, hourAgo)));
  if (count >= config.limits.loginEmailsPerHour) {
    return { ok: false, error: "Too many sign-in emails were requested. Please wait a while and try again." };
  }

  const token = randomBytes(32).toString("base64url");
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.insert(loginTokens).values({
    email,
    tokenHash: sha256(token),
    codeHash: sha256(`${email}:${code}`),
    expiresAt: new Date(Date.now() + LOGIN_TOKEN_MINUTES * 60 * 1000),
  });

  const safeNext = sanitizeNext(next);
  const link = `${appUrl()}/auth/verify?token=${encodeURIComponent(token)}${safeNext !== "/" ? `&next=${encodeURIComponent(safeNext)}` : ""}`;
  await sendMail({
    to: email,
    kind: "login",
    subject: `Your ${config.appName} sign-in code: ${code}`,
    text: `Hi,\n\nUse this code to sign in to ${config.appName}:\n\n    ${code}\n\nOr open this link and press "Sign in":\n${link}\n\nThe code and link expire in ${LOGIN_TOKEN_MINUTES} minutes. If you didn't request this, you can ignore this email.${footer()}`,
  });

  // Housekeeping: delete expired tokens and sessions occasionally.
  if (Math.random() < 0.05) {
    await db.delete(loginTokens).where(lt(loginTokens.expiresAt, new Date(Date.now() - 24 * 3600 * 1000)));
    await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  }
  return { ok: true };
}

/** Verifies a link token. Single use. Returns the email on success. */
export async function consumeLinkToken(token: string): Promise<string | null> {
  if (!token || token.length > 200) return null;
  const [row] = await db
    .update(loginTokens)
    .set({ usedAt: new Date() })
    .where(
      and(eq(loginTokens.tokenHash, sha256(token)), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, new Date())),
    )
    .returning({ email: loginTokens.email });
  return row?.email ?? null;
}

/** Verifies a 6-digit code against the newest unused token for the email. */
export async function consumeCode(rawEmail: string, rawCode: string): Promise<string | null> {
  const email = normalizeEmail(rawEmail);
  const code = rawCode.replace(/\D/g, "");
  if (code.length !== 6) return null;
  const row = await db.query.loginTokens.findFirst({
    where: and(eq(loginTokens.email, email), isNull(loginTokens.usedAt), gt(loginTokens.expiresAt, new Date())),
    orderBy: desc(loginTokens.createdAt),
  });
  if (!row || row.attempts >= MAX_CODE_ATTEMPTS) return null;
  if (!safeEqual(row.codeHash, sha256(`${email}:${code}`))) {
    await db
      .update(loginTokens)
      .set({ attempts: sql`${loginTokens.attempts} + 1` })
      .where(eq(loginTokens.id, row.id));
    return null;
  }
  const [used] = await db
    .update(loginTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(loginTokens.id, row.id), isNull(loginTokens.usedAt)))
    .returning({ email: loginTokens.email });
  return used?.email ?? null;
}

/** Finds or creates the user for a verified email and starts a session. */
export async function signInWithEmail(email: string): Promise<User> {
  const normalized = normalizeEmail(email);
  const isAdmin = adminEmails().includes(normalized);
  const [user] = await db
    .insert(users)
    .values({ email: normalized, isAdmin })
    .onConflictDoUpdate({
      target: users.email,
      set: isAdmin ? { isAdmin: true } : { email: normalized },
    })
    .returning();
  if (user.status !== "active") {
    throw new Error("This account is not active.");
  }
  await createSession(user.id);
  return user;
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.insert(sessions).values({ id: sha256(token), userId, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

/** Current signed-in user, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const id = sha256(token);
  const rows = await db
    .select({ user: users, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, id), gt(sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row || row.user.status !== "active") return null;

  // Rolling sessions: extend when less than half the lifetime remains.
  const remaining = row.expiresAt.getTime() - Date.now();
  if (remaining < (SESSION_DAYS / 2) * 24 * 3600 * 1000) {
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000) })
      .where(eq(sessions.id, id));
  }
  return row.user;
});

/** For pages: requires a signed-in, onboarded user, otherwise redirects. */
export async function requireUser(opts: { allowIncompleteProfile?: boolean } = {}): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/welcome");
  if (!user.onboarded && !opts.allowIncompleteProfile) redirect("/onboarding");
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/");
  return user;
}

/** For server actions: returns the user or throws (no redirect side effects). */
export async function actionUser(opts: { allowIncompleteProfile?: boolean } = {}): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Please sign in again.");
  if (!user.onboarded && !opts.allowIncompleteProfile) throw new AuthError("Please finish your profile first.");
  return user;
}

export class AuthError extends Error {}

/** Only allow same-site relative redirects. */
export function sanitizeNext(next: string | null | undefined): string {
  if (!next || typeof next !== "string") return "/";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next.slice(0, 300);
}
