import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DailyUsage } from "@/types/usage";
import { coverage, day, display, keys, labels, type MetricKey } from "./format";

const colors = { requests: "#4f46e5", errorRatePct: "#c2410c", costUsd: "#0f766e" };
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });

export function Trend({ days, metric, onChange }: {
  days: DailyUsage[];
  metric: MetricKey;
  onChange: (key: MetricKey) => void;
}) {
  const color = colors[metric];
  const partial = days.some(({ [metric]: stat }) => stat.value !== null && stat.observed < stat.expected);
  const gaps = days.some((item) => item[metric].value === null);
  const amount = (value: number) => {
    if (metric === "errorRatePct") return value + "%";
    return (metric === "costUsd" ? "$" : "") + compact.format(value);
  };
  return (
    <section className="panel trend" aria-labelledby="trend-title">
      <div className="trend-head">
        <h2 id="trend-title">Usage trend</h2>
        <div className="switch" role="group" aria-label="Chart metric">
          {keys.map((key) => (
            <button key={key} aria-pressed={metric === key}
              onClick={() => onChange(key)}>{labels[key]}</button>
          ))}
        </div>
      </div>
      <div className="legend">
        <span style={{ background: color }} /> Daily {labels[metric].toLowerCase()}
        {metric === "costUsd" && " (USD)"}
        {partial && <><i /> Partial coverage</>}
        {gaps && <span className="gap-key">Gap = unavailable</span>}
      </div>
      {days.every((item) => item[metric].value === null) ? (
        <div className="state">{labels[metric]} unavailable for this selection.</div>
      ) : (
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 720, height: 230 }}>
            <AreaChart data={days} margin={{ top: 8, left: 0, right: 22, bottom: 0 }}
              title={`Daily ${labels[metric]} from ${day(days[0].date)} through ${day(days[days.length - 1].date)}`}
              desc="Use the arrow keys to inspect daily values. Gaps indicate unavailable measurements.">
              <defs>
                <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.17} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.015} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
              <XAxis dataKey="date" tickFormatter={day} minTickGap={36} tickMargin={12}
                axisLine={false} tickLine={false} height={34} interval="preserveStartEnd" />
              <YAxis width={56} tickFormatter={amount} axisLine={false} tickLine={false}
                tickMargin={10} allowDecimals={metric !== "requests"} />
              <Tooltip filterNull={false} isAnimationActive={false} cursor={{ stroke: "#94a3b8" }}
                content={({ active, label }) => {
                  const item = days.find((point) => point.date === label);
                  if (!active || !item) return null;
                  return (
                    <div className="tip" role="status">
                      {day(item.date)}
                      <strong>{labels[metric]} · {display(metric, item[metric].value)}</strong>
                      {coverage(item[metric])}
                    </div>
                  );
                }} />
              <Area type="linear" dataKey={`${metric}.value`} name={labels[metric]}
                isAnimationActive={false} connectNulls={false}
                stroke={color} strokeWidth={2.5} fill="url(#wash)" fillOpacity={1}
                activeDot={{ r: 5, fill: color, stroke: "white", strokeWidth: 2 }}
                dot={({ cx, cy, index }) => {
                  const stat = days[index][metric];
                  if (stat.value === null) return <g key={index} />;
                  const incomplete = stat.observed < stat.expected;
                  return <circle key={index} cx={cx} cy={cy} r={incomplete ? 4.5 : 2.5}
                    fill={incomplete ? "white" : color} stroke={incomplete ? "#b45309" : color}
                    strokeWidth={incomplete ? 2.5 : 0} />;
                }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
