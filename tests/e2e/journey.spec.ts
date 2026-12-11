import { expect, test } from "@playwright/test";
import { lastMail, onboard, query, signIn } from "./helpers";

const HELPER = "helper.e2e@uth.tmc.edu";
const LEARNER = "learner.e2e@mdanderson.org";

test.describe.serial("full journey", () => {
  test("helper signs up and lists skills", async ({ page }) => {
    await signIn(page, HELPER);
    await onboard(page, {
      name: "Taylor Helper",
      role: "Postdoctoral fellow",
      lab: "Garcia",
      skills: ["IHC", "Confocal microscopy", "Zebrafish husbandry"],
    });
    // "IHC" resolves to the curated skill via its alias; the custom skill is created.
    const skills = await query<{ name: string }>(
      `SELECT s.name FROM user_skills us JOIN skills s ON s.id = us.skill_id JOIN users u ON u.id = us.user_id WHERE u.email = $1 ORDER BY s.name`,
      [HELPER],
    );
    expect(skills.map((s) => s.name)).toEqual(["Confocal microscopy", "Immunohistochemistry", "Zebrafish husbandry"]);
  });

  test("learner signs up, searches and sends a request", async ({ page }) => {
    await signIn(page, LEARNER);
    await onboard(page, { name: "Robin Learner", role: "PhD student", year: "2", program: "Immunology", lab: "Nguyen" });

    await page.getByRole("searchbox", { name: "Search people" }).fill("immunohistochemistry");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByRole("link", { name: /Taylor Helper/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Mei Tanaka/ })).toBeVisible();

    // Alias search finds the same people.
    await page.goto("/?q=IHC");
    await expect(page.getByRole("link", { name: /Taylor Helper/ })).toBeVisible();

    await page.getByRole("link", { name: /Taylor Helper/ }).click();
    await expect(page.getByRole("heading", { name: "Taylor Helper" })).toBeVisible();
    await page.getByRole("link", { name: "Request mentoring" }).click();

    await page.getByLabel("What would you like to learn?").selectOption("Immunohistochemistry");
    await page.getByLabel("Your project in a sentence or two").fill("mapping macrophage subsets in pancreatic tumors");
    const preview = page.getByLabel("Email preview");
    await expect(preview).toContainText("Hello Taylor,");
    await expect(preview).toContainText("I am a 2nd year Immunology PhD student in the Nguyen lab.");
    await expect(preview).toContainText("I am working on mapping macrophage subsets in pancreatic tumors");
    await page.getByRole("button", { name: /Send request to Taylor/ }).click();
    await expect(page.getByRole("heading", { name: "Request sent!" })).toBeVisible();

    const mail = await lastMail(HELPER, "request");
    expect(mail.cc).toBe(LEARNER);
    expect(mail.reply_to).toBe(LEARNER);
    expect(mail.text).toContain("My name is Robin Learner.");

    // Duplicate pending requests are prevented.
    await page.goto("/");
    const [helper] = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [HELPER]);
    await page.goto(`/people/${helper.id}/request?kind=mentoring`);
    await page.getByLabel("Your project in a sentence or two").fill("another project description");
    await page.getByRole("button", { name: /Send request to Taylor/ }).click();
    await expect(page.getByText(/already have a pending request/)).toBeVisible();
  });

  test("helper accepts, learner confirms, impact is recorded", async ({ page }) => {
    await signIn(page, HELPER);
    await expect(page.getByRole("link", { name: /Requests.*1 new/ }).first()).toBeVisible();
    await page.goto("/requests");
    await page.getByRole("button", { name: "Accept" }).click();
    await page.getByLabel("Optional note").fill("Happy to help! Tuesday at 2pm?");
    await page.getByRole("button", { name: "Send acceptance" }).click();
    await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
    expect((await lastMail(LEARNER, "request-accepted")).text).toContain("Tuesday at 2pm?");

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: /We met/ }).click();
    await expect(page.getByText(/Waiting for Robin to confirm/)).toBeVisible();

    // Not counted until the learner confirms.
    await page.goto("/impact");
    await expect(page.getByText("Your impact will show up here")).toBeVisible();

    await signIn(page, LEARNER);
    await page.goto("/requests?tab=sent");
    await page.getByRole("button", { name: "Yes, we met" }).click();
    await expect(page.getByText("Completed", { exact: true })).toBeVisible();

    await signIn(page, HELPER);
    await page.goto("/impact");
    await expect(page.getByText("person mentored")).toBeVisible();
    await expect(page.getByText(/mentored 1 trainee \(1 PhD student\) across 1 session in Immunohistochemistry/)).toBeVisible();
    const csv = await page.request.get("/api/impact/export");
    expect(await csv.text()).toContain('"mentoring","Immunohistochemistry","Robin Learner","PhD student"');
  });

  test("community board: ask, answer, accept", async ({ page }) => {
    await signIn(page, LEARNER);
    await page.goto("/board/new");
    await page.getByLabel("Your question").fill("Anyone know a good zebrafish anesthesia protocol?");
    await page.getByLabel("Details").fill("Looking for tricaine dosing for adult fish imaging.");
    await page.getByLabel("Tags").fill("Zebrafish, Imaging");
    await page.getByRole("button", { name: "Post question" }).click();
    await expect(page.getByRole("heading", { name: /zebrafish anesthesia/ })).toBeVisible();
    const url = page.url();

    await signIn(page, HELPER);
    await page.goto(url);
    await page.getByLabel("Your answer").fill("We use 168 mg/L tricaine — happy to show you.");
    await page.getByRole("button", { name: "Post reply" }).click();
    await expect(page.getByText("We use 168 mg/L tricaine")).toBeVisible();
    expect((await lastMail(LEARNER, "board-reply")).subject).toContain("replied");

    await signIn(page, LEARNER);
    await page.goto(url);
    await page.getByRole("button", { name: "Accept answer" }).click();
    await expect(page.getByText("Accepted answer", { exact: true })).toBeVisible();
    await page.goto("/board?filter=solved");
    await expect(page.getByText(/zebrafish anesthesia/)).toBeVisible();
  });

  test("direct messages arrive live", async ({ page, browser }) => {
    await signIn(page, HELPER);
    const [learner] = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [LEARNER]);
    await page.goto(`/people/${learner.id}`);
    await page.getByRole("button", { name: "Send a message" }).click();
    await page.waitForURL(/\/messages\/[0-9a-f-]+/);
    const convoUrl = page.url();

    const other = await browser.newContext();
    const learnerPage = await other.newPage();
    await signIn(learnerPage, LEARNER);
    await learnerPage.goto(convoUrl);

    await page.getByRole("textbox", { name: "Message" }).fill("Hi Robin! Bring your slides on Tuesday.");
    await page.getByRole("textbox", { name: "Message" }).press("Enter");
    await expect(page.getByText("Bring your slides on Tuesday.")).toBeVisible();
    // Polling delivers it to the other side without a reload.
    await expect(learnerPage.getByText("Bring your slides on Tuesday.")).toBeVisible({ timeout: 10_000 });
    await other.close();
  });

  test("availability off hides the request buttons and search result", async ({ page }) => {
    await signIn(page, HELPER);
    const [helper] = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [HELPER]);
    await page.goto(`/people/${helper.id}`);
    await page.getByRole("switch", { name: "Open to mentoring" }).click({ force: true });
    await page.getByRole("switch", { name: "Open to collaborations" }).click({ force: true });
    await expect.poll(async () => (await query<{ m: boolean; c: boolean }>(`SELECT available_mentoring m, available_collaboration c FROM users WHERE id = $1`, [helper.id]))[0]).toEqual({ m: false, c: false });

    await signIn(page, LEARNER);
    await page.goto("/?q=Zebrafish husbandry");
    await expect(page.getByText("No one found yet")).toBeVisible();
    await page.goto(`/people/${helper.id}`);
    await expect(page.getByText("Request mentoring")).toHaveAttribute("aria-disabled", "true");
  });
});
