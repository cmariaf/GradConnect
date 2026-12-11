import config, { type Role, type RoleKey } from "../../gradconnect.config";

export { config };
export type { Role, RoleKey };

export function allowedDomains(): string[] {
  const fromEnv = process.env.ALLOWED_EMAIL_DOMAINS;
  const list = fromEnv ? fromEnv.split(",") : [...config.allowedEmailDomains];
  return list.map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter(Boolean);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isAllowedEmail(email: string, domains = allowedDomains()): boolean {
  const normalized = normalizeEmail(email);
  // Simple, strict shape check: one @, no spaces, something on both sides.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return false;
  const domain = normalized.split("@")[1];
  return domains.includes(domain);
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
}

export const ROLES: readonly Role[] = config.roles;

export function getRole(key: string): Role {
  return ROLES.find((r) => r.key === key) ?? ROLES[ROLES.length - 1];
}

/** Public base URL of the app, without trailing slash. */
export function appUrl(): string {
  const url =
    process.env.APP_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined) ??
    "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

export const isProduction = process.env.NODE_ENV === "production";
