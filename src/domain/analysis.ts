import { absolute, dateFromAbsolute } from "./calendar";
import type { AnalysisBlock, Assumptions } from "./types";
export function validateAnalysis(
  blocks: AnalysisBlock[],
  mode: Assumptions["analysisQuotaMode"],
) {
  const days = new Set<number>(),
    quota = new Map<string, number>(),
    errors: string[] = [];
  for (const b of blocks) {
    if (
      !Number.isInteger(b.durationDays) ||
      b.durationDays < 1 ||
      b.durationDays > 7
    ) {
      errors.push(b.id + ": invalid session duration");
      continue;
    }
    let first: number;
    try {
      first = absolute({ season: b.startSeason, day: b.startDay });
    } catch {
      errors.push(b.id + ": invalid date");
      continue;
    }
    if (mode === "start-season") {
      const key = b.playerId + "|" + b.startSeason;
      quota.set(key, (quota.get(key) ?? 0) + 7);
    }
    for (let offset = 0; offset < b.durationDays; offset++) {
      const n = first + offset;
      if (days.has(n)) errors.push(b.id + ": overlapping analysis on " + n);
      days.add(n);
      if (mode === "calendar-days") {
        const season = dateFromAbsolute(n).season;
        const key = b.playerId + "|" + season;
        quota.set(key, (quota.get(key) ?? 0) + 1);
      }
    }
  }
  for (const [key, count] of quota)
    if (count > 14) errors.push(key + ": exceeds two weeks");
  return errors;
}
