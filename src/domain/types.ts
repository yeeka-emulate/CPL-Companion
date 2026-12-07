export const SKILLS = [
  "aim",
  "hand",
  "quick",
  "det",
  "awa",
  "tp",
  "gms",
  "mov",
] as const;
export type Skill = (typeof SKILLS)[number];
export type Skills = Record<Skill, number>;
export type PartialSkills = Partial<Skills>;
export type GameDate = { season: number; day: number };
export type MatchType =
  | "league"
  | "ladder"
  | "tournament"
  | "eos"
  | "scrim"
  | "custom";
export type Ability =
  | "loyal"
  | "antisocial"
  | "long_lived"
  | "short_lived"
  | "leader"
  | "fast_learner"
  | "slow_learner"
  | "prodigy"
  | "cheap"
  | "greedy"
  | "entertaining"
  | "toxic"
  | "pusher"
  | "choker"
  | "fragger"
  | "tryhard";
export type Slot = "mouse" | "mousepad" | "headset" | "keyboard";
export type Player = {
  id: string;
  name: string;
  age: number | null;
  day: number | null;
  skills: PartialSkills;
  limits: PartialSkills;
  games: number | null;
  professionalPoints?: number | null;
  xp: number | null;
  ls: number | null;
  specials: string[];
  heartFixed: string | null;
  gear?: Partial<Record<Slot, string>>;
  source?: string;
  limitPlan?: Record<string, Skill>;
  intent?: string;
  compareTo?: string | null;
  plannedRole?: string;
  postAnalysisWeeks?: number;
  focus?: Skill;
  training?: boolean;
  fame?: number | null;
  graduation?: GameDate;
  [key: string]: unknown;
};
export type AnalysisBlock = {
  id: string;
  playerId: string;
  startSeason: number;
  startDay: number;
  durationDays: number;
};
export type ScheduledMatch = {
  date: GameDate;
  type: MatchType;
  playerIds: string[];
  leaderId?: string;
  gearEnabled?: boolean;
  professionalPoints?: number;
};
export type GearItem = {
  id: string;
  name: string;
  slot: Slot;
  boosts: PartialSkills;
  uses: number | null;
  cost?: number;
  equippedBy?: string;
  special?: boolean;
};
export type Staff = {
  coach: number;
  hardware: number;
  analyst: number;
  screen: number;
  slots: number;
};
export type Assumptions = {
  staff: Staff;
  academyTrainingPerDay: number;
  weights: Skills;
  analysisQuotaMode: "start-season" | "calendar-days";
  performanceReview: boolean;
  teamPoints: number;
  leaderBoost: number;
  moraleBoost: number;
  legacyGamesAsPoints: boolean;
};
export type Workspace = {
  schemaVersion: 2;
  teamName: string;
  theme: "cpl" | "legacy";
  communityName: string;
  teamLogoUrl: string;
  teamLogoData: string;
  teamBannerUrl: string;
  teamBannerData: string;
  projectionDays: number;
  migrationWarnings: string[];
  snapshot: GameDate;
  players: Player[];
  candidatePool: Player[];
  analysisBlocks: AnalysisBlock[];
  analysisIntentions?: Record<string, Record<string, number>>;
  matches: ScheduledMatch[];
  inventory: GearItem[];
  assumptions: Assumptions;
  leaderId: string | null;
  lineup: string[];
  legacy?: Record<string, unknown>;
};
