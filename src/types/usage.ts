import { z } from "zod";

export const serviceId = z.string().trim().min(1).toLowerCase().brand<"ServiceId">();
export type ServiceId = z.infer<typeof serviceId>;

export interface RawUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}

export interface UsageRecord {
  date: string;
  service: ServiceId;
  region: string;
  requests: number | null;
  errors: number | null;
  p95_ms: number | null;
  cost_usd: number | null;
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface DashboardFilters extends DateRange {
  service: ServiceId | null;
  search: string | null;
}

export interface QualityIssue {
  code: "invalidKey" | "normalized" | "measurement" | "duplicate" | "conflict" | "outOfOrder" | "missing";
  rows: number[];
  reason: string;
}

export interface DataQuality {
  sourceRows: number;
  acceptedRows: number;
  excludedRows: number;
  expectedServiceDays: number;
  missingServiceDays: number;
  issues: QualityIssue[];
}

export interface Dataset {
  services: ServiceId[];
  dateRange: DateRange;
  records: UsageRecord[];
  dataQuality: DataQuality;
}

export interface Metric {
  value: number | null;
  observed: number;
  expected: number;
}

export interface Kpis {
  requests: Metric;
  errorRatePct: Metric;
  costUsd: Metric;
}

export interface DailyUsage extends Kpis {
  date: string;
}

export interface ServiceSummary extends Kpis {
  service: ServiceId;
}

export type Change =
  | { changePct: number; reason: null }
  | { changePct: null; reason: "incompleteCoverage" | "noData" | "zeroBaseline" };

export interface Insight {
  id: string;
  service: ServiceId;
  category: "errorRate" | "traffic";
  attention: "priority" | "review";
  title: string;
  explanation: string;
  action: string;
  current: number;
  previous: number;
}

export interface WeeklyInsights {
  periods: { current: DateRange; previous: DateRange } | null;
  skipped: ServiceId[];
  items: Insight[];
}

export interface UsageResponse extends Dataset {
  insights: WeeklyInsights;
  filters: DashboardFilters;
  kpis: Kpis;
  timeSeries: DailyUsage[];
  serviceSummaries: ServiceSummary[];
  comparison: {
    previousPeriod: DateRange | null;
    changes: Record<keyof Kpis, Change>;
  };
}

export type ApiError = { error: string };
