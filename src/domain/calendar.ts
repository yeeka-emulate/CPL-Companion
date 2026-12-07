import type { GameDate } from "./types";
import { DAYS_PER_SEASON } from "./rules";
export function absolute(date: GameDate): number {
  if (
    !Number.isSafeInteger(date.season) ||
    date.season < 1 ||
    !Number.isInteger(date.day) ||
    date.day < 1 ||
    date.day > DAYS_PER_SEASON
  )
    throw new RangeError("Invalid CPL date");
  return (date.season - 1) * DAYS_PER_SEASON + date.day - 1;
}
export function dateFromAbsolute(n: number): GameDate {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError("Invalid absolute day");
  return {
    season: Math.floor(n / DAYS_PER_SEASON) + 1,
    day: (n % DAYS_PER_SEASON) + 1,
  };
}
export function addDays(d: GameDate, n: number) {
  return dateFromAbsolute(absolute(d) + n);
}
export function ageAt(
  age: number,
  birthday: number,
  snapshot: GameDate,
  target: GameDate,
) {
  if (
    !Number.isInteger(age) ||
    !Number.isInteger(birthday) ||
    birthday < 1 ||
    birthday > DAYS_PER_SEASON
  )
    throw new RangeError("Invalid birthday");
  return (
    age +
    target.season -
    snapshot.season +
    Number(target.day >= birthday) -
    Number(snapshot.day >= birthday)
  );
}
export function birthdayAt(
  age: number,
  birthday: number,
  snapshot: GameDate,
  targetAge: number,
): GameDate {
  const season =
    snapshot.season + targetAge - age - Number(snapshot.day < birthday);
  return { season, day: birthday };
}
export function todayCpl(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  const elapsed = Math.round(
    (Date.UTC(part("year"), part("month") - 1, part("day")) -
      Date.UTC(2026, 5, 12)) /
      86400000,
  );
  return addDays({ season: 12, day: 26 }, elapsed);
}
