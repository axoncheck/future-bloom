import { Bell, ChevronRight, ClipboardList, Fuel, Gauge, User, Wrench } from "lucide-react";

import {
  EMPTY_VALUE,
  formatCount,
  formatLogDate,
  formatMeasurement,
  formatRelativeTime,
  machineStatusFor,
} from "@/lib/dashboard";
import { machineSubtitle, machineTitle, type MachineView } from "@/lib/machines";
import { cn } from "@/lib/utils";

import { MaintenanceSummary } from "./maintenance-progress";

function Metric({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className="mt-1 truncate text-sm font-semibold tabular-nums text-foreground"
        title={value}
      >
        {value}
      </dd>
      <dd className="truncate text-xs text-muted-foreground" title={hint}>
        {hint}
      </dd>
    </div>
  );
}

export function MachineCard({
  view,
  onSelect,
  style,
}: {
  view: MachineView;
  onSelect: (view: MachineView) => void;
  style?: React.CSSProperties;
}) {
  const { machine, category, operatorToday, measurement, diesel, alerts, openOrders } = view;
  const timeZone = view.timezone;
  const statusMeta = machineStatusFor(machine.status);

  const dieselValue =
    diesel.totalLiters !== null ? formatMeasurement(diesel.totalLiters, "L") : EMPTY_VALUE;
  const dieselHint = diesel.last
    ? `Último ${formatLogDate(diesel.last.log_date, timeZone)} · ${formatMeasurement(diesel.last.liters, "L")}`
    : "Sem abastecimento";

  return (
    <button
      type="button"
      onClick={() => onSelect(view)}
      style={style}
      aria-label={`Abrir painel de ${machineTitle(machine)}${machineSubtitle(machine, category) !== EMPTY_VALUE ? `, ${machineSubtitle(machine, category)}` : ""}`}
      className={cn(
        "group flex h-full w-full flex-col rounded-lg border border-border bg-card p-5 text-left shadow-sm transition-all",
        "hover:-translate-y-0.5 hover:border-ring/50 hover:shadow-md",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-3xl font-semibold leading-none tracking-tight text-foreground">
            {machineTitle(machine)}
          </p>
          <p className="mt-1.5 truncate text-sm text-muted-foreground">
            {machineSubtitle(machine, category)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
              statusMeta.chip,
            )}
          >
            <span className={cn("size-1.5 rounded-full", statusMeta.dot)} aria-hidden="true" />
            {statusMeta.label}
          </span>
          {machine.is_active ? null : (
            <span className="rounded-full border border-steel/30 bg-steel/10 px-2 py-0.5 text-[11px] font-medium text-steel">
              Inativa
            </span>
          )}
          <ChevronRight
            className="mt-1 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4">
        <Metric
          icon={User}
          label="Operador de hoje"
          value={operatorToday.name ?? EMPTY_VALUE}
          hint={operatorToday.source ?? "Sem registro hoje"}
        />
        <Metric
          icon={Gauge}
          label={measurement.label}
          value={formatMeasurement(measurement.value, measurement.unit)}
          hint={measurement.at ? formatRelativeTime(measurement.at, timeZone) : EMPTY_VALUE}
        />
        <Metric icon={Fuel} label="Diesel" value={dieselValue} hint={dieselHint} />
        <Metric
          icon={ClipboardList}
          label="Último checklist"
          value={
            machine.last_checklist_at
              ? formatRelativeTime(machine.last_checklist_at, timeZone)
              : EMPTY_VALUE
          }
          hint={
            machine.last_checklist_at
              ? formatLogDate(machine.last_checklist_at, timeZone)
              : "Sem registro"
          }
        />
      </dl>

      <div className="mt-5 flex-1 border-t border-border/70 pt-4">
        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          <Wrench className="size-3.5 text-primary" aria-hidden="true" />
          Manutenção preventiva
        </p>
        <div className="mt-2">
          <MaintenanceSummary critical={view.criticalPlan} />
        </div>
      </div>

      {(openOrders > 0 || alerts.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border/70 pt-3">
          {openOrders > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
              <Wrench className="size-3" aria-hidden="true" />
              {formatCount(openOrders)} OS {openOrders === 1 ? "aberta" : "abertas"}
            </span>
          )}
          {alerts.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
              <Bell className="size-3" aria-hidden="true" />
              {formatCount(alerts.length)}{" "}
              {alerts.length === 1 ? "alerta aberto" : "alertas abertos"}
            </span>
          )}
        </div>
      )}
    </button>
  );
}
