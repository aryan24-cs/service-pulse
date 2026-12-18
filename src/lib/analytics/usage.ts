import type {
  DashboardFilters, Dataset, DateRange, UsageRecord, UsageResponse,
} from "../../types/usage";
import { dayCount, shiftDay } from "../data/dates";
import { aggregate, compare } from "./metrics";
import { weeklyInsights } from "./insights";

function matches(service: string, filters: DashboardFilters) {
  return (!filters.service || service === filters.service)
    && (!filters.search || service.includes(filters.search));
}

export function filterUsage(records: readonly UsageRecord[], filters: DashboardFilters) {
  return records.filter(({ service, date }) =>
    matches(service, filters) && date >= filters.startDate && date <= filters.endDate
  );
}

function previousRange(range: DateRange, bounds: DateRange): DateRange | null {
  const days = dayCount(range);
  if (range.startDate <= bounds.startDate || range.endDate > bounds.endDate) return null;
  const startDate = shiftDay(range.startDate, -days);
  if (startDate < bounds.startDate) return null;
  return { startDate, endDate: shiftDay(range.startDate, -1) };
}

export function analyzeUsage(dataset: Dataset, filters: DashboardFilters): UsageResponse {
  const { services, dateRange, dataQuality } = dataset;
  const selected = services.filter((service) => matches(service, filters));
  const records = filterUsage(dataset.records, filters);
  const days = dayCount(filters);
  const expected = selected.length * days;
  const kpis = aggregate(records, expected);
  const previousPeriod = previousRange(filters, dateRange);
  const previous = aggregate(
    previousPeriod ? filterUsage(dataset.records, { ...filters, ...previousPeriod }) : [],
    expected,
  );

  // Only emit calendar points inside the snapshot, even for a very wide query.
  const startDate = filters.startDate < dateRange.startDate ? dateRange.startDate : filters.startDate;
  const endDate = filters.endDate > dateRange.endDate ? dateRange.endDate : filters.endDate;
  const timeSeries: UsageResponse["timeSeries"] = [];
  const visibleDays = dayCount({ startDate, endDate });
  if (records.length) {
    for (let i = 0; i < visibleDays; i++) {
      const date = shiftDay(startDate, i);
      const daily = records.filter((row) => row.date === date);
      timeSeries.push({ date, ...aggregate(daily, selected.length) });
    }
  }
  const serviceSummaries = records.length ? selected.map((service) => ({
    service,
    ...aggregate(records.filter((row) => row.service === service), days),
  })) : [];

  return {
    services, dateRange, filters, records, kpis, timeSeries, serviceSummaries, dataQuality,
    insights: weeklyInsights(records, selected, filters),
    comparison: {
      previousPeriod,
      changes: {
        requests: compare(kpis.requests, previous.requests),
        errorRatePct: compare(kpis.errorRatePct, previous.errorRatePct),
        costUsd: compare(kpis.costUsd, previous.costUsd),
      },
    },
  };
}
