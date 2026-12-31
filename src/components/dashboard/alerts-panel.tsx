import { BellOff } from "lucide-react";

import {
  ALERT_SEVERITY_META,
  ALERT_TYPE_LABELS,
  EMPTY_VALUE,
  formatCount,
  formatRelativeTime,
  metaFor,
  toFiniteNumber,
  type DashboardAlert,
} from "@/lib/dashboard";
import { useCompanyTimezone } from "@/contexts/WorkspaceContext";
import { cn } from "@/lib/utils";

import { CountPill, Panel, PanelEmpty, PanelHeader } from "./panel";

function dotTone(severity: string | null | undefined) {
  if (severity === "critical" || severity === "high") return "bg-destructive";
  if (severity === "medium") return "bg-primary";
  if (severity === "low") return "bg-info";
  return "bg-steel";
}

export function AlertsPanel({
  alerts,
  totalOpen,
  machineNames,
}: {
  alerts: DashboardAlert[];
  totalOpen: number | null | undefined;
  machineNames: Map<string, string>;
}) {
  const timeZone = useCompanyTimezone();
  const openCount = toFiniteNumber(totalOpen);
  const visible = alerts.slice(0, 5);
  const hasAlerts = visible.length > 0;
  const countForTone = openCount ?? alerts.length;

  return (
    <Panel aria-label="Alertas abertos">
      <PanelHeader
        title="Atenção agora"
        description="Alertas abertos ou reconhecidos que pedem ação"
        aside={
          <CountPill tone={countForTone > 0 ? "alert" : "neutral"}>
            {formatCount(openCount)}
          </CountPill>
        }
      />

      {hasAlerts ? (
        <>
          <ul className="flex flex-1 flex-col justify-center divide-y divide-border/60">
            {visible.map((alert) => {
              const severity = metaFor(ALERT_SEVERITY_META, alert.severity);
              const typeLabel =
                ALERT_TYPE_LABELS[alert.alert_type] ?? alert.alert_type ?? EMPTY_VALUE;
              const machineLabel = alert.machine_id
                ? (machineNames.get(alert.machine_id) ?? EMPTY_VALUE)
                : EMPTY_VALUE;
              const title = alert.title?.trim() || "Alerta sem título";
              const description = alert.description?.trim();

              return (
                <li key={alert.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                  <span
                    className={cn("mt-1.5 size-2 shrink-0 rounded-full", dotTone(alert.severity))}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug text-foreground">{title}</p>
                    {description && (
                      <p className="mt-0.5 line-clamp-1 text-xs leading-relaxed text-muted-foreground">
                        {description}
                      </p>
                    )}
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      <span>{machineLabel}</span>
                      <span
                        className="size-0.5 rounded-full bg-muted-foreground/50"
                        aria-hidden="true"
                      />
                      <span>{typeLabel}</span>
                      <span
                        className="size-0.5 rounded-full bg-muted-foreground/50"
                        aria-hidden="true"
                      />
                      <span>{formatRelativeTime(alert.created_at, timeZone)}</span>
                    </p>
                  </div>
                  <span
                    className={cn(
                      "mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
                      severity.chip,
                    )}
                  >
                    {severity.label}
                  </span>
                </li>
              );
            })}
          </ul>
          {openCount !== null && openCount > visible.length && (
            <p className="border-t border-border/60 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
              Mostrando {visible.length} de {formatCount(openCount)} alertas abertos.
            </p>
          )}
        </>
      ) : (
        <PanelEmpty
          icon={BellOff}
          title="Nenhum alerta aberto"
          description="A operação está sem pendências de alerta no momento."
        />
      )}
    </Panel>
  );
}
