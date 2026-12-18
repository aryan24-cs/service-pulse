import type { DateRange } from "../../types/usage";

const dayMs = 86_400_000;

// Date-only ISO strings parse at UTC midnight, independent of the host timezone.
export function dayCount({ startDate, endDate }: DateRange) {
  return (Date.parse(endDate) - Date.parse(startDate)) / dayMs + 1;
}

export function shiftDay(date: string, days: number) {
  return new Date(Date.parse(date) + days * dayMs).toISOString().split("T")[0];
}
