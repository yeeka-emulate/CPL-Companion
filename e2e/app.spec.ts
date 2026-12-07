import { test, expect } from "@playwright/test";
const skills = {
    aim: 95,
    hand: 95,
    quick: 95,
    det: 95,
    awa: 95,
    tp: 95,
    gms: 95,
    mov: 95,
  },
  limits = Object.fromEntries(Object.keys(skills).map((k) => [k, 100]));
const p = {
  id: "p",
  name: "Test player",
  age: 26,
  day: 15,
  skills,
  limits,
  games: 600,
  professionalPoints: 600,
  xp: 20,
  ls: 10,
  specials: ["prodigy"],
  heartFixed: null,
};
test("import V1, navigate modules, persist and export", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page
    .locator('input[type=file][accept=".json,application/json"]')
    .setInputFiles({
      name: "v1.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          teamName: "Test team",
          players: [p],
          dataSeason: 17,
          dataDay: 29,
          candidatePool: [],
          analysisBlocks: [],
        }),
      ),
    });
  await expect(page.getByText("Backup imported.")).toBeVisible();
  await page.getByRole("button", { name: "Roster", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Test player", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Training", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Daily training" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Gear", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Gear optimizer" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Team Builder", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Candidate pool" }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(
    page.getByText("Test team", { exact: false }).first(),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export backup" }).click();
  expect((await download).suggestedFilename()).toBe("CPL-Companion-v2.json");
  expect(errors).toEqual([]);
});
test("mobile layout and add player", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Roster", exact: true }).click();
  await page.getByRole("button", { name: "+ Player", exact: true }).click();
  await expect(page.getByRole("heading", { name: "New player" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("switch theme, retain it on reload and remove synthetic role control", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "☀ CSM Legacy" }).click();
  await expect(page.locator(".theme-legacy")).toBeVisible();
  await page.getByRole("button", { name: "Roster", exact: true }).click();
  await page.getByRole("button", { name: "+ Player", exact: true }).click();
  await expect(page.getByRole("heading", { name: "New player" })).toBeVisible();
  await expect(page.getByLabel("Role", { exact: true })).toHaveCount(0);
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator(".theme-legacy")).toBeVisible();
});
