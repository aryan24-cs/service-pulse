import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Dataset } from "../../types/usage";
import { normalizeUsage } from "./normalize";

let snapshot: Dataset | undefined;

// The assignment file is immutable. Cache only a successfully parsed snapshot.
export function loadUsage(): Dataset {
  if (!snapshot) {
    const text = readFileSync(join(process.cwd(), "data/service-usage.json"), "utf8");
    snapshot = normalizeUsage(JSON.parse(text));
  }
  return snapshot;
}
