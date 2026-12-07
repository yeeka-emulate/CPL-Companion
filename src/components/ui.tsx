import {
  useId,
  useEffect,
  useRef,
  useState,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";
import type { GameDate } from "../domain/types";
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span id={id + "-label"}>{label}</span>
      {isValidElement(children)
        ? cloneElement(
            children as ReactElement<{
              id?: string;
              "aria-labelledby"?: string;
            }>,
            { id, "aria-labelledby": id + "-label" },
          )
        : children}
    </label>
  );
}
export function Num({
  value,
  onChange,
  min,
  max,
  step = 1,
  id,
  "aria-labelledby": labelledby,
}: {
  id?: string;
  "aria-labelledby"?: string;
  value: number | null | undefined;
  onChange: (n: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <input
      type="number"
      id={id}
      aria-labelledby={labelledby}
      value={value ?? ""}
      min={min}
      max={max}
      step={step}
      onChange={(e) => {
        const s = e.target.value;
        if (s === "") {
          onChange(null);
          return;
        }
        const v = Number(s);
        if (
          Number.isFinite(v) &&
          (min === undefined || v >= min) &&
          (max === undefined || v <= max)
        )
          onChange(v);
      }}
    />
  );
}
export function DateFields({
  value,
  onChange,
}: {
  value: GameDate;
  onChange: (d: GameDate) => void;
}) {
  return (
    <div className="fields two">
      <Field label="Season">
        <Num
          min={1}
          value={value.season}
          onChange={(v) =>
            v && Number.isInteger(v) && onChange({ ...value, season: v })
          }
        />
      </Field>
      <Field label="Day">
        <Num
          min={1}
          max={35}
          value={value.day}
          onChange={(v) =>
            v && Number.isInteger(v) && onChange({ ...value, day: v })
          }
        />
      </Field>
    </div>
  );
}
export function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panelhead">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Metric({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
export function LineChart({
  series,
  range,
}: {
  series: { name: string; values: number[] }[];
  range?: [string, string];
}) {
  const ref = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(260, entry!.contentRect.width)),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const all = series.flatMap((x) => x.values).filter(Number.isFinite),
    longest = Math.max(1, ...series.map((s) => s.values.length));
  const min = all.length
      ? Math.max(0, Math.floor(Math.min(...all) / 10) * 10 - 5)
      : 0,
    max = all.length
      ? Math.max(min + 10, Math.ceil(Math.max(...all) / 10) * 10 + 5)
      : 100;
  const color = (i: number) => "var(--plot-" + (i % 6) + ")",
    plotWidth = width - 57;
  return (
    <div className="chart" ref={ref}>
      {!all.length ? (
        <p className="muted">No complete player data.</p>
      ) : (
        <>
          <svg
            viewBox={"0 0 " + width + " 225"}
            role="img"
            aria-label="Projected impact trajectory"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <g key={t}>
                <line
                  x1="42"
                  x2={width - 15}
                  y1={12 + 180 * t}
                  y2={12 + 180 * t}
                  strokeDasharray="4 4"
                />
                <text x="35" y={16 + 180 * t} textAnchor="end" fontSize="11">
                  {Math.round(max - t * (max - min))}
                </text>
              </g>
            ))}
            {series.map((s, i) => (
              <polyline
                key={i}
                points={s.values
                  .map(
                    (v, j) =>
                      42 +
                      (j * plotWidth) / Math.max(1, longest - 1) +
                      "," +
                      (12 + ((max - v) * 180) / (max - min)),
                  )
                  .join(" ")}
                fill="none"
                stroke={color(i)}
                strokeWidth="2.2"
              />
            ))}
            <text x="42" y="218" fontSize="11">
              {range?.[0] ?? "Snapshot"}
            </text>
            <text x={width - 15} y="218" textAnchor="end" fontSize="11">
              {range?.[1] ?? "Projection target"}
            </text>
          </svg>
          <div className="legend">
            {series.map((s, i) => (
              <span key={i} style={{ color: color(i) }}>
                ● {s.name}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
