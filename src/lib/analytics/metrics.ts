import type { Change, Kpis, Metric, UsageRecord } from "../../types/usage";

export function aggregate(records: readonly UsageRecord[], expected: number): Kpis {
  let requests = 0, requestDays = 0;
  let errors = 0, pairedRequests = 0, pairedDays = 0;
  let cents = 0, costDays = 0;
  for (const row of records) {
    if (row.requests !== null) {
      requests += row.requests;
      requestDays++;
      if (row.errors !== null) {
        errors += row.errors;
        pairedRequests += row.requests;
        pairedDays++;
      }
    }
    if (row.cost_usd !== null) {
      cents += Math.round(row.cost_usd * 100);
      costDays++;
    }
  }
  return {
    requests: { value: requestDays ? requests : null, observed: requestDays, expected },
    errorRatePct: {
      value: pairedRequests ? 100 * errors / pairedRequests : null,
      observed: pairedDays,
      expected,
    },
    costUsd: { value: costDays ? cents / 100 : null, observed: costDays, expected },
  };
}

export function compare(current: Metric, previous: Metric): Change {
  if (current.value === null || previous.value === null) {
    return { changePct: null, reason: "noData" };
  }
  if (current.observed !== current.expected || previous.observed !== previous.expected) {
    return { changePct: null, reason: "incompleteCoverage" };
  }
  if (previous.value === 0) return { changePct: null, reason: "zeroBaseline" };
  return { changePct: 100 * (current.value - previous.value) / previous.value, reason: null };
}
