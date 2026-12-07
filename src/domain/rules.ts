import type {
  Ability,
  Assumptions,
  Skills,
  MatchType,
  Player,
  Staff,
} from "./types";
export const RULESET = "S17-docs-2026-12-07";
export const DAYS_PER_SEASON = 35,
  NATURAL_CAP = 100,
  GAME_ENGINE_CAP = 110;
export const ABILITIES: readonly Ability[] = [
  "loyal",
  "antisocial",
  "long_lived",
  "short_lived",
  "leader",
  "fast_learner",
  "slow_learner",
  "prodigy",
  "cheap",
  "greedy",
  "entertaining",
  "toxic",
  "pusher",
  "choker",
  "fragger",
  "tryhard",
];
export const DEFAULT_WEIGHTS: Skills = {
  aim: 1.4,
  quick: 1.4,
  det: 1.3,
  awa: 1.2,
  hand: 1,
  mov: 1,
  gms: 0.5,
  tp: 0.4,
};
export const DEFAULT_ASSUMPTIONS: Assumptions = {
  staff: { coach: 5, hardware: 3, analyst: 5, screen: 3, slots: 5 },
  academyTrainingPerDay: 1.75,
  weights: DEFAULT_WEIGHTS,
  analysisQuotaMode: "start-season",
  performanceReview: true,
  teamPoints: 15,
  leaderBoost: 0,
  moraleBoost: 0,
  legacyGamesAsPoints: false,
};
export const has = (p: Player, a: Ability) => p.specials.includes(a);
export function declineStart(p: Player) {
  return has(p, "short_lived") ? 26 : has(p, "long_lived") ? 30 : 28;
}
export function retirementAge(p: Player) {
  return has(p, "short_lived") ? 38 : has(p, "long_lived") ? 42 : 40;
}
// Trait-adjusted effective age is an explicit assumption for the undocumented exponential transition.
export function decayPerDay(age: number, p: Player) {
  const effective = age + 28 - declineStart(p);
  return (
    (effective < 28
      ? 0
      : effective <= 33
        ? 0.2 * (effective - 27)
        : 0.2 * 1.4 ** (effective - 28)) * (has(p, "tryhard") ? 1.25 : 1)
  );
}
export const trainingMultiplier = (p: Player) => (has(p, "prodigy") ? 1.25 : 1);
export const ageModifier = (age: number) =>
  age < 18 ? 3 : age <= 23 ? 2 : age <= 28 ? 1.5 : age <= 35 ? 1 : 0;
export const skillModifier = (skill: number) =>
  skill < 30 ? 2 : skill < 61 ? 1 : skill < 90 ? 0.5 : 0;
export function trainingGain(
  age: number,
  skill: number,
  staff: Staff,
  p: Player,
  analysis: boolean,
  training = true,
) {
  if (!training) return { base: 0, boost: 0, prodigy: 0, total: 0 };
  const base =
    0.12 *
    (staff.coach * 0.5 +
      staff.hardware +
      ageModifier(age) +
      skillModifier(skill));
  const boost = analysis
    ? 0.12 * (staff.analyst * 2 + (staff.screen - 1) * 5)
    : 0;
  const prodigy = has(p, "prodigy") ? (base + boost) * 0.25 : 0;
  return { base, boost, prodigy, total: base + boost + prodigy };
}
export const reviewPool = (staff: Staff) => 0.2 * staff.analyst;
export const countsForCareer = (type: MatchType) =>
  type === "league" || type === "ladder" || type === "tournament";
export const consumesGear = (type: MatchType, enabled: boolean) =>
  enabled && countsForCareer(type);
export function xpGain(age: number, type: MatchType, p: Player) {
  if (!countsForCareer(type) || age < 20 || age > 42) return 0;
  const bracket = age <= 24 ? 0 : age <= 29 ? 1 : age <= 36 ? 2 : 3;
  return (
    (type === "league"
      ? [30, 26, 22, 12]
      : type === "ladder"
        ? [10, 8, 6, 4]
        : [15, 14, 12, 10])[bracket]! *
    (has(p, "fast_learner") ? 1.25 : has(p, "slow_learner") ? 0.75 : 1)
  );
}
export function leadershipGain(type: MatchType, p: Player, isLeader: boolean) {
  return !isLeader || !countsForCareer(type)
    ? 0
    : (type === "league" ? 24 : type === "ladder" ? 7 : 12) *
        (has(p, "leader") ? 1.25 : 1);
}
export const HEARTS = [
  { name: "None", threshold: 0, bonus: 0 },
  { name: "Small", threshold: 50, bonus: 0.005 },
  { name: "Medium", threshold: 100, bonus: 0.01 },
  { name: "Big", threshold: 200, bonus: 0.03 },
  { name: "Golden", threshold: 400, bonus: 0.05 },
  { name: "Platinum", threshold: 600, bonus: 0.06 },
  { name: "Diamond", threshold: 800, bonus: 0.08 },
];
export function heart(
  p: Player,
  points: number | null = p.professionalPoints ?? null,
) {
  if (p.heartFixed === "Fire")
    return { name: "Fire", bonus: 0.06, next: null, estimated: false };
  const observed = HEARTS.find((x) => x.name === p.heartFixed);
  if (p.heartFixed && !observed)
    return { name: p.heartFixed, bonus: null, next: null, estimated: false };
  if (points === null)
    return observed
      ? {
          name: observed.name,
          bonus: observed.bonus,
          next: null,
          estimated: false,
        }
      : null;
  const m = (has(p, "loyal") ? 0.75 : 1) * (has(p, "antisocial") ? 1.25 : 1);
  const tiers = HEARTS.map((x) => ({
    ...x,
    threshold: Math.ceil(x.threshold * m),
  }));
  const earned = tiers.filter((x) => x.threshold <= points).at(-1)!;
  const best = observed && observed.bonus > earned.bonus ? observed : earned;
  return {
    name: best.name,
    bonus: best.bonus,
    next: tiers.find((x) => x.bonus > best.bonus)?.threshold ?? null,
    estimated: true,
  };
}
export function salaryEstimate(
  p: Player,
  totalSkill: number,
  teamPoints: number,
) {
  if (p.xp === null || p.ls === null || p.fame === null || p.fame === undefined)
    return null;
  const positive = [
    "loyal",
    "long_lived",
    "leader",
    "fast_learner",
    "entertaining",
    "prodigy",
    "pusher",
  ];
  const negative = [
    "slow_learner",
    "toxic",
    "short_lived",
    "antisocial",
    "choker",
  ];
  const trait = p.specials.reduce(
    (n, a) =>
      n + (positive.includes(a) ? 0.06 : negative.includes(a) ? -0.06 : 0),
    0,
  );
  return Math.round(
    (0.8 * totalSkill + 3.5 * p.xp + 10 * p.ls + 20 * p.fame) *
      (1 + trait) *
      (has(p, "cheap") ? 0.8 : 1) *
      (has(p, "greedy") ? 1.2 : 1) *
      Math.min(1.75, 1 + Math.max(0, teamPoints - 15) / 80),
  );
}
