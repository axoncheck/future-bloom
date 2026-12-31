import type { ReactNode } from "react";
import {
  Bell,
  ClipboardList,
  Fuel,
  Gauge,
  History,
  Info,
  Pencil,
  Power,
  PowerOff,
  User,
  Wrench,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { DEFAULT_COMPANY_TIMEZONE } from "@/lib/machine-checklist";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ALERT_SEVERITY_META,
  EMPTY_VALUE,
  formatCount,
  formatLogDate,
  formatMeasurement,
  formatRelativeTime,
  machineStatusFor,
  metaFor,
  ORDER_PRIORITY_META,
  ORDER_STATUS_LABELS,
} from "@/lib/dashboard";
import { machineSubtitle, machineTitle, type MachineView } from "@/lib/machines";
import { cn } from "@/lib/utils";

import { MachineChecklistTab } from "./machine-checklist-tab";
import { MachineHistory } from "./machine-history";
import { MaintenanceProgressList } from "./maintenance-progress";

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Info;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border/70 bg-background/30 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="size-4 text-primary" aria-hidden="true" />
        {title}
      </h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function SummaryMetric({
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
    <div className="rounded-md border border-border/70 bg-card/60 p-3">
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className="mt-1 truncate text-base font-semibold tabular-nums text-foreground"
        title={value}
      >
        {value}
      </dd>
      <dd className="mt-0.5 text-xs leading-snug text-muted-foreground" title={hint}>
        {hint}
      </dd>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/50 py-2 last:border-0">
      <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm font-medium tabular-nums text-foreground">
        {value}
      </dd>
    </div>
  );
}

function textOrEmpty(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : EMPTY_VALUE;
}

