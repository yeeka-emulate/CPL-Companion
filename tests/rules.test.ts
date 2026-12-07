import { describe, it, expect } from "vitest";
import {
  decayPerDay,
  trainingGain,
  heart,
  leadershipGain,
  DEFAULT_ASSUMPTIONS,
  consumesGear,
} from "../src/domain/rules";
import { ageAt, addDays } from "../src/domain/calendar";
import { impactRating, marginal } from "../src/domain/rating";
import { effectiveSkills, project } from "../src/domain/projection";
import { validateAnalysis } from "../src/domain/analysis";
import { migrate } from "../src/data/workspace";
import { type Player, type Skills } from "../src/domain/types";
const sk: Skills = {
  aim: 95,
  hand: 95,
  quick: 95,
  det: 95,
  awa: 95,
  tp: 95,
  gms: 95,
  mov: 95,
};
const p: Player = {
  id: "p",
  name: "Test",
  age: 30,
  day: 15,
  skills: sk,
  limits: Object.fromEntries(Object.keys(sk).map((k) => [k, 100])),
  games: 100,
  xp: 20,
  ls: 5,
  specials: [],
  heartFixed: null,
};
describe("S17 documented rules", () => {
  it("decays linearly then exponentially", () => {
    expect(decayPerDay(27, p)).toBe(0);
    expect(decayPerDay(28, p)).toBeCloseTo(0.2);
    expect(decayPerDay(36, p)).toBeCloseTo(2.951578, 5);
    expect(decayPerDay(36, { ...p, specials: ["tryhard"] })).toBeCloseTo(
      decayPerDay(36, p) * 1.25,
    );
  });
  it("training formula and Prodigy apply to base and analysis", () => {
    const staff = { coach: 5, analyst: 5, hardware: 3, screen: 3, slots: 5 };
    expect(trainingGain(17, 20, staff, p, true).total).toBeCloseTo(3.66);
    expect(
      trainingGain(17, 20, staff, { ...p, specials: ["prodigy"] }, true).total,
    ).toBeCloseTo(4.575);
    expect(trainingGain(30, 95, staff, p, true, false).total).toBe(0);
  });
  it("new heart thresholds and leadership", () => {
    expect(heart(p, 599)?.name).toBe("Golden");
    expect(heart(p, 600)?.bonus).toBe(0.06);
    expect(heart(p, 800)?.name).toBe("Diamond");
    expect(heart({ ...p, heartFixed: "Fire" }, 0)?.bonus).toBe(0.06);
    expect(heart(p)).toBeNull();
    expect(leadershipGain("league", p, true)).toBe(24);
    expect(leadershipGain("tournament", p, true)).toBe(12);
    expect(leadershipGain("ladder", p, true)).toBe(7);
  });
  it("cap and nonlinear rating", () => {
    expect(effectiveSkills(sk, p, { aim: 30 }).aim).toBe(110);
    expect(
      impactRating(
        Object.fromEntries(Object.keys(sk).map((k) => [k, 110])) as Skills,
      ),
    ).toBeCloseTo(100);
    expect(marginal({ ...sk, hand: 100 }, "hand")).toBeGreaterThan(
      marginal({ ...sk, hand: 70 }, "hand"),
    );
  });
  it("birthday and season boundaries", () => {
    expect(addDays({ season: 17, day: 35 }, 1)).toEqual({ season: 18, day: 1 });
    expect(
      ageAt(30, 15, { season: 17, day: 14 }, { season: 17, day: 15 }),
    ).toBe(31);
  });
  it("analysis conflict", () => {
    const b = {
      id: "a",
      playerId: "p",
      startSeason: 17,
      startDay: 32,
      durationDays: 7,
    };
    expect(validateAnalysis([b], "start-season")).toEqual([]);
    expect(
      validateAnalysis([b, { ...b, id: "b", playerId: "q" }], "start-season")
        .length,
    ).toBeGreaterThan(0);
    expect(
      validateAnalysis([{ ...b, durationDays: 3 }], "start-season"),
    ).toEqual([]);
    expect(
      validateAnalysis(
        [
          { ...b, startDay: 1, durationDays: 3 },
          { ...b, id: "b", startDay: 8, durationDays: 3 },
          { ...b, id: "c", startDay: 15, durationDays: 3 },
        ],
        "start-season",
      ).length,
    ).toBeGreaterThan(0);
  });
  it("gear consumption exceptions", () => {
    expect(consumesGear("eos", true)).toBe(false);
    expect(consumesGear("scrim", true)).toBe(false);
    expect(consumesGear("league", true)).toBe(true);
  });
  it("migration preserves stale snapshot and unknown points", () => {
    const w = migrate({
      players: [p],
      dataSeason: 12,
      dataDay: 22,
      currentSeason: 17,
      currentDay: 29,
      teamName: "Test",
    });
    expect(w.snapshot).toEqual({ season: 12, day: 22 });
    expect(w.players[0]?.professionalPoints).toBeNull();
    expect(w.legacy).toBeDefined();
  });
  it("academy stops at 20", () => {
    const result = project(
      { ...p, age: 19, day: 15, source: "academy" },
      { season: 17, day: 14 },
      { season: 17, day: 30 },
      DEFAULT_ASSUMPTIONS,
    );
    expect(result.status).toBe("transfer-listed");
  });
});
import { parseInventoryClipboard, optimizeGear } from "../src/domain/gear";
import { projectTeam } from "../src/domain/team";
import { blank, mergePlayers } from "../src/data/workspace";
describe("integration", () => {
  it("preserves partial import and original IDs", () => {
    const x = {
      ...p,
      professionalPoints: 620,
      limitPlan: { "19": "aim" as const },
    };
    const merged = mergePlayers(
      [x],
      [
        {
          ...p,
          id: "new",
          skills: { aim: 96 },
          limits: {},
          specials: [],
          professionalPoints: null,
        },
      ],
    );
    expect(merged[0]?.id).toBe(p.id);
    expect(merged[0]?.skills.hand).toBe(95);
    expect(merged[0]?.professionalPoints).toBe(620);
  });
  it("parses special gear and assigns unique items", () => {
    const items = parseInventoryClipboard(
      "Item\nAurora 3330\nAurora 3330 Grip\n2026-12-01\n10\n+2 Handling\nTest\nSell",
    );
    expect(items.length).toBe(1);
    expect(items[0]?.boosts.hand).toBe(2);
    expect(items[0]?.uses).toBe(10);
    const reco = optimizeGear(
      [
        { p, base: sk, heartBonus: 0 },
        { p: { ...p, id: "q" }, base: sk, heartBonus: 0 },
      ],
      items,
      "inventory",
    );
    expect(Object.values(reco.loadouts).flat().length).toBe(1);
  });
  it("consumes equipped gear only in eligible matches", () => {
    const i = {
      id: "g",
      name: "Test gear",
      slot: "mouse" as const,
      boosts: { aim: 5 },
      uses: 1,
    };
    const w = blank();
    w.snapshot = { season: 17, day: 1 };
    w.players = [{ ...p, training: false, age: 24, gear: { mouse: "g" } }];
    w.lineup = ["p"];
    w.inventory = [i];
    w.matches = [
      {
        date: { season: 17, day: 2 },
        type: "league",
        playerIds: ["p"],
        gearEnabled: true,
      },
    ];
    const now = projectTeam(w, w.snapshot)[0]?.result,
      then = projectTeam(w, { season: 17, day: 2 })[0]?.result;
    expect(now?.status !== "incomplete" && now?.effective.aim).toBe(100);
    expect(then?.status !== "incomplete" && then?.effective.aim).toBe(95);
  });
  it("allocates only one team performance review pool", () => {
    const w = blank();
    w.snapshot = { season: 17, day: 1 };
    w.players = [
      { ...p, age: 24, training: false },
      { ...p, id: "q", age: 24, training: false },
    ];
    w.lineup = ["p", "q"];
    w.matches = [
      { date: { season: 17, day: 2 }, type: "league", playerIds: ["p", "q"] },
    ];
    const r = projectTeam(w, { season: 17, day: 3 });
    const sum = r.reduce(
      (n, x) => n + (x.result.status === "incomplete" ? 0 : x.result.review),
      0,
    );
    expect(sum).toBeCloseTo(1);
  });
  it("rejects premature academy graduation", () => {
    const r = project(
      { ...p, age: 17, source: "academy", graduation: { season: 17, day: 16 } },
      { season: 17, day: 15 },
      { season: 17, day: 17 },
      DEFAULT_ASSUMPTIONS,
    );
    expect(r.status).toBe("academy");
  });
});

