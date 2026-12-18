import { expect, test, vi } from "vitest";
import { GET } from "../src/app/api/usage/route";
import * as loader from "../src/lib/data/load";
import type { UsageResponse } from "../src/types/usage";

function request(query = "") {
  return GET(new Request("http://localhost/api/usage" + query));
}

async function usage(query = ""): Promise<UsageResponse> {
  const response = request(query);
  expect(response.status).toBe(200);
  return response.json();
}

test("default request matches the independent audit totals", async () => {
  const result = await usage();
  expect(result.services).toHaveLength(8);
  expect(result.records).toHaveLength(238);
  expect(result.timeSeries).toHaveLength(30);
  expect(result.serviceSummaries).toHaveLength(8);
  expect(result.kpis.requests).toEqual({ value: 44133921, observed: 238, expected: 240 });
  expect(result.kpis.errorRatePct.value).toBeCloseTo(100 * 167073 / 44133921, 10);
  expect(result.kpis.costUsd).toEqual({ value: 16616.27, observed: 237, expected: 240 });
  expect(result.comparison.previousPeriod).toBeNull();
  expect(result.comparison.changes.requests.reason).toBe("noData");
});

test("compares the same service across adjacent inclusive weeks", async () => {
  const result = await usage("?service=SEARCH&startDate=2026-10-24&endDate=2026-10-30");
  expect(result.filters.service).toBe("search");
  expect(result.records).toHaveLength(7);
  expect(result.serviceSummaries[0].requests.value).toBe(1564182);
  expect(result.comparison.previousPeriod).toEqual({ startDate: "2026-10-17", endDate: "2026-10-23" });
  expect(result.comparison.changes.errorRatePct.changePct).toBeCloseTo(220.65);
});

test("includes both dataset boundaries and keeps a service selection isolated", async () => {
  const { records, dateRange, serviceSummaries, kpis } = await usage(
    "?service=%20Auth-API%20&startDate=2026-10-01&endDate=2026-10-30",
  );
  expect(records).toHaveLength(30);
  expect(records.every((row) => row.service === "auth-api")).toBe(true);
  expect(records[0].date).toBe(dateRange.startDate);
  expect(records.at(-1)?.date).toBe(dateRange.endDate);
  expect(serviceSummaries).toEqual([{ service: "auth-api", ...kpis }]);
  expect(kpis.requests.value).toBe(4753407);
});

test("a single disputed charge leaves traffic and errors available", async () => {
  const result = await usage("?service=search&startDate=2026-10-09&endDate=2026-10-09");
  expect(result.timeSeries).toHaveLength(1);
  expect(result.kpis.costUsd).toEqual({ value: null, observed: 0, expected: 1 });
  expect(result.kpis.requests.value).toBe(273809);
  expect(result.kpis.errorRatePct.value).toBeCloseTo(100 * 1695 / 273809, 10);
});

test("keeps a missing day visible and suppresses incomplete comparisons", async () => {
  const result = await usage("?service=web-gateway&startDate=2026-10-18&endDate=2026-10-20");
  expect(result.timeSeries[1]).toMatchObject({ date: "2026-10-19", requests: { value: null } });
  expect(result.comparison.changes.requests.reason).toBe("incompleteCoverage");
  const search = await usage("?search=earc&startDate=2026-10-10&endDate=2026-10-11");
  expect(search.comparison.changes.costUsd.reason).toBe("incompleteCoverage");
  expect(search.comparison.changes.requests.reason).toBeNull();
});

test.each(["?search=absent", "?startDate=2027-01-01", "?endDate=2025-01-01",
  "?service=payments-api&startDate=2026-10-19&endDate=2026-10-19",
])("returns empty arrays and unavailable KPIs for %s", async (query) => {
  const result = await usage(query);
  expect(result.records).toEqual([]);
  expect(result.timeSeries).toEqual([]);
  expect(result.serviceSummaries).toEqual([]);
  expect(result.kpis.requests.value).toBeNull();
});

test.each(["?service=unknown", "?service=", "?startDate=2026-02-29", "?endDate=10-02-2026",
  "?startDate=2026-10-05&endDate=2026-10-04", "?service=search&service=ledger",
  "?service[]=ledger", "?unknown=1",
])("rejects invalid filters %s", (query) => {
  expect(request(query).status).toBe(400);
});

test("keeps internal errors out of the response", async () => {
  const mock = vi.spyOn(loader, "loadUsage").mockImplementationOnce(() => {
    throw new Error("Internal path information");
  });
  try {
    const response = request();
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Usage data is unavailable." });
  } finally {
    mock.mockRestore();
  }
});
