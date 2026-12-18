import type { DateRange, ServiceId, UsageRecord, WeeklyInsights } from "../../types/usage";
import { dayCount, shiftDay } from "../data/dates";
import { aggregate, compare } from "./metrics";

const errorRisePoints = 0.5;
const trafficChangePct = 20;

// A subtraction such as 0.7 - 0.2 can round just below the inclusive cutoff.
function meetsErrorThreshold(from: number, to: number) {
  const tolerance = Number.EPSILON * Math.max(1, from, to);
  return to - from >= errorRisePoints - tolerance;
}

function medianDailyP95(week: UsageRecord[]) {
  const values = week.map((r) => r.p95_ms).filter((v) => v !== null);
  return values.length === 7 ? values.sort((a, b) => a - b)[3] : null;
}

export function weeklyInsights(
  records: readonly UsageRecord[],
  services: readonly ServiceId[],
  range: DateRange,
): WeeklyInsights {
  const result: WeeklyInsights = { periods: null, items: [], skipped: [] };
  if (dayCount(range) < 14) return result;

  const current = { startDate: shiftDay(range.endDate, -6), endDate: range.endDate };
  const previous = { startDate: shiftDay(range.endDate, -13), endDate: shiftDay(range.endDate, -7) };
  result.periods = { current, previous };

  for (const service of services) {
    const week = (period: DateRange) => records.filter((r) =>
      r.service === service && r.date >= period.startDate && r.date <= period.endDate
    );
    const before = week(previous);
    const after = week(current);
    // Require seven distinct dates with valid pairs for both signals.
    if ([before, after].some((rows) =>
      rows.length !== 7 || new Set(rows.map((r) => r.date)).size !== 7 ||
      rows.some((r) => r.requests === null || r.errors === null)
    )) {
      result.skipped.push(service);
      continue;
    }

    const baseline = aggregate(before, 7);
    const latest = aggregate(after, 7);
    const from = baseline.errorRatePct.value;
    const to = latest.errorRatePct.value;
    const traffic = compare(latest.requests, baseline.requests);
    const id = service + "-" + current.endDate;

    // One observation per service. Prioritize an increase in the share of failures.
    if (from !== null && to !== null && meetsErrorThreshold(from, to)) {
      const oldP95 = medianDailyP95(before);
      const newP95 = medianDailyP95(after);
      const context = oldP95 !== null && newP95 !== null
        ? ` Median daily p95 latency went from ${oldP95} to ${newP95} ms.` : "";
      result.items.push({
        id: id + "-errors", service, category: "errorRate", attention: "priority",
        title: "Error rate increased",
        previous: from, current: to,
        explanation: `Error rate rose from ${from.toFixed(2)}% to ${to.toFixed(2)}% (+${(to - from).toFixed(2)} percentage points).${context}`,
        action: "Check which endpoints and error codes account for the higher share of failed requests.",
      });
    } else if (
      traffic.changePct !== null && Math.abs(traffic.changePct) >= trafficChangePct &&
      baseline.requests.value !== null && latest.requests.value !== null
    ) {
      const up = traffic.changePct > 0;
      result.items.push({
        id: id + "-traffic", service, category: "traffic", attention: "review",
        title: up ? "Traffic increased" : "Traffic decreased",
        previous: baseline.requests.value, current: latest.requests.value,
        explanation: `Weekly requests ${up ? "rose" : "fell"} by ${Math.abs(traffic.changePct).toFixed(1)}%.`,
        action: up
          ? "Check whether demand was expected and review available capacity."
          : "Check routing and telemetry before interpreting the drop as lower demand.",
      });
    } else if (traffic.reason === "zeroBaseline") {
      result.skipped.push(service);
    }
  }
  result.items.sort((a, b) => {
    if (a.category !== b.category) return a.category === "errorRate" ? -1 : 1;
    const scale = a.category === "errorRate" ? 1 : a.previous;
    const otherScale = b.category === "errorRate" ? 1 : b.previous;
    return Math.abs(b.current - b.previous) / otherScale - Math.abs(a.current - a.previous) / scale;
  });
  return result;
}
