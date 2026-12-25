import type { CSSProperties } from "react";
import { AlertTriangle, CalendarDays, Clock, Tag, Truck } from "lucide-react";

import type { AlertView } from "@/lib/alertas";
import { cn } from "@/lib/utils";

export function AlertCard({ view, style }: { view: AlertView; style?: CSSProperties }) {
  return (
    <article
      style={style}
      className="dashboard-reveal flex h-full min-w-0 flex-col rounded-lg border border-border bg-card p-5 shadow-sm"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <CalendarDays className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Data
          </p>
          <p className="mt-1.5 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-semibold leading-none tabular-nums text-foreground">
              {view.dateLabel}
            </span>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {view.timeLabel}
            </span>
          </p>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
            view.statusChip,
          )}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          {view.statusLabel}
        </span>
      </div>

      <div className="mt-4 min-w-0 border-t border-border/70 pt-4">
        <h2 className="break-words text-base font-semibold leading-snug text-foreground">
          {view.titleLabel}
        </h2>
        <p className="mt-1.5 break-words text-sm leading-relaxed text-muted-foreground">
          {view.descriptionLabel}
        </p>
      </div>

      <div className="mt-4 flex min-w-0 items-start gap-2.5 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-primary">
          <Truck className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Máquina
          </p>
          <p className="mt-0.5 break-words text-sm font-semibold leading-snug text-foreground">
            {view.machineLabel}
          </p>
        </div>
      </div>

      <dl className="mt-3 grid min-w-0 grid-cols-2 gap-3">
        <div className="min-w-0 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <Tag className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Tipo
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold leading-snug text-foreground">
            {view.typeLabel}
          </dd>
        </div>

        <div className="min-w-0 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <AlertTriangle className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Severidade
          </dt>
          <dd className="mt-1">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                view.severityChip,
              )}
            >
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {view.severityLabel}
            </span>
          </dd>
        </div>
      </dl>

      {view.showResolvedAt && (
        <div className="mt-auto pt-4">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/70 pt-3 text-xs text-muted-foreground">
            <Clock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Resolvido em{" "}
            <span className="font-medium tabular-nums text-foreground">{view.resolvedAtLabel}</span>
          </p>
        </div>
      )}
    </article>
  );
}
