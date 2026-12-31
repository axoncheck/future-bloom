import { Wrench } from "lucide-react";

import {
  EMPTY_VALUE,
  formatCount,
  formatLogDate,
  formatRelativeTime,
  metaFor,
  ORDER_PRIORITY_META,
  ORDER_STATUS_LABELS,
  toFiniteNumber,
  type DashboardOrder,
} from "@/lib/dashboard";
import { useCompanyTimezone } from "@/contexts/WorkspaceContext";
import { cn } from "@/lib/utils";

import { CountPill, Panel, PanelEmpty, PanelHeader } from "./panel";

export function MaintenancePanel({
  orders,
  totalOpen,
  machineNames,
}: {
  orders: DashboardOrder[];
  totalOpen: number | null | undefined;
  machineNames: Map<string, string>;
}) {
  const timeZone = useCompanyTimezone();
  const openCount = toFiniteNumber(totalOpen);
  const visible = orders.slice(0, 5);

  return (
    <Panel aria-label="Ordens de serviço abertas">
      <PanelHeader
        title="Ordens de serviço"
        description="Manutenções abertas ou em andamento"
        aside={
          <CountPill tone={(openCount ?? visible.length) > 0 ? "primary" : "neutral"}>
            {formatCount(openCount)}
          </CountPill>
        }
      />

      {visible.length > 0 ? (
        <>
          <ul className="divide-y divide-border/60">
            {visible.map((order) => {
              const priority = metaFor(ORDER_PRIORITY_META, order.priority);
              const statusLabel = ORDER_STATUS_LABELS[order.status] ?? order.status ?? EMPTY_VALUE;
              const machineLabel = order.machine_id
                ? (machineNames.get(order.machine_id) ?? EMPTY_VALUE)
                : EMPTY_VALUE;
              const title = order.title?.trim() || "Ordem sem título";
              const scheduled = order.scheduled_date;

              return (
                <li
                  key={order.id}
                  className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-snug text-foreground">{title}</p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span>{machineLabel}</span>
                      <span
                        className="size-0.5 rounded-full bg-muted-foreground/50"
                        aria-hidden="true"
                      />
                      <span>{statusLabel}</span>
                      <span
                        className="size-0.5 rounded-full bg-muted-foreground/50"
                        aria-hidden="true"
                      />
                      <span>
                        {scheduled
                          ? `Agendada para ${formatLogDate(scheduled, timeZone)}`
                          : `Aberta ${formatRelativeTime(order.created_at, timeZone)}`}
                      </span>
                    </p>
                  </div>
                  <span
                    className={cn(
                      "mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
                      priority.chip,
                    )}
                  >
                    {priority.label}
                  </span>
                </li>
              );
            })}
          </ul>
          {openCount !== null && openCount > visible.length && (
            <p className="border-t border-border/60 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
              Mostrando {visible.length} de {formatCount(openCount)} ordens abertas.
            </p>
          )}
        </>
      ) : (
        <PanelEmpty
          icon={Wrench}
          title="Nenhuma OS aberta"
          description="Ordens de manutenção abertas ou em andamento aparecerão aqui."
        />
      )}
    </Panel>
  );
}
