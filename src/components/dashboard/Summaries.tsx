import { useState } from "react";
import {
  ArrowDown, ArrowUp, ArrowUpDown, ChartNoAxesColumn, ChevronDown,
  CircleAlert, CircleDollarSign, Database, Box, Search,
} from "lucide-react";
import type { DataQuality, Insight, ServiceSummary, UsageResponse } from "@/types/usage";
import { coverage, display, keys, labels, period, type MetricKey } from "./format";

const icons = { requests: ChartNoAxesColumn, errorRatePct: CircleAlert, costUsd: CircleDollarSign };
const titles = { requests: "Total requests", errorRatePct: "Error rate", costUsd: "Total cost" };

export function Cards({ data }: { data: UsageResponse }) {
  const { previousPeriod, changes } = data.comparison;
  return (
    <section aria-label="Key metrics" className="cards">
      {keys.map((key) => {
        const metric = data.kpis[key];
        const Icon = icons[key];
        const { changePct, reason } = changes[key];
        return (
          <article className="panel kpi" key={key}>
            <h2><span className={key}><Icon size={18} /></span>{titles[key]}</h2>
            <strong>{display(key, metric.value)}</strong>
            <p>{coverage(metric)}{key === "costUsd" && " · USD"}</p>
            {previousPeriod && (
              <p className="comparison">
                {changePct === null
                  ? reason === "zeroBaseline" ? "Percentage unavailable · zero baseline" : "Insufficient data to compare"
                  : <><b>{changePct > 0 ? "+" : ""}{changePct.toFixed(1)}%</b> vs {period(previousPeriod)}</>}
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}

export function Breakdown({ rows, insights, onSelect }: {
  rows: ServiceSummary[];
  insights: Insight[];
  onSelect: (name: string) => void;
}) {
  const [sort, setSort] = useState<{ key: MetricKey; descending: boolean }>({
    key: "requests", descending: true,
  });
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matching = rows.filter((row) => row.service.includes(needle));
  const ordered = matching.sort((a, b) => {
    const left = a[sort.key].value;
    const right = b[sort.key].value;
    if (left === null) return right === null ? 0 : 1;
    if (right === null) return -1;
    return sort.descending ? right - left : left - right;
  });

  return (
    <section className="panel breakdown" aria-labelledby="breakdown-title">
      <div className="table-head">
        <h2 id="breakdown-title">Service breakdown <span>{ordered.length}</span></h2>
        <label className="table-search">
          <Search size={15} />
          <input type="search" placeholder="Search this table" aria-label="Search this table by service"
            value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </div>
      <div className="scroll" tabIndex={0} role="region" aria-label="Service metrics">
        <table aria-labelledby="breakdown-title">
          <thead><tr>
            <th scope="col">Service</th>
            {keys.map((key) => {
              const active = sort.key === key;
              const Icon = !active ? ArrowUpDown : sort.descending ? ArrowDown : ArrowUp;
              return (
                <th scope="col" key={key} aria-sort={active ? sort.descending ? "descending" : "ascending" : undefined}>
                  <button onClick={() => setSort({ key, descending: !active || !sort.descending })}>
                    {labels[key]}{key === "costUsd" && " (USD)"} <Icon size={14} />
                  </button>
                </th>
              );
            })}
            <th scope="col">Request days</th>
          </tr></thead>
          <tbody>
            {!ordered.length && <tr><td colSpan={5} className="no-results">
              <span role="status">No matching services in this table.</span>
              <button onClick={() => setQuery("")}>Clear search</button>
            </td></tr>}
            {ordered.map((row) => (
              <tr key={row.service}>
                <th scope="row">
                  {rows.length === 1 ? row.service : (
                    <button onClick={() => onSelect(row.service)} aria-label={`Filter to ${row.service}`}>
                      <Box size={15} />{row.service}
                    </button>
                  )}
                  {insights.some((item) => item.service === row.service) && (
                    <span className="flag">Review</span>
                  )}
                </th>
                {keys.map((key) => (
                  <td key={key}>
                    {display(key, row[key].value)}
                    {row[key].observed !== row.requests.observed && (
                      <small>{row[key].observed}/{row[key].expected} days</small>
                    )}
                  </td>
                ))}
                <td>
                  <span className={row.requests.observed < row.requests.expected ? "partial" : ""}>
                    {row.requests.observed} / {row.requests.expected}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Quality({ quality }: { quality: DataQuality }) {
  return (
    <details className="panel quality">
      <summary>
        <Database size={17} /> Data quality
        <span>{quality.excludedRows} of {quality.sourceRows} source rows excluded</span>
        <ChevronDown size={16} />
      </summary>
      <p>Full dataset · {quality.acceptedRows} accepted rows · {quality.missingServiceDays} missing service-day{quality.missingServiceDays === 1 ? "" : "s"}.</p>
      <p>Totals include only measured values. Error rate uses paired error and request counts.
        Relative changes require two complete periods and a nonzero baseline.</p>
      <ul>
        {quality.issues.map((issue, index) => (
          <li key={index}>
            {issue.rows.length > 0 && <b>Row{issue.rows.length > 1 && "s"} {issue.rows.join(", ")} · </b>}
            {issue.reason}
          </li>
        ))}
      </ul>
    </details>
  );
}
