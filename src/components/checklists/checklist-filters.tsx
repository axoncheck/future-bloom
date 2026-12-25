import { CalendarDays, ChevronDown } from "lucide-react";

import { formatCount } from "@/lib/dashboard";
import {
  CHECKLIST_PERIOD_OPTIONS,
  type ChecklistPeriodFilter,
  type ChecklistStatusOption,
} from "@/lib/checklists";
import { cn } from "@/lib/utils";

export function ChecklistFilters({
  status,
  onStatusChange,
  statusOptions,
  period,
  onPeriodChange,
  visibleCount,
  totalCount,
}: {
  status: string;
  onStatusChange: (value: string) => void;
  statusOptions: ChecklistStatusOption[];
  period: ChecklistPeriodFilter;
  onPeriodChange: (value: ChecklistPeriodFilter) => void;
  visibleCount: number;
  totalCount: number;
}) {
  return (
    <section
      aria-label="Filtros de checklists"
      className="dashboard-reveal flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-card px-4 py-4 shadow-sm sm:px-5 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="min-w-0">
        <span
          id="checklist-status-filter-label"
          className="block text-xs font-medium text-muted-foreground"
        >
          Filtrar por status
        </span>
        <div
          role="group"
          aria-labelledby="checklist-status-filter-label"
          className="mt-2 flex flex-wrap gap-2"
        >
          {statusOptions.map((option) => {
            const active = option.value === status;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusChange(option.value)}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center rounded-md border px-3.5 text-sm font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                  active
                    ? "border-primary/50 bg-primary/10 text-primary"
                    : "border-border bg-background/40 text-muted-foreground hover:border-ring/40 hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between lg:justify-end">
        <div className="min-w-0 sm:w-[220px]">
          <label
            htmlFor="checklist-period-filter"
            className="block text-xs font-medium text-muted-foreground"
          >
            Período
          </label>
          <div className="relative mt-2">
            <CalendarDays
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary"
              aria-hidden="true"
            />
            <select
              id="checklist-period-filter"
              value={period}
              onChange={(event) => onPeriodChange(event.target.value as ChecklistPeriodFilter)}
              className="h-10 w-full min-w-0 cursor-pointer appearance-none rounded-md border border-border bg-background/40 pl-9 pr-9 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-ring/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              {CHECKLIST_PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
        </div>

        <p
          aria-live="polite"
          className="text-xs text-muted-foreground sm:pb-2.5 sm:text-right lg:min-w-[132px]"
        >
          {formatCount(visibleCount)} de {formatCount(totalCount)}{" "}
          {totalCount === 1 ? "checklist" : "checklists"}
        </p>
      </div>
    </section>
  );
}
