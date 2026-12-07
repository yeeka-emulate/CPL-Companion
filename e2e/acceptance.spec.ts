import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const demo = JSON.parse(
  readFileSync(
    new URL("../tests/fixtures/fictional-team.json", import.meta.url),
    "utf8",
  ),
);
async function settings(page: Page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
}
async function upload(page: Page, data: unknown) {
  await page
    .locator('input[type=file][accept=".json,application/json"]')
    .setInputFiles({
      name: "fixture.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
}
async function ready(page: Page) {
  await expect(page.getByText("Updating projections…")).toHaveCount(0);
}
test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/");
  await settings(page);
  await upload(page, demo);
  await expect(page.getByText("Backup imported.")).toBeVisible();
  await ready(page);
});
test("export/reimport V2 preserves all user data", async ({ page }) => {
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const download = await pending;
  const exported = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(exported.players).toHaveLength(6);
  expect(exported.candidatePool).toHaveLength(3);
  expect(exported.inventory).toHaveLength(3);
  await upload(page, exported);
  await ready(page);
  await expect(page.getByLabel("Team name", { exact: true })).toHaveValue(
    "Northstar Five",
  );
});
test("invalid imports leave the existing workspace intact", async ({
  page,
}) => {
  await upload(page, { schemaVersion: 3, players: [] });
  await expect(page.getByRole("alert")).toContainText(
    "Unsupported backup schema",
  );
  await expect(page.getByLabel("Team name", { exact: true })).toHaveValue(
    "Northstar Five",
  );
  await page.reload();
  await settings(page);
  await expect(page.getByLabel("Team name", { exact: true })).toHaveValue(
    "Northstar Five",
  );
});
test("pinned recovery survives edits after replacement", async ({ page }) => {
  await upload(page, { ...demo, teamName: "Replacement" });
  await page
    .getByLabel("Team name", { exact: true })
    .fill("Replacement edited");
  await page.getByRole("button", { name: "Roster", exact: true }).click();
  await page.getByRole("heading", { name: "Vector", exact: true }).waitFor();
  await settings(page);
  await page
    .getByRole("button", { name: "Restore before import", exact: true })
    .click();
  await expect(page.getByLabel("Team name", { exact: true })).toHaveValue(
    "Northstar Five",
  );
});
test("CPL paste preserves manual values and updates observed skills", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Roster", exact: true }).click();
  await page
    .getByPlaceholder("Paste player profile text copied manually from CPL…")
    .fill(
      "Vector\nFictional Person\n26yo (day 12)\nPrimary skills\nAim\n98\n/100\nExperience\n24",
    );
  await page
    .getByRole("button", { name: "Preview import", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirm 1 player(s)", exact: true })
    .click();
  await expect(
    page.getByLabel("Professional points", { exact: true }),
  ).toHaveValue("600");
  await expect(page.getByLabel("leader", { exact: true })).toBeChecked();
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: "Aim", exact: true }) });
  await expect(row.locator("input").first()).toHaveValue("98");
  await expect(page.getByLabel("Birthday day", { exact: true })).toHaveValue(
    "12",
  );
});
test("analysis edit validates overlap and retains the original session", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Training", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page
    .locator(".session-editor")
    .getByLabel("Day", { exact: true })
    .fill("33");
  await page.getByRole("button", { name: "Save session", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("overlapping");
  await page.getByRole("button", { name: "Cancel edit", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "S17 D30", exact: true }).first(),
  ).toBeVisible();
});
test("analysis session can be rescheduled and persisted", async ({ page }) => {
  await page.getByRole("button", { name: "Training", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByLabel("Session duration", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Save session", exact: true }).click();
  await page.waitForTimeout(500);
  await page.reload();
  await page.getByRole("button", { name: "Training", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "S17 D31", exact: true }),
  ).toBeVisible();
});
test("Gear optimizer applies owned instances only once", async ({ page }) => {
  await page.getByRole("button", { name: "Gear", exact: true }).click();
  const apply = page.getByRole("button", {
    name: "Apply to local plan",
    exact: true,
  });
  await expect(apply).toBeEnabled({ timeout: 20000 });
  await apply.click();
  await ready(page);
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const out = JSON.parse(readFileSync((await (await pending).path())!, "utf8"));
  const ids = out.players.flatMap((p: any) => Object.values(p.gear ?? {}));
  for (const item of demo.inventory)
    expect(
      ids.filter((id: string) => id === item.id).length,
    ).toBeLessThanOrEqual(1);
});
test("Team Builder compares a future roster without replacing players", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Team Builder", exact: true }).click();
  await page
    .getByLabel("Scenario candidate", { exact: true })
    .selectOption("prospect-2");
  await page
    .getByRole("button", { name: "Compare scenario", exact: true })
    .click();
  await expect(page.getByText("Impact change", { exact: false })).toBeVisible({
    timeout: 20000,
  });
  await page.getByRole("button", { name: "Roster", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Vector", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Sable.*impact/ })).toHaveCount(
    0,
  );
});
test("PWA works offline and does not delete unrelated caches", async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await caches.open("unrelated-v1-cache");
  });
  await page.reload();
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".team")).toBeVisible();
  expect(
    await page.evaluate(async () =>
      (await caches.keys()).includes("unrelated-v1-cache"),
    ),
  ).toBe(true);
  await context.setOffline(false);
});

