import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Building2, RefreshCw, Truck } from "lucide-react";

import { CompanySwitcher } from "@/components/company-switcher";
import { Panel, PanelEmpty } from "@/components/dashboard/panel";
import { MachineCard } from "@/components/machines/machine-card";
import { MachinePanel } from "@/components/machines/machine-panel";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  EMPTY_VALUE,
  formatCount,
  formatLongDate,
  formatTime,
  machineStatusFor,
  MACHINE_STATUS_META,
} from "@/lib/dashboard";
import { buildMachineViews, fetchMachinesData, type MachineView } from "@/lib/machines";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/maquinas")({
  head: () => ({
    meta: [
      { title: "Máquinas — AxonCheck" },
      {
        name: "description",
        content:
          "Máquinas, operador de hoje, horímetro, diesel, manutenção preventiva e histórico operacional.",
      },
      { property: "og:title", content: "Máquinas — AxonCheck" },
      {
        property: "og:description",
        content: "Cards clicáveis com painel completo de cada máquina do AxonCheck.",
      },
    ],
  }),
  component: MachinesPage,
});

function MachinesSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-lg border border-border bg-card p-5 shadow-sm"
        >
          <div className="h-8 w-36 rounded-sm bg-muted" />
          <div className="mt-2 h-4 w-48 rounded-sm bg-muted/70" />
          <div className="mt-6 grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((metric) => (
              <div key={metric} className="space-y-2">
                <div className="h-3 w-20 rounded-sm bg-muted/70" />
                <div className="h-5 w-24 rounded-sm bg-muted" />
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2 border-t border-border/70 pt-4">
            <div className="h-4 w-40 rounded-sm bg-muted/70" />
            <div className="h-2 w-full rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorPanel({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <Panel className="border-destructive/25">
      <div className="flex flex-col items-center px-6 py-10 text-center" role="alert">
        <span className="flex size-11 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    </Panel>
  );
}

function FleetSummary({ views }: { views: MachineView[] }) {
  const counts = useMemo(() => {
    const byStatus = new Map<string, number>();
    let inactive = 0;
    for (const view of views) {
      const key = view.machine.status ?? "";
      byStatus.set(key, (byStatus.get(key) ?? 0) + 1);
      if (!view.machine.is_active) inactive += 1;
    }
    return { byStatus, inactive };
  }, [views]);

  const items = [
    ...Object.entries(MACHINE_STATUS_META).map(([key, meta]) => ({
      key,
      label: meta.label,
      dot: meta.dot,
      count: counts.byStatus.get(key) ?? 0,
    })),
    ...[...counts.byStatus.entries()]
      .filter(([key]) => !MACHINE_STATUS_META[key])
      .map(([key, count]) => ({
        key,
        label: machineStatusFor(key).label,
        dot: machineStatusFor(key).dot,
        count,
      })),
  ];

  return (
    <div className="dashboard-reveal flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm sm:px-5">
      <span className="text-sm font-medium text-foreground">
        {formatCount(views.length)} {views.length === 1 ? "máquina" : "máquinas"}
      </span>
      {items.map((item) => (
        <span
          key={item.key || "sem-status"}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <span className={cn("size-2 rounded-full", item.dot)} aria-hidden="true" />
          {item.label}
          <span className="font-display text-base font-semibold tabular-nums text-foreground">
            {formatCount(item.count)}
          </span>
        </span>
      ))}
      {counts.inactive > 0 && (
        <span className="text-xs text-muted-foreground">
          {formatCount(counts.inactive)} inativa{counts.inactive === 1 ? "" : "s"}
        </span>
      )}
    </div>
  );
}

function MachinesPage() {
  const { selectedCompanyId, selectedCompany, companiesLoading, companiesError, reloadCompanies } =
    useWorkspace();
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["machines", selectedCompanyId],
    queryFn: () => fetchMachinesData(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const views = useMemo(() => (query.data ? buildMachineViews(query.data) : []), [query.data]);
  const selectedView = useMemo(
    () => views.find((view) => view.machine.id === selectedMachineId) ?? null,
    [views, selectedMachineId],
  );

  const companyIsInactive =
    selectedCompany !== null &&
    (!selectedCompany.is_active ||
      (selectedCompany.status !== null && selectedCompany.status !== "active"));
  const waitingForWorkspace = companiesLoading && !selectedCompanyId && !companiesError;
  const waitingForMachines = Boolean(selectedCompanyId) && query.isLoading;
  const isInitialLoading = waitingForWorkspace || waitingForMachines;
  const lastUpdated = query.data
    ? `Atualizado às ${formatTime(query.data.fetchedAt)}`
    : EMPTY_VALUE;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Máquinas
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>{formatLongDate()}</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>
              {waitingForMachines ? "Buscando máquinas..." : query.data ? lastUpdated : EMPTY_VALUE}
            </span>
            {companyIsInactive && (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Empresa inativa
              </span>
            )}
          </p>
        </div>

        <div className="flex w-full items-end gap-2 sm:w-auto">
          <CompanySwitcher className="min-w-0 flex-1 sm:flex-none" />
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={!selectedCompanyId || query.isFetching}
            aria-label="Atualizar dados das máquinas"
            className="h-10 w-10 shrink-0 border-border bg-card px-0 sm:w-auto sm:px-3.5"
          >
            <RefreshCw
              className={cn(
                "size-4",
                query.isFetching && "animate-spin motion-reduce:animate-none",
              )}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Atualizar</span>
          </Button>
        </div>
      </header>

      {companiesError ? (
        <ErrorPanel
          title="Não foi possível carregar as empresas"
          message={companiesError}
          onRetry={reloadCompanies}
        />
      ) : isInitialLoading ? (
        <>
          <span role="status" className="sr-only">
            Carregando máquinas...
          </span>
          <MachinesSkeleton />
        </>
      ) : !selectedCompanyId ? (
        <Panel>
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-border bg-background/40 text-muted-foreground">
              <Building2 className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-semibold text-foreground">
              Nenhuma empresa disponível
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Seu usuário não tem acesso a uma empresa ativa. Fale com o administrador para liberar
              o acesso.
            </p>
          </div>
        </Panel>
      ) : query.isError ? (
        <ErrorPanel
          title="Não foi possível carregar as máquinas"
          message="Os dados desta empresa não puderam ser lidos agora. Verifique a conexão e tente novamente."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <div key={selectedCompanyId} className="space-y-5">
          <FleetSummary views={views} />

          {views.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {views.map((view, index) => (
                <MachineCard
                  key={view.machine.id}
                  view={view}
                  onSelect={(selected) => setSelectedMachineId(selected.machine.id)}
                  style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                />
              ))}
            </div>
          ) : (
            <Panel>
              <PanelEmpty
                icon={Truck}
                title="Nenhuma máquina cadastrada"
                description="As máquinas desta empresa aparecerão aqui com operador, horímetro, diesel e manutenção."
              />
            </Panel>
          )}
        </div>
      ) : null}

      <MachinePanel
        view={selectedView}
        open={Boolean(selectedView)}
        onOpenChange={(open) => {
          if (!open) setSelectedMachineId(null);
        }}
      />
    </div>
  );
}
