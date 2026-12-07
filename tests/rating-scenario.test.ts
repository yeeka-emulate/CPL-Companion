import { describe, it, expect } from "vitest";
import { SKILLS, type Skills, type Player } from "../src/domain/types";
import { impactRating, marginal, utility } from "../src/domain/rating";
import {
  chooseFocus,
  effectiveSkills,
  project,
} from "../src/domain/projection";
import { DEFAULT_ASSUMPTIONS } from "../src/domain/rules";
import { blank } from "../src/data/workspace";
import { simulateReplacement } from "../src/domain/scenario";
const all = (n: number) =>
  Object.fromEntries(SKILLS.map((k) => [k, n])) as Skills;
const p: Player = {
  id: "p",
  name: "Starter",
  age: 25,
  day: 15,
  skills: all(95),
  limits: all(100),
  games: 400,
  professionalPoints: 400,
  xp: 20,
  ls: 10,
  specials: [],
  heartFixed: null,
};
describe("common nonlinear rating", () => {
  for (const k of SKILLS)
    it(k + " is monotonic across the complete range", () => {
      let prior = -1;
      for (let value = 0; value <= 110; value++) {
        const score = impactRating({ ...all(95), [k]: value });
        expect(score).toBeGreaterThanOrEqual(prior - 1e-8);
        prior = score;
      }
    });
  it("does not invent awareness gains below its active threshold", () =>
    expect(utility("awa", 89)).toBe(utility("awa", 60)));
  it("preserves the aim plateau from 60 through 90", () =>
    expect(utility("aim", 89)).toBe(utility("aim", 60)));
  it("rewards strong handling more than a generic +1 anywhere", () =>
    expect(marginal({ ...all(95), hand: 98 }, "hand")).toBeGreaterThan(
      marginal({ ...all(95), hand: 70 }, "hand"),
    ));
  it("clips marginal benefits at GE 110", () =>
    expect(marginal(all(110), "aim", 5)).toBe(0));
  it("chooses a useful uncapped skill with boosts present", () => {
    const sk = { ...all(100), aim: 99, hand: 98 },
      lim = all(100);
    const score = (s: Skills) =>
      impactRating(effectiveSkills(s, p, { aim: 20 }));
    expect(chooseFocus(sk, lim, p, score)).toBe("hand");
  });
  it("still trains across plateaus when that is the only attainable improvement", () => {
    const sk = { ...all(100), awa: 80 };
    expect(chooseFocus(sk, all(100), p)).toBe("awa");
  });
  it("reaches 100 at full effective skills", () =>
    expect(impactRating(all(110))).toBeCloseTo(100));
  it("never counts conditional Pusher as an unconditional boost", () =>
    expect(effectiveSkills(all(100), { ...p, specials: ["pusher"] })).toEqual(
      all(100),
    ));
  it("stops projected gains exactly at retirement", () => {
    const r = project(
      { ...p, age: 39, day: 2 },
      { season: 17, day: 1 },
      { season: 17, day: 10 },
      DEFAULT_ASSUMPTIONS,
    );
    expect(r.status).toBe("retired");
    if (r.status !== "incomplete") expect(r.gross).toBe(0);
  });
});
describe("replacement scenario", () => {
  const fixture = () => {
    const w = blank();
    w.snapshot = { season: 17, day: 1 };
    w.players = [p];
    w.lineup = ["p"];
    w.leaderId = "p";
    w.candidatePool = [
      {
        ...p,
        id: "c",
        name: "Candidate",
        age: 21,
        skills: all(99),
        source: "transfer",
      },
    ];
    return w;
  };
  it("compares a replacement without mutating the workspace", () => {
    const w = fixture(),
      before = structuredClone(w);
    const r = simulateReplacement(w, "c", "p", w.snapshot, {
      season: 17,
      day: 8,
    });
    expect(r.replacement).toBeGreaterThan(r.baseline!);
    expect(w).toEqual(before);
    expect(r.rows[0]?.p.id).toBe("c");
  });
  it("rejects an academy prospect who cannot graduate yet", () => {
    const w = fixture();
    w.candidatePool[0]!.age = 17;
    w.candidatePool[0]!.source = "academy";
    expect(() =>
      simulateReplacement(w, "c", "p", w.snapshot, { season: 17, day: 8 }),
    ).toThrow("Candidate must be active");
  });
  it("rejects arrival after the projection target", () => {
    const w = fixture();
    expect(() =>
      simulateReplacement(
        w,
        "c",
        "p",
        { season: 18, day: 1 },
        { season: 17, day: 8 },
      ),
    ).toThrow("Arrival must be between");
  });
});

import { planArrivalAnalysis } from "../src/domain/arrival";
import { suggestAnalysis } from "../src/domain/team";
describe("retained V1 planning intentions", () => {
  it("books post-arrival intentions without overlapping the shared calendar", () => {
    const w = blank();
    w.snapshot = { season: 17, day: 1 };
    w.players = [p];
    w.candidatePool = [
      { ...p, id: "c", source: "transfer", postAnalysisWeeks: 2 },
    ];
    const blocks = planArrivalAnalysis(w, w.candidatePool[0]!);
    expect(blocks).toHaveLength(2);
    expect(blocks[1]!.startDay - blocks[0]!.startDay).toBe(7);
    expect(w.analysisBlocks).toEqual([]);
  });
  it("requires explicit academy graduation before booking", () => {
    const w = blank();
    expect(() =>
      planArrivalAnalysis(w, { ...p, source: "academy", postAnalysisWeeks: 1 }),
    ).toThrow("planned graduation");
  });
  it("does not allocate analysis excluded by a retained seasonal plan", () => {
    const w = blank();
    w.snapshot = { season: 17, day: 1 };
    w.players = [p];
    w.lineup = ["p"];
    w.analysisIntentions = { 17: { p: 0 } };
    expect(suggestAnalysis(w, 7)).toEqual([]);
  });
});

import { trainingRoster } from "../src/domain/team";
it("retired or missing players never consume a training slot", () => {
  const w = blank();
  w.assumptions.staff.slots = 1;
  w.players = [
    { ...p, age: 40 },
    { ...p, id: "bench", age: 21 },
  ];
  w.lineup = ["missing", "p"];
  expect([...trainingRoster(w)]).toEqual(["bench"]);
});
