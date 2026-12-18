import type { DateRange, Kpis, Metric } from "@/types/usage";

export const keys = ["requests", "errorRatePct", "costUsd"] as const;
export type MetricKey = keyof Kpis;
export const labels = { requests: "Requests", errorRatePct: "Error rate", costUsd: "Cost" };

const number = new Intl.NumberFormat("en-US");
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", timeZone: "UTC",
});
const fullDate = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

export function day(date: string) {
  return shortDate.format(new Date(date));
}

export function period({ startDate, endDate }: DateRange) {
  return fullDate.formatRange(new Date(startDate), new Date(endDate));
}

export function display(key: MetricKey, value: number | null) {
  if (value === null) return "Unavailable";
  if (key === "costUsd") return dollars.format(value);
  if (key === "errorRatePct") return value > 0 && value < 0.01 ? "<0.01%" : value.toFixed(2) + "%";
  return number.format(value);
}

export function coverage({ observed, expected }: Metric) {
  return `${observed} of ${expected} service-days`;
}
