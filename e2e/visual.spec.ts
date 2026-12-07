import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
const demo = JSON.parse(
  readFileSync(
    new URL("../tests/fixtures/fictional-team.json", import.meta.url),
    "utf8",
  ),
);
const sizes = [
  ["desktop", 1920, 1080],
  ["laptop", 1366, 768],
  ["tablet", 768, 1024],
  ["phone", 360, 800],
  ["iphone", 390, 844],
] as const;
for (const theme of ["cpl", "legacy"])
  for (const [size, width, height] of sizes)
    test("visual " + theme + " " + size, async ({ page }) => {
      test.setTimeout(90000);
      const errors: string[] = [],
        badResources: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400) badResources.push(r.url() + " " + r.status());
      });
      page.on("dialog", (d) => d.accept());
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await page
        .locator('input[type=file][accept=".json,application/json"]')
        .setInputFiles({
          name: "fictional-team.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify({ ...demo, theme })),
        });
      await expect(page.getByText("Backup imported.")).toBeVisible();
      await expect(page.getByText("Updating projections…")).toHaveCount(0);
      const dir = "qa-captures/" + theme + "/" + size;
      mkdirSync(dir, { recursive: true });
      const timings: Record<string, number> = {};
      for (const name of [
        "Overview",
        "Roster",
        "Training",
        "Gear",
        "Team Builder",
        "Settings",
      ]) {
        const start = Date.now();
        await page.getByRole("button", { name, exact: true }).click();
        await expect(
          page.getByRole("heading", { name, exact: true }),
        ).toBeVisible();
        timings[name] = Date.now() - start;
        if (name === "Gear")
          await expect(
            page.getByRole("button", {
              name: "Apply to local plan",
              exact: true,
            }),
          ).toBeEnabled({ timeout: 20000 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        await page.screenshot({
          path: dir + "/" + name.toLowerCase().replaceAll(" ", "-") + ".png",
          fullPage: true,
        });
      }
      writeFileSync(dir + "/navigation.json", JSON.stringify(timings, null, 2));
      expect(errors).toEqual([]);
      expect(badResources).toEqual([]);
    });
