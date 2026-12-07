import {
  SKILLS,
  type GearItem,
  type PartialSkills,
  type Skills,
  type Player,
  type MatchType,
  type Slot,
  type Skill,
} from "./types";
import { consumesGear } from "./rules";
import { effectiveSkills } from "./projection";
import { impactRating } from "./rating";
export const SLOTS: Slot[] = ["mouse", "mousepad", "headset", "keyboard"];
// Regular shop checked directly on 2026-12-07. Unknown owned durability is
// deliberately not replaced with the full durability of a newly purchased item.
const SHOP_PRICES: Record<string, number> = {
  aquila_fly: 2625,
  cyborg: 3625,
  hero: 3375,
  aurora: 1750,
  armageddon: 2250,
  aj_pad: 3250,
  noctron: 3000,
  citus: 1750,
  singularity: 2500,
  enigma: 3875,
  gemini: 3500,
  pentagon: 2000,
  alnitak: 3125,
  quasar_rgb: 4125,
  pulsar: 3875,
  mintaka: 2250,
};
export const CATALOG: GearItem[] = [
  ["aquila_fly", "Aquila Fly", "mouse", { aim: 2, hand: 1 }],
  ["cyborg", "Cyborg", "mouse", { hand: 1, quick: 2 }],
  ["hero", "Hero", "mouse", { aim: 1, hand: 1, quick: 1 }],
  ["aurora", "Aurora", "mouse", { aim: 1, quick: 2 }],
  ["armageddon", "Armageddon", "mousepad", { aim: 1, hand: 3 }],
  ["aj_pad", "AJ Pad", "mousepad", { hand: 3, quick: 1 }],
  ["noctron", "Noctron", "mousepad", { aim: 1, quick: 2 }],
  ["citus", "Citus", "mousepad", { aim: 1, hand: 1, quick: 1 }],
  ["singularity", "Singularity", "headset", { awa: 1, tp: 2, gms: 1 }],
  ["enigma", "Enigma", "headset", { awa: 2, tp: 1 }],
  ["gemini", "Gemini", "headset", { awa: 2, gms: 1 }],
  ["pentagon", "Pentagon", "headset", { awa: 1, tp: 1, gms: 2 }],
  ["alnitak", "Alnitak", "keyboard", { det: 3, mov: 1 }],
  ["quasar_rgb", "Quasar RGB", "keyboard", { det: 3 }],
  ["pulsar", "Pulsar", "keyboard", { det: 1, mov: 4 }],
  ["mintaka", "Mintaka", "keyboard", { det: 2, mov: 2 }],
].map(
  ([id, name, slot, boosts]) =>
    ({
      id,
      name,
      slot,
      boosts,
      uses: null,
      cost: SHOP_PRICES[String(id)],
    }) as GearItem,
);
export function remainingUses(
  item: GearItem,
  matches: { type: MatchType; enabled: boolean }[],
) {
  return item.uses === null
    ? null
    : Math.max(
        0,
        item.uses -
          matches.filter((m) => consumesGear(m.type, m.enabled)).length,
      );
}
export function boostsFor(items: GearItem[]) {
  const boosts: PartialSkills = {};
  for (const item of items) {
    if (item.uses === 0) continue;
    for (const k of SKILLS)
      boosts[k] = (boosts[k] ?? 0) + (item.boosts[k] ?? 0);
  }
  return boosts;
}
const SUFFIXES: Record<string, [Skill, number]> = {
  precision: ["aim", 1],
  grip: ["hand", 2],
  edge: ["quick", 1],
  resolve: ["det", 1],
  hawk: ["awa", 1],
  synergy: ["tp", 4],
  oracle: ["gms", 4],
  swift: ["mov", 4],
};
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const byName = (s: string) =>
  CATALOG.find(
    (i) => norm(i.name) === norm(s).replace("aurora 3330", "aurora"),
  );
