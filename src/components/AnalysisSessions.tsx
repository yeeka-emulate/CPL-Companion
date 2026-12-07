import { useState } from "react";
import type { Workspace, AnalysisBlock } from "../domain/types";
import { absolute, addDays } from "../domain/calendar";
import { validateAnalysis } from "../domain/analysis";
import { Field, Num, DateFields } from "./ui";
import { dateLabel } from "./labels";
export function AnalysisSessions({
  w,
  horizon,
  onChange,
  onError,
}: {
  w: Workspace;
  horizon: number;
  onChange: (b: AnalysisBlock[]) => void;
  onError: (e: string) => void;
}) {
  const people = [...w.players, ...w.candidatePool];
  const [draft, setDraft] = useState<AnalysisBlock | null>(null),
    [moving, setMoving] = useState("");
  const apply = (candidate: AnalysisBlock) => {
    if (
      absolute({ season: candidate.startSeason, day: candidate.startDay }) <
      absolute(w.snapshot)
    ) {
      onError("Session cannot start before the snapshot.");
      return;
    }
    const blocks = w.analysisBlocks.map((b) =>
        b.id === candidate.id ? candidate : b,
      ),
      errors = validateAnalysis(blocks, w.assumptions.analysisQuotaMode);
    if (errors.length) {
      onError(errors.join("; "));
      return;
    }
    onChange(blocks);
    setDraft(null);
    setMoving("");
  };
  const move = (id: string, playerId: string, offset: number) => {
    const b = w.analysisBlocks.find((b) => b.id === id);
    if (!b) return;
    const d = addDays(w.snapshot, offset);
    apply({ ...b, playerId, startSeason: d.season, startDay: d.day });
  };
  const days = Array.from(
    { length: Math.min(35, Math.max(7, horizon)) },
    (_, i) => i + 1,
  );
  return (
    <>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Player</th>
              <th>Starts</th>
              <th>Ends</th>
              <th>Days</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {[...w.analysisBlocks]
              .sort(
                (a, b) =>
                  a.startSeason - b.startSeason || a.startDay - b.startDay,
              )
              .map((b) => (
                <tr
                  key={b.id}
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", b.id)
                  }
                >
                  <td>
                    {people.find((p) => p.id === b.playerId)?.name ?? "Unknown"}
                  </td>
                  <td>
                    {dateLabel({ season: b.startSeason, day: b.startDay })}
                  </td>
                  <td>
                    {dateLabel(
                      addDays(
                        { season: b.startSeason, day: b.startDay },
                        b.durationDays - 1,
                      ),
                    )}
                  </td>
                  <td>{b.durationDays}</td>
                  <td>
                    <div className="actions">
                      <button
                        className="secondary"
                        onClick={() => setDraft({ ...b })}
                      >
                        Edit
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          setMoving(b.id);
                          setDraft(null);
                        }}
                      >
                        Move
                      </button>
                      <button
                        className="secondary"
                        onClick={() =>
                          onChange(
                            w.analysisBlocks.filter((x) => x.id !== b.id),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!w.analysisBlocks.length && (
        <p className="muted">
          No analysis sessions. Add one or use Suggest plan.
        </p>
      )}
      {draft && (
        <div className="session-editor">
          <h3>Edit analysis session</h3>
          <div className="fields">
            <Field label="Session player">
              <select
                value={draft.playerId}
                onChange={(e) =>
                  setDraft({ ...draft, playerId: e.target.value })
                }
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <DateFields
              value={{ season: draft.startSeason, day: draft.startDay }}
              onChange={(d) =>
                setDraft({ ...draft, startSeason: d.season, startDay: d.day })
              }
            />
            <Field label="Session duration">
              <Num
                min={1}
                max={7}
                value={draft.durationDays}
                onChange={(n) =>
                  n &&
                  Number.isInteger(n) &&
                  setDraft({ ...draft, durationDays: n })
                }
              />
            </Field>
          </div>
          <div className="actions">
            <button className="primary" onClick={() => apply(draft)}>
              Save session
            </button>
            <button onClick={() => setDraft(null)}>Cancel edit</button>
          </div>
        </div>
      )}
      {moving && (
        <div className="message" role="status">
          Choose a player and day in the timeline to move the selected session.
          <button onClick={() => setMoving("")}>Cancel move</button>
        </div>
      )}
      <div className="timeline">
        <div className="timelinehead">
          {days.map((i) => (
            <span key={i}>{addDays(w.snapshot, i).day}</span>
          ))}
        </div>
        {people
          .filter(
            (p) =>
              w.players.some((x) => x.id === p.id) ||
              w.analysisBlocks.some((b) => b.playerId === p.id),
          )
          .map((p) => (
            <div key={p.id} className="timelinerow">
              <b>{p.name}</b>
              <div>
                {days.map((i) => {
                  const d = addDays(w.snapshot, i),
                    n = absolute(d);
                  const block = w.analysisBlocks.find(
                    (b) =>
                      b.playerId === p.id &&
                      n >=
                        absolute({ season: b.startSeason, day: b.startDay }) &&
                      n <
                        absolute({ season: b.startSeason, day: b.startDay }) +
                          b.durationDays,
                  );
                  return (
                    <button
                      key={i}
                      title={
                        p.name +
                        " · " +
                        dateLabel(d) +
                        (block ? " · Analysis" : "")
                      }
                      aria-label={p.name + " " + dateLabel(d)}
                      className={
                        "timelinecell " +
                        (block ? "filled" : "") +
                        (moving ? " moving" : "")
                      }
                      draggable={!!block}
                      onDragStart={(e) =>
                        block && e.dataTransfer.setData("text/plain", block.id)
                      }
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        move(e.dataTransfer.getData("text/plain"), p.id, i);
                      }}
                      onClick={() =>
                        moving
                          ? move(moving, p.id, i)
                          : block && setDraft({ ...block })
                      }
                    />
                  );
                })}
              </div>
            </div>
          ))}
      </div>
      {validateAnalysis(w.analysisBlocks, w.assumptions.analysisQuotaMode).map(
        (e, i) => (
          <p key={i} className="danger">
            {e}
          </p>
        ),
      )}
    </>
  );
}
