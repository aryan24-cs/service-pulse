"use client";

import { useEffect, useState } from "react";
import { Activity, History, SearchX, TriangleAlert } from "lucide-react";
import type { UsageResponse } from "@/types/usage";
import { Controls, type Selection } from "./Controls";
import { Cards, Breakdown, Quality } from "./Summaries";
import { Trend } from "./Trend";
import { Insights } from "./Insights";
import { period, type MetricKey } from "./format";

export default function Dashboard() {
  const [selection, setSelection] = useState<Selection>({});
  const [metric, setMetric] = useState<MetricKey>("requests");
  const [data, setData] = useState<UsageResponse>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  function change(next: Selection) {
    setSelection(next);
    setStatus("loading");
  }

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ ...selection.range });
    if (selection.service) params.set("service", selection.service);

    async function load() {
      try {
        const response = await fetch("/api/usage" + (params.size ? "?" + params : ""), {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Request failed");
        const result: UsageResponse = await response.json();
        if (!controller.signal.aborted) {
          setData(result);
          setStatus("ready");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [selection]);

  return (
    <>
      <header>
        <div className="frame masthead">
          <div className="brand">
            <span><Activity size={22} strokeWidth={2.4} /></span>ServicePulse
          </div>
          <div className="snapshot">
            <History size={15} /> Historical data
            {data && <span>{period(data.dateRange)}</span>}
          </div>
        </div>
      </header>
      <main className="frame">
        <div className="intro">
          <div>
            <h1>Operations Overview</h1>
            <p>Monitor traffic, errors and spend across your services.</p>
          </div>
          {data && <Controls selection={selection} services={data.services}
            bounds={data.dateRange} onChange={change} />}
        </div>
        <div aria-live="polite" className="sr-only">
          {status === "ready" && data && `Showing ${data.records.length} observations for ${selection.service ?? "all services"}.`}
        </div>
        {status === "loading" ? (
          <div className="panel state" role="status">Loading service data…</div>
        ) : status === "error" || !data ? (
          <div className="panel state" role="alert">
            <TriangleAlert size={24} />
            <h2>Couldn’t load service data</h2>
            <button className="primary" onClick={() => change({ ...selection })}>Retry</button>
          </div>
        ) : !data.records.length ? (
          <div className="panel state" role="status">
            <SearchX size={26} />
            <h2>No usable observations</h2>
            <p>Try a different service or date range.</p>
            <button className="primary" onClick={() => change({})}>Reset filters</button>
          </div>
        ) : (
          <>
            <Cards data={data} />
            <Insights report={data.insights} onInspect={(item) => {
              setMetric(item.category === "errorRate" ? "errorRatePct" : "requests");
              change({ ...selection, service: item.service });
            }} />
            <Trend days={data.timeSeries} metric={metric} onChange={setMetric} />
            <Breakdown rows={data.serviceSummaries} insights={data.insights.items}
              onSelect={(service) => change({ ...selection, service })} />
          </>
        )}
        {data && <Quality quality={data.dataQuality} />}
      </main>
    </>
  );
}
