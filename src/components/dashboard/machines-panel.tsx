import { Truck } from "lucide-react";

import {
  EMPTY_VALUE,
  formatCount,
  formatMeasurement,
  formatRelativeTime,
  machineStatusFor,
  toFiniteNumber,
  type DashboardMachine,
} from "@/lib/dashboard";
import { useCompanyTimezone } from "@/contexts/WorkspaceContext";
import { cn } from "@/lib/utils";

import { CountPill, Panel, PanelEmpty, PanelHeader } from "./panel";

export function MachinesPanel({
  machines,
  totalMachines,
}: {
  machines: DashboardMachine[];
  totalMachines: number | null | undefined;
}) {
  const timeZone = useCompanyTimezone();
  const count = toFiniteNumber(totalMachines);

  return (
    <Panel aria-label="Máquinas e horímetros">
      <PanelHeader
        title="Máquinas e horímetros"
        description="Status atual e última leitura registrada"
        aside={<CountPill>{formatCount(count)}</CountPill>}
      />

      {machines.length > 0 ? (
        <ul className="flex flex-1 flex-col justify-center divide-y divide-border/60">
          {machines.map((machine) => {
            const status = machineStatusFor(machine.status);
            const identifier = machine.identifier?.trim();
            const modelLine = [machine.brand, machine.model]
              .map((part) => part?.trim())
              .filter(Boolean)
              .join(" ");

            return (
              <li
                key={machine.id}
                className="relative flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
              >
                <span
                  className={cn("absolute inset-y-3 left-0 w-0.5 rounded-r-full", status.bar)}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <p className="text-sm font-semibold text-foreground">
                      {identifier ? `Máquina ${identifier}` : "Máquina sem identificação"}
                    </p>
                    {modelLine && (
                      <span className="truncate text-xs text-muted-foreground">{modelLine}</span>
                    )}
                  </div>
                  <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                    <div className="flex items-center gap-1.5">
                      <dt className="text-muted-foreground">Horímetro</dt>
                      <dd className="font-medium tabular-nums text-foreground">
                        {formatMeasurement(machine.last_horimeter, "h")}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <dt className="text-muted-foreground">Último checklist</dt>
                      <dd className="font-medium text-foreground">
                        {machine.last_checklist_at
                          ? formatRelativeTime(machine.last_checklist_at, timeZone)
                          : EMPTY_VALUE}
                      </dd>
                    </div>
                  </dl>
                </div>
                <span
                  className={cn(
                    "mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
                    status.chip,
                  )}
                >
                  {status.label}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <PanelEmpty
          icon={Truck}
          title="Nenhuma máquina cadastrada"
          description="As máquinas desta empresa aparecerão aqui com status e horímetro."
        />
      )}
    </Panel>
  );
}