test("original V1 archive downloads unchanged after a V2 edit", async ({
  page,
}) => {
  const legacy = { ...demo };
  delete legacy.schemaVersion;
  legacy.dataSeason = 17;
  legacy.dataDay = 29;
  await upload(page, legacy);
  await expect(page.getByText("Backup imported.")).toBeVisible();
  await page.getByLabel("Team name", { exact: true }).fill("Edited V2 name");
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download original V1 backup", exact: true })
    .click();
  expect(
    JSON.parse(readFileSync((await (await pending).path())!, "utf8")),
  ).toEqual(legacy);
});
test("a stale tab cannot silently overwrite a newer saved workspace", async ({
  page,
  context,
}) => {
  const second = await context.newPage();
  await second.goto("/");
  await settings(second);
  await expect(second.getByLabel("Team name", { exact: true })).toHaveValue(
    "Northstar Five",
  );
  await page.getByLabel("Team name", { exact: true }).fill("Newer first tab");
  await expect(page.locator(".foot")).toContainText("Saved");
  await second
    .getByLabel("Team name", { exact: true })
    .fill("Stale second tab");
  await expect(second.getByRole("alert")).toContainText("another tab");
  await page.reload();
  await settings(page);
  await expect(page.getByLabel("Team name", { exact: true })).toHaveValue(
    "Newer first tab",
  );
});
test("local V1 recovery leaves the V1 localStorage entry unchanged", async ({
  page,
}) => {
  const original = JSON.stringify({
    ...demo,
    schemaVersion: undefined,
    dataSeason: 17,
    dataDay: 29,
    teamName: "Local V1",
  });
  await page.evaluate(
    (raw) => localStorage.setItem("teamPlannerStable", raw),
    original,
  );
  await page
    .getByRole("button", { name: "Recover V1 local data", exact: true })
    .click();
  await expect(page.getByLabel("Team name", { exact: true })).toHaveValue(
    "Local V1",
  );
  expect(
    await page.evaluate(() => localStorage.getItem("teamPlannerStable")),
  ).toBe(original);
});

test("storage initialization failure disables autosave and preserves export access", async ({
  context,
}) => {
  const failed = await context.newPage();
  await failed.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      value: {
        open() {
          throw new Error("Simulated storage failure");
        },
      },
    }),
  );
  await failed.goto("/");
  await expect(failed.getByRole("alert")).toContainText("autosave disabled");
  await expect(
    failed.getByRole("button", { name: "Export backup", exact: true }),
  ).toBeEnabled();
  await expect(failed.locator(".foot")).toContainText("Not saved");
});
