import {
  SKILLS,
  type Skills,
  type Player,
  type PartialSkills,
  type GameDate,
  type AnalysisBlock,
  type Assumptions,
  type ScheduledMatch,
  type Skill,
} from "./types";
import { absolute, addDays, ageAt, birthdayAt } from "./calendar";
import {
  NATURAL_CAP,
  GAME_ENGINE_CAP,
  decayPerDay,
  retirementAge,
  trainingGain,
  trainingMultiplier,
  reviewPool,
  heart,
  has,
  xpGain,
  leadershipGain,
  countsForCareer,
} from "./rules";
import { impactRating, marginal } from "./rating";
export const complete = (s: PartialSkills): s is Skills =>
  SKILLS.every((k) => typeof s[k] === "number" && Number.isFinite(s[k]));
export const total = (s: Skills) => SKILLS.reduce((n, k) => n + s[k], 0);
export function rating(s: Skills, w: Skills) {
  const sum = total(w);
  return sum > 0 ? SKILLS.reduce((n, k) => n + s[k] * w[k], 0) / sum : null;
}
export function chooseFocus(
  sk: Skills,
  lim: Skills,
  p: Player,
  score: (s: Skills) => number = impactRating,
): Skill | undefined {
  if (p.focus && sk[p.focus] < lim[p.focus] - 1e-8) return p.focus;
  const now = score(sk);
  const value = (k: Skill) => {
    const remaining = lim[k] - sk[k],
      step = Math.min(7, remaining);
    // Include the attainable ceiling to avoid permanently starving plateau skills.
    return (
      (0.75 * (score({ ...sk, [k]: sk[k] + step }) - now)) / step +
      (0.25 * (score({ ...sk, [k]: lim[k] }) - now)) / remaining
    );
  };
  let best: Skill | undefined,
    bestValue = -Infinity;
  for (const k of SKILLS)
    if (sk[k] < lim[k] - 1e-8) {
      const v = value(k);
      if (v > bestValue) {
        bestValue = v;
        best = k;
      }
    }
  return best;
}
export function distribute(
  sk: Skills,
  lim: Skills,
  points: number,
  p: Player,
  score: (s: Skills) => number = impactRating,
) {
  // One chosen skill per daily roll; unused progress at its cap is conservatively discarded.
  const k = chooseFocus(sk, lim, p, score);
  if (k) sk[k] = Math.min(lim[k], sk[k] + Math.max(0, points));
  return sk;
}
export function decay(sk: Skills, points: number) {
  while (points > 1e-8) {
    const open = SKILLS.filter((k) => sk[k] > 1e-8);
    if (!open.length) break;
    const step = points / open.length;
    let used = 0;
    for (const k of open) {
      const lost = Math.min(step, sk[k]);
      sk[k] -= lost;
      used += lost;
    }
    if (used < 1e-8) break;
    points -= used;
  }
  return sk;
}
export function effectiveSkills(
  sk: Skills,
  p: Player,
  gear: PartialSkills = {},
  morale = 0,
  heartBonus = 0,
  leaderBonus = 0,
): Skills {
  const result = { ...sk };
  for (const k of SKILLS) {
    const fragger = has(p, "fragger")
      ? ["mov", "quick", "det"].includes(k)
        ? 0.02
        : ["tp", "gms", "awa"].includes(k)
          ? -0.02
          : 0
      : 0;
    result[k] = Math.max(
      0,
      Math.min(
        GAME_ENGINE_CAP,
        (sk[k] + (gear[k] ?? 0)) *
          (1 + heartBonus + morale + leaderBonus + fragger),
      ),
    );
  }
  return result;
}
export function project(
  p: Player,
  snapshot: GameDate,
  target: GameDate,
  a: Assumptions,
  blocks: AnalysisBlock[] = [],
  matches: ScheduledMatch[] = [],
  reviewShares: Record<number, number> = {},
  gear: PartialSkills = {},
  gearAtDay?: (day: number) => PartialSkills,
) {
  const start = absolute(snapshot),
    end = absolute(target);
  if (end < start || end - start > 1050)
    throw new RangeError("Projection outside supported horizon");
  if (
    p.age === null ||
    p.day === null ||
    !Number.isInteger(p.age) ||
    !Number.isInteger(p.day) ||
    p.day < 1 ||
    p.day > 35 ||
    !complete(p.skills) ||
    !complete(p.limits) ||
    ((p.source === "academy" || p.source === "tryout") && p.age > 20)
  )
    return { status: "incomplete" as const };
  const sk: Skills = { ...p.skills },
    lim: Skills = { ...p.limits };
  for (const k of SKILLS)
    if (sk[k] < 0 || lim[k] < sk[k] || lim[k] > NATURAL_CAP)
      return { status: "incomplete" as const };
  let games = p.games,
    points = p.professionalPoints ?? (a.legacyGamesAsPoints ? p.games : null),
    xpPoints = 0,
    leadershipPoints = 0,
    age = p.age;
  const youth = p.source === "academy" || p.source === "tryout";
  const graduation = youth ? birthdayAt(age, p.day, snapshot, 20) : null;
  const planned =
    graduation &&
    p.graduation &&
    absolute(p.graduation) >= absolute(graduation) &&
    absolute(p.graduation) < absolute(graduation) + 14
      ? absolute(p.graduation)
      : null;
  const gearAt = (n: number) => gearAtDay?.(n) ?? gear;
  let status:
    | "active"
    | "retired"
    | "awaiting-graduation"
    | "academy"
    | "transfer-listed" =
    youth && (planned === null || planned > start)
      ? age < 20
        ? "academy"
        : graduation && start >= absolute(graduation) + 14
          ? "transfer-listed"
          : "awaiting-graduation"
      : "active";
  let gross = 0,
    lost = 0,
    review = 0;
  const series: {
    date: GameDate;
    total: number;
    limitTotal: number;
    age: number;
    impact: number;
  }[] = [
    {
      date: snapshot,
      total: total(sk),
      limitTotal: total(lim),
      age,
      impact: impactRating(
        effectiveSkills(
          sk,
          p,
          gearAt(start),
          a.moraleBoost,
          heart(p, points)?.bonus ?? 0,
          a.leaderBoost,
        ),
      ),
    },
  ];
  const intervals = blocks
    .filter((b) => b.playerId === p.id)
    .map((b) => ({
      first: absolute({ season: b.startSeason, day: b.startDay }),
      length: b.durationDays,
    }));
  for (let i = 1; i <= end - start; i++) {
    const date = addDays(snapshot, i),
      n = start + i,
      previousAge = age;
    age = ageAt(p.age, p.day, snapshot, date);
    const academy = youth && (planned === null || n < planned);
    if (!academy && age >= retirementAge(p)) {
      status = "retired";
      break;
    }
    if (youth && age > previousAge && age <= 20) {
      const chosen = p.limitPlan?.[String(age)];
      if (chosen) lim[chosen] = Math.min(NATURAL_CAP, lim[chosen] + 1);
    }
    if (academy && age >= 20) {
      status =
        graduation && n >= absolute(graduation) + 14
          ? "transfer-listed"
          : "awaiting-graduation";
    } else {
      status = academy ? "academy" : "active";
      if (!academy) {
        const before = total(sk);
        decay(sk, decayPerDay(age, p));
        lost += before - total(sk);
      }
      const score = (s: Skills) =>
        impactRating(
          effectiveSkills(
            s,
            p,
            gearAt(n),
            a.moraleBoost,
            heart(p, points)?.bonus ?? 0,
            a.leaderBoost,
          ),
        );
      const focus = chooseFocus(sk, lim, p, score);
      const underAnalysis = intervals.some(
        (b) => n >= b.first && n < b.first + b.length,
      );
      if (focus && p.training !== false) {
        const gain = academy
          ? a.academyTrainingPerDay * trainingMultiplier(p)
          : trainingGain(age, sk[focus], a.staff, p, underAnalysis).total;
        const before = total(sk);
        // Focus was selected above using the same gear/boost-aware objective.
        sk[focus] = Math.min(lim[focus], sk[focus] + Math.max(0, gain));
        gross += total(sk) - before;
      }
      if (!academy && a.performanceReview) {
        const share = reviewShares[n] ?? 0,
          before = total(sk);
        if (share > 0)
          distribute(sk, lim, reviewPool(a.staff) * share, p, score);
        review += total(sk) - before;
      }
      for (const m of matches.filter(
        (m) => absolute(m.date) === n && m.playerIds.includes(p.id),
      )) {
        if (!academy && countsForCareer(m.type)) {
          if (games !== null) games++;
          if (points !== null && m.professionalPoints !== undefined)
            points += m.professionalPoints;
          xpPoints += xpGain(age, m.type, p);
          leadershipPoints += leadershipGain(m.type, p, m.leaderId === p.id);
        }
      }
    }
    series.push({
      date,
      total: total(sk),
      limitTotal: total(lim),
      age,
      impact: impactRating(
        effectiveSkills(
          sk,
          p,
          gearAt(n),
          a.moraleBoost,
          heart(p, points)?.bonus ?? 0,
          a.leaderBoost,
        ),
      ),
    });
  }
  if (!youth && age >= retirementAge(p)) status = "retired";
  const h = heart(p, points),
    eff = effectiveSkills(
      sk,
      p,
      gearAt(end),
      a.moraleBoost,
      h?.bonus ?? 0,
      a.leaderBoost,
    );
  return {
    status,
    skills: sk,
    limits: lim,
    effective: eff,
    total: total(sk),
    rating: rating(sk, a.weights),
    impact: impactRating(eff),
    age,
    games,
    heart: h,
    xpPoints,
    leadershipPoints,
    graduation,
    series,
    gross,
    lost,
    review,
  };
}
