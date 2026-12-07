import {
  SKILLS,
  type Workspace,
  type Player,
  type PartialSkills,
  type GameDate,
  type GearItem,
  type AnalysisBlock,
  type ScheduledMatch,
  type Skill,
  type Slot,
} from "../domain/types";
import { DEFAULT_ASSUMPTIONS } from "../domain/rules";
import { absolute, todayCpl } from "../domain/calendar";
import { CATALOG, SLOTS } from "../domain/gear";
const obj = (x: unknown): Record<string, unknown> =>
  x && typeof x === "object" && !Array.isArray(x)
    ? (x as Record<string, unknown>)
    : {};
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const num = (x: unknown): number | null =>
  typeof x === "number" && Number.isFinite(x)
    ? x
    : typeof x === "string" && x.trim() !== "" && Number.isFinite(Number(x))
      ? Number(x)
      : null;
const str = (x: unknown, f = "") => (typeof x === "string" ? x : f);
const identifier = (x: unknown) =>
  typeof x === "string"
    ? x
    : typeof x === "number" && Number.isSafeInteger(x)
      ? String(x)
      : "";
const gearId = (x: string) =>
  x === "none"
    ? ""
    : x
        .replace(/^aquila$/, "aquila_fly")
        .replace(/^ajpad$/, "aj_pad")
        .replace(/^quasar$/, "quasar_rgb")
        .replace(/^sim_aquila_/, "sim_aquila_fly_")
        .replace(/^sim_ajpad_/, "sim_aj_pad_")
        .replace(/^sim_quasar_/, "sim_quasar_rgb_");
