import { expect, test } from "vitest";
import { GET } from "../src/app/api/usage/route";
import { weeklyInsights } from "../src/lib/analytics/insights";
import { shiftDay } from "../src/lib/data/dates";
import { serviceId, type UsageResponse } from "../src/types/usage";

async function fetchReport(query = ""): Promise<UsageResponse> {
  const response = GET(new Request("http://localhost/api/usage" + query));
  expect(response.status).toBe(200);
  return response.json();
}

test("the snapshot flags search using weekly counts and median daily p95", async () => {
  const { insights } = await fetchReport();
  expect(insights.periods).toEqual({
    previous: { startDate: "2026-10-17", endDate: "2026-10-23" },
    current: { startDate: "2026-10-24", endDate: "2026-10-30" },
  });
  expect(insights.skipped).toEqual(["payments-api", "web-gateway"]);
  expect(insights.items).toHaveLength(1);
  const item = insights.items[0];
  expect(item.service).toBe("search");
  expect(item.previous).toBeCloseTo(100 * 13495 / 1605568, 10);
  expect(item.current).toBeCloseTo(100 * 42156 / 1564182, 10);
  expect(item.explanation).toContain("264 to 1102 ms");
});

test("insights respect dates, search, service scope and insufficient history", async () => {
  const short = await fetchReport("?service=search&startDate=2026-10-24");
  expect(short.insights.periods).toBeNull();
  expect(short.insights.items).toEqual([]);
  const early = await fetchReport("?service=search&endDate=2026-10-14");
  expect(early.insights.periods?.previous.startDate).toBe("2026-10-01");
  expect(early.insights.items).toEqual([]);
  const api = await fetchReport("?search=%20API%20");
  expect(api.insights.items).toEqual([]);
  expect(api.insights.skipped).toEqual(["payments-api"]);
  const twoWeeks = await fetchReport("?service=search&startDate=2026-10-17");
  expect(twoWeeks.insights.items).toEqual((await fetchReport()).insights.items);
});

const service = serviceId.parse("search");
const range = { startDate: "2026-10-01", endDate: "2026-10-14" };
function fixture(previous: number, current: number) {
  return Array.from({ length: 14 }, (_, index) => ({
    date: shiftDay(range.startDate, index), service, region: "ap-southeast-1",
    requests: index < 7 ? previous : current, errors: 0, cost_usd: null, p95_ms: null,
  }));
}

test("requires complete weeks and avoids traffic percentages against zero", () => {
  const missing = fixture(100, 140).slice(1);
  for (const records of [missing, fixture(0, 100)]) {
    const report = weeklyInsights(records, [service], range);
    expect(report.items).toEqual([]);
    expect(report.skipped).toEqual([service]);
  }
});

test("applies the 20% weekly traffic rule in both directions", () => {
  for (const current of [80, 120]) {
    const { items } = weeklyInsights(fixture(100, current), [service], range);
    expect(items[0]).toMatchObject({ category: "traffic", previous: 700, current: current * 7 });
  }
  expect(weeklyInsights(fixture(100, 119), [service], range).items).toEqual([]);
});

test("an absolute error-rate rise can be measured from zero without division", () => {
  const rows = fixture(1000, 1000);
  for (const row of rows.slice(7)) row.errors = 5;
  const report = weeklyInsights(rows, [service], range);
  expect(report.items[0]).toMatchObject({ category: "errorRate", previous: 0, current: 0.5 });
  expect(report.items[0].explanation).not.toContain("latency");
});

test("includes a rise from 0.2% to 0.7% at the threshold, but not a smaller rise", () => {
  const rows = fixture(1000, 1000);
  rows.forEach((row, i) => { row.errors = i < 7 ? 2 : 7; });
  expect(weeklyInsights(rows, [service], range).items[0]?.category).toBe("errorRate");
  rows[13].errors = 6;
  expect(weeklyInsights(rows, [service], range).items).toEqual([]);
});
