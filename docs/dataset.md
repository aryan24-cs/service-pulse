# October 2026 dataset audit

**Morning review priority — search.** Its request-weighted error rate rose from 0.84% on October 17–23 to 2.70% on October 24–30. Daily p95 latency ranged from 225–598 ms in the first week and 713–1,389 ms in the second. Both weeks have seven observations. Retain these measurements and investigate the change. The data gives no cause or service-level target.

## Source and coverage

Read all 241 objects in the root array of [service-usage.json](../data/service-usage.json). The 30 distinct dates cover October 1–30, 2026 inclusive. Every row has the same seven keys.

| Field | Observed type | Raw values |
| --- | --- | --- |
| `date` | string | Valid YYYY-MM-DD calendar dates |
| `service` | string | 9 spellings, 8 case-insensitive identifiers |
| `region` | string | 4 regions, one per normalized service |
| `requests` | integer | 6,626–677,548 |
| `errors` | integer | 52–9,911 |
| `p95_ms` | integer or null | 239 measurements of 41–1,389 ms, 2 nulls |
| `cost_usd` | number | −130.28 to 165.87, at most two decimal places |

The services in `ap-south-1` are `auth-api`, `payments-api`, `notifications`, `web-gateway` and `ledger`. The others are `search` in `ap-southeast-1`, `reports` in `eu-west-1` and `media-resize` in `us-east-1`.

There are no absent keys, invalid dates, unexpected types beyond the two null latencies, zero measurements, negative counts or latencies, fractional counts, or rows with errors above requests. No uptime or individual request durations are supplied.

## Implemented handling

Assume one daily aggregate per (date, service, region). Preserve the file and source row numbers. Trim and lowercase service names for matching, retain the original labels and check collisions before filtering. Keep dates as calendar days without local time conversion.

| Finding | Action and impact |
| --- | --- |
| October 12, two identical `payments-api` rows | Count one. The extra copy would add 92,895 requests, 280 errors and $92.04. |
| October 19, one `Payments-API` label collides with `payments-api` in the same region | The two rows disagree on all four measurements, including 588,035 versus 95,398 requests. Flag both and exclude both from KPIs until confirmed. There is no revision timestamp or authoritative spelling that determines the correct observation. |
| October 19, one absent `web-gateway` observation | Show a gap. The larger disputed row resembles gateway traffic, but magnitude and file position cannot establish identity. Do not reassign it or insert zero. Only six services have unambiguous data that day. |
| Two null p95 values, `media-resize` October 5 and `auth-api` October 15 | Leave gaps in latency only. Other fields remain usable. Keep daily service p95 values separate because a combined percentile needs the underlying distribution. |
| One negative cost, `search` October 9, −$130.28 | Flag as a possible credit or sign error. Exclude just this field from observed spend until confirmed. Taking its absolute value would invent a charge. |
| One backward date transition, row 204 (one-based) | October 25 ledger follows October 26 records. Sort a copy by date before charting or comparing periods. Totals are unaffected. |

Of 240 expected service-days, 239 keys are present and 238 are unambiguous (241 rows less one duplicate copy and two conflicting rows). Payments and gateway each have 29 usable days. The other six have 30. Latency covers 236 service-days and spend covers 237.

## KPI definitions and full-period checks

Apply the service selection and inclusive dates to accepted observations. Show measured versus expected service-days per metric and label incomplete results as partial. A measured zero contributes normally. An empty set of usable observations displays “Unavailable” for every KPI.

| Operational question | Formula and missing-data rule | October 1–30, all services |
| --- | --- | --- |
| How much traffic did the services handle? | Sum valid nonnegative integer `requests`. Skip missing counts. No division. | 44,133,921 requests · 238/240 |
| What share of requests failed? | `100 × sum(errors) / sum(requests)` using the same rows for both sums. Require integer counts with `0 ≤ errors ≤ requests`. Omit incomplete pairs. A zero total denominator is unavailable. | 167,073 errors / 44,133,921 requests = 0.3786% · 238/240 |
| How much spend is supported by the data? | Sum nonnegative `cost_usd` in integer cents and convert to dollars for display. Skip unavailable or disputed charges. No traffic denominator. | $16,616.27 · 237/240 |

The API tests check these audit calculations. They assume errors count failed requests and costs are daily USD amounts. Traffic counts service requests and may include several calls from one user action. Traffic changes alone do not indicate service health. Comparisons require complete coverage for each metric in both periods.
