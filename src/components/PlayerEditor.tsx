import { SKILLS, type Player, type Skill } from "../domain/types";
import { ABILITIES, HEARTS, heart, retirementAge } from "../domain/rules";
import { utility } from "../domain/rating";
import { names } from "./labels";
import { Panel, Field, Num } from "./ui";
export function PlayerEditor({
  p,
  onChange,
  onDelete,
  academy = false,
}: {
  p: Player;
  onChange: (p: Player) => void;
  onDelete: () => void;
  academy?: boolean;
}) {
  const set = (v: Partial<Player>) => onChange({ ...p, ...v });
  const h = heart(p);
  return (
    <Panel
      title={p.name}
      action={
        <button
          className="danger secondary"
          onClick={() => confirm("Remove " + p.name + "?") && onDelete()}
        >
          Remove
        </button>
      }
    >
      <div className="fields">
        <Field label="Name">
          <input
            key={p.id + ":" + p.name}
            defaultValue={p.name}
            onBlur={(e) => {
              const name = e.target.value.trim();
              if (name) set({ name });
              else e.target.value = p.name;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </Field>
        <Field label="Age">
          <Num
            value={p.age}
            min={13}
            max={42}
            onChange={(age) => {
              if (age === null || Number.isInteger(age)) set({ age });
            }}
          />
        </Field>
        <Field label="Birthday day">
          <Num
            value={p.day}
            min={1}
            max={35}
            onChange={(day) => {
              if (day === null || Number.isInteger(day)) set({ day });
            }}
          />
        </Field>
        <Field label="Professional points">
          <Num
            value={p.professionalPoints}
            min={0}
            onChange={(professionalPoints) => set({ professionalPoints })}
          />
        </Field>
        <Field label="Observed heart">
          <select
            value={p.heartFixed ?? ""}
            onChange={(e) => set({ heartFixed: e.target.value || null })}
          >
            <option value="">Unknown / calculate</option>
            {[
              ...HEARTS.map((x) => x.name),
              "Fire",
              ...(p.heartFixed &&
              !["Fire", ...HEARTS.map((x) => x.name)].includes(p.heartFixed)
                ? [p.heartFixed]
                : []),
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Games">
          <Num min={0} value={p.games} onChange={(games) => set({ games })} />
        </Field>
        <Field label="XP level">
          <Num min={0} value={p.xp} onChange={(xp) => set({ xp })} />
        </Field>
        <Field label="Leadership level">
          <Num min={0} value={p.ls} onChange={(ls) => set({ ls })} />
        </Field>
        <Field label="Fame">
          <Num min={0} value={p.fame} onChange={(fame) => set({ fame })} />
        </Field>
        <Field label="Training focus">
          <select
            value={p.focus ?? ""}
            onChange={(e) =>
              set({ focus: (e.target.value || undefined) as Skill | undefined })
            }
          >
            <option value="">Highest impact</option>
            {SKILLS.map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Training slot">
          <select
            value={p.training === false ? "no" : "yes"}
            onChange={(e) => set({ training: e.target.value === "yes" })}
          >
            <option value="yes">Eligible</option>
            <option value="no">Excluded</option>
          </select>
        </Field>
        {academy && (
          <Field label="Source">
            <select
              value={p.source ?? "transfer"}
              onChange={(e) => set({ source: e.target.value })}
            >
              <option value="tryout">Tryout</option>
              <option value="academy">Academy</option>
              <option value="transfer">Transfer</option>
              <option value="unknown">Unknown</option>
            </select>
          </Field>
        )}
        {academy && (
          <Field label="Planned use">
            <select
              value={p.plannedRole ?? "watch"}
              onChange={(e) => set({ plannedRole: e.target.value })}
            >
              {[
                ...new Set([
                  "watch",
                  "starter",
                  "bench",
                  p.plannedRole ?? "watch",
                ]),
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
        )}
        {academy && (
          <Field label="Post-arrival analysis weeks">
            <Num
              min={0}
              max={2}
              value={p.postAnalysisWeeks ?? 0}
              onChange={(v) =>
                v !== null &&
                Number.isInteger(v) &&
                set({ postAnalysisWeeks: v })
              }
            />
          </Field>
        )}
        {academy && (
          <Field label="Recruitment intention">
            <select
              value={p.intent ?? "watch"}
              onChange={(e) => set({ intent: e.target.value })}
            >
              {[
                ...new Set([
                  "watch",
                  "undecided",
                  "buy",
                  "starter",
                  "bench",
                  "sell",
                  p.intent ?? "watch",
                ]),
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Skill</th>
              <th>Base</th>
              <th>Limit</th>
              <th>Impact proxy</th>
            </tr>
          </thead>
          <tbody>
            {SKILLS.map((k) => (
              <tr key={k}>
                <td>{names[k]}</td>
                <td>
                  <Num
                    min={0}
                    max={100}
                    value={p.skills[k]}
                    onChange={(v) => {
                      const s = { ...p.skills };
                      if (v === null) delete s[k];
                      else s[k] = v;
                      set({ skills: s });
                    }}
                  />
                </td>
                <td>
                  <Num
                    min={0}
                    max={100}
                    value={p.limits[k]}
                    onChange={(v) => {
                      const s = { ...p.limits };
                      if (v === null) delete s[k];
                      else s[k] = v;
                      set({ limits: s });
                    }}
                  />
                </td>
                <td>
                  <div className="bar">
                    <i
                      style={{
                        width:
                          (p.skills[k] === undefined
                            ? 0
                            : utility(k, p.skills[k]!)) + "%",
                      }}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>Special abilities</h3>
      <div className="checks">
        {ABILITIES.map((a) => (
          <label key={a}>
            <input
              type="checkbox"
              checked={p.specials.includes(a)}
              onChange={(e) =>
                set({
                  specials: e.target.checked
                    ? [...p.specials, a]
                    : p.specials.filter((x) => x !== a),
                })
              }
            />
            {a.replaceAll("_", " ")}
          </label>
        ))}
      </div>
      {academy && p.age !== null && p.age < 20 && (
        <>
          <h3>Birthday limit plan</h3>
          <div className="fields">
            {Array.from({ length: 20 - p.age }, (_, i) => p.age! + i + 1).map(
              (a) => (
                <Field key={a} label={"Age " + a}>
                  <select
                    value={p.limitPlan?.[a] ?? ""}
                    onChange={(e) =>
                      set({
                        limitPlan: {
                          ...p.limitPlan,
                          [a]: e.target.value as Skill,
                        },
                      })
                    }
                  >
                    <option value="">Unallocated</option>
                    {SKILLS.map((k) => (
                      <option key={k} value={k}>
                        {names[k]}
                      </option>
                    ))}
                  </select>
                </Field>
              ),
            )}
          </div>
        </>
      )}
      <p className="muted">
        Heart: {h?.name ?? "Unknown"} · Retirement: {retirementAge(p)} · Unknown
        values remain blank.
      </p>
    </Panel>
  );
}
