import { z } from "zod";
import {
  serviceId, type ServiceId, type Dataset, type QualityIssue, type RawUsageRecord, type UsageRecord,
} from "../../types/usage";
import { dayCount } from "./dates";

const identity = z.object({
  date: z.iso.date(),
  service: serviceId,
  region: z.string().trim().min(1),
});
const count = z.int().nonnegative();
const cost = z.number().nonnegative().refine((n) => {
  const cents = Math.round(n * 100);
  return Number.isSafeInteger(cents) && cents / 100 === n;
});
const fields = ["requests", "errors", "p95_ms", "cost_usd"] as const;
type Measurement = typeof fields[number];
type SourceRow = Partial<Record<keyof RawUsageRecord, unknown>>;
type Candidate = { row: number; raw: SourceRow; key: z.output<typeof identity> };

function validateMeasurements({ row, raw, key }: Candidate, issues: QualityIssue[]): UsageRecord {
  function read(field: Measurement) {
    const result = (field === "cost_usd" ? cost : count).safeParse(raw[field]);
    if (result.success) return result.data;
    const reason = raw[field] == null ? "missing" : "invalid or negative";
    issues.push({ code: "measurement", rows: [row], reason: `${field} is ${reason}. Excluded this field only.` });
    return null;
  }

  const requests = read("requests");
  let errors = read("errors");
  if (requests !== null && errors !== null && errors > requests) {
    issues.push({ code: "measurement", rows: [row], reason: "Errors exceed requests. Excluded the error count." });
    errors = null;
  }
  return { ...key, requests, errors, p95_ms: read("p95_ms"), cost_usd: read("cost_usd") };
}

export function normalizeUsage(input: unknown): Dataset {
  if (!Array.isArray(input)) throw new Error("Expected an array of usage records.");

  const issues: QualityIssue[] = [];
  const groups = new Map<string, Candidate[]>();
  const services = new Map<ServiceId, Set<string>>();
  const dates = new Set<string>();
  let previous = "";

  input.forEach((value: unknown, index) => {
    const row = index + 1;
    const parsed = identity.safeParse(value);
    if (!parsed.success) {
      const invalid = parsed.error.issues.map((issue) => issue.path[0] ?? "record");
      issues.push({ code: "invalidKey", rows: [row], reason: `Missing or invalid ${invalid.join(", ")}. Excluded row.` });
      return;
    }

    // Only the identity has been validated. Measurements still have unknown types.
    const raw = value as SourceRow;
    const key = parsed.data;
    const { date, service, region } = key;
    if (raw.service !== service || raw.region !== region) {
      issues.push({ code: "normalized", rows: [row], reason: `Matched "${raw.service}" to ${service} in ${region}.` });
    }
    if (date < previous) {
      issues.push({ code: "outOfOrder", rows: [row], reason: "Date precedes the previous row. Sorted chronologically." });
    }
    previous = date;
    dates.add(date);
    if (!services.has(service)) services.set(service, new Set());
    services.get(service)?.add(date);
    const id = JSON.stringify([date, service, region]);
    const group = groups.get(id) ?? [];
    group.push({ row, raw, key });
    groups.set(id, group);
  });

  if (!dates.size) throw new Error("No identifiable usage records.");
  const sortedDates = [...dates].sort();
  const dateRange = { startDate: sortedDates[0], endDate: sortedDates[sortedDates.length - 1] };
  const records: UsageRecord[] = [];
  for (const group of groups.values()) {
    const first = group[0];
    const rows = group.map((entry) => entry.row);
    // Compare before invalid fields are converted to null. Never pick a winner by file order.
    if (group.some(({ raw }) => fields.some((field) => raw[field] !== first.raw[field]))) {
      issues.push({ code: "conflict", rows, reason: `Conflicting ${first.key.service} measurements on ${first.key.date}. Excluded all copies.` });
      continue;
    }
    if (group.length > 1) {
      issues.push({ code: "duplicate", rows: rows.slice(1), reason: `Identical measurements. Counted row ${first.row} once.` });
    }
    records.push(validateMeasurements(first, issues));
  }

  records.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service));
  const days = dayCount(dateRange);
  const expectedServiceDays = days * services.size;
  if (days > dates.size) {
    issues.push({ code: "missing", rows: [], reason: `All services lack records on ${days - dates.size} days.` });
  }
  let missingServiceDays = 0;
  for (const [service, present] of services) {
    missingServiceDays += days - present.size;
    const absent = sortedDates.filter((date) => !present.has(date));
    if (absent.length) {
      issues.push({ code: "missing", rows: [], reason: `No ${service} record on ${absent.join(", ")}.` });
    }
  }
  return {
    records, dateRange, services: [...services.keys()].sort(),
    dataQuality: {
      sourceRows: input.length,
      acceptedRows: records.length,
      excludedRows: input.length - records.length,
      expectedServiceDays,
      missingServiceDays,
      issues,
    },
  };
}
