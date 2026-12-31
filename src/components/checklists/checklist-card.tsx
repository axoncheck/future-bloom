import type { CSSProperties } from "react";
import { CalendarDays, Gauge, Truck, User } from "lucide-react";

import type { ChecklistView } from "@/lib/checklists";
import { cn } from "@/lib/utils";

export function ChecklistCard({
  view,
  style,
  onOpen,
}: {
  view: ChecklistView;
  style?: CSSProperties;
  onOpen?: (view: ChecklistView) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen?.(view)}
      style={style}
      aria-label={`Abrir detalhe do checklist de ${view.dateLabel} — ${view.machineLabel}, ${view.items.length} itens registrados`}
      className="dashboard-reveal flex h-full min-w-0 flex-col rounded-lg border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-ring/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <CalendarDays className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Data
          </p>
          <p className="mt-1.5 font-display text-2xl font-semibold leading-none tabular-nums text-foreground">
            {view.dateLabel}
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

      <div className="mt-4 flex min-w-0 items-start gap-2.5 border-t border-border/70 pt-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-background/40 text-primary">
          <Truck className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Máquina
          </p>
          <h2 className="mt-0.5 break-words text-lg font-semibold leading-tight text-foreground">
            {view.machineLabel}
          </h2>
        </div>
      </div>

      <dl className="mt-4 grid min-w-0 grid-cols-2 gap-3">
        <div className="min-w-0 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <User className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Operador
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold leading-snug text-foreground">
            {view.operatorLabel}
          </dd>
        </div>

        <div className="min-w-0 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
          <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <Gauge className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Horímetro
          </dt>
          <dd className="mt-1 break-words text-sm font-semibold leading-snug tabular-nums text-foreground">
            {view.horimeterLabel}
          </dd>
        </div>
      </dl>

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-border/70 pt-3 text-xs text-muted-foreground">
          <span>
            Início{" "}
            <span className="font-medium tabular-nums text-foreground">
              {view.startHorimeterLabel}
            </span>
          </span>
          <span>
            Fim{" "}
            <span className="font-medium tabular-nums text-foreground">
              {view.endHorimeterLabel}
            </span>
          </span>
        </div>
      </div>
    </button>
  );
}
