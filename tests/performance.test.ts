import { it, expect } from "vitest";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { migrate } from "../src/data/workspace";
import { projectTeam, suggestAnalysis } from "../src/domain/team";
import { optimizeGear } from "../src/domain/gear";
import { addDays } from "../src/domain/calendar";
it("records representative calculations separately from UI responsiveness", () => {
  const w = migrate(
    JSON.parse(
      readFileSync(
        new URL("./fixtures/fictional-team.json", import.meta.url),
        "utf8",
      ),
    ),
  );
  const stats: Record<string, number> = {};
  let start = performance.now();
  const current = projectTeam(w, w.snapshot);
  stats.snapshotMs = performance.now() - start;
  start = performance.now();
  projectTeam(w, addDays(w.snapshot, 1050));
  stats.thirtySeasonProjectionMs = performance.now() - start;
  const rows = current.flatMap(({ p, result }) =>
    result.status === "incomplete" || !w.lineup.includes(p.id)
      ? []
      : [{ p, base: result.skills, heartBonus: result.heart?.bonus ?? 0 }],
  );
  start = performance.now();
  optimizeGear(rows, w.inventory, "theory");
  stats.theoreticalGearMs = performance.now() - start;
  start = performance.now();
  suggestAnalysis(w, 35);
  stats.analysisPlan35DaysMs = performance.now() - start;
  mkdirSync("qa-captures", { recursive: true });
  writeFileSync(
    "qa-captures/calculations.json",
    JSON.stringify(stats, null, 2),
  );
  expect(Object.values(stats).every(Number.isFinite)).toBe(true);
  expect(current).toHaveLength(6);
}, 30000);
