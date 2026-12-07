import { SKILLS, type Player } from "../domain/types";
import type { project } from "../domain/projection";
import { marginal } from "../domain/rating";
import { Panel } from "./ui";
import { names, fmt, dateLabel } from "./labels";
export function PlayerOutlook({
  p,
  now,
  future,
}: {
  p: Player;
  now?: ReturnType<typeof project>;
  future?: ReturnType<typeof project>;
}) {
  if (
    !now ||
    !future ||
    now.status === "incomplete" ||
    future.status === "incomplete"
  )
    return null;
  const peak = future.series.reduce((a, b) => (a.impact >= b.impact ? a : b));
  return (
    <Panel title={p.name + " · Development outlook"}>
      <div className="scenario-summary">
        <span>
          Peak within horizon{" "}
          <strong>
            {fmt(peak.impact)} · {dateLabel(peak.date)}
          </strong>
        </span>
        <span>
          Training <strong>+{fmt(future.gross)} SP</strong>
        </span>
        <span>
          Expected review <strong>+{fmt(future.review)} SP</strong>
        </span>
        <span>
          Decay <strong>−{fmt(future.lost)} SP</strong>
        </span>
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Skill</th>
              <th>Base now</th>
              <th>Limit</th>
              <th>Effective now</th>
              <th>Projected base</th>
              <th>Projected effective</th>
              <th>+1 effective impact</th>
            </tr>
          </thead>
          <tbody>
            {SKILLS.map((k) => (
              <tr key={k}>
                <td>{names[k]}</td>
                <td>{fmt(now.skills[k])}</td>
                <td>{fmt(future.limits[k], 0)}</td>
                <td>{fmt(now.effective[k])}</td>
                <td>{fmt(future.skills[k])}</td>
                <td>
                  {future.status === "retired"
                    ? "Retired"
                    : fmt(future.effective[k])}
                </td>
                <td className="accent">
                  +{fmt(marginal(now.effective, k), 3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        Marginal impact uses current effective skills, including gear and
        boosts. The GE cap removes gains above 110. Peak refers to the displayed
        horizon, not the whole career.
      </p>
    </Panel>
  );
}
