import type { Workspace, GameDate, Player, AnalysisBlock } from "./types";
import { absolute, addDays } from "./calendar";
import { complete, chooseFocus, project } from "./projection";
import { boostsFor, equipped, remainingUses } from "./gear";
import { validateAnalysis } from "./analysis";
import { retirementAge, countsForCareer } from "./rules";
export function trainingRoster(w: Workspace) {
  return new Set(
    [...w.lineup, ...w.players.map((p) => p.id)]
      .filter(
        (id, i, a) =>
          a.indexOf(id) === i &&
          w.players.some(
            (p) =>
              p.id === id &&
              p.training !== false &&
              (p.age === null || p.age < retirementAge(p)),
          ),
      )
      .slice(0, w.assumptions.staff.slots),
  );
}
export function projectTeam(w: Workspace, target: GameDate) {
  const slots = trainingRoster(w),
    shares: Record<string, Record<number, number>> = {},
    start = absolute(w.snapshot);
  const projectRow = (p: Player, review: Record<number, number>) => {
    const items = equipped(p, w.inventory),
      matches = w.matches.filter(
        (m) =>
          m.playerIds.includes(p.id) &&
          absolute(m.date) > start &&
          m.gearEnabled &&
          countsForCareer(m.type),
      );
    const gearAt = (n: number) =>
      boostsFor(
        items.map((i) => ({
          ...i,
          uses:
            i.uses === null
              ? null
              : Math.max(
                  0,
                  i.uses - matches.filter((m) => absolute(m.date) <= n).length,
                ),
        })),
      );
    return project(
      { ...p, training: slots.has(p.id) },
      w.snapshot,
      target,
      {
        ...w.assumptions,
        leaderBoost: p.id === w.leaderId ? 0 : w.assumptions.leaderBoost,
      },
      w.analysisBlocks,
      w.matches,
      review,
      gearAt(start),
      gearAt,
    );
  };
  const baseline = w.players.map((p) => ({ p, result: projectRow(p, {}) }));
  if (!w.assumptions.performanceReview || !w.matches.length) return baseline;
  for (const n of new Set(w.matches.map((m) => absolute(m.date) + 1))) {
    const played = new Set(
      w.matches
        .filter((m) => absolute(m.date) === n - 1)
        .flatMap((m) => m.playerIds),
    );
    const eligible = baseline
      .filter(
        ({ p, result }) =>
          played.has(p.id) &&
          p.source !== "academy" &&
          p.source !== "tryout" &&
          result.status !== "incomplete" &&
          result.series.some(
            (s) =>
              absolute(s.date) === n - 1 &&
              s.age < retirementAge(p) &&
              s.total < s.limitTotal - 1e-8,
          ),
      )
      .map((x) => x.p.id);
    for (const id of eligible) (shares[id] ??= {})[n] = 1 / eligible.length;
  }
  return w.players.map((p) => ({
    p,
    result: projectRow(p, shares[p.id] ?? {}),
  }));
}
export function suggestAnalysis(w: Workspace, horizon = 35) {
  const blocks = [...w.analysisBlocks],
    newBlocks: AnalysisBlock[] = [];
  const slots = trainingRoster(w);
  for (let offset = 1; offset + 6 <= horizon; offset++) {
    const date = addDays(w.snapshot, offset);
    const baseline = projectTeam(
      { ...w, analysisBlocks: blocks },
      addDays(date, 6),
    );
    let best: { block: AnalysisBlock; gain: number } | undefined;
    for (const p of w.players.filter((p) => slots.has(p.id))) {
      if (
        !w.analysisBlocks.length &&
        w.analysisIntentions &&
        Object.keys(w.analysisIntentions).length
      ) {
        const requested = w.analysisIntentions[date.season]?.[p.id] ?? 0;
        if (
          blocks.filter(
            (b) => b.playerId === p.id && b.startSeason === date.season,
          ).length >= requested
        )
          continue;
      }
      const block = {
        id: crypto.randomUUID(),
        playerId: p.id,
        startSeason: date.season,
        startDay: date.day,
        durationDays: 7,
      };
      if (
        validateAnalysis([...blocks, block], w.assumptions.analysisQuotaMode)
          .length
      )
        continue;
      const old = baseline.find((r) => r.p.id === p.id)?.result;
      const next = projectTeam(
        { ...w, analysisBlocks: [...blocks, block] },
        addDays(date, 6),
      ).find((r) => r.p.id === p.id)?.result;
      if (old?.status !== "active" || next?.status !== "active") continue;
      const gain = next.impact - old.impact;
      if (gain > 0 && (!best || gain > best.gain)) best = { block, gain };
    }
    if (best) {
      blocks.push(best.block);
      newBlocks.push(best.block);
      offset += 6;
    }
  }
  return newBlocks;
}
