import { z } from "zod";
import { analyzeUsage } from "../../../lib/analytics/usage";
import { loadUsage } from "../../../lib/data/load";
import { serviceId, type ApiError, type DashboardFilters, type Dataset } from "../../../types/usage";

const query = z.strictObject({
  service: serviceId.optional(),
  search: z.string().trim().min(1).toLowerCase().optional(),
  startDate: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
});

function parseFilters(params: URLSearchParams, dataset: Dataset): DashboardFilters | ApiError {
  if (new Set(params.keys()).size !== params.size) {
    return { error: "Specify each parameter only once." };
  }
  const parsed = query.safeParse(Object.fromEntries(params));
  if (!parsed.success) {
    return { error: "Use service, search, startDate or endDate. Provide nonempty values and valid YYYY-MM-DD dates." };
  }
  const { service, search, startDate, endDate } = parsed.data;
  if (service && !dataset.services.includes(service)) {
    return { error: "Unknown service." };
  }
  if (startDate && endDate && startDate > endDate) {
    return { error: "startDate must be on or before endDate." };
  }

  // A single bound beyond the snapshot is a valid, empty selection.
  const bounds = dataset.dateRange;
  return {
    service: service ?? null,
    search: search ?? null,
    startDate: startDate ?? (endDate && endDate < bounds.startDate ? endDate : bounds.startDate),
    endDate: endDate ?? (startDate && startDate > bounds.endDate ? startDate : bounds.endDate),
  };
}

export function GET(request: Request) {
  try {
    const dataset = loadUsage();
    const filters = parseFilters(new URL(request.url).searchParams, dataset);
    if ("error" in filters) return Response.json(filters, { status: 400 });
    return Response.json(analyzeUsage(dataset, filters));
  } catch {
    return Response.json({ error: "Usage data is unavailable." } satisfies ApiError, { status: 500 });
  }
}
