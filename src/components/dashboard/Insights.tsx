import { ArrowRight, ScanLine } from "lucide-react";
import type { Insight, WeeklyInsights } from "@/types/usage";
import { day } from "./format";

export function Insights({ report, onInspect }: {
  report: WeeklyInsights;
  onInspect: (item: Insight) => void;
}) {
  const { periods, items, skipped } = report;
  return (
    <section className="panel insights" aria-labelledby="insights-title">
      <div className="insight-head">
        <h2 id="insights-title"><ScanLine size={18} /> Operational insights</h2>
        {periods && <p>
          {day(periods.current.startDate)} – {day(periods.current.endDate)} vs{" "}
          {day(periods.previous.startDate)} – {day(periods.previous.endDate)}
        </p>}
      </div>
      {!periods ? (
        <p>Weekly insights unavailable. Select at least 14 days to compare two full weeks.</p>
      ) : (
        <>
          {!items.length && !skipped.length && <p>No services met the weekly review thresholds.</p>}
          {!items.length && skipped.length > 0 && <p>No changes to flag from the available comparisons.</p>}
          {items.slice(0, 3).map((item) => (
            <article key={item.id}>
              <div>
                <h3><span className={item.attention}>{item.service}</span>{item.title}</h3>
                <p>{item.explanation}</p>
                <p><b>Next step</b> · {item.action}</p>
              </div>
              <button className="control" onClick={() => onInspect(item)}
                aria-label={`Inspect ${item.service} trend`}>
                Inspect trend <ArrowRight size={15} />
              </button>
            </article>
          ))}
          {items.length > 3 && <p>Showing the top 3 of {items.length} observations.</p>}
          {skipped.length > 0 && <p className="skipped">
            Comparison unavailable for {skipped.join(", ")} due to incomplete data or a zero traffic baseline.
          </p>}
        </>
      )}
    </section>
  );
}
