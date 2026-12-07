import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import {execFileSync} from "node:child_process";
test("original historical V1 backup can still be opened by the unchanged V1 source", async ({
  page,
}) => {
  test.skip(
    process.env.CPL_VERIFY_V1 !== "1",
    "Opt-in check requiring historical origin/main source.",
  );
  test.setTimeout(60000);
  page.on("dialog", (d) => d.accept());
  const source=execFileSync('git',['show','origin/main:index.html'],{encoding:'utf8',maxBuffer:10e6});
  await page.route('**/v1-compat.html',route=>route.fulfill({status:200,contentType:'text/html',body:source}));
  await page.goto('/v1-compat.html');
  const raw = readFileSync(
    new URL("../tests/fixtures/v1-3.json", import.meta.url),
  );
  await page
    .locator('input[onchange="importJSONFile(event)"]')
    .setInputFiles({
      name: "original-v1.json",
      mimeType: "application/json",
      buffer: raw,
    });
  await expect(page.locator("#teamNameInput")).toHaveValue(
    "Historical fixture 3",
  );
  await expect(page.locator("#overviewRows")).toContainText("Fixture player 0");
});
