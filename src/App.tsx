import { planArrivalAnalysis } from "./domain/arrival";
import { PlayerOutlook } from "./components/PlayerOutlook";
import { RosterScenario } from "./components/RosterScenario";
import { AnalysisSessions } from "./components/AnalysisSessions";
import {
  Panel,
  Field,
  Num,
  DateFields,
  Metric,
  LineChart,
} from "./components/ui";
import { PlayerEditor } from "./components/PlayerEditor";
import { names, fmt, dateLabel } from "./components/labels";
import { useProjections } from "./hooks/useProjections";
import { useEffect, useMemo, useState, useRef, type ReactNode } from "react";
import {
  SKILLS,
  type Player,
  type Workspace,
  type Skill,
  type GameDate,
  type MatchType,
  type GearItem,
  type Slot,
} from "./domain/types";
import {
  ABILITIES,
  HEARTS,
  RULESET,
  heart,
  trainingGain,
  decayPerDay,
  salaryEstimate,
  retirementAge,
} from "./domain/rules";
import { addDays, absolute, todayCpl } from "./domain/calendar";
import {
  complete,
  chooseFocus,
  effectiveSkills,
  total,
  project,
} from "./domain/projection";
import { impactRating, marginal, utility } from "./domain/rating";
import {
  CATALOG,
  SLOTS,
  boostsFor,
  equipped,
  optimizeGear,
  remainingUses,
  resolveGear,
  parseInventoryClipboard,
} from "./domain/gear";
import { validateAnalysis } from "./domain/analysis";
import { projectTeam, trainingRoster, suggestAnalysis } from "./domain/team";
import {
  blank,
  migrate,
  normalizePlayer,
  parsePlayers,
  mergePlayers,
  uid,
} from "./data/workspace";
import {
  initialize,
  save,
  load,
  legacyBackup,
  exportBackup,
  exportLegacy,
  checkpoint,
} from "./data/storage";
const safeImage = (src: string) =>
  /^(https:\/\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(src)
    ? src
    : undefined;
function NavIcon({ i }: { i: number }) {
  const paths = [
    "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M22 21v-2a4 4 0 0 0-3-4",
    "M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4 M7 15h4 M13 15h4",
    "M3 13v-2a9 9 0 0 1 18 0v2 M3 13h4v7H3z M17 13h4v7h-4z",
    "M2 9l10-5 10 5-10 5z M6 11v6l6 3 6-3v-6 M22 9v8",
    "M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4",
  ];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[i]} />
    </svg>
  );
}
const tabs = [
  "Overview",
  "Roster",
  "Training",
  "Gear",
  "Team Builder",
  "Settings",
] as const;
type Tab = (typeof tabs)[number];
function newPlayer(source?: string): Player {
  return normalizePlayer({
    id: uid(),
    name: source ? "New candidate" : "New player",
    age: null,
    day: null,
    skills: {},
    limits: {},
    specials: [],
    source,
  });
}
export default function App() {
  const [w, setW] = useState<Workspace | null>(null),
    [tab, setTab] = useState<Tab>("Overview"),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [saved, setSaved] = useState(false),
    [horizon, setHorizon] = useState(35),
    [selected, setSelected] = useState(""),
    [candidate, setCandidate] = useState(""),
    [paste, setPaste] = useState(""),
    [preview, setPreview] = useState<Player[] | null>(null),
    [importTarget, setImportTarget] = useState<"players" | "candidatePool">(
      "players",
    ),
    [gearMode, setGearMode] = useState<"inventory" | "shop" | "theory">(
      "inventory",
    ),
    [plan, setPlan] = useState<ReturnType<typeof suggestAnalysis> | null>(null),
    [analysisPlayer, setAnalysisPlayer] = useState(""),
    [analysisDate, setAnalysisDate] = useState<GameDate>(todayCpl()),
    [matchDate, setMatchDate] = useState<GameDate>(todayCpl()),
    [matchType, setMatchType] = useState<MatchType>("league"),
    [matchGear, setMatchGear] = useState(true),
    [matchPP, setMatchPP] = useState<number | null>(null),
    [compare, setCompare] = useState(""),
    [gearDraft, setGearDraft] = useState<GearItem>({
      id: "",
      name: "",
      slot: "mouse",
      boosts: {},
      uses: null,
    }),
    [gearText, setGearText] = useState(""),
    [inventoryPreview, setInventoryPreview] = useState<GearItem[] | null>(null),
    [busy, setBusy] = useState(false),
    [storageBlocked, setStorageBlocked] = useState(false);
  const [backupText, setBackupText] = useState("");
  const plannerWorker = useRef<Worker | null>(null);
  useEffect(() => {
    plannerWorker.current?.terminate();
    plannerWorker.current = null;
    setBusy(false);
    setPlan(null);
    return () => plannerWorker.current?.terminate();
  }, [w, horizon]);
  useEffect(() => {
    initialize()
      .then((data) => {
        setW(data);
        setHorizon(data.projectionDays);
      })
      .catch((e) => {
        setError(
          "Storage unavailable: " +
            String(e) +
            " — autosave disabled to protect existing data.",
        );
        setStorageBlocked(true);
        setW(blank());
      });
  }, []);
  useEffect(() => {
    if (!w || storageBlocked) return;
    setSaved(false);
    const timer = setTimeout(
      () =>
        save(w)
          .then(() => setSaved(true))
          .catch((e) => setError("Save failed: " + String(e))),
      350,
    );
    return () => clearTimeout(timer);
  }, [w, storageBlocked]);
  const target = useMemo(
    () => (w ? addDays(w.snapshot, horizon) : todayCpl()),
    [w?.snapshot, horizon],
  );
  const engineWorkspace = useMemo(
    () => w,
    [
      w?.players,
      w?.candidatePool,
      w?.snapshot,
      w?.assumptions,
      w?.analysisBlocks,
      w?.matches,
      w?.inventory,
      w?.leaderId,
      w?.lineup,
    ],
  );
  const { projection, current, candidates, calculating, calculationError } =
    useProjections(engineWorkspace, target);
  const slots = useMemo(() => (w ? trainingRoster(w) : new Set<string>()), [w]);
  const gearRows = useMemo(
    () =>
      w
        ? current.flatMap(({ p, result }) =>
            result.status === "incomplete" || !w.lineup.includes(p.id)
              ? []
              : [
                  {
                    p,
                    base: result.skills,
                    heartBonus: result.heart?.bonus ?? 0,
                    leaderBonus:
                      p.id === w.leaderId ? 0 : w.assumptions.leaderBoost,
                    morale: w.assumptions.moraleBoost,
                  },
                ],
          )
        : [],
    [w, current],
  );
  const [recommendation, setRecommendation] = useState<ReturnType<
    typeof optimizeGear
  > | null>(null);
  useEffect(() => {
    setRecommendation(null);
    if (tab !== "Gear" || !w || !gearRows.length) return;
    const worker = new Worker(new URL("./gear.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (e) => {
      if (e.data.error) setError(e.data.error);
      else setRecommendation(e.data.result);
    };
    worker.onerror = (e) => setError(e.message);
    worker.postMessage({
      rows: gearRows,
      inventory: w.inventory,
      mode: gearMode,
    });
    return () => worker.terminate();
  }, [tab, w, gearRows, gearMode]);
  if (!w) return <div className="loading">Loading local workspace…</div>;
  const update = (patch: Partial<Workspace>) => {
    setError("");
    setW((old) => (old ? { ...old, ...patch } : old));
    setPlan(null);
  };
  const updatePlayer = (
    p: Player,
    key: "players" | "candidatePool" = "players",
  ) => update({ [key]: w[key].map((x) => (x.id === p.id ? p : x)) });
  const remove = (id: string, key: "players" | "candidatePool") =>
    update({
      [key]: w[key].filter((x) => x.id !== id),
      lineup: w.lineup.filter((x) => x !== id),
      leaderId: w.leaderId === id ? null : w.leaderId,
      analysisBlocks: w.analysisBlocks.filter((x) => x.playerId !== id),
    });
  const safe = (fn: () => void) => {
    try {
      setError("");
      fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const importJson = async (text: string) => {
    try {
      const v = migrate(JSON.parse(text));
      if (
        !confirm(
          "Replace the current workspace? A recovery copy will be saved first.",
        )
      )
        return;
      if (storageBlocked)
        throw new Error(
          "Storage unavailable: export your data and restore browser storage before importing.",
        );
      setNotice("");
      await checkpoint(w);
      await save(v);
      setW(v);
      setHorizon(v.projectionDays);
      setNotice("Backup imported.");
      setPlan(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const lineup = current.filter(
    (x) =>
      w.lineup.includes(x.p.id) &&
      x.result.status !== "incomplete" &&
      x.result.status !== "retired",
  );
  const scores = lineup.flatMap((x) =>
    x.result.status === "incomplete" ? [] : [x.result.impact],
  );
  const avg = scores.length
    ? scores.reduce((a, b) => a + b, 0) / scores.length
    : null;
  const choice = w.players.find((p) => p.id === selected) ?? w.players[0];
  const prospect =
    w.candidatePool.find((p) => p.id === candidate) ?? w.candidatePool[0];
  const comparePlayer =
    w.players.find((p) => p.id === (compare || prospect?.compareTo)) ??
    w.players[0];
  const targetCandidate =
    candidates.find((x) => x.p.id === prospect?.id)?.result ?? null;
  const incumbent = projection.find(
    (x) => x.p.id === comparePlayer?.id,
  )?.result;
  const join =
    prospect && (prospect.source === "academy" || prospect.source === "tryout")
      ? prospect.graduation
      : w.snapshot;
  const crossover =
    join &&
    targetCandidate &&
    targetCandidate.status !== "incomplete" &&
    incumbent &&
    incumbent.status !== "incomplete"
      ? targetCandidate.series.find(
          (s, i) =>
            absolute(s.date) >= absolute(join) &&
            ((incumbent.series[i] && s.impact > incumbent.series[i]!.impact) ||
              (incumbent.status === "retired" &&
                absolute(s.date) > absolute(incumbent.series.at(-1)!.date))),
        )?.date
      : null;
  const salaryRows = current.flatMap(({ p, result }) =>
    result.status === "incomplete"
      ? []
      : [salaryEstimate(p, result.total, w.assumptions.teamPoints)],
  );
  const payroll =
    salaryRows.length === w.players.length &&
    salaryRows.every((n) => n !== null)
      ? salaryRows.reduce<number>((n, x) => n + (x ?? 0), 0)
      : null;
  const dateNow = todayCpl();
  const editImport = (
    <Panel title="Import CPL player data">
      <div className="fields">
        <Field label="Destination">
          <select
            value={importTarget}
            onChange={(e) => {
              setImportTarget(e.target.value as typeof importTarget);
              setPreview(null);
            }}
          >
            <option value="players">Roster</option>
            <option value="candidatePool">Candidates</option>
          </select>
        </Field>
      </div>
      <textarea
        placeholder="Paste player profile text copied manually from CPL…"
        value={paste}
        onChange={(e) => {
          setPaste(e.target.value);
          setPreview(null);
        }}
      />
      <div className="actions">
        <button
          onClick={() =>
            safe(() => {
              const p = parsePlayers(paste);
              if (!p.length)
                throw new Error(
                  "No recognizable player profile. Use manual entry or JSON.",
                );
              setPreview(p);
            })
          }
        >
          Preview import
        </button>
        {preview && (
          <button
            className="primary"
            onClick={() =>
              safe(() => {
                const merged = mergePlayers(w[importTarget], preview);
                if (importTarget === "players" && merged.length > 10)
                  throw new Error("Maximum 10 roster players");
                update({ [importTarget]: merged });
                setPreview(null);
                setPaste("");
                setNotice(
                  "Player data imported; check observation date and unknown fields.",
                );
              })
            }
          >
            Confirm {preview.length} player(s)
          </button>
        )}
      </div>
      {preview && (
        <p>
          {preview
            .map(
              (p) =>
                p.name + " (" + Object.keys(p.skills).length + "/8 skills)",
            )
            .join(" · ")}
        </p>
      )}
    </Panel>
  );
  return (
    <div className={"shell theme-" + w.theme}>
      <div className="topbar">
        <div className="brand">
          <div className="logo">C</div>
          <div>
            <b>CPL COMPANION</b>
            <small>TEAM PLANNER / V2</small>
          </div>
        </div>
        <span className="top-date">
          Season {dateNow.season} · Day {dateNow.day}/35
        </span>
        <button
          className="theme-toggle"
          onClick={() =>
            update({ theme: w.theme === "cpl" ? "legacy" : "cpl" })
          }
        >
          {w.theme === "cpl" ? "☀ CSM Legacy" : "☾ CPL Dark"}
        </button>
      </div>
      <aside>
        <div className="team">
          {(w.teamLogoData || w.teamLogoUrl) && (
            <img
              className="team-logo"
              src={safeImage(w.teamLogoData || w.teamLogoUrl)}
              alt=""
            />
          )}
          <div>
            {w.teamName}
            <small>{w.communityName || "Team management"}</small>
            <small>Snapshot {dateLabel(w.snapshot)}</small>
          </div>
        </div>
        <nav>
          {tabs.map((t, i) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => {
                setTab(t);
                setError("");
                setNotice("");
              }}
            >
              <NavIcon i={i} />
              <span>{t}</span>
            </button>
          ))}
        </nav>
        <div className="foot">
          Local workspace ·{" "}
          {storageBlocked ? "Not saved" : saved ? "Saved" : "Saving…"}
          <br />
          {RULESET}
        </div>
      </aside>
      <main>
        <header>
          <div>
            <small className="eyebrow">TEAM MANAGEMENT</small>
            <h1>{tab}</h1>
          </div>
          <div className="actions">
            <button className="secondary" onClick={() => exportBackup(w)}>
              Export backup
            </button>
            <button className="primary" onClick={() => setTab("Settings")}>
              Data & settings
            </button>
          </div>
        </header>
        {(error || calculationError) && (
          <div className="message error" role="alert">
            {error || calculationError}
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
        {notice && (
          <div className="message" role="status">
            {notice}
            <button onClick={() => setNotice("")}>Dismiss</button>
          </div>
        )}
        {absolute(w.snapshot) < absolute(dateNow) && (
          <div className="message">
            Snapshot is {absolute(dateNow) - absolute(w.snapshot)} days old.
            Projections start from the recorded data date, not today.
          </div>
        )}
        {tab !== "Settings" && (
          <div className="horizon" aria-busy={calculating}>
            {calculating && <span role="status">Updating projections…</span>}
            <label>
              Projection horizon{" "}
              <select
                value={horizon}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setHorizon(n);
                  update({ projectionDays: n });
                }}
              >
                {[
                  ...new Set([
                    0,
                    7,
                    14,
                    35,
                    70,
                    105,
                    175,
                    280,
                    350,
                    525,
                    700,
                    1050,
                    horizon,
                  ]),
                ]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "Snapshot" : n + " days"}
                    </option>
                  ))}
              </select>
            </label>
            <span>{dateLabel(target)}</span>
          </div>
        )}
        {tab === "Overview" && (
          <>
            {(w.teamBannerData || w.teamBannerUrl) && (
              <div className="team-banner">
                <img
                  src={safeImage(w.teamBannerData || w.teamBannerUrl)}
                  alt="Team banner"
                />
              </div>
            )}
            <div className="metrics">
              <Metric
                label="Starting lineup impact"
                value={fmt(avg)}
                detail="Companion index / 100"
              />
              <Metric
                label="Roster"
                value={w.players.length + " / 10"}
                detail={w.lineup.length + " selected starters"}
              />
              <Metric
                label="Training capacity"
                value={slots.size + " / " + w.assumptions.staff.slots}
              />
              <Metric label="Team Builder" value={w.candidatePool.length} />
              <Metric
                label="Estimated roster payroll"
                value={fmt(payroll, 0)}
                detail="Requires fame, XP and leadership"
              />
            </div>
            <Panel title="Roster strength trajectory">
              <LineChart
                range={[dateLabel(w.snapshot), dateLabel(target)]}
                series={projection.flatMap(({ p, result }) =>
                  result.status === "incomplete"
                    ? []
                    : [
                        {
                          name: p.name,
                          values: result.series.map((x) => x.impact),
                        },
                      ],
                )}
              />
              <p className="muted">
                Impact index uses documented skill response curves and common
                weights; not an official win probability. Retired players'
                curves stop at retirement.
              </p>
            </Panel>
            <Panel title="Player projections">
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Age</th>
                      <th>Base SP</th>
                      <th>Impact now</th>
                      <th>Impact {dateLabel(target)}</th>
                      <th>Legacy base rating</th>
                      <th>Training / decay</th>
                      <th>Heart</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projection.map(({ p, result }) => {
                      const now = current.find((x) => x.p.id === p.id)?.result;
                      return (
                        <tr key={p.id}>
                          <td>
                            <button
                              className="link"
                              onClick={() => {
                                setSelected(p.id);
                                setTab("Roster");
                              }}
                            >
                              {p.name}
                            </button>
                          </td>
                          {result.status === "incomplete" ? (
                            <td colSpan={8}>
                              Incomplete skill / birthday data
                            </td>
                          ) : (
                            <>
                              <td>{result.age}</td>
                              <td>{fmt(result.total)}</td>
                              <td>
                                {now && now.status !== "incomplete"
                                  ? fmt(now.impact)
                                  : "—"}
                              </td>
                              <td className="accent">
                                {result.status === "retired"
                                  ? "Retired"
                                  : fmt(result.impact)}
                              </td>
                              <td>{fmt(result.rating)}</td>
                              <td>
                                +{fmt(result.gross)} / −{fmt(result.lost)}
                              </td>
                              <td>{result.heart?.name ?? "Unknown"}</td>
                              <td>{result.status}</td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!w.players.length && (
                <p className="muted">
                  Import your V1 backup or add your first player in Roster.
                </p>
              )}
            </Panel>
          </>
        )}
        {tab === "Roster" && (
          <>
            <Panel
              title="Starting five"
              action={
                <button
                  onClick={() => {
                    if (w.players.length >= 10) {
                      setError("Maximum 10 players");
                      return;
                    }
                    const p = newPlayer();
                    update({ players: [...w.players, p] });
                    setSelected(p.id);
                  }}
                >
                  + Player
                </button>
              }
            >
              <div className="rosterlist">
                {current.map(({ p, result }) => (
                  <button
                    key={p.id}
                    className={
                      "player " + (choice?.id === p.id ? "selected" : "")
                    }
                    onClick={() => setSelected(p.id)}
                  >
                    <b>{p.name}</b>
                    <span>
                      {result.status === "incomplete"
                        ? "Incomplete"
                        : fmt(result.impact) + " impact"}
                    </span>
                    <small>{p.age ?? "—"} years</small>
                  </button>
                ))}
              </div>
              <div className="checks">
                {w.players.map((p) => (
                  <label key={p.id}>
                    <input
                      type="checkbox"
                      checked={w.lineup.includes(p.id)}
                      onChange={(e) => {
                        if (e.target.checked && w.lineup.length >= 5) {
                          setError("Maximum five starters");
                          return;
                        }
                        update({
                          lineup: e.target.checked
                            ? [...w.lineup, p.id]
                            : w.lineup.filter((x) => x !== p.id),
                          leaderId:
                            !e.target.checked && w.leaderId === p.id
                              ? null
                              : w.leaderId,
                        });
                      }}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
              <Field label="In-game leader">
                <select
                  value={w.leaderId ?? ""}
                  onChange={(e) => update({ leaderId: e.target.value || null })}
                >
                  <option value="">None selected</option>
                  {w.lineup.map((id) => (
                    <option key={id} value={id}>
                      {w.players.find((p) => p.id === id)?.name}
                    </option>
                  ))}
                </select>
              </Field>
            </Panel>
            {choice && (
              <PlayerOutlook
                p={choice}
                now={current.find((x) => x.p.id === choice.id)?.result}
                future={projection.find((x) => x.p.id === choice.id)?.result}
              />
            )}
            {choice && (
              <PlayerEditor
                p={choice}
                onChange={updatePlayer}
                onDelete={() => remove(choice.id, "players")}
              />
            )}{" "}
            {editImport}
          </>
        )}
        {tab === "Training" && (
          <>
            <Panel title="Daily training">
              <div className="metrics">
                <Metric label="Coach" value={w.assumptions.staff.coach} />
                <Metric label="Analyst" value={w.assumptions.staff.analyst} />
                <Metric
                  label="Hardware / screen"
                  value={
                    w.assumptions.staff.hardware +
                    " / " +
                    w.assumptions.staff.screen
                  }
                />
                <Metric label="Training slots" value={slots.size} />
              </div>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Focus</th>
                      <th>Base SP/day</th>
                      <th>With analysis</th>
                      <th>Decay/day</th>
                      <th>Net with analysis</th>
                      <th>Projected impact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.map(({ p, result }) => {
                      if (result.status === "incomplete")
                        return (
                          <tr key={p.id}>
                            <td>{p.name}</td>
                            <td colSpan={6}>Incomplete data</td>
                          </tr>
                        );
                      const k = chooseFocus(
                        result.skills,
                        result.limits,
                        p,
                        (s) =>
                          impactRating(
                            effectiveSkills(
                              s,
                              p,
                              boostsFor(equipped(p, w.inventory)),
                              w.assumptions.moraleBoost,
                              result.heart?.bonus ?? 0,
                              p.id === w.leaderId
                                ? 0
                                : w.assumptions.leaderBoost,
                            ),
                          ),
                      );
                      const g = k
                        ? trainingGain(
                            result.age,
                            result.skills[k],
                            w.assumptions.staff,
                            p,
                            true,
                            slots.has(p.id),
                          )
                        : { base: 0, total: 0 };
                      const n = k
                        ? trainingGain(
                            result.age,
                            result.skills[k],
                            w.assumptions.staff,
                            p,
                            false,
                            slots.has(p.id),
                          ).total
                        : 0;
                      const loss = decayPerDay(result.age, p),
                        r = projection.find((x) => x.p.id === p.id)?.result;
                      return (
                        <tr key={p.id}>
                          <td>{p.name}</td>
                          <td>{k ? names[k] : "Maxed"}</td>
                          <td>{fmt(n, 2)}</td>
                          <td>{fmt(g.total, 2)}</td>
                          <td>{fmt(loss, 2)}</td>
                          <td>{fmt(g.total - loss, 2)}</td>
                          <td>
                            {r && r.status !== "incomplete"
                              ? fmt(r.impact)
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="muted">
                One focus per daily roll. Performance Review is an expected
                shared bonus, based on the entered match calendar.
              </p>
            </Panel>
            {w.analysisIntentions &&
              Object.keys(w.analysisIntentions).length > 0 && (
                <Panel title="Imported seasonal analysis intentions">
                  <p className="muted">
                    Older plans have no exact session dates. Review their player
                    mapping here. Suggest plan uses these allocations when no
                    dated sessions exist.
                  </p>
                  <details>
                    <summary>Review seasonal allocations</summary>
                    <div className="tablewrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Season</th>
                            <th>Original player</th>
                            <th>Weeks</th>
                            <th>Assign to</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(w.analysisIntentions).flatMap(
                            ([season, allocation]) =>
                              Object.entries(allocation)
                                .filter(([, weeks]) => weeks > 0)
                                .map(([id, weeks]) => (
                                  <tr key={season + id}>
                                    <td>S{season}</td>
                                    <td>
                                      {w.players.find((p) => p.id === id)
                                        ?.name ?? id}
                                    </td>
                                    <td>{weeks}</td>
                                    <td>
                                      <select
                                        value={
                                          w.players.some((p) => p.id === id)
                                            ? id
                                            : ""
                                        }
                                        onChange={(e) => {
                                          if (!e.target.value) return;
                                          const next = { ...allocation };
                                          delete next[id];
                                          next[e.target.value] = Math.max(
                                            next[e.target.value] ?? 0,
                                            weeks,
                                          );
                                          update({
                                            analysisIntentions: {
                                              ...w.analysisIntentions,
                                              [season]: next,
                                            },
                                          });
                                        }}
                                      >
                                        <option value="">
                                          Unresolved player
                                        </option>
                                        {w.players.map((p) => (
                                          <option key={p.id} value={p.id}>
                                            {p.name}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  </tr>
                                )),
                          )}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </Panel>
              )}
            <Panel
              title="Analysis planner"
              action={
                <button
                  className="primary"
                  disabled={busy || calculating}
                  onClick={() => {
                    setBusy(true);
                    const worker = new Worker(
                      new URL("./planner.worker.ts", import.meta.url),
                      { type: "module" },
                    );
                    plannerWorker.current = worker;
                    worker.onmessage = (e) => {
                      if (plannerWorker.current !== worker) return;
                      if (e.data.error) setError(e.data.error);
                      else setPlan(e.data.blocks);
                      setBusy(false);
                      worker.terminate();
                    };
                    worker.onerror = (e) => {
                      setError(e.message);
                      setBusy(false);
                      worker.terminate();
                    };
                    worker.postMessage({
                      workspace: w,
                      horizon: Math.min(70, Math.max(7, horizon)),
                    });
                  }}
                >
                  {busy ? "Optimizing…" : "Suggest plan"}
                </button>
              }
            >
              <div className="fields">
                <Field label="Player">
                  <select
                    value={analysisPlayer}
                    onChange={(e) => setAnalysisPlayer(e.target.value)}
                  >
                    <option value="">Select</option>
                    {w.players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <DateFields value={analysisDate} onChange={setAnalysisDate} />
              </div>
              <button
                onClick={() =>
                  safe(() => {
                    if (!analysisPlayer) throw new Error("Select a player");
                    if (absolute(analysisDate) < absolute(w.snapshot))
                      throw new Error("Start before snapshot");
                    const b = {
                      id: uid(),
                      playerId: analysisPlayer,
                      startSeason: analysisDate.season,
                      startDay: analysisDate.day,
                      durationDays: 7,
                    };
                    const next = [...w.analysisBlocks, b],
                      errors = validateAnalysis(
                        next,
                        w.assumptions.analysisQuotaMode,
                      );
                    if (errors.length) throw new Error(errors.join("; "));
                    update({ analysisBlocks: next });
                  })
                }
              >
                Add 7-day session
              </button>
              {plan && (
                <div className="message">
                  <div>
                    <b>Suggested sessions: {plan.length}</b>
                    <p>
                      {plan
                        .map(
                          (b) =>
                            w.players.find((p) => p.id === b.playerId)?.name +
                            " · S" +
                            b.startSeason +
                            " D" +
                            b.startDay,
                        )
                        .join(" / ") || "No eligible improvement"}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      safe(() => {
                        const blocks = [...w.analysisBlocks, ...plan];
                        const errors = validateAnalysis(
                          blocks,
                          w.assumptions.analysisQuotaMode,
                        );
                        if (errors.length) throw new Error(errors.join("; "));
                        update({ analysisBlocks: blocks });
                      })
                    }
                  >
                    Apply plan
                  </button>
                </div>
              )}
              <AnalysisSessions
                w={w}
                horizon={horizon}
                onChange={(analysisBlocks) => update({ analysisBlocks })}
                onError={setError}
              />
            </Panel>
            <Panel title="Match calendar">
              <div className="fields">
                <DateFields value={matchDate} onChange={setMatchDate} />
                <Field label="Match type">
                  <select
                    value={matchType}
                    onChange={(e) => setMatchType(e.target.value as MatchType)}
                  >
                    {[
                      "league",
                      "ladder",
                      "tournament",
                      "eos",
                      "scrim",
                      "custom",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Gear enabled">
                  <select
                    value={matchGear ? "yes" : "no"}
                    onChange={(e) => setMatchGear(e.target.value === "yes")}
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </Field>
                <Field label="Professional points (optional)">
                  <Num value={matchPP} min={0} onChange={setMatchPP} />
                </Field>
              </div>
              <button
                onClick={() =>
                  safe(() => {
                    if (!w.lineup.length)
                      throw new Error("Select a lineup first");
                    if (absolute(matchDate) < absolute(w.snapshot))
                      throw new Error("Date before snapshot");
                    update({
                      matches: [
                        ...w.matches,
                        {
                          date: matchDate,
                          type: matchType,
                          playerIds: [...w.lineup],
                          leaderId: w.leaderId ?? undefined,
                          gearEnabled: matchGear,
                          professionalPoints: matchPP ?? undefined,
                        },
                      ],
                    });
                  })
                }
              >
                Add match with current lineup
              </button>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Gear</th>
                      <th>Players</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.matches.map((m, i) => (
                      <tr key={i}>
                        <td>{dateLabel(m.date)}</td>
                        <td>{m.type}</td>
                        <td>{m.gearEnabled ? "On" : "Off"}</td>
                        <td>{m.playerIds.length}</td>
                        <td>
                          <button
                            className="secondary"
                            onClick={() =>
                              update({
                                matches: w.matches.filter((_, j) => i !== j),
                              })
                            }
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel title="Experience & leadership">
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Current XP level</th>
                      <th>Earned XP points</th>
                      <th>Leadership level</th>
                      <th>Earned leadership points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projection.map(({ p, result }) => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        <td>{p.xp ?? "—"}</td>
                        <td>
                          {result.status === "incomplete"
                            ? "—"
                            : fmt(result.xpPoints, 0)}
                        </td>
                        <td>{p.ls ?? "—"}</td>
                        <td>
                          {result.status === "incomplete"
                            ? "—"
                            : fmt(result.leadershipPoints, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted">
                Level-up thresholds are not verified; earned points are not
                converted into invented levels.
              </p>
            </Panel>
          </>
        )}
        {tab === "Gear" && (
          <>
            <Panel title="Current loadouts">
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Player</th>
                      {SLOTS.map((s) => (
                        <th key={s}>{s}</th>
                      ))}
                      <th>Impact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {current.map(({ p, result }) => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        {SLOTS.map((s) => (
                          <td key={s}>
                            <select
                              value={p.gear?.[s] ?? ""}
                              onChange={(e) =>
                                safe(() => {
                                  const id = e.target.value;
                                  if (
                                    w.inventory.some((x) => x.id === id) &&
                                    w.players.some(
                                      (x) =>
                                        x.id !== p.id &&
                                        Object.values(x.gear ?? {}).includes(
                                          id,
                                        ),
                                    )
                                  )
                                    throw new Error(
                                      "Inventory item already assigned",
                                    );
                                  updatePlayer({
                                    ...p,
                                    gear: { ...p.gear, [s]: id },
                                  });
                                })
                              }
                            >
                              <option value="">None</option>
                              {[...w.inventory, ...CATALOG]
                                .filter((x) => x.slot === s)
                                .map((x) => (
                                  <option key={x.id} value={x.id}>
                                    {x.name}
                                    {x.uses !== null ? " (" + x.uses + ")" : ""}
                                  </option>
                                ))}
                              {p.gear?.[s] &&
                                ![...w.inventory, ...CATALOG].some(
                                  (x) => x.id === p.gear?.[s],
                                ) && (
                                  <option value={p.gear[s]}>
                                    {resolveGear(p.gear[s], w.inventory)
                                      ?.name ?? "Unknown: " + p.gear[s]}
                                  </option>
                                )}
                            </select>
                          </td>
                        ))}
                        <td>
                          {result.status === "incomplete"
                            ? "—"
                            : fmt(result.impact)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel title="Gear optimizer">
              <div className="actions">
                <select
                  value={gearMode}
                  onChange={(e) =>
                    setGearMode(e.target.value as typeof gearMode)
                  }
                >
                  <option value="inventory">Owned inventory</option>
                  <option value="shop">Inventory + regular shop</option>
                  <option value="theory">
                    Ideal special gear (theoretical)
                  </option>
                </select>
                <button
                  className="primary"
                  disabled={!recommendation || !gearRows.length || calculating}
                  onClick={() => {
                    if (!recommendation) return;
                    const assigned = new Set(
                      Object.values(recommendation.loadouts)
                        .flat()
                        .filter((i) => w.inventory.some((x) => x.id === i.id))
                        .map((i) => i.id),
                    );
                    update({
                      players: w.players.map((p) => {
                        const items = recommendation.loadouts[p.id];
                        if (items)
                          return {
                            ...p,
                            gear: Object.fromEntries(
                              items.map((x) => [x.slot, x.id]),
                            ),
                          };
                        return {
                          ...p,
                          gear: Object.fromEntries(
                            Object.entries(p.gear ?? {}).filter(
                              ([, id]) => !assigned.has(id),
                            ),
                          ),
                        };
                      }),
                    });
                  }}
                >
                  Apply to local plan
                </button>
              </div>
              <p className="muted">
                Bounded team search; owned items assigned once. Regular shop
                boosts were checked against CPL on 7 Dec 2026. Theoretical
                special items are not owned or guaranteed available. Nothing is
                equipped in CPL.
              </p>
              {!recommendation && gearRows.length > 0 && (
                <p className="muted">Optimizing loadouts…</p>
              )}
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Recommended gear</th>
                      <th>Impact</th>
                      <th>Gain vs current</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gearRows.map(
                      ({ p, base, heartBonus, leaderBonus, morale }) => {
                        const items = recommendation?.loadouts[p.id] ?? [],
                          score = impactRating(
                            effectiveSkills(
                              base,
                              p,
                              boostsFor(items),
                              morale,
                              heartBonus,
                              leaderBonus,
                            ),
                          ),
                          old = impactRating(
                            effectiveSkills(
                              base,
                              p,
                              boostsFor(equipped(p, w.inventory)),
                              morale,
                              heartBonus,
                              leaderBonus,
                            ),
                          );
                        return (
                          <tr key={p.id}>
                            <td>{p.name}</td>
                            <td>
                              {items.map((x) => x.name).join(" · ") || "None"}
                            </td>
                            <td>{fmt(score)}</td>
                            <td>{fmt(score - old, 2)}</td>
                          </tr>
                        );
                      },
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
            <Panel title="Inventory">
              <div className="fields">
                <Field label="Item name">
                  <input
                    value={gearDraft.name}
                    onChange={(e) =>
                      setGearDraft({ ...gearDraft, name: e.target.value })
                    }
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={gearDraft.slot}
                    onChange={(e) =>
                      setGearDraft({
                        ...gearDraft,
                        slot: e.target.value as Slot,
                      })
                    }
                  >
                    {SLOTS.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Remaining uses">
                  <Num
                    min={0}
                    value={gearDraft.uses}
                    onChange={(uses) => setGearDraft({ ...gearDraft, uses })}
                  />
                </Field>
                <Field label="Cost">
                  <Num
                    min={0}
                    value={gearDraft.cost}
                    onChange={(cost) =>
                      setGearDraft({ ...gearDraft, cost: cost ?? undefined })
                    }
                  />
                </Field>
                {SKILLS.map((k) => (
                  <Field key={k} label={names[k] + " boost"}>
                    <Num
                      min={-10}
                      max={20}
                      value={gearDraft.boosts[k] ?? 0}
                      onChange={(v) =>
                        setGearDraft({
                          ...gearDraft,
                          boosts: { ...gearDraft.boosts, [k]: v ?? 0 },
                        })
                      }
                    />
                  </Field>
                ))}
              </div>
              <button
                onClick={() =>
                  safe(() => {
                    if (!gearDraft.name.trim())
                      throw new Error("Name required");
                    update({
                      inventory: gearDraft.id
                        ? w.inventory.map((i) =>
                            i.id === gearDraft.id
                              ? { ...gearDraft, slot: i.slot }
                              : i,
                          )
                        : [...w.inventory, { ...gearDraft, id: uid() }],
                    });
                    setGearDraft({
                      id: "",
                      name: "",
                      slot: "mouse",
                      boosts: {},
                      uses: null,
                    });
                  })
                }
              >
                {gearDraft.id ? "Save item" : "Add item"}
              </button>
              <h3>Import inventory</h3>
              <textarea
                value={gearText}
                onChange={(e) => {
                  setGearText(e.target.value);
                  setInventoryPreview(null);
                }}
                placeholder="Paste CPL inventory table or a V1 / V2 inventory JSON array"
              />
              <div className="actions">
                <button
                  onClick={() =>
                    safe(() => {
                      const items = gearText.trim().startsWith("[")
                        ? migrate({ ...w, inventory: JSON.parse(gearText) })
                            .inventory
                        : parseInventoryClipboard(gearText);
                      if (!items.length)
                        throw new Error("No inventory items recognized.");
                      setInventoryPreview(items);
                    })
                  }
                >
                  Preview inventory
                </button>
                {inventoryPreview && (
                  <button
                    className="primary"
                    onClick={() =>
                      safe(() => {
                        if (
                          !confirm(
                            "Replace inventory with " +
                              inventoryPreview.length +
                              " imported items?",
                          )
                        )
                          return;
                        const oldIds = new Set(w.inventory.map((i) => i.id));
                        update({
                          inventory: inventoryPreview,
                          players: w.players.map((p) => {
                            const gear = Object.fromEntries(
                              Object.entries(p.gear ?? {}).filter(
                                ([, id]) => !oldIds.has(id),
                              ),
                            );
                            for (const item of inventoryPreview)
                              if (
                                item.equippedBy?.trim().toLowerCase() ===
                                p.name.trim().toLowerCase()
                              )
                                gear[item.slot] = item.id;
                            return { ...p, gear };
                          }),
                        });
                        setGearText("");
                        setInventoryPreview(null);
                      })
                    }
                  >
                    Confirm import
                  </button>
                )}
              </div>
              {inventoryPreview && (
                <p>
                  {inventoryPreview
                    .map((x) => x.name + " (" + (x.uses ?? "?") + " uses)")
                    .join(" · ")}
                </p>
              )}
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Boosts</th>
                      <th>Uses now</th>
                      <th>Projected uses</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {w.inventory.map((i) => {
                      const owner = w.players.find((p) =>
                        Object.values(p.gear ?? {}).includes(i.id),
                      );
                      return (
                        <tr key={i.id}>
                          <td>{i.name}</td>
                          <td>{i.slot}</td>
                          <td>
                            {SKILLS.filter((k) => i.boosts[k])
                              .map((k) => names[k] + " " + i.boosts[k])
                              .join(" · ")}
                          </td>
                          <td>{i.uses ?? "—"}</td>
                          <td>
                            {remainingUses(
                              i,
                              w.matches
                                .filter(
                                  (m) =>
                                    owner &&
                                    m.playerIds.includes(owner.id) &&
                                    absolute(m.date) > absolute(w.snapshot) &&
                                    absolute(m.date) <= absolute(target),
                                )
                                .map((m) => ({
                                  type: m.type,
                                  enabled: !!m.gearEnabled,
                                })),
                            ) ?? "—"}
                          </td>
                          <td>
                            <button
                              className="secondary"
                              onClick={() => setGearDraft(structuredClone(i))}
                            >
                              Edit item
                            </button>
                            <button
                              className="secondary"
                              onClick={() =>
                                update({
                                  inventory: w.inventory.filter(
                                    (x) => x.id !== i.id,
                                  ),
                                  players: w.players.map((p) => ({
                                    ...p,
                                    gear: Object.fromEntries(
                                      Object.entries(p.gear ?? {}).filter(
                                        ([, id]) => id !== i.id,
                                      ),
                                    ),
                                  })),
                                })
                              }
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
        {tab === "Team Builder" && (
          <>
            <RosterScenario
              w={w}
              target={target}
              candidate={prospect}
              onSelect={(p) => setCandidate(p.id)}
            />
            <Panel
              title="Candidate pool"
              action={
                <button
                  onClick={() => {
                    const p = newPlayer("academy");
                    update({ candidatePool: [...w.candidatePool, p] });
                    setCandidate(p.id);
                  }}
                >
                  + Candidate
                </button>
              }
            >
              <div className="rosterlist">
                {w.candidatePool.map((p) => (
                  <button
                    key={p.id}
                    className={
                      "player " + (prospect?.id === p.id ? "selected" : "")
                    }
                    onClick={() => setCandidate(p.id)}
                  >
                    <b>{p.name}</b>
                    <span>{p.source ?? "Transfer"}</span>
                    <small>{p.age ?? "—"} years</small>
                  </button>
                ))}
              </div>
            </Panel>
            {prospect && (
              <>
                <PlayerEditor
                  p={prospect}
                  academy
                  onChange={(p) => updatePlayer(p, "candidatePool")}
                  onDelete={() => remove(prospect.id, "candidatePool")}
                />
                {(prospect.postAnalysisWeeks ?? 0) > 0 && (
                  <Panel title="Arrival analysis">
                    <p className="muted">
                      Allocate the retained {prospect.postAnalysisWeeks}-week
                      analysis intention in the shared calendar, starting from
                      the planned arrival.
                    </p>
                    <button
                      onClick={() =>
                        safe(() => {
                          const proposed = planArrivalAnalysis(w, prospect);
                          if (
                            confirm(
                              "Add " +
                                proposed.length +
                                " sessions to the shared analysis calendar?",
                            )
                          )
                            update({
                              analysisBlocks: [
                                ...w.analysisBlocks,
                                ...proposed,
                              ],
                            });
                        })
                      }
                    >
                      Plan arrival analysis
                    </button>
                  </Panel>
                )}
                <Panel title="Career comparison">
                  <Field label="Compare with">
                    <select
                      value={comparePlayer?.id ?? ""}
                      onChange={(e) => {
                        setCompare(e.target.value);
                        if (prospect)
                          updatePlayer(
                            { ...prospect, compareTo: e.target.value },
                            "candidatePool",
                          );
                      }}
                    >
                      <option value="">Select player</option>
                      {w.players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {targetCandidate &&
                  targetCandidate.status !== "incomplete" ? (
                    <>
                      <div className="metrics">
                        <Metric
                          label="Candidate impact"
                          value={fmt(targetCandidate.impact)}
                        />
                        <Metric
                          label="Graduation"
                          value={dateLabel(targetCandidate.graduation)}
                        />
                        <Metric
                          label="Projected status"
                          value={targetCandidate.status}
                        />
                        <Metric
                          label="First crossover"
                          value={dateLabel(crossover)}
                          detail="After planned join; within horizon"
                        />
                        <Metric
                          label="Projected salary"
                          value={fmt(
                            salaryEstimate(
                              prospect,
                              targetCandidate.total,
                              w.assumptions.teamPoints,
                            ),
                            0,
                          )}
                          detail="Estimate; current XP / leadership"
                        />
                      </div>
                      <LineChart
                        range={[dateLabel(w.snapshot), dateLabel(target)]}
                        series={[
                          {
                            name: prospect.name,
                            values: targetCandidate.series.map((s) => s.impact),
                          },
                          ...projection
                            .filter((x) => x.p.id === comparePlayer?.id)
                            .flatMap(({ p, result }) =>
                              result.status === "incomplete"
                                ? []
                                : [
                                    {
                                      name: p.name,
                                      values: result.series.map(
                                        (s) => s.impact,
                                      ),
                                    },
                                  ],
                            ),
                        ]}
                      />
                    </>
                  ) : (
                    <p className="muted">
                      Complete skill limits and age to project.
                    </p>
                  )}
                  {(prospect.source === "academy" ||
                    prospect.source === "tryout") && (
                    <div className="fields">
                      <div>
                        <p className="muted">
                          Planned graduation date (20th birthday through day 13)
                        </p>
                        <DateFields
                          value={
                            prospect.graduation ??
                            (targetCandidate &&
                            targetCandidate.status !== "incomplete"
                              ? targetCandidate.graduation
                              : null) ??
                            w.snapshot
                          }
                          onChange={(graduation) =>
                            safe(() => {
                              const birthday =
                                targetCandidate &&
                                targetCandidate.status !== "incomplete"
                                  ? targetCandidate.graduation
                                  : null;
                              if (
                                !birthday ||
                                absolute(graduation) < absolute(birthday) ||
                                absolute(graduation) >= absolute(birthday) + 14
                              )
                                throw new Error(
                                  "Graduation must be within 14 days after the 20th birthday",
                                );
                              updatePlayer(
                                { ...prospect, graduation },
                                "candidatePool",
                              );
                            })
                          }
                        />
                        <button
                          className="secondary"
                          onClick={() =>
                            updatePlayer(
                              { ...prospect, graduation: undefined },
                              "candidatePool",
                            )
                          }
                        >
                          Clear planned graduation
                        </button>
                      </div>
                    </div>
                  )}
                  <button
                    onClick={() =>
                      safe(() => {
                        if (w.players.length >= 10)
                          throw new Error("Roster full");
                        if (
                          prospect.source === "academy" ||
                          prospect.source === "tryout"
                        ) {
                          if (prospect.age === null || prospect.age < 20)
                            throw new Error(
                              "Only promote at age 20. Use planned graduation to simulate.",
                            );
                        }
                        update({
                          players: [
                            ...w.players,
                            { ...prospect, source: "senior" },
                          ],
                          candidatePool: w.candidatePool.filter(
                            (p) => p.id !== prospect.id,
                          ),
                        });
                      })
                    }
                  >
                    Move to roster
                  </button>
                </Panel>
              </>
            )}
            {editImport}
          </>
        )}
        {tab === "Settings" && (
          <>
            <Panel title="Workspace">
              <div className="fields">
                <Field label="Theme">
                  <select
                    value={w.theme}
                    onChange={(e) =>
                      update({ theme: e.target.value as Workspace["theme"] })
                    }
                  >
                    <option value="cpl">CPL Dark</option>
                    <option value="legacy">CSM Legacy (light)</option>
                  </select>
                </Field>
                <Field label="Community">
                  <input
                    value={w.communityName}
                    onChange={(e) => update({ communityName: e.target.value })}
                  />
                </Field>
                <Field label="Team logo URL">
                  <input
                    value={w.teamLogoUrl}
                    onChange={(e) =>
                      update({ teamLogoUrl: e.target.value, teamLogoData: "" })
                    }
                  />
                </Field>
                <Field label="Team banner URL">
                  <input
                    value={w.teamBannerUrl}
                    onChange={(e) =>
                      update({
                        teamBannerUrl: e.target.value,
                        teamBannerData: "",
                      })
                    }
                  />
                </Field>
                <Field label="Logo upload">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 2 * 1024 * 1024) {
                        setError("Choose an image smaller than 2 MB.");
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        update({
                          teamLogoData: String(reader.result),
                          teamLogoUrl: "",
                        });
                      reader.onerror = () =>
                        setError("Image could not be read.");
                      reader.readAsDataURL(f);
                    }}
                  />
                </Field>
                <Field label="Banner upload">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 2 * 1024 * 1024) {
                        setError("Choose an image smaller than 2 MB.");
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        update({
                          teamBannerData: String(reader.result),
                          teamBannerUrl: "",
                        });
                      reader.onerror = () =>
                        setError("Image could not be read.");
                      reader.readAsDataURL(f);
                    }}
                  />
                </Field>
                <Field label="Team name">
                  <input
                    value={w.teamName}
                    onChange={(e) => update({ teamName: e.target.value })}
                  />
                </Field>
                <DateFields
                  value={w.snapshot}
                  onChange={(snapshot) => update({ snapshot })}
                />
              </div>
              <p className="muted">
                Preproduction is isolated from V1. Export JSON from{" "}
                <a
                  href="https://yeeka-emulate.github.io/CPL-Companion/"
                  target="_blank"
                  rel="noreferrer"
                >
                  the public V1
                </a>
                , then import it here. The original V1 file remains recoverable.
              </p>
              <p className="muted">
                Snapshot date is the observation date of the imported data.
                Changing it does not advance player skills. Staff defaults
                assume max upgrades; adjust to your actual setup.
              </p>
              <div className="actions">
                <button
                  onClick={() =>
                    safe(() => {
                      const old = legacyBackup();
                      if (!old)
                        throw new Error(
                          "No V1 local backup found on this origin. Import exported JSON instead.",
                        );
                      if (
                        confirm(
                          "Import V1 workspace? Current V2 data will be replaced.",
                        )
                      ) {
                        checkpoint(w)
                          .then(() => save(old))
                          .then(() => {
                            setW(old);
                            setHorizon(old.projectionDays);
                          })
                          .catch((e) => setError(String(e)));
                      }
                    })
                  }
                >
                  Recover V1 local data
                </button>
                {w.legacy && (
                  <button onClick={() => exportLegacy(w)}>
                    Download original V1 backup
                  </button>
                )}
                <button
                  onClick={() =>
                    load("previous")
                      .then((old) => {
                        if (old && confirm("Restore previous local backup?")) {
                          setW(old);
                          setHorizon(old.projectionDays);
                        } else if (!old) setNotice("No previous backup");
                      })
                      .catch((e) => setError(String(e)))
                  }
                >
                  Restore previous
                </button>
                <button
                  onClick={() =>
                    load("before-replace")
                      .then((old) => {
                        if (
                          old &&
                          confirm(
                            "Restore the workspace saved before your last import or reset?",
                          )
                        ) {
                          setW(old);
                          setHorizon(old.projectionDays);
                        } else if (!old) setNotice("No recovery copy yet");
                      })
                      .catch((e) => setError(String(e)))
                  }
                >
                  Restore before import
                </button>
                <label className="file">
                  Import JSON backup
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await importJson(await f.text());
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  className="danger secondary"
                  onClick={() =>
                    confirm(
                      "Clear V2 workspace? A recovery copy will be saved first.",
                    ) &&
                    checkpoint(w)
                      .then(() => {
                        const empty = blank();
                        return save(empty).then(() => {
                          setW(empty);
                          setHorizon(35);
                        });
                      })
                      .catch((e) => setError(String(e)))
                  }
                >
                  Reset V2
                </button>
              </div>
              <details>
                <summary>Import backup from text</summary>
                <Field label="Backup JSON">
                  <textarea
                    value={backupText}
                    onChange={(e) => setBackupText(e.target.value)}
                    placeholder="Paste a complete V1 or V2 JSON backup"
                  />
                </Field>
                <button onClick={() => importJson(backupText)}>
                  Import JSON text
                </button>
              </details>
            </Panel>
            {w.migrationWarnings.length > 0 && (
              <Panel title="Migration report">
                <ul>
                  {w.migrationWarnings.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
                <p className="muted">
                  Original backup remains available for download. These are
                  migration notices, not AI-generated advice.
                </p>
              </Panel>
            )}
            <Panel title="Staff & facilities">
              <div className="fields">
                {(
                  ["coach", "analyst", "hardware", "screen", "slots"] as const
                ).map((k) => (
                  <Field key={k} label={k}>
                    <Num
                      value={w.assumptions.staff[k]}
                      min={k === "hardware" || k === "screen" ? 1 : 0}
                      max={
                        k === "slots"
                          ? 10
                          : k === "hardware" || k === "screen"
                            ? 3
                            : 5
                      }
                      onChange={(v) =>
                        v !== null &&
                        Number.isInteger(v) &&
                        update({
                          assumptions: {
                            ...w.assumptions,
                            staff: { ...w.assumptions.staff, [k]: v },
                          },
                        })
                      }
                    />
                  </Field>
                ))}
              </div>
            </Panel>
            <Panel title="Projection assumptions">
              <div className="fields">
                <Field label="Academy SP/day (estimate)">
                  <Num
                    min={0}
                    max={10}
                    step={0.05}
                    value={w.assumptions.academyTrainingPerDay}
                    onChange={(v) =>
                      v !== null &&
                      update({
                        assumptions: {
                          ...w.assumptions,
                          academyTrainingPerDay: v,
                        },
                      })
                    }
                  />
                </Field>
                <Field label="Leader boost % (manual)">
                  <Num
                    min={0}
                    max={20}
                    step={0.1}
                    value={w.assumptions.leaderBoost * 100}
                    onChange={(v) =>
                      v !== null &&
                      update({
                        assumptions: { ...w.assumptions, leaderBoost: v / 100 },
                      })
                    }
                  />
                </Field>
                <Field label="Morale boost % (manual)">
                  <Num
                    min={0}
                    max={20}
                    step={0.1}
                    value={w.assumptions.moraleBoost * 100}
                    onChange={(v) =>
                      v !== null &&
                      update({
                        assumptions: { ...w.assumptions, moraleBoost: v / 100 },
                      })
                    }
                  />
                </Field>
                <Field label="Team points">
                  <Num
                    min={0}
                    value={w.assumptions.teamPoints}
                    onChange={(v) =>
                      v !== null &&
                      update({
                        assumptions: { ...w.assumptions, teamPoints: v },
                      })
                    }
                  />
                </Field>
                <Field label="Cross-season analysis quota">
                  <select
                    value={w.assumptions.analysisQuotaMode}
                    onChange={(e) =>
                      update({
                        assumptions: {
                          ...w.assumptions,
                          analysisQuotaMode: e.target
                            .value as Workspace["assumptions"]["analysisQuotaMode"],
                        },
                      })
                    }
                  >
                    <option value="start-season">Start season</option>
                    <option value="calendar-days">
                      Calendar days (alternative)
                    </option>
                  </select>
                </Field>
              </div>
              <div className="checks">
                <label>
                  <input
                    type="checkbox"
                    checked={w.assumptions.performanceReview}
                    onChange={(e) =>
                      update({
                        assumptions: {
                          ...w.assumptions,
                          performanceReview: e.target.checked,
                        },
                      })
                    }
                  />{" "}
                  Expected performance review
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={w.assumptions.legacyGamesAsPoints}
                    onChange={(e) =>
                      update({
                        assumptions: {
                          ...w.assumptions,
                          legacyGamesAsPoints: e.target.checked,
                        },
                      })
                    }
                  />{" "}
                  Estimate heart points from V1 games (unverified)
                </label>
              </div>
              <p className="muted">
                Current talent tree not modeled; future preview talents are not
                active. Random decay uses equal expected losses. Common weights,
                academy rates and trait-adjusted decay transitions are
                estimates.
              </p>
            </Panel>
            <Panel title="Legacy rating preferences">
              <p className="muted">
                Your historical custom weights are retained for the legacy
                rating comparison. The common Impact Rating stays identical for
                every player.
              </p>
              <div className="fields">
                {SKILLS.map((k) => (
                  <Field key={k} label={names[k] + " weight"}>
                    <Num
                      min={0}
                      max={100}
                      step={0.1}
                      value={w.assumptions.weights[k]}
                      onChange={(v) =>
                        v !== null &&
                        update({
                          assumptions: {
                            ...w.assumptions,
                            weights: { ...w.assumptions.weights, [k]: v },
                          },
                        })
                      }
                    />
                  </Field>
                ))}
              </div>
            </Panel>
            <Panel title="Sources">
              <div className="links">
                {[
                  ["Training", "manuals/9"],
                  ["Players", "manuals/19"],
                  ["Player skills", "manuals/38"],
                  ["Special abilities", "reference/special-abilities"],
                  ["Tryouts", "manuals/12"],
                  ["Gear", "manuals/37"],
                  ["Salary", "manuals/36"],
                  ["Preview talents", "reference/talents"],
                ].map(([label, path]) => (
                  <a
                    key={path}
                    href={"https://www.cplmanager.com/cpl/helpcenter/" + path}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {label}
                  </a>
                ))}
              </div>
            </Panel>
          </>
        )}
      </main>
    </div>
  );
}
