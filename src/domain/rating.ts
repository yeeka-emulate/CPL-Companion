import { SKILLS, type Skills, type Skill } from "./types";
// Each curve is a documented proxy, normalized by its best documented value.
// Interpolation and common weights are Companion estimates, never official win probability.
export const CURVES: Record<Skill, readonly (readonly [number, number])[]> = {
  aim: [
    [0, 0],
    [60, 8],
    [90, 8],
    [100, 20],
    [110, 32],
  ],
  hand: [
    [0, 0],
    [50, 3],
    [70, 7],
    [90, 10],
    [100, 39],
    [110, 60],
  ],
  det: [
    [0, 0],
    [60, 0],
    [90, 5],
    [100, 45],
    [110, 85],
  ],
  mov: [
    [0, 0],
    [61, 1.4],
    [90, 2],
    [100, 6],
    [110, 10],
  ],
  quick: [
    [0, 0],
    [61, 7.4],
    [90, 9],
    [100, 12.5],
    [110, 16],
  ],
  awa: [
    [0, 2],
    [90, 2],
    [95, 3.5],
    [100, 5],
    [105, 6.5],
    [110, 8],
  ],
  gms: [
    [0, 0],
    [61, 0],
    [90, 20],
    [100, 48],
    [110, 95],
  ],
  tp: [
    [0, 0],
    [61, 5],
    [90, 10],
    [100, 18],
    [110, 30],
  ],
};
// Single reference profile for every player. Preserve relative V1 priorities while
// improving sensitivity through documented response curves. This is a Companion proxy.
export const IMPACT_WEIGHTS: Skills = {
  aim: 1.6,
  hand: 1.4,
  quick: 1.2,
  det: 1.3,
  awa: 1.3,
  mov: 1,
  gms: 0.9,
  tp: 0.7,
};
export function utility(k: Skill, value: number) {
  const points = CURVES[k],
    v = Math.min(110, Math.max(0, value));
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!,
      [x1, y1] = points[i]!;
    if (v <= x1)
      return (
        ((y0 + ((y1 - y0) * (v - x0)) / (x1 - x0)) / points.at(-1)![1]) * 100
      );
  }
  return 100;
}
export function impactRating(sk: Skills) {
  const w = IMPACT_WEIGHTS;
  const u = Object.fromEntries(
    SKILLS.map((k) => [k, utility(k, sk[k])]),
  ) as Skills;
  const independent =
    SKILLS.reduce((n, k) => n + u[k] * w[k], 0) /
    SKILLS.reduce((n, k) => n + w[k], 0);
  // Conservative Companion estimate of complementary situations, applied to all
  // players equally. These are not measured Game Engine interaction coefficients.
  const complementary =
    (Math.sqrt(u.aim * u.hand) +
      Math.sqrt(u.quick * u.det) +
      Math.sqrt(u.gms * u.tp)) /
    3;
  return 0.9 * independent + 0.1 * complementary;
}
export function marginal(sk: Skills, k: Skill, points = 1) {
  return (
    impactRating({ ...sk, [k]: Math.min(110, sk[k] + points) }) -
    impactRating(sk)
  );
}
