import { AlertTriangle, ChevronDown } from "lucide-react";

import { formatCount } from "@/lib/dashboard";
import type {
  AlertSeverityFilter,
  AlertSeverityOption,
  AlertStatusFilter,
  AlertStatusOption,
} from "@/lib/alertas";
import { cn } from "@/lib/utils";

export function AlertFilters({
  status,
  onStatusChange,
  statusOptions,
  severity,
  onSeverityChange,
  severityOptions,
  visibleCount,
  totalCount,
}: {
  status: AlertStatusFilter;
  onStatusChange: (value: AlertStatusFilter) => void;
  statusOptions: AlertStatusOption[];
  severity: AlertSeverityFilter;
  onSeverityChange: (value: AlertSeverityFilter) => void;
  severityOptions: AlertSeverityOption[];
  visibleCount: number;
  totalCount: number;
}) {
  return (
    <section
      aria-label="Filtros de alertas"
      className="dashboard-reveal flex min-w-0 flex-col gap-4 rounded-lg border border-border bg-card px-4 py-4 shadow-sm sm:px-5 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="min-w-0">
        <span
          id="alert-status-filter-label"
          className="block text-xs font-medium text-muted-foreground"
        >
          Filtrar por status
        </span>
        <div
          role="group"
          aria-labelledby="alert-status-filter-label"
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
            htmlFor="alert-severity-filter"
            className="block text-xs font-medium text-muted-foreground"
          >
            Severidade
          </label>
          <div className="relative mt-2">
            <AlertTriangle
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary"
              aria-hidden="true"
            />
            <select
              id="alert-severity-filter"
              value={severity}
              onChange={(event) => onSeverityChange(event.target.value)}
              className="h-10 w-full min-w-0 cursor-pointer appearance-none rounded-md border border-border bg-background/40 pl-9 pr-9 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-ring/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              {severityOptions.map((option) => (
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
          {totalCount === 1 ? "alerta" : "alertas"}
        </p>
      </div>
    </section>
  );
}
