import { AlertTriangle, Gauge } from "lucide-react";

import { EMPTY_VALUE, formatCount, formatMeasurement, formatPercent } from "@/lib/dashboard";
import type { PlanProgress } from "@/lib/machines";
import { cn } from "@/lib/utils";

function barTone(progress: PlanProgress): string {
  if (progress.status === "overdue") return "bg-destructive";
  if (progress.status === "warning") return "bg-primary";
  if (progress.status === "unknown") return "bg-transparent";
  return "bg-info";
}

function statusTone(progress: PlanProgress): string {
  if (progress.status === "overdue") return "text-destructive";
  if (progress.status === "warning") return "text-primary";
  return "text-muted-foreground";
}

export function PlanProgressBar({ progress }: { progress: PlanProgress }) {
  const percent = progress.percent;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
      role={percent !== null ? "progressbar" : undefined}
      aria-valuemin={percent !== null ? 0 : undefined}
      aria-valuemax={percent !== null ? 100 : undefined}
      aria-valuenow={percent !== null ? Math.round(percent) : undefined}
      aria-label={
        percent !== null
          ? `${progress.plan.item_name}: ${formatPercent(percent)}`
          : `${progress.plan.item_name}: sem dado`
      }
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-300", barTone(progress))}
        style={{ width: percent !== null ? `${percent}%` : "0%" }}
      />
    </div>
  );
}

function PlanProgressRow({ progress }: { progress: PlanProgress }) {
  const itemName = progress.plan.item_name?.trim() || EMPTY_VALUE;
  const overdue = progress.status === "overdue";

  return (
    <li className="space-y-2 border-b border-border/60 py-3 last:border-0 last:pb-0 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium text-foreground">{itemName}</p>
        <p
          className={cn(
            "shrink-0 text-right font-display text-base font-semibold leading-tight tabular-nums",
            statusTone(progress),
          )}
        >
          {progress.status === "unknown" ? (
            EMPTY_VALUE
          ) : overdue ? (
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="size-3.5" aria-hidden="true" />
              Vencida há {formatCount(progress.overdueBy)} {progress.unit}
            </span>
          ) : (
            formatPercent(progress.percent)
          )}
        </p>
      </div>

      <PlanProgressBar progress={progress} />

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          Atual{" "}
          <strong className="font-medium tabular-nums text-foreground">
            {formatMeasurement(progress.current, progress.unit)}
          </strong>
        </span>
        <span>
          Base{" "}
          <strong className="font-medium tabular-nums text-foreground">
            {formatMeasurement(progress.base, progress.unit)}
          </strong>
        </span>
        <span>
          Vence{" "}
          <strong className="font-medium tabular-nums text-foreground">
            {formatMeasurement(progress.due, progress.unit)}
          </strong>
        </span>
        {progress.remaining !== null && progress.remaining > 0 && (
          <span>
            Faltam {formatCount(progress.remaining)} {progress.unit}
          </span>
        )}
        {progress.status === "unknown" && <span>Sem base de horímetro registrada</span>}
      </div>
    </li>
  );
}

export function MaintenanceProgressList({ plans }: { plans: PlanProgress[] }) {
  if (plans.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Gauge className="size-4 shrink-0" aria-hidden="true" />
        Sem plano de manutenção preventiva.
      </p>
    );
  }
  return (
    <ul>
      {plans.map((progress) => (
        <PlanProgressRow key={progress.plan.id} progress={progress} />
      ))}
    </ul>
  );
}

/** Compact maintenance line for the machine card. */
export function MaintenanceSummary({ critical }: { critical: PlanProgress | null }) {
  if (!critical) {
    return <p className="text-sm text-muted-foreground">Sem plano de manutenção</p>;
  }

  const itemName = critical.plan.item_name?.trim() || EMPTY_VALUE;
  if (critical.status === "unknown") {
    return (
      <div>
        <p className="truncate text-sm font-medium text-foreground">
          {itemName} <span className="text-muted-foreground">· {EMPTY_VALUE}</span>
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">Progresso sem base registrada</p>
      </div>
    );
  }

  if (critical.status === "overdue") {
    return (
      <div>
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-destructive">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {itemName}: vencida há {formatCount(critical.overdueBy)} {critical.unit}
        </p>
        <div className="mt-2">
          <PlanProgressBar progress={critical} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium text-foreground">{itemName}</p>
        <p className="shrink-0 font-display text-lg font-semibold leading-none tabular-nums text-foreground">
          {formatPercent(critical.percent)}
        </p>
      </div>
      <div className="mt-2">
        <PlanProgressBar progress={critical} />
      </div>
      {critical.remaining !== null && critical.remaining > 0 && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          Faltam {formatCount(critical.remaining)} {critical.unit}
        </p>
      )}
    </div>
  );
}
