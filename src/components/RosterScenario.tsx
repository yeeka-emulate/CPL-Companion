import { useEffect, useMemo, useState } from "react";
import type { Workspace, GameDate, Player } from "../domain/types";
import type { simulateReplacement } from "../domain/scenario";
import { Panel, Field, DateFields } from "./ui";
import { fmt, dateLabel } from "./labels";
import { absolute } from "../domain/calendar";
export function RosterScenario({
  w,
  target,
  candidate,
  onSelect,
}: {
  w: Workspace;
  target: GameDate;
  candidate?: Player;
  onSelect: (p: Player) => void;
}) {
  const [incumbent, setIncumbent] = useState(""),
    [join, setJoin] = useState<GameDate | null>(null),
    [result, setResult] = useState<ReturnType<
      typeof simulateReplacement
    > | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const chosen =
    w.players.find(
      (p) =>
        p.id === (incumbent || candidate?.compareTo) && w.lineup.includes(p.id),
    ) ?? w.players.find((p) => w.lineup.includes(p.id));
  const arrival = join ?? candidate?.graduation ?? w.snapshot;
  const input = useMemo(
    () => ({
      workspace: w,
      candidate: candidate?.id,
      incumbent: chosen?.id,
      join: arrival,
      target,
    }),
    [w, candidate?.id, chosen?.id, arrival, target],
  );
  useEffect(() => {
    setResult(null);
    setError("");
    setBusy(false);
  }, [input]);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    if (!request || !input.candidate || !input.incumbent) return;
    setBusy(true);
    setError("");
    setResult(null);
    const worker = new Worker(
      new URL("../scenario.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (e) => {
      setBusy(false);
      if (e.data.error) setError(e.data.error);
      else setResult(e.data.result);
      worker.terminate();
    };
    worker.onerror = (e) => {
      setBusy(false);
      setError(e.message);
    };
    worker.postMessage(input);
    return () => worker.terminate();
  }, [request, input]);
  return (
    <Panel title="Roster scenario">
      <p className="muted">
        Compare a replacement at a chosen arrival date. Training capacity,
        equipped gear durability and the future match lineup are recalculated.
        Existing analysis sessions for the outgoing player are released.
      </p>
      <div className="fields">
        <Field label="Scenario candidate">
          <select
            value={candidate?.id ?? ""}
            onChange={(e) => {
              const p = w.candidatePool.find((p) => p.id === e.target.value);
              if (p) {
                setJoin(null);
                onSelect(p);
              }
            }}
          >
            <option value="">Select candidate</option>
            {w.candidatePool.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Replace starter">
          <select
            value={chosen?.id ?? ""}
            onChange={(e) => setIncumbent(e.target.value)}
          >
            <option value="">Select starter</option>
            {w.lineup.map((id) => (
              <option key={id} value={id}>
                {w.players.find((p) => p.id === id)?.name}
              </option>
            ))}
          </select>
        </Field>
        <DateFields value={arrival} onChange={setJoin} />
      </div>
      <button
        className="primary"
        disabled={
          busy || !candidate || !chosen || absolute(target) < absolute(arrival)
        }
        onClick={() => setRequest((n) => n + 1)}
      >
        {busy ? "Calculating scenario…" : "Compare scenario"}
      </button>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      {result && (
        <div className="scenario-summary">
          <span>
            At <strong>{dateLabel(target)}</strong>
          </span>
          <span>
            Current lineup <strong>{fmt(result.baseline)}</strong>
          </span>
          <span>
            With {candidate?.name} <strong>{fmt(result.replacement)}</strong>
          </span>
          <span>
            Impact change{" "}
            <strong className="accent">
              {result.baseline !== null && result.replacement !== null
                ? fmt(result.replacement - result.baseline, 2)
                : "Incomplete / retired lineup"}
            </strong>
          </span>
        </div>
      )}
      <p className="muted">
        This comparison does not change your roster. XP and leadership levels
        remain observed values; unverified level-up thresholds are excluded.
      </p>
    </Panel>
  );
}
