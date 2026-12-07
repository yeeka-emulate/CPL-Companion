import type { Workspace, Player, AnalysisBlock } from "./types";
import { absolute, addDays } from "./calendar";
import { validateAnalysis } from "./analysis";
export function planArrivalAnalysis(w: Workspace, p: Player) {
  const weeks = Math.min(2, Math.max(0, Math.floor(p.postAnalysisWeeks ?? 0)));
  if (!weeks) throw new Error("Set post-arrival analysis weeks first.");
  const youth = p.source === "academy" || p.source === "tryout";
  if (youth && !p.graduation)
    throw new Error("Set a planned graduation date first.");
  const arrival = youth ? p.graduation! : w.snapshot;
  if (absolute(arrival) < absolute(w.snapshot))
    throw new Error("Arrival precedes the snapshot.");
  const proposed: AnalysisBlock[] = [];
  for (let day = 0; day < 35 && proposed.length < weeks; day++) {
    const d = addDays(arrival, day),
      b = {
        id: crypto.randomUUID(),
        playerId: p.id,
        startSeason: d.season,
        startDay: d.day,
        durationDays: 7,
      };
    if (
      !validateAnalysis(
        [...w.analysisBlocks, ...proposed, b],
        w.assumptions.analysisQuotaMode,
      ).length
    ) {
      proposed.push(b);
      day += 6;
    }
  }
  if (proposed.length !== weeks)
    throw new Error(
      "Not enough free analysis capacity in the first 35 days. Adjust the existing sessions.",
    );
  return proposed;
}
