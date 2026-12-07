import type { Workspace, GameDate, Player } from "./types";
import { absolute } from "./calendar";
import { project } from "./projection";
import { projectTeam } from "./team";
import { equipped, remainingUses } from "./gear";
export function simulateReplacement(
  w: Workspace,
  candidateId: string,
  incumbentId: string,
  join: GameDate,
  target: GameDate,
) {
  if (
    absolute(join) < absolute(w.snapshot) ||
    absolute(join) > absolute(target)
  )
    throw new Error(
      "Arrival must be between the snapshot and projection target.",
    );
  const candidate = w.candidatePool.find((p) => p.id === candidateId),
    incumbent = w.players.find((p) => p.id === incumbentId);
  if (!candidate || !incumbent || !w.lineup.includes(incumbentId))
    throw new Error("Choose a candidate and a starting player.");
  const youth = candidate.source === "academy" || candidate.source === "tryout";
  const incoming = project(
    { ...candidate, graduation: youth ? join : candidate.graduation },
    w.snapshot,
    join,
    w.assumptions,
    w.analysisBlocks,
    w.matches,
  );
  if (incoming.status !== "active")
    throw new Error(
      "Candidate must be active at arrival. Check complete data and the 14-day graduation window.",
    );
  const atJoin = projectTeam(w, join);
  const toPlayer = (p: Player, r: ReturnType<typeof project>): Player =>
    r.status === "incomplete"
      ? p
      : {
          ...p,
          skills: r.skills,
          limits: r.limits,
          age: r.age,
          games: r.games,
          professionalPoints: r.heart?.estimated
            ? undefined
            : p.professionalPoints,
        };
  // Keep unknown professional-point mechanics explicit. Recalculate known awards,
  // without turning XP points into unverified level gains.
  const observedPoints = (p: Player) =>
    p.professionalPoints == null
      ? p.professionalPoints
      : p.professionalPoints +
        w.matches
          .filter(
            (m) =>
              m.playerIds.includes(p.id) &&
              absolute(m.date) > absolute(w.snapshot) &&
              absolute(m.date) <= absolute(join) &&
              ["league", "ladder", "tournament"].includes(m.type),
          )
          .reduce((n, m) => n + (m.professionalPoints ?? 0), 0);
  const players = atJoin
    .filter((x) => x.p.id !== incumbentId)
    .map(({ p, result }) => ({
      ...toPlayer(p, result),
      professionalPoints: observedPoints(p),
    }));
  players.push({
    ...toPlayer(candidate, incoming),
    professionalPoints: observedPoints(candidate),
    source: "senior",
  });
  const inventory = w.inventory.map((item) => {
    const owner = w.players.find((p) =>
      equipped(p, w.inventory).some((g) => g.id === item.id),
    );
    const matches = w.matches.filter(
      (m) =>
        owner &&
        m.playerIds.includes(owner.id) &&
        absolute(m.date) > absolute(w.snapshot) &&
        absolute(m.date) <= absolute(join),
    );
    return {
      ...item,
      uses: remainingUses(
        item,
        matches.map((m) => ({ type: m.type, enabled: !!m.gearEnabled })),
      ),
    };
  });
  const scenario: Workspace = {
    ...w,
    snapshot: join,
    players,
    inventory,
    lineup: w.lineup.map((id) => (id === incumbentId ? candidateId : id)),
    leaderId: w.leaderId === incumbentId ? candidateId : w.leaderId,
    candidatePool: w.candidatePool.filter((p) => p.id !== candidateId),
    analysisBlocks: w.analysisBlocks.filter((b) => b.playerId !== incumbentId),
    matches: w.matches
      .filter((m) => absolute(m.date) > absolute(join))
      .map((m) => ({
        ...m,
        playerIds: m.playerIds.map((id) =>
          id === incumbentId ? candidateId : id,
        ),
        leaderId: m.leaderId === incumbentId ? candidateId : m.leaderId,
      })),
  };
  const baseline = projectTeam(w, target),
    replacement = projectTeam(scenario, target);
  const average = (rows: typeof baseline, ids: string[]) => {
    const selected = rows.filter((x) => ids.includes(x.p.id));
    if (
      selected.length !== ids.length ||
      selected.some((x) => x.result.status !== "active")
    )
      return null;
    return (
      selected.reduce(
        (n, x) => n + (x.result.status === "incomplete" ? 0 : x.result.impact),
        0,
      ) / Math.max(1, ids.length)
    );
  };
  return {
    baseline: average(baseline, w.lineup),
    replacement: average(replacement, scenario.lineup),
    rows: replacement,
  };
}
