import type { Skill, GameDate } from "../domain/types";
export const names: Record<Skill, string> = {
  aim: "Aim",
  hand: "Handling",
  quick: "Quickness",
  det: "Determination",
  awa: "Awareness",
  tp: "Teamplay",
  gms: "Gamesense",
  mov: "Movement",
};
export const fmt = (n: number | null | undefined, d = 1) =>
  n === null || n === undefined || !Number.isFinite(n) ? "—" : n.toFixed(d);
export const dateLabel = (d: GameDate | null | undefined) =>
  d ? "S" + d.season + " D" + d.day : "—";
