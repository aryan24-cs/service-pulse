import { useRef } from "react";
import { CalendarDays, ChevronDown, Layers, RotateCcw, X } from "lucide-react";
import type { DateRange, ServiceId } from "@/types/usage";
import { shiftDay } from "@/lib/data/dates";
import { period } from "./format";

export type Selection = { service?: string; range?: DateRange };

export function Controls({ selection, services, bounds, onChange }: {
  selection: Selection;
  services: ServiceId[];
  bounds: DateRange;
  onChange: (selection: Selection) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const range = selection.range ?? bounds;

  function apply(next: DateRange) {
    const full = next.startDate === bounds.startDate && next.endDate === bounds.endDate;
    onChange({ ...selection, range: full ? undefined : next });
    dialog.current?.close();
  }

  return (
    <div className="controls">
      <label className="select-wrap">
        <span className="sr-only">Service</span>
        <Layers size={16} />
        <select className="control" value={selection.service ?? ""}
          onChange={(event) => onChange({ ...selection, service: event.target.value || undefined })}>
          <option value="">All Services</option>
          {services.map((service) => <option key={service}>{service}</option>)}
        </select>
        <ChevronDown size={15} />
      </label>
      <button className="control" aria-haspopup="dialog"
        onClick={() => {
          const form = dialog.current?.querySelector("form");
          form?.reset();
          form?.querySelector("input")?.setCustomValidity("");
          dialog.current?.showModal();
        }}>
        <CalendarDays size={16} />
        <span className="sr-only">Date range </span>{period(range)}
        <ChevronDown size={15} />
      </button>
      <button className="reset" disabled={!selection.service && !selection.range}
        onClick={() => onChange({})} aria-label="Reset filters" title="Reset filters">
        <RotateCcw size={15} /><span>Reset</span>
      </button>
      <dialog ref={dialog} aria-labelledby="dates-title">
        <form key={period(range)} onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const startDate = String(form.get("start"));
          const endDate = String(form.get("end"));
          if (startDate > endDate) {
            const input = event.currentTarget.querySelector("input")!;
            input.setCustomValidity("Start date must be on or before the end date.");
            input.reportValidity();
            return;
          }
          apply({ startDate, endDate });
        }} onChange={(event) => event.currentTarget.querySelector("input")?.setCustomValidity("")}>
          <div className="flex items-center justify-between">
            <h2 id="dates-title">Date range</h2>
            <button type="button" className="p-2" aria-label="Close date range"
              onClick={() => dialog.current?.close()}><X size={18} /></button>
          </div>
          <div className="my-4 flex flex-wrap gap-2">
            <button type="button" className="control" onClick={() => apply(bounds)}>All data</button>
            {[7, 14].map((days) => {
              const startDate = shiftDay(bounds.endDate, 1 - days);
              return startDate >= bounds.startDate && (
                <button type="button" key={days} className="control"
                  onClick={() => apply({ startDate, endDate: bounds.endDate })}>
                  Last {days} days
                </button>
              );
            })}
          </div>
          <label>Start date
            <input type="date" name="start" required min={bounds.startDate} max={bounds.endDate}
              defaultValue={range.startDate} />
          </label>
          <label>End date
            <input type="date" name="end" required min={bounds.startDate} max={bounds.endDate}
              defaultValue={range.endDate} />
          </label>
          <button className="primary mt-4 w-full">Apply dates</button>
        </form>
      </dialog>
    </div>
  );
}
