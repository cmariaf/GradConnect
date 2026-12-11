import { expect, type Page } from "@playwright/test";
import { Client } from "pg";
import { E2E_DATABASE_URL } from "../../playwright.config";

export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/** Latest email in the captured outbox for an address. */
export async function lastMail(to: string, kind?: string) {
  const rows = await query<{ subject: string; text: string; cc: string; reply_to: string; kind: string }>(
    `SELECT subject, text, cc, reply_to, kind FROM outbox WHERE "to" = $1 ${kind ? "AND kind = $2" : ""} ORDER BY created_at DESC LIMIT 1`,
    kind ? [to, kind] : [to],
  );
  return rows[0];
}

export async function signIn(page: Page, email: string) {
  // Tests sign in far more often than people do; reset the per-hour email limit.
  await query(`DELETE FROM login_tokens WHERE email = $1`, [email]);
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Institutional email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
  const mail = await lastMail(email, "login");
  const code = /\b(\d{6})\b/.exec(mail.text)![1];
  await page.getByLabel("Sign-in code").fill(code);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

export async function onboard(
  page: Page,
  p: { name: string; role?: string; year?: string; program?: string; lab?: string; skills?: string[] },
) {
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Full name").fill(p.name);
  if (p.role) await page.getByLabel("Position").selectOption({ label: p.role });
  if (p.year) await page.getByLabel("Year in program").selectOption(p.year);
  if (p.program) await page.getByLabel("Graduate program").selectOption({ label: p.program });
  if (p.lab) await page.getByLabel("Lab (optional)").fill(p.lab);
  for (const s of p.skills ?? []) {
    const box = page.getByRole("combobox", { name: "Add a skill" });
    await box.fill(s);
    await box.press("Enter");
  }
  await page.getByRole("button", { name: "Create my profile" }).click();
  await page.waitForURL(/\/\?welcome=1/);
  await expect(page.getByText("Your profile is live!")).toBeVisible();
}
