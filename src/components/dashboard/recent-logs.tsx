import { ClipboardList } from "lucide-react";

import {
  EMPTY_VALUE,
  formatLogDate,
  formatMeasurement,
  LOG_STATUS_META,
  metaFor,
  type DashboardLog,
} from "@/lib/dashboard";
import { useCompanyTimezone } from "@/contexts/WorkspaceContext";
import { cn } from "@/lib/utils";

import { Panel, PanelEmpty, PanelHeader } from "./panel";

export function RecentLogs({
  logs,
  machineNames,
  operatorNames,
}: {
  logs: DashboardLog[];
  machineNames: Map<string, string>;
  operatorNames: Map<string, string>;
}) {
  const timeZone = useCompanyTimezone();
  const visible = logs.slice(0, 6);

  return (
    <Panel aria-label="Últimos diários">
      <PanelHeader title="Últimos diários" description="Registros mais recentes da operação" />

      {visible.length > 0 ? (
        <>
          <div className="hidden border-b border-border/60 px-5 py-2.5 text-xs font-medium text-muted-foreground xl:grid xl:grid-cols-[4.5rem_minmax(0,1.2fr)_minmax(0,1fr)_7rem_4rem] xl:gap-3">
            <span>Data</span>
            <span>Máquina</span>
            <span>Operador</span>
            <span>Status</span>
            <span className="text-right">Horas</span>
          </div>
          <ul className="divide-y divide-border/60">
            {visible.map((log) => {
              const status = metaFor(LOG_STATUS_META, log.status);
              const machineLabel = log.machine_id
                ? (machineNames.get(log.machine_id) ?? EMPTY_VALUE)
                : EMPTY_VALUE;
              const operatorLabel = log.operator_id
                ? (operatorNames.get(log.operator_id) ?? EMPTY_VALUE)
                : EMPTY_VALUE;

              return (
                <li
                  key={log.id}
                  className="px-4 py-3.5 xl:grid xl:grid-cols-[4.5rem_minmax(0,1.2fr)_minmax(0,1fr)_7rem_4rem] xl:items-center xl:gap-3 xl:px-5"
                >
                  <div className="flex items-center justify-between gap-2 xl:contents">
                    <span className="text-sm font-medium tabular-nums text-foreground xl:col-start-1 xl:row-start-1">
                      {formatLogDate(log.log_date, timeZone)}
                    </span>
                    <span
                      className={cn(
                        "inline-flex shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium xl:col-start-4 xl:row-start-1 xl:justify-self-start",
                        status.chip,
                      )}
                    >
                      {status.label}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between gap-3 xl:contents">
                    <div className="min-w-0 xl:col-start-2 xl:row-start-1">
                      <p className="truncate text-sm font-medium text-foreground">{machineLabel}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground xl:hidden">
                        {operatorLabel}
                      </p>
                    </div>
                    <span className="hidden min-w-0 truncate text-sm text-muted-foreground xl:col-start-3 xl:row-start-1 xl:block">
                      {operatorLabel}
                    </span>
                    <span className="shrink-0 font-display text-xl font-semibold leading-none tabular-nums text-foreground xl:col-start-5 xl:row-start-1 xl:justify-self-end xl:text-lg">
                      {formatMeasurement(log.worked_hours, "h")}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <PanelEmpty
          icon={ClipboardList}
          title="Nenhum diário registrado"
          description="Os registros diários enviados pelos operadores aparecerão aqui."
        />
      )}
    </Panel>
  );
}