describe("V1 migration compatibility", () => {
  it("retains branding, horizon, candidate intentions, custom weights, gear and original export", () => {
    const v1 = {
      version: "1.1.0-rc.14.6.12-gear-safe",
      teamName: "Fixture",
      communityName: "Test community",
      teamLogoData: "data:image/png;base64,abc",
      teamBannerUrl: "https://example.com/banner.png",
      dataSeason: 17,
      dataDay: 29,
      projectionHorizon: 8,
      players: [
        {
          ...p,
          heartFixed: "Platinium",
          games: 800,
          role: "entry",
          gear: { mouse: "inv1" },
        },
      ],
      candidatePool: [
        {
          ...p,
          id: "candidate",
          source: "academy",
          intent: "starter",
          compareTo: "p",
          plannedRole: "watch",
          postAnalysisWeeks: 2,
          limitPlan: { "19": "aim" },
        },
      ],
      analysisBlocks: [
        {
          id: "b",
          playerId: "p",
          startSeason: 17,
          startDay: 32,
          durationDays: 7,
        },
      ],
      coef: { aim: 1.7 },
      hearts: { Platinum: 0.08 },
      gearInventory: [
        {
          uid: "inv1",
          name: "Aurora Grip",
          slot: "mouse",
          durability: 12,
          boosts: { hand: 2 },
          equippedBy: "Test",
        },
      ],
      engine: { trainingPerDay: 0.8 },
    };
    const w = migrate(v1);
    expect(w.legacy).toEqual(v1);
    expect(w.teamLogoData).toBe(v1.teamLogoData);
    expect(w.communityName).toBe(v1.communityName);
    expect(w.projectionDays).toBe(280);
    expect(w.players[0]?.heartFixed).toBe("Diamond");
    expect(w.players[0]?.role).toBeUndefined();
    expect(w.candidatePool[0]?.intent).toBe("starter");
    expect(w.candidatePool[0]?.compareTo).toBe("p");
    expect(w.candidatePool[0]?.limitPlan).toEqual({ "19": "aim" });
    expect(w.inventory[0]?.uses).toBe(12);
    expect(w.assumptions.weights.aim).toBe(1.7);
    expect(w.analysisBlocks).toEqual(v1.analysisBlocks);
    expect(migrate(JSON.parse(JSON.stringify(w))).legacy).toEqual(v1);
    expect(w.migrationWarnings.length).toBeGreaterThan(0);
  });
  it("does not silently invent dates for very old plans", () => {
    const w = migrate({ players: [p], analysisPlan: { 17: { p: 2 } } });
    expect(w.migrationWarnings.some((x) => x.includes("no exact dates"))).toBe(
      true,
    );
    expect(w.legacy?.analysisPlan).toEqual({ 17: { p: 2 } });
  });
});