export const uid = () => crypto.randomUUID();
export function blank(): Workspace {
  return {
    schemaVersion: 2,
    teamName: "My Team",
    theme: "cpl",
    communityName: "",
    teamLogoUrl: "",
    teamLogoData: "",
    teamBannerUrl: "",
    teamBannerData: "",
    projectionDays: 35,
    migrationWarnings: [],
    snapshot: todayCpl(),
    players: [],
    candidatePool: [],
    analysisBlocks: [],
    matches: [],
    inventory: [],
    assumptions: structuredClone(DEFAULT_ASSUMPTIONS),
    leaderId: null,
    lineup: [],
  };
}
function skillMap(x: unknown): PartialSkills {
  const o = obj(x),
    out: PartialSkills = {};
  for (const k of SKILLS) {
    const v = num(o[k]);
    if (v !== null && v >= 0 && v <= 100) out[k] = v;
  }
  return out;
}
function date(x: unknown, fallback: GameDate) {
  const o = obj(x),
    d = {
      season: num(o.season) ?? fallback.season,
      day: num(o.day) ?? fallback.day,
    };
  absolute(d);
  return d;
}
export function normalizePlayer(x: unknown): Player {
  const p = { ...obj(x) };
  delete p.role;
  const name = str(p.name).trim();
  if (!name) throw new Error("Player name missing");
  const gear = obj(p.gear),
    loadout: Player["gear"] = {};
  for (const slot of SLOTS)
    if (typeof gear[slot] === "string")
      loadout[slot] = gearId(String(gear[slot]));
  const limitPlan: Record<string, Skill> = {};
  for (const [age, k] of Object.entries(obj(p.limitPlan)))
    if (SKILLS.includes(k as Skill)) limitPlan[age] = k as Skill;
  const age = num(p.age),
    day = num(p.day);
  const heartName = str(p.heartFixed);
  const heartFixed = heartName === "Platinium" ? "Platinum" : heartName || null;
  return {
    ...p,
    id: identifier(p.id) || uid(),
    name,
    age:
      age !== null && Number.isInteger(age) && age >= 13 && age <= 42
        ? age
        : null,
    day:
      day !== null && Number.isInteger(day) && day >= 1 && day <= 35
        ? day
        : null,
    skills: skillMap(p.skills),
    limits: skillMap(p.limits),
    games: num(p.games),
    professionalPoints: num(p.professionalPoints),
    xp: num(p.xp),
    ls: num(p.ls),
    fame: num(p.fame),
    specials: arr(p.specials).filter((x): x is string => typeof x === "string"),
    heartFixed,
    gear: loadout,
    limitPlan,
    compareTo: identifier(p.compareTo) || null,
    focus: SKILLS.includes(p.focus as Skill) ? (p.focus as Skill) : undefined,
    training: p.training !== false,
    graduation: p.graduation ? date(p.graduation, todayCpl()) : undefined,
  };
}
function inventoryItem(x: unknown): GearItem {
  const o = obj(x),
    slot = str(o.slot) as Slot;
  if (!SLOTS.includes(slot)) throw new Error("Unknown gear category");
  const boosts: PartialSkills = {};
  for (const k of SKILLS) {
    const v = num(obj(o.boosts)[k]);
    if (v !== null) boosts[k] = v;
  }
  return {
    id: identifier(o.uid) || identifier(o.id) || uid(),
    name: str(o.name, "Unknown gear"),
    slot,
    boosts,
    uses: num(o.uses) ?? num(o.durability),
    cost: num(o.cost) ?? undefined,
    equippedBy: str(o.equippedBy) || undefined,
    special: !!(o.special ?? o.isSpecial),
  };
}
export function migrate(x: unknown): Workspace {
  const raw = obj(x);
  if (!Array.isArray(raw.players))
    throw new Error("Not a Companion backup: players array missing");
  if (raw.schemaVersion !== undefined && raw.schemaVersion !== 2)
    throw new Error("Unsupported backup schema");
  if (raw.schemaVersion === 2)
    for (const value of [...arr(raw.players), ...arr(raw.candidatePool)]) {
      const p = obj(value);
      for (const field of ["skills", "limits"])
        for (const [key, value] of Object.entries(obj(p[field])))
          if (
            SKILLS.includes(key as Skill) &&
            (num(value) === null || num(value)! < 0 || num(value)! > 100)
          )
            throw new Error(
              "Invalid V2 " + field + " value for " + str(p.name, "player"),
            );
      for (const [key, min, max] of [
        ["age", 13, 42],
        ["day", 1, 35],
      ] as const)
        if (
          p[key] !== null &&
          p[key] !== undefined &&
          (num(p[key]) === null ||
            !Number.isInteger(num(p[key])) ||
            num(p[key])! < min ||
            num(p[key])! > max)
        )
          throw new Error(
            "Invalid V2 " + key + " for " + str(p.name, "player"),
          );
    }
  const old = raw.schemaVersion !== 2,
    w = blank(),
    a = obj(raw.assumptions),
    engine = obj(raw.engine),
    staff = obj(a.staff);
  w.teamName = str(raw.teamName, "My Team");
  w.theme = raw.theme === "legacy" ? "legacy" : "cpl";
  for (const key of [
    "communityName",
    "teamLogoUrl",
    "teamLogoData",
    "teamBannerUrl",
    "teamBannerData",
  ] as const)
    w[key] = str(raw[key]);
  w.projectionDays = Math.max(
    0,
    Math.min(
      1050,
      Math.round(
        num(raw.projectionDays) ??
          (old && num(raw.projectionHorizon) !== null
            ? num(raw.projectionHorizon)! * 35
            : 35),
      ),
    ),
  );
  w.migrationWarnings = arr(raw.migrationWarnings).filter(
    (x): x is string => typeof x === "string",
  );
  const warn = (message: string) => {
    if (!w.migrationWarnings.includes(message))
      w.migrationWarnings.push(message);
  };
  if (
    old &&
    Object.keys(obj(raw.analysisPlan)).length &&
    !arr(raw.analysisBlocks).length
  )
    warn(
      "Older season-only analysis plan has no exact dates. Original values retained in the V1 archive; recreate dated sessions.",
    );
  if (old && raw.engine)
    warn(
      "Legacy training constants are archived; staff and facilities must be checked against your actual CPL setup.",
    );
  if (
    old &&
    arr(raw.players).some(
      (x) =>
        num(obj(x).games) !== null && num(obj(x).professionalPoints) === null,
    )
  )
    warn(
      "V1 match counts retained. Confirm professional points or enable the explicit legacy heart estimate.",
    );
  if (
    old &&
    arr(raw.candidatePool).some(
      (x) =>
        num(obj(x).postAnalysisWeeks) !== null &&
        num(obj(x).postAnalysisWeeks)! > 0,
    )
  )
    warn(
      "Post-arrival analysis intentions retained; not automatically allocated in the new shared calendar.",
    );

  // Do not advance stale imported observations to today.
  w.snapshot = date(
    old
      ? {
          season: raw.dataSeason ?? raw.currentSeason,
          day: raw.dataDay ?? raw.currentDay,
        }
      : raw.snapshot,
    w.snapshot,
  );
  w.players = arr(raw.players).map(normalizePlayer);
  w.candidatePool = arr(raw.candidatePool).map(normalizePlayer);
  const intentions = obj(old ? raw.analysisPlan : raw.analysisIntentions);
  if (Object.keys(intentions).length) {
    w.analysisIntentions = Object.fromEntries(
      Object.entries(intentions)
        .filter(
          ([season]) =>
            Number.isSafeInteger(Number(season)) && Number(season) > 0,
        )
        .map(([season, values]) => [
          season,
          Object.fromEntries(
            Object.entries(obj(values)).map(([id, weeks]) => [
              id,
              Math.min(2, Math.max(0, Math.floor(num(weeks) ?? 0))),
            ]),
          ),
        ]),
    );
    if (
      !arr(raw.analysisBlocks).length &&
      Object.values(w.analysisIntentions).some((plan) =>
        Object.keys(plan).some((id) => !w.players.some((p) => p.id === id)),
      )
    )
      warn(
        "Some season-only analysis intentions reference historical player IDs. Match them to a player in Training before scheduling.",
      );
  }
  // V1 named the 800-point +8% tier Platinum; only migrate explicit old labels when source confirms the old table.
  if (
    old &&
    num(obj(raw.hearts).Platinum ?? obj(raw.hearts).Platinium) === 0.08
  ) {
    for (const p of [...w.players, ...w.candidatePool])
      if (p.heartFixed === "Platinum") p.heartFixed = "Diamond";
  }
  if (old)
    for (const p of [...w.players, ...w.candidatePool])
      if (p.source === "unknown")
        warn(
          "Some candidates have an unknown source; select their real source before projecting.",
        );

  for (const p of [...w.players, ...w.candidatePool]) {
    if (p.age === null || p.day === null)
      warn(p.name + ": age or birthday missing; projection paused.");
    for (const k of SKILLS)
      if (p.skills[k] === undefined || p.limits[k] === undefined) {
        warn(p.name + ": incomplete skills or limits; projection paused.");
        break;
      }
  }
  const ids = [...w.players, ...w.candidatePool].map((p) => p.id);
  if (new Set(ids).size !== ids.length) throw new Error("Duplicate player IDs");
  if (w.players.length > 10)
    warn(
      "Imported roster exceeds the current 10-player limit; all existing players are retained.",
    );
  w.analysisBlocks = arr(raw.analysisBlocks)
    .map((x) => {
      const b = obj(x);
      const block = {
        id: identifier(b.id) || uid(),
        playerId: identifier(b.playerId),
        startSeason: num(b.startSeason) ?? w.snapshot.season,
        startDay: num(b.startDay) ?? w.snapshot.day,
        durationDays: num(b.durationDays) ?? 7,
      };
      absolute({ season: block.startSeason, day: block.startDay });
      if (
        !Number.isInteger(block.durationDays) ||
        block.durationDays < 1 ||
        block.durationDays > 7
      )
        throw new Error("Invalid analysis duration");
      return block;
    })
    .filter((b) => ids.includes(b.playerId));
  const inv = arr(raw.inventory ?? raw.gearInventory);
  w.inventory = inv
    .filter((x) => SLOTS.includes(str(obj(x).slot) as Slot))
    .map(inventoryItem);
  if (old) {
    const referenced = new Set(
      [...w.players, ...w.candidatePool].flatMap((p) =>
        Object.values(p.gear ?? {}),
      ),
    );
    for (const row of arr(raw.gearRecommendation))
      for (const item of Object.values(obj(obj(row).items))) {
        const o = obj(item),
          id = identifier(o.uid) || identifier(o.id);
        if (
          referenced.has(id) &&
          !w.inventory.some((x) => x.id === id) &&
          SLOTS.includes(str(o.slot) as Slot)
        )
          w.inventory.push(inventoryItem(o));
      }
  }
  if (new Set(w.inventory.map((i) => i.id)).size !== w.inventory.length)
    throw new Error("Duplicate inventory IDs");
  if (
    new Set(w.analysisBlocks.map((b) => b.id)).size !== w.analysisBlocks.length
  )
    throw new Error("Duplicate analysis IDs");
  if (
    !old &&
    (arr(raw.analysisBlocks).length !== w.analysisBlocks.length ||
      inv.length !== w.inventory.length)
  )
    throw new Error(
      "Invalid V2 backup: unresolved analysis references or inventory categories. Original workspace unchanged.",
    );
  if (inv.length !== w.inventory.length)
    warn(
      "Some inventory entries could not be classified; the original V1 archive preserves them.",
    );
  if (old)
    for (const item of w.inventory) {
      const player = w.players.find(
        (p) => p.name.toLowerCase() === item.equippedBy?.toLowerCase(),
      );
      if (player && !player.gear?.[item.slot])
        player.gear = { ...player.gear, [item.slot]: item.id };
    }
  if (arr(raw.analysisBlocks).length !== w.analysisBlocks.length)
    warn(
      "Some analysis blocks refer to missing players; the original V1 archive preserves them.",
    );

  // Keep source gear identifiers intact; unknown items remain visible until resolved.
  w.matches = arr(raw.matches).map((x) => {
    const m = obj(x);
    const type = str(m.type);
    if (
      !["league", "ladder", "tournament", "eos", "scrim", "custom"].includes(
        type,
      )
    )
      throw new Error("Invalid match type");
    return {
      date: date(m.date, w.snapshot),
      type: type as ScheduledMatch["type"],
      playerIds: arr(m.playerIds)
        .map(identifier)
        .filter((x): x is string => typeof x === "string"),
      leaderId: identifier(m.leaderId) || undefined,
      gearEnabled: !!m.gearEnabled,
      professionalPoints: num(m.professionalPoints) ?? undefined,
    };
  });
  const clamp = (v: unknown, f: number, min: number, max: number) =>
    Math.min(max, Math.max(min, num(v) ?? f));
  w.assumptions = {
    ...w.assumptions,
    staff: {
      coach: clamp(staff.coach, 5, 0, 5),
      analyst: clamp(staff.analyst, 5, 0, 5),
      hardware: clamp(staff.hardware, 3, 1, 3),
      screen: clamp(staff.screen, 3, 1, 3),
      slots: clamp(staff.slots, 5, 0, 10),
    },
    academyTrainingPerDay: clamp(
      a.academyTrainingPerDay ?? engine.academyTrainingPerDay,
      1.75,
      0,
      10,
    ),
    weights: Object.fromEntries(
      SKILLS.map((k) => [
        k,
        clamp(
          obj(a.weights ?? raw.coef)[k],
          DEFAULT_ASSUMPTIONS.weights[k],
          0,
          100,
        ),
      ]),
    ) as Workspace["assumptions"]["weights"],
    analysisQuotaMode:
      a.analysisQuotaMode === "calendar-days"
        ? "calendar-days"
        : "start-season",
    performanceReview: a.performanceReview !== false,
    teamPoints: clamp(a.teamPoints, 15, 0, 1000),
    leaderBoost: clamp(a.leaderBoost, 0, 0, 0.2),
    moraleBoost: clamp(a.moraleBoost, 0, 0, 0.2),
    legacyGamesAsPoints: a.legacyGamesAsPoints === true,
  };
  w.lineup = old
    ? w.players.slice(0, 5).map((p) => p.id)
    : arr(raw.lineup)
        .map(identifier)
        .filter(
          (id): id is string =>
            typeof id === "string" && w.players.some((p) => p.id === id),
        )
        .slice(0, 5);
  w.leaderId = identifier(raw.leaderId) || w.lineup[0] || null;
  if (w.leaderId && !w.lineup.includes(w.leaderId)) {
    warn("Leader was not in the starting lineup; select the leader again.");
    w.leaderId = null;
  }
  for (const p of [...w.players, ...w.candidatePool])
    for (const id of Object.values(p.gear ?? {}))
      if (
        id &&
        ![...w.inventory, ...CATALOG].some((i) => i.id === id) &&
        !id.startsWith("sim_")
      )
        warn(
          p.name +
            ": unresolved equipment " +
            id +
            " retained; verify its boosts.",
        );
  // Preserve original V1 data, including raw import metadata, for lossless recovery.
  w.legacy = old
    ? structuredClone(raw)
    : raw.legacy
      ? structuredClone(obj(raw.legacy))
      : undefined;
  return w;
}
export function parsePlayers(text: string): Player[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++)
    if (/\b\d{1,2}\s*yo\s*\(day\s*\d+\)/i.test(lines[i]!)) {
      let j = i - 1;
      while (j >= 0 && !lines[j]!.trim()) j--;
      let k = j - 1;
      while (k >= 0 && !lines[k]!.trim()) k--;
      starts.push(Math.max(0, k));
    }
  const chunks = starts.length
    ? starts.map((s, i) =>
        lines.slice(s, starts[i + 1] ?? lines.length).join("\n"),
      )
    : [text];
  const labels: Record<Skill, string> = {
    aim: "Aim",
    hand: "Handling",
    quick: "Quickness",
    det: "Determination",
    awa: "Awareness",
    tp: "Teamplay",
    gms: "Gamesense",
    mov: "Movement",
  };
  return chunks.flatMap((raw) => {
    const name = raw.trim().split("\n")[0]?.trim(),
      age = raw.match(/(\d{1,2})\s*yo\s*\(day\s*(\d+)\)/i);
    if (!name || !age) return [];
    const skills: PartialSkills = {},
      limits: PartialSkills = {};
    for (const k of SKILLS) {
      const m = raw.match(
        new RegExp(
          "(?:^|\\n)\\s*" +
            labels[k] +
            "\\s*\\n+\\s*(\\d+)(?:\\s*\\n*\\s*\\/\\s*(\\d+))?",
          "i",
        ),
      );
      if (m) {
        skills[k] = Number(m[1]);
        if (m[2]) limits[k] = Number(m[2]);
      }
    }
    if (!Object.keys(skills).length) return [];
    const xp = raw.match(/Experience\s*\n+\s*(\d+)/i),
      ls = raw.match(/Leadership\s*\n+\s*(\d+)/i),
      pp = raw.match(/Professional points\s*\n+\s*(\d+)/i);
    const gear: Player["gear"] = {};
    for (const item of CATALOG)
      if (
        new RegExp(
          "(?:^|\\n)" +
            (item.id === "aurora" ? "Aurora(?: 3330)?" : item.name) +
            "(?:\\n|$)",
          "i",
        ).test(raw)
      )
        gear[item.slot] = item.id;
    const source = /tryout/i.test(raw)
      ? "tryout"
      : /academy|drop rookie/i.test(raw) || Number(age[1]) < 20
        ? "academy"
        : undefined;
    return [
      normalizePlayer({
        id: uid(),
        name,
        age: Number(age[1]),
        day: Number(age[2]),
        skills,
        limits,
        xp: xp ? Number(xp[1]) : null,
        ls: ls ? Number(ls[1]) : null,
        professionalPoints: pp ? Number(pp[1]) : null,
        specials: [],
        gear,
        raw,
        source,
      }),
    ];
  });
}
export function mergePlayers(existing: Player[], incoming: Player[]) {
  const out = existing.map((p) => ({ ...p }));
  for (const p of incoming) {
    const i = out.findIndex(
      (x) => x.id === p.id || x.name.toLowerCase() === p.name.toLowerCase(),
    );
    if (i < 0) {
      out.push(p);
      continue;
    }
    const old = out[i]!;
    const known = Object.fromEntries(
      Object.entries(p).filter(([, v]) => v !== null && v !== undefined),
    );
    out[i] = {
      ...old,
      ...known,
      id: old.id,
      skills: { ...old.skills, ...p.skills },
      limits: { ...old.limits, ...p.limits },
      gear: { ...old.gear, ...p.gear },
      specials: p.specials.length ? p.specials : old.specials,
      heartFixed: p.heartFixed ?? old.heartFixed,
      focus: old.focus,
      training: old.training,
      limitPlan: { ...old.limitPlan, ...p.limitPlan },
    };
  }
  return out;
}