export function MachinePanel({
  view,
  open,
  canManage = false,
  busy = false,
  canReactivate = true,
  onEdit,
  onToggleActive,
  onOpenChange,
}: {
  view: MachineView | null;
  open: boolean;
  canManage?: boolean;
  busy?: boolean;
  canReactivate?: boolean;
  onEdit?: () => void;
  onToggleActive?: (nextActive: boolean) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const timeZone = view?.timezone ?? DEFAULT_COMPANY_TIMEZONE;
  const status = view ? machineStatusFor(view.machine.status) : null;
  const openOrdersList = view?.orders.filter(
    (order) => order.status === "open" || order.status === "in_progress",
  );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        aria-describedby="machine-panel-description"
      >
        {view && status ? (
          <>
            <SheetHeader className="shrink-0 border-b border-border/70 px-5 pb-4 pr-14 pt-5 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle className="font-display text-3xl font-semibold leading-none tracking-tight">
                  {machineTitle(view.machine)}
                </SheetTitle>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                    status.chip,
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
                  {status.label}
                </span>
                {!view.machine.is_active && (
                  <span className="rounded-full border border-steel/30 bg-steel/10 px-2 py-0.5 text-xs font-medium text-steel">
                    Inativa
                  </span>
                )}
              </div>
              <SheetDescription id="machine-panel-description" className="text-sm">
                {machineSubtitle(view.machine, view.category)}
              </SheetDescription>
              {canManage && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onEdit}
                    disabled={busy}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Editar
                  </Button>
                  {view.machine.is_active ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onToggleActive?.(false)}
                      disabled={busy}
                    >
                      <PowerOff className="size-3.5" aria-hidden="true" />
                      Desativar
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onToggleActive?.(true)}
                      disabled={busy || !canReactivate}
                      title={!canReactivate ? "Limite de máquinas do plano atingido" : undefined}
                    >
                      <Power className="size-3.5" aria-hidden="true" />
                      Reativar
                    </Button>
                  )}
                  {!view.machine.is_active && !canReactivate && (
                    <span className="text-xs text-destructive">
                      Limite do plano atingido. Faça upgrade do plano para reativar esta máquina.
                    </span>
                  )}
                </div>
              )}
            </SheetHeader>

            <Tabs defaultValue="overview" className="flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 border-b border-border/70 px-5 py-3">
                <TabsList className="grid h-10 w-full grid-cols-2 bg-muted/60">
                  <TabsTrigger value="overview" className="gap-1.5">
                    <Info className="size-3.5" aria-hidden="true" />
                    Visão geral
                  </TabsTrigger>
                  <TabsTrigger value="checklist" className="gap-1.5">
                    <ClipboardList className="size-3.5" aria-hidden="true" />
                    Checklist
                    {view.checklist.ongoing.length > 0 && (
                      <span className="inline-flex min-w-4 items-center justify-center rounded-full border border-info/25 bg-info/10 px-1 text-[10px] font-semibold leading-4 tabular-nums text-info">
                        {view.checklist.ongoing.length}
                      </span>
                    )}
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent
                value="overview"
                className="mt-0 min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5"
              >
                <dl className="grid grid-cols-2 gap-3">
                  <SummaryMetric
                    icon={User}
                    label="Operador de hoje"
                    value={view.operatorToday.name ?? EMPTY_VALUE}
                    hint={view.operatorToday.source ?? "Sem registro hoje"}
                  />
                  <SummaryMetric
                    icon={Gauge}
                    label={view.measurement.label}
                    value={formatMeasurement(view.measurement.value, view.measurement.unit)}
                    hint={
                      view.measurement.at
                        ? `${formatRelativeTime(view.measurement.at, timeZone)} · ${formatLogDate(view.measurement.at, timeZone)}`
                        : EMPTY_VALUE
                    }
                  />
                  <SummaryMetric
                    icon={Fuel}
                    label="Diesel registrado"
                    value={formatMeasurement(view.diesel.totalLiters, "L")}
                    hint={
                      view.diesel.last
                        ? `Último ${formatLogDate(view.diesel.last.log_date, timeZone)} · ${formatMeasurement(view.diesel.last.liters, "L")} (${formatCount(view.diesel.count)} ${view.diesel.count === 1 ? "lançamento" : "lançamentos"})`
                        : "Sem abastecimento"
                    }
                  />
                  <SummaryMetric
                    icon={ClipboardList}
                    label="Último checklist"
                    value={
                      view.machine.last_checklist_at
                        ? formatRelativeTime(view.machine.last_checklist_at, timeZone)
                        : EMPTY_VALUE
                    }
                    hint={
                      view.machine.last_checklist_at
                        ? formatLogDate(view.machine.last_checklist_at, timeZone)
                        : "Sem registro"
                    }
                  />
                </dl>

                <Section icon={Info} title="Dados da máquina">
                  <dl>
                    <DetailRow label="Marca" value={textOrEmpty(view.machine.brand)} />
                    <DetailRow label="Modelo" value={textOrEmpty(view.machine.model)} />
                    <DetailRow
                      label="Ano"
                      value={view.machine.year != null ? String(view.machine.year) : EMPTY_VALUE}
                    />
                    <DetailRow label="Categoria" value={textOrEmpty(view.category?.name)} />
                    <DetailRow label="Cor" value={textOrEmpty(view.machine.color)} />
                    <DetailRow
                      label="Nº de série"
                      value={textOrEmpty(view.machine.serial_number)}
                    />
                    <DetailRow
                      label={view.measurement.label}
                      value={formatMeasurement(view.measurement.value, view.measurement.unit)}
                    />
                    <DetailRow
                      label="Requer horímetro"
                      value={
                        view.machine.requires_hour_meter == null
                          ? EMPTY_VALUE
                          : view.machine.requires_hour_meter
                            ? "Sim"
                            : "Não"
                      }
                    />
                    <DetailRow label="Observações" value={textOrEmpty(view.machine.notes)} />
                  </dl>
                </Section>

                <Section icon={Wrench} title="Manutenção preventiva">
                  <MaintenanceProgressList plans={view.plans} />
                  <div className="mt-4 border-t border-border/60 pt-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Ordens de serviço abertas
                    </p>
                    {openOrdersList && openOrdersList.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {openOrdersList.slice(0, 3).map((order) => {
                          const priority = metaFor(ORDER_PRIORITY_META, order.priority);
                          return (
                            <li
                              key={order.id}
                              className="flex items-start justify-between gap-3 text-sm"
                            >
                              <span className="min-w-0 font-medium text-foreground">
                                {textOrEmpty(order.title)}
                              </span>
                              <span className="flex shrink-0 gap-1">
                                <span className="rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-foreground">
                                  {ORDER_STATUS_LABELS[order.status] ?? order.status}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                    priority.chip,
                                  )}
                                >
                                  {priority.label}
                                </span>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-sm text-muted-foreground">Nenhuma OS aberta.</p>
                    )}
                  </div>
                </Section>

                <Section icon={Bell} title="Atenção agora">
                  {view.alerts.length > 0 ? (
                    <ul className="space-y-3">
                      {view.alerts.map((alert) => {
                        const severity = metaFor(ALERT_SEVERITY_META, alert.severity);
                        return (
                          <li key={alert.id} className="space-y-1">
                            <div className="flex items-start justify-between gap-3">
                              <p className="min-w-0 text-sm font-medium text-foreground">
                                {textOrEmpty(alert.title)}
                              </p>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                  severity.chip,
                                )}
                              >
                                {severity.label}
                              </span>
                            </div>
                            {alert.description?.trim() && (
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                {alert.description.trim()}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground">
                              {formatLogDate(alert.created_at, timeZone)} ·{" "}
                              {formatRelativeTime(alert.created_at, timeZone)}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhum alerta aberto.</p>
                  )}
                </Section>

                <Section icon={History} title="Histórico">
                  <MachineHistory entries={view.history} timeZone={timeZone} />
                </Section>
              </TabsContent>

              <TabsContent
                value="checklist"
                className="mt-0 min-h-0 flex-1 overflow-y-auto px-5 py-5"
              >
                <MachineChecklistTab checklist={view.checklist} />
              </TabsContent>
            </Tabs>
          </>
        ) : (
          <>
            <SheetHeader className="px-5 py-5 text-left">
              <SheetTitle>Detalhes da máquina</SheetTitle>
              <SheetDescription id="machine-panel-description">
                Selecione uma máquina para ver os detalhes.
              </SheetDescription>
            </SheetHeader>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
