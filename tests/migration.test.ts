import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  migrate,
  normalizePlayer,
  parsePlayers,
  mergePlayers,
  blank,
} from "../src/data/workspace";
import { SKILLS } from "../src/domain/types";
import { projectTeam } from "../src/domain/team";
const skill = Object.fromEntries(SKILLS.map((k) => [k, 90]));
const player = {
  id: "p",
  name: "Fixture",
  age: 25,
  day: 15,
  skills: skill,
  limits: Object.fromEntries(SKILLS.map((k) => [k, 100])),
  specials: [],
  games: 400,
  xp: 20,
  ls: 10,
};
describe("real historical V1 JSON layouts", () => {
  for (let version = 0; version < 4; version++) {
    const raw = JSON.parse(
      readFileSync(
        new URL("./fixtures/v1-" + version + ".json", import.meta.url),
        "utf8",
      ),
    );
    it(
      "migrates historical layout " +
        version +
        " with lossless archive and V2 round trip",
      () => {
        const w = migrate(raw);
        expect(w.players.map((p) => p.id)).toEqual(
          raw.players.map((p: any) => p.id),
        );
        expect(w.legacy).toEqual(raw);
        expect(w.players.map((p) => p.skills)).toEqual(
          raw.players.map((p: any) => p.skills),
        );
        expect(w.candidatePool.map((p) => p.limitPlan)).toEqual(
          (raw.candidatePool ?? []).map((p: any) => p.limitPlan ?? {}),
        );
        const twice = migrate(JSON.parse(JSON.stringify(w)));
        expect(twice).toEqual(w);
        expect(projectTeam(w, w.snapshot)).toHaveLength(raw.players.length);
      },
    );
  }
});
describe("migration and import boundaries", () => {
  it("keeps numeric IDs and all references stable", () => {
    const w = migrate({
      players: [{ ...player, id: 123 }],
      candidatePool: [{ ...player, id: 456, compareTo: 123 }],
      analysisBlocks: [
        {
          id: 789,
          playerId: 123,
          startSeason: 17,
          startDay: 30,
          durationDays: 7,
        },
      ],
      leaderId: 123,
    });
    expect(w.players[0]?.id).toBe("123");
    expect(w.candidatePool[0]?.compareTo).toBe("123");
    expect(w.analysisBlocks[0]?.playerId).toBe("123");
    expect(w.leaderId).toBe("123");
  });
  it("maps all renamed catalog identifiers including special simulations", () => {
    const w = migrate({
      players: [
        {
          ...player,
          gear: {
            mouse: "aquila",
            mousepad: "ajpad",
            keyboard: "sim_quasar_precision",
          },
        },
      ],
    });
    expect(w.players[0]?.gear).toEqual({
      mouse: "aquila_fly",
      mousepad: "aj_pad",
      keyboard: "sim_quasar_rgb_precision",
    });
  });
  it("retains gear referenced only by an old recommendation", () => {
    const item = {
      uid: "inventory-1",
      slot: "mouse",
      name: "Special item",
      boosts: { aim: 4 },
      durability: 15,
    };
    const w = migrate({
      players: [{ ...player, gear: { mouse: "inventory-1" } }],
      gearRecommendation: [{ items: { mouse: item } }],
    });
    expect(w.inventory[0]?.id).toBe("inventory-1");
    expect(w.inventory[0]?.uses).toBe(15);
  });
  it("rejects duplicate player IDs", () =>
    expect(() => migrate({ players: [player, player] })).toThrow(
      "Duplicate player IDs",
    ));
  it("rejects duplicate inventory IDs", () =>
    expect(() =>
      migrate({
        players: [],
        inventory: [
          { id: "a", slot: "mouse" },
          { id: "a", slot: "mouse" },
        ],
      }),
    ).toThrow("Duplicate inventory IDs"));
  it("rejects duplicate analysis IDs", () => {
    const b = {
      id: "b",
      playerId: "p",
      startSeason: 17,
      startDay: 1,
      durationDays: 7,
    };
    expect(() =>
      migrate({ players: [player], analysisBlocks: [b, b] }),
    ).toThrow("Duplicate analysis IDs");
  });
  it("rejects orphaned V2 sessions instead of silently removing them", () => {
    const w = blank();
    expect(() =>
      migrate({
        ...w,
        analysisBlocks: [
          {
            id: "b",
            playerId: "missing",
            startSeason: 17,
            startDay: 1,
            durationDays: 7,
          },
        ],
      }),
    ).toThrow("Invalid V2 backup");
  });
  it("reports orphaned V1 sessions and keeps their original data", () => {
    const raw = {
      players: [player],
      analysisBlocks: [
        {
          id: "b",
          playerId: "missing",
          startSeason: 17,
          startDay: 1,
          durationDays: 7,
        },
      ],
    };
    const w = migrate(raw);
    expect(w.legacy).toEqual(raw);
    expect(w.migrationWarnings.some((s) => s.includes("missing players"))).toBe(
      true,
    );
  });
  it("rejects future schema versions", () =>
    expect(() => migrate({ players: [], schemaVersion: 3 })).toThrow(
      "Unsupported backup schema",
    ));
  it("normalizes invalid legacy weights so projections stay finite", () => {
    const w = migrate({
      players: [player],
      coef: { aim: "invalid", quick: -10 },
    });
    expect(w.assumptions.weights.aim).toBeGreaterThan(0);
    expect(w.assumptions.weights.quick).toBe(0);
  });
  it("keeps manual observations after a partial CPL paste", () => {
    const old = normalizePlayer({
      ...player,
      professionalPoints: 720,
      heartFixed: "Diamond",
      specials: ["prodigy"],
      limitPlan: { 20: "aim" },
      intent: "starter",
      compareTo: "q",
      focus: "hand",
      training: false,
      gear: { keyboard: "alnitak" },
    });
    const raw =
      "Fixture\nFictional Person\n25yo (day 15)\nPrimary skills\nAurora 3330\nAim\n91\n/100";
    const incoming = parsePlayers(raw);
    expect(incoming).toHaveLength(1);
    const merged = mergePlayers([old], incoming)[0]!;
    expect(merged.id).toBe("p");
    expect(merged.skills.aim).toBe(91);
    expect(merged.skills.hand).toBe(90);
    expect(merged.professionalPoints).toBe(720);
    expect(merged.focus).toBe("hand");
    expect(merged.training).toBe(false);
    expect(merged.intent).toBe("starter");
    expect(merged.limitPlan).toEqual({ 20: "aim" });
    expect(merged.gear).toEqual({ mouse: "aurora", keyboard: "alnitak" });
  });
  it("handles two full profiles in one paste without mixing names", () => {
    const profile = (name: string) =>
      name +
      "\nFictional Person\n25yo (day 15)\nAim\n90\n/100\nHandling\n91\n/100";
    expect(
      parsePlayers(profile("Alpha") + "\n" + profile("Bravo")).map(
        (p) => p.name,
      ),
    ).toEqual(["Alpha", "Bravo"]);
  });
  it("retains manually entered unknown abilities and fields", () => {
    const p = normalizePlayer({
      ...player,
      specials: ["unmapped"],
      customNote: "Keep me",
    });
    expect(p.specials).toEqual(["unmapped"]);
    expect(p.customNote).toBe("Keep me");
  });
});
it("rejects invalid V2 observations instead of silently blanking them", () => {
  const w = blank();
  expect(() =>
    migrate({ ...w, players: [{ ...player, skills: { ...skill, aim: 120 } }] }),
  ).toThrow("Invalid V2 skills");
});
