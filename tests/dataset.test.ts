import { expect, test } from "vitest";
import rows from "../data/service-usage.json";

// Pin the input assumptions separately from any future normalization rules.
test("the supplied snapshot spans 30 days and nine raw service labels", () => {
  const dates = [...new Set(rows.map((row) => row.date))].sort();
  const labels = new Set(rows.map((row) => row.service));

  expect(rows).toHaveLength(241);
  expect(dates).toHaveLength(30);
  expect(dates[0]).toBe("2026-10-01");
  expect(dates.at(-1)).toBe("2026-10-30");
  expect(labels.size).toBe(9);
  expect(new Set([...labels].map((label) => label.toLowerCase())).size).toBe(8);
});

test("the two October payment collisions require different handling", () => {
  function paymentsOn(date: string) {
    return rows.filter(
      (row) => row.date === date && row.service.toLowerCase() === "payments-api",
    );
  }

  const duplicate = paymentsOn("2026-10-12");
  expect(duplicate).toHaveLength(2);
  expect(duplicate[0]).toEqual(duplicate[1]);

  const conflict = paymentsOn("2026-10-19");
  expect(conflict.map((row) => row.requests).sort((a, b) => a - b)).toEqual([
    95398, 588035,
  ]);
});