export const SPECIAL_CATALOG: GearItem[] = CATALOG.flatMap((base) =>
  Object.entries(SUFFIXES).map(([suffix, [skill, bonus]]) => ({
    ...base,
    id: "sim_" + base.id + "_" + suffix,
    name: base.name + " " + suffix[0]!.toUpperCase() + suffix.slice(1),
    special: true,
    cost: undefined,
    boosts: { ...base.boosts, [skill]: (base.boosts[skill] ?? 0) + bonus },
  })),
);
export function resolveGear(id: string | undefined, inventory: GearItem[]) {
  if (!id) return undefined;
  return [...inventory, ...CATALOG, ...SPECIAL_CATALOG].find(
    (i) =>
      i.id === id ||
      i.id === id.replace(/^theory_/, "sim_").replace(/^shop_/, ""),
  );
}
export function equipped(p: Player, inventory: GearItem[]) {
  return SLOTS.flatMap((slot) => {
    const item = resolveGear(p.gear?.[slot], inventory);
    return item && item.slot === slot ? [item] : [];
  });
}
export function parseInventoryClipboard(raw: string): GearItem[] {
  const headers = new Set([
    "Item",
    "Bought On",
    "Durability",
    "Stat increase",
    "Equipped by",
    "Action",
  ]);
  const tokens = raw
      .split(/\t|\r?\n/)
      .map((x) => x.trim())
      .filter((x) => x && !headers.has(x)),
    out: GearItem[] = [];
  const skillLabels: Record<string, Skill> = {
    aim: "aim",
    handling: "hand",
    quickness: "quick",
    determination: "det",
    awareness: "awa",
    teamplay: "tp",
    gamesense: "gms",
    movement: "mov",
  };
  let block: string[] = [];
  const flush = () => {
    const d = block.findIndex((x) => /^\d{4}-\d{2}-\d{2}$/.test(x));
    if (d < 0) {
      block = [];
      return;
    }
    const names = block.slice(0, d),
      name = names.at(-1) ?? "",
      suffix = norm(name).split(" ").at(-1) ?? "",
      definition = SUFFIXES[suffix];
    const base =
      byName(definition ? name.slice(0, name.lastIndexOf(" ")) : name) ??
      byName(names[0] ?? "");
    if (!base) {
      block = [];
      return;
    }
    const spec = definition
      ? SPECIAL_CATALOG.find((x) => x.id === "sim_" + base.id + "_" + suffix)
      : undefined;
    const boosts = { ...(spec ?? base).boosts };
    const rest = block.slice(d + 1),
      uses = /^\d+$/.test(rest[0] ?? "") ? Number(rest.shift()) : null;
    const explicit: PartialSkills = {};
    for (const line of rest) {
      const m = line.match(/^\+?(\d+)\s+([a-z]+)$/i);
      if (m && skillLabels[norm(m[2]!)])
        explicit[skillLabels[norm(m[2]!)]!] = Number(m[1]);
    }
    const owner = rest
      .filter((x) => x !== "Equip" && x !== "Sell" && !/^\+?\d+/.test(x))
      .at(-1);
    out.push({
      ...base,
      id: crypto.randomUUID(),
      name: name || base.name,
      boosts: Object.keys(explicit).length
        ? { ...boosts, ...explicit }
        : boosts,
      uses,
      equippedBy: owner,
      special: !!definition,
    });
    block = [];
  };
  for (const token of tokens) {
    block.push(token);
    if (token === "Sell") flush();
  }
  if (block.length) flush();
  return out;
}
export function loadoutRating(
  p: Player,
  base: Skills,
  items: GearItem[],
  heartBonus = 0,
  leaderBonus = 0,
  morale = 0,
) {
  if (new Set(items.map((x) => x.slot)).size !== items.length)
    throw new Error("Duplicate gear slot");
  return impactRating(
    effectiveSkills(base, p, boostsFor(items), morale, heartBonus, leaderBonus),
  );
}
// Bounded beam search across whole roster; inventory instances are exclusive, shop types reusable.
export function optimizeGear(
  players: {
    p: Player;
    base: Skills;
    heartBonus: number;
    leaderBonus?: number;
    morale?: number;
  }[],
  inventory: GearItem[],
  mode: "inventory" | "shop" | "theory",
  width = 80,
  budget: number | null = null,
) {
  type Candidate = {
    loadouts: Record<string, GearItem[]>;
    used: Set<string>;
    score: number;
    cost: number;
  };
  let beam: Candidate[] = [
    { loadouts: {}, used: new Set(), score: 0, cost: 0 },
  ];
  const baseline: Candidate = {
    loadouts: {},
    used: new Set(),
    score: 0,
    cost: 0,
  };
  let validBaseline = true;
  const usable = (item: GearItem) =>
    item.uses !== 0 &&
    (mode !== "inventory" ||
      inventory.some((i) => i.id === item.id) ||
      !item.id.startsWith("sim_"));
  for (const row of players) {
    const items = equipped(row.p, inventory).filter(usable);
    baseline.loadouts[row.p.id] = items;
    for (const item of items)
      if (inventory.some((i) => i.id === item.id)) {
        if (baseline.used.has(item.id)) validBaseline = false;
        baseline.used.add(item.id);
      }
    baseline.score +=
      loadoutRating(
        row.p,
        row.base,
        items,
        row.heartBonus,
        row.leaderBonus,
        row.morale,
      ) -
      loadoutRating(
        row.p,
        row.base,
        [],
        row.heartBonus,
        row.leaderBonus,
        row.morale,
      );
  }
  for (const row of players) {
    const { p, base, heartBonus } = row;
    for (const slot of SLOTS) {
      // Preserve current-owner observations without inventing tradable stock.
      const retained = equipped(p, inventory).filter(
        (item) => item.slot === slot && usable(item),
      );
      const pool = [
        ...new Map(
          [
            ...retained,
            ...inventory.filter((x) => x.slot === slot && x.uses !== 0),
            ...(mode !== "inventory" && budget === null
              ? [
                  ...CATALOG,
                  ...(mode === "theory" ? SPECIAL_CATALOG : []),
                ].filter((x) => x.slot === slot)
              : []),
          ].map((item) => [item.id, item]),
        ).values(),
      ];
      const next: Candidate[] = [];
      for (const state of beam) {
        for (const item of [null, ...pool]) {
          if (
            item &&
            state.used.has(item.id) &&
            inventory.some((x) => x.id === item.id)
          )
            continue;
          const old = state.loadouts[p.id] ?? [],
            items = item ? [...old, item] : old;
          const cost =
            state.cost +
            (item &&
            !retained.some((owned) => owned.id === item.id) &&
            !inventory.some((owned) => owned.id === item.id)
              ? (item.cost ?? 0)
              : 0);
          if (budget !== null && cost > budget) continue;
          const used = new Set(state.used);
          if (item && inventory.some((x) => x.id === item.id))
            used.add(item.id);
          next.push({
            loadouts: { ...state.loadouts, [p.id]: items },
            used,
            cost,
            score:
              state.score +
              loadoutRating(
                p,
                base,
                items,
                heartBonus,
                row.leaderBonus,
                row.morale,
              ) -
              loadoutRating(
                p,
                base,
                old,
                heartBonus,
                row.leaderBonus,
                row.morale,
              ),
          });
        }
      }
      beam = next
        .sort((a, b) => b.score - a.score || a.cost - b.cost)
        .slice(0, width);
    }
  }
  const best = beam[0] ?? baseline;
  return validBaseline && baseline.score > best.score ? baseline : best;
}