import { CATALOG } from "../src/domain/gear";
it("uses the current Mintaka bonus checked in the official shop", () => {
  expect(CATALOG.find((i) => i.id === "mintaka")?.boosts).toEqual({
    det: 2,
    mov: 2,
  });
});

import { equipped, loadoutRating } from "../src/domain/gear";
it("retains observed equipped gear when owned inventory is incomplete", () => {
  const equippedPlayer = {
    ...p,
    gear: { mouse: "aurora", keyboard: "alnitak" },
  };
  const rows = [
    { p: equippedPlayer, base: sk, heartBonus: 0 },
    { p: { ...equippedPlayer, id: "other" }, base: sk, heartBonus: 0 },
  ];
  const r = optimizeGear(rows, [], "inventory", 1);
  expect(r.loadouts.p?.map((i) => i.id)).toEqual(["aurora", "alnitak"]);
  expect(r.loadouts.other?.map((i) => i.id)).toEqual(["aurora", "alnitak"]);
  const before = rows.reduce(
    (n, row) => n + loadoutRating(row.p, sk, equipped(row.p, [])),
    0,
  );
  const after = rows.reduce(
    (n, row) => n + loadoutRating(row.p, sk, r.loadouts[row.p.id] ?? []),
    0,
  );
  expect(after).toBeGreaterThanOrEqual(before);
});
it("does not duplicate an observed catalog item onto another player", () => {
  const rows = [
    { p: { ...p, gear: { mouse: "aurora" } }, base: sk, heartBonus: 0 },
    { p: { ...p, id: "other", gear: {} }, base: sk, heartBonus: 0 },
  ];
  const r = optimizeGear(rows, [], "inventory");
  expect(r.loadouts.other).toEqual([]);
});
it("does not count a simulated special as owned inventory", () => {
  const r = optimizeGear(
    [
      {
        p: { ...p, gear: { mouse: "sim_aurora_precision" } },
        base: sk,
        heartBonus: 0,
      },
    ],
    [],
    "inventory",
  );
  expect(r.loadouts.p).toEqual([]);
});
