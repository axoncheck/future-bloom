import { CalendarDays, CheckCircle2, ClipboardList, Gauge, Truck, User } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  EMPTY_VALUE,
  formatCount,
  formatMeasurement,
  formatTime,
  type DashboardLog,
  type DashboardLogItem,
} from "@/lib/dashboard";
import { itemStatusChip, itemStatusKey, itemStatusLabel } from "@/lib/machine-checklist";
import { dateKeyInTimeZone } from "@/lib/time";
import { cn } from "@/lib/utils";

function isLogToday(log: DashboardLog, todayKey: string, timeZone: string): boolean {
  if (log.log_date === todayKey) return true;
  if (!log.created_at) return false;
  const date = new Date(log.created_at);
  return !Number.isNaN(date.getTime()) && dateKeyInTimeZone(timeZone, date) === todayKey;
}

export function ChecklistTodayDialog({
  open,
  onOpenChange,
  logs,
  logItems,
  machineNames,
  operatorNames,
  timeZone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logs: DashboardLog[];
  logItems: DashboardLogItem[];
  machineNames: Map<string, string>;
  operatorNames: Map<string, string>;
  timeZone: string;
}) {
  const todayKey = dateKeyInTimeZone(timeZone, new Date());
  const todayLogs = logs.filter((log) => isLogToday(log, todayKey, timeZone));
  const itemsByLog = new Map<string, DashboardLogItem[]>();
  for (const item of logItems) {
    if (!item?.daily_log_id) continue;
    const list = itemsByLog.get(item.daily_log_id) ?? [];
    list.push(item);
    itemsByLog.set(item.daily_log_id, list);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="size-5 text-primary" aria-hidden="true" />
            Checklists de hoje
          </DialogTitle>
          <DialogDescription>
            {todayLogs.length === 0
              ? "Nenhum checklist registrado hoje."
              : `${formatCount(todayLogs.length)} ${todayLogs.length === 1 ? "checklist" : "checklists"} hoje, com os itens registrados.`}
          </DialogDescription>
        </DialogHeader>

        {todayLogs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/80 bg-background/30 px-4 py-8 text-center">
            <CalendarDays className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-foreground">Sem checklists hoje</p>
            <p className="mt-1 text-xs text-muted-foreground">
              A conformidade de hoje fica sem dado até o primeiro registro.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {todayLogs.map((log) => {
              const items = itemsByLog.get(log.id) ?? [];
              const machineLabel = log.machine_id
                ? (machineNames.get(log.machine_id) ?? EMPTY_VALUE)
                : EMPTY_VALUE;
              const operatorLabel = log.operator_id
                ? (operatorNames.get(log.operator_id) ?? EMPTY_VALUE)
                : EMPTY_VALUE;
              return (
                <article key={log.id} className="rounded-lg border border-border/70 bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Truck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span className="break-words font-semibold text-foreground">
                          {machineLabel}
                        </span>
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <User className="size-3.5 text-primary" aria-hidden="true" />
                          {operatorLabel}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="size-3.5 text-primary" aria-hidden="true" />
                          {formatMeasurement(log.horimeter, "h")}
                        </span>
                        <span>
                          {log.created_at ? formatTime(log.created_at, timeZone) : EMPTY_VALUE}
                        </span>
                      </p>
                    </div>
                    <span className="rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
                      {log.status === "completed"
                        ? "Concluído"
                        : log.status === "in_progress"
                          ? "Em andamento"
                          : log.status === "partial"
                            ? "Parcial"
                            : log.status === "missed"
                              ? "Perdido"
                              : log.status || EMPTY_VALUE}
                    </span>
                  </div>

                  {items.length > 0 ? (
                    <ul className="mt-3 space-y-1.5 border-t border-border/60 pt-3">
                      {items.map((item) => {
                        const key = itemStatusKey(item.response_value, item.is_within_normal);
                        return (
                          <li
                            key={item.id}
                            className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-background/40 px-2.5 py-2"
                          >
                            <div className="min-w-0">
                              <p className="break-words text-xs font-medium leading-snug text-foreground">
                                {item.item_name?.trim() || "Item sem nome"}
                              </p>
                              {item.ai_notes?.trim() && (
                                <p className="mt-0.5 break-words text-[11px] leading-relaxed text-muted-foreground">
                                  {item.ai_notes.trim()}
                                </p>
                              )}
                            </div>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                itemStatusChip(item.response_value, item.is_within_normal),
                              )}
                            >
                              {key === "ok" && (
                                <CheckCircle2 className="size-3" aria-hidden="true" />
                              )}
                              {itemStatusLabel(item.response_value, item.is_within_normal)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-3 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                      Nenhum item registrado neste checklist.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
