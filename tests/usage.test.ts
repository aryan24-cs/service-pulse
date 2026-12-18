import { expect, test } from "vitest";
import rows from "../data/service-usage.json";
import { aggregate, compare } from "../src/lib/analytics/metrics";
import { normalizeUsage } from "../src/lib/data/normalize";
import { serviceId } from "../src/types/usage";

const sample = { ...rows[0], service: serviceId.parse(rows[0].service) };

test("normalizes the snapshot before grouping and excludes the entire dispute", () => {
  const { records, dataQuality } = normalizeUsage(rows);
  expect(dataQuality).toMatchObject({
    sourceRows: 241, acceptedRows: 238, excludedRows: 3,
    expectedServiceDays: 240, missingServiceDays: 1,
  });
  expect(dataQuality.issues.find((i) => i.code === "conflict")?.rows).toEqual([147, 152]);
  expect(dataQuality.issues.find((i) => i.code === "missing")?.reason).toContain("web-gateway");
  const payments = records.filter((r) => r.service === "payments-api");
  expect(payments).toHaveLength(29);
  expect(payments.filter((r) => r.date === "2026-10-12")).toHaveLength(1);
  expect(payments.some((r) => r.date === "2026-10-19")).toBe(false);
  expect(records.filter((r) => r.p95_ms === null)).toHaveLength(2);
  expect(records.filter((r) => r.cost_usd === null)).toMatchObject([
    { service: "search", date: "2026-10-09", requests: 273809 },
  ]);
  const dates = records.map((r) => r.date);
  expect(dates).toEqual([...dates].sort());
});

test("rejects malformed roots and records missing usable identifiers", () => {
  expect(() => normalizeUsage({ records: [] })).toThrow();
  expect(() => normalizeUsage([])).toThrow();
  const result = normalizeUsage([
    null, { ...sample, date: "2026-02-29" }, { ...sample, service: " " },
    { ...sample, region: undefined }, sample,
  ]);
  expect(result.records).toEqual([sample]);
  expect(result.dataQuality.excludedRows).toBe(4);
});

test("keeps valid parts without coercing counts, filling missing data or accepting impossible errors", () => {
  const { records } = normalizeUsage([
    { ...sample, requests: "4", errors: -1, p95_ms: undefined },
    { ...sample, date: "2026-10-02", requests: 2, errors: 3, cost_usd: 0.123 },
  ]);
  expect(records[0]).toMatchObject({ requests: null, errors: null, p95_ms: null, cost_usd: sample.cost_usd });
  expect(records[1]).toMatchObject({ requests: 2, errors: null, cost_usd: null });
});

test("zero counts and spend are observed, but a rate needs traffic", () => {
  const zero = { ...sample, requests: 0, errors: 0, p95_ms: 0, cost_usd: 0 };
  const { records } = normalizeUsage([zero]);
  expect(records).toEqual([zero]);
  const kpis = aggregate(records, 1);
  expect(kpis.requests.value).toBe(0);
  expect(kpis.costUsd.value).toBe(0);
  expect(kpis.errorRatePct.value).toBeNull();
  expect(compare(kpis.requests, kpis.requests)).toEqual({ changePct: null, reason: "zeroBaseline" });
  expect(aggregate([], 1).requests.value).toBeNull();
});

test("weights rates using only complete pairs and sums cents exactly", () => {
  const kpis = aggregate([
    { ...sample, requests: 10, errors: 1, cost_usd: 0.1 },
    { ...sample, requests: 90, errors: 0, cost_usd: 0.2 },
    { ...sample, requests: 100, errors: null, cost_usd: null },
  ], 3);
  expect(kpis.requests.value).toBe(200);
  expect(kpis.errorRatePct).toEqual({ value: 1, observed: 2, expected: 3 });
  expect(kpis.costUsd.value).toBe(0.3);
});
