# ServicePulse

ServicePulse gives an operations lead a ten-minute morning review of eight services. It shows request volume, error rate and spend for October 1–30, 2026. The dashboard uses a historical snapshot and flags changes worth investigating.

## Getting started

Use Node.js 22.12 or later in the 22.x series and npm.

```sh
git clone https://github.com/aryan24-cs/service-pulse.git
cd service-pulse
npm ci && npm run dev
```

Open [localhost:3000](http://localhost:3000). No environment variables, credentials or external services are required. The combined command works in PowerShell 7 and POSIX shells. Run the two npm commands separately in Windows PowerShell 5.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install dependencies from the lockfile |
| `npm run dev` | Start the dashboard and API together |
| `npm test` | Run Vitest once |
| `npm run lint` | Check the source with ESLint |
| `npm run typecheck` | Check strict TypeScript without emitting files |
| `npm run build` | Build the production app |
| `npm start` | Serve the production build |

## Using the dashboard

- Select a service from the dropdown or table. Choose inclusive dates, all data or the last 7 or 14 days ending on the snapshot's final date. Reset restores the full selection.
- Switch the daily chart between requests, error rate and cost. Gaps represent unavailable values. Outlined markers identify partial coverage.
- Sort the service table by any KPI. Search trims whitespace and matches service names case-insensitively within the table only. Global filter changes clear the table search.
- **Inspect trend** opens the relevant service and metric while keeping the dates. Expand **Data quality** to see exclusions and source row numbers.

## Architecture and stack

One Next.js App Router project serves both the React dashboard and the Node.js API. Strict TypeScript shares [response types](src/types/usage.ts) between them. Tailwind CSS, Lucide and Recharts handle presentation.

1. [Data loading and validation](src/lib/data) reads the original JSON from `data/`, validates it with Zod, records issues and caches the normalized snapshot per server process.
2. [Analytics](src/lib/analytics) filters observations and computes totals, daily points, service summaries and weekly insights.
3. [GET /api/usage](src/app/api/usage/route.ts) validates queries and returns JSON. The [dashboard](src/components/dashboard) cancels superseded requests and displays the server's calculations.

## API

Example request for one service's final week

```http
GET /api/usage?service=search&startDate=2026-10-24&endDate=2026-10-30
```

| Optional parameter | Meaning |
| --- | --- |
| `service` | Exact service ID, trimmed and case-insensitive |
| `search` | Case-insensitive substring of the ID, combined with any exact filter. This API parameter affects the whole response selection. |
| `startDate`, `endDate` | Inclusive YYYY-MM-DD dates. Defaults span the snapshot. |

The response includes snapshot-wide `services`, `dateRange` and `dataQuality`, plus `filters`, `records`, `kpis`, `timeSeries`, `serviceSummaries`, `comparison` and `insights` for the selection. Each metric includes `value`, `observed` and `expected`. Null means unavailable. Coverage counts service-days.

A valid empty result returns 200 with empty result arrays and null metric values. Unknown services, blank values, invalid or reversed dates, repeated parameters and unsupported keys return 400. A dataset failure returns 500. Error responses contain an `error` message.

## Data quality and metrics

The [dataset audit](docs/dataset.md) accounts for all 241 source rows. After trimming and lowercasing service IDs, the loader counts one identical October 12 payments row once and withholds both conflicting October 19 payments rows. It leaves the missing gateway day unresolved. This yields 238 usable service-days out of 240. Two missing latencies and one disputed negative charge affect only those measurements. Rows are sorted by calendar day. Measured zeroes remain zero.

| KPI | Calculation | Full snapshot |
| --- | --- | --- |
| Requests | Sum valid request counts | 44,133,921 |
| Error rate | 100 × total errors / total requests, using only valid pairs and a positive denominator | 0.3786% |
| Observed cost | Sum nonnegative USD amounts in integer cents | $16,616.27 across 237 service-days |

KPI cards compare the same services over the immediately preceding equal-length period. Relative change is `100 × (current − previous) / previous`. Each metric needs complete coverage in both periods and a nonzero baseline. The full snapshot has no earlier comparison period.

## Operational insights

The API compares the last two consecutive seven-day windows **within** the selected dates. Each service needs seven distinct days of valid request and error counts per week. Shorter selections have no weekly insight. The API reports skipped services and the dashboard shows up to three observations.

- Prioritize a weighted error-rate increase of at least **0.5 percentage points**, equivalent to five additional errors per thousand requests. Median daily p95 provides context when all 14 latency measurements exist. It describes a typical day's p95.
- Otherwise flag a **20% or larger** rise or decline in weekly request totals against a positive baseline. Whole weeks balance the weekday mix.

These thresholds are review heuristics. They cannot establish a cause or confirm an incident.

## Testing and trade-offs

Run `npm test` for [snapshot, normalization, API and insight tests](tests). Cases include duplicate conflicts, missing fields, legitimate zeroes, weighted rates, date boundaries, empty selections, threshold edges and incomplete comparisons.

The small immutable file fits in memory. A database or background job would add setup without helping this review. Restart the server after replacing the file, or rebuild for deployment. Coverage assumes one region per service, as observed here. With more history, calibrate thresholds per service against comparable weeks and known operating targets.

## Coding agent usage

Codex helped audit the data, plan the implementation, build the API and dashboard, write tests and documentation, and verify the app in a browser. The exclusion rules and weekly thresholds are explicit assumptions for review.
