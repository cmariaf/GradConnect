import { expect, test } from "@playwright/test";
import { query, signIn } from "./helpers";

test("signed-out visitors are sent to the welcome page", async ({ page }) => {
  await page.goto("/requests");
  await expect(page).toHaveURL(/\/welcome/);
  await expect(page.getByRole("heading", { name: "Find the people who know how." })).toBeVisible();
});

test("non-institutional emails are rejected", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Institutional email").fill("someone@gmail.com");
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText("Please use your institutional email address.")).toBeVisible();
});

test("a wrong code is rejected", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Institutional email").fill(`wrongcode.${test.info().project.name}@uth.tmc.edu`);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await page.getByLabel("Sign-in code").fill("000000");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("That code is incorrect or has expired.")).toBeVisible();
});

test("email links survive security scanners (GET does not sign in or consume)", async ({ page, request }) => {
  const email = `linkscan.${test.info().project.name}@uth.tmc.edu`;
  await page.goto("/login");
  await page.getByLabel("Institutional email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
  const [mail] = await query<{ text: string }>(`SELECT text FROM outbox WHERE "to" = $1 ORDER BY created_at DESC LIMIT 1`, [email]);
  const link = /https?:\/\/\S+\/auth\/verify\?\S+/.exec(mail.text)![0];
  const path = link.replace(/^https?:\/\/[^/]+/, "");

  // Simulate a scanner opening the link twice.
  expect((await request.get(path)).status()).toBe(200);
  expect((await request.get(path)).status()).toBe(200);

  await page.context().clearCookies();
  await page.goto(path);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/onboarding/);

  // The link is single-use.
  await page.context().clearCookies();
  await page.goto(path);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/invalid, expired, or was already used/)).toBeVisible();
});

test("non-admins cannot open the admin page; admins can", async ({ page }) => {
  await signIn(page, `member.${test.info().project.name}@uth.tmc.edu`);
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);

  await signIn(page, "admin.e2e@uth.tmc.edu");
  if (page.url().includes("/onboarding")) {
    await page.getByLabel("Full name").fill("Site Admin");
    await page.getByRole("button", { name: "Create my profile" }).click();
    await page.waitForURL(/welcome=1/);
  }
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admin" })).toBeVisible();
});

test("demo profiles are browsable and pages render without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page, `browser.${test.info().project.name}@uth.tmc.edu`);
  if (page.url().includes("/onboarding")) {
    await page.getByLabel("Full name").fill("Casey Browser");
    await page.getByRole("button", { name: "Create my profile" }).click();
    await page.waitForURL(/welcome=1/);
  }
  await page.goto("/?q=single-cell");
  await expect(page.getByRole("link", { name: /Priya Natarajan/ })).toBeVisible();
  for (const path of ["/board", "/messages", "/requests", "/impact", "/settings", "/profile/edit", "/guidelines", "/privacy"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
  }
  expect(errors).toEqual([]);
});

test("sign-in emails are rate limited", async ({ page }) => {
  const email = `ratelimit.${test.info().project.name}@uth.tmc.edu`;
  for (let i = 0; i < 5; i++) {
    await page.goto("/login");
    await page.getByLabel("Institutional email").fill(email);
    await page.getByRole("button", { name: "Email me a sign-in code" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
  }
  await page.goto("/login");
  await page.getByLabel("Institutional email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(page.getByText(/Too many sign-in emails/)).toBeVisible();
});

test("no page scrolls sideways (mobile layout)", async ({ page }) => {
  await signIn(page, `layout.${test.info().project.name}@uth.tmc.edu`);
  if (page.url().includes("/onboarding")) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, "/onboarding").toBeLessThanOrEqual(0);
    await page.getByLabel("Full name").fill("Lee Layout");
    await page.getByRole("button", { name: "Create my profile" }).click();
    await page.waitForURL(/welcome=1/);
  }
  const [alex] = await query<{ id: string }>(`SELECT id FROM users WHERE name = 'Alex Rivera'`);
  for (const path of ["/", "/people", "/people?q=flow", "/highlights", `/people/${alex.id}`, `/people/${alex.id}/request`, "/board", "/board/new", "/requests", "/messages", "/impact", "/settings", "/profile/edit"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
