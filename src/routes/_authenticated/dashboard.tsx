import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, Building2, RefreshCw } from "lucide-react";

import { CompanySwitcher } from "@/components/company-switcher";
import { AlertsPanel } from "@/components/dashboard/alerts-panel";
import { ChecklistTodayDialog } from "@/components/dashboard/checklist-today-dialog";
import { MachinesPanel } from "@/components/dashboard/machines-panel";
import { MaintenancePanel } from "@/components/dashboard/maintenance-panel";
import { Panel } from "@/components/dashboard/panel";
import { RecentLogs } from "@/components/dashboard/recent-logs";
import { StatusBand } from "@/components/dashboard/status-band";
import { SuperAdminDashboard } from "@/components/dashboard/super-admin-dashboard";
import { Button } from "@/components/ui/button";
import { useCompanyTimezone, useWorkspace } from "@/contexts/WorkspaceContext";
import {
  buildMachineLabelMap,
  buildOperatorNameMap,
  EMPTY_VALUE,
  fetchDashboardData,
  formatLongDate,
  formatTime,
} from "@/lib/dashboard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Painel da operação — AxonCheck" },
      {
        name: "description",
        content:
          "Resumo operacional diário: conformidade, frota, alertas, checklists, diários e ordens de serviço.",
      },
      { property: "og:title", content: "Painel da operação — AxonCheck" },
      {
        property: "og:description",
        content: "Indicadores em tempo real da operação de máquinas e operadores.",
      },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { empresa?: string } => ({
    empresa:
      typeof search.empresa === "string" && search.empresa.trim()
        ? search.empresa.trim()
        : undefined,
  }),
  component: DashboardPage,
});

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border/60 shadow-sm lg:grid-cols-12">
        <div className="animate-pulse bg-card p-5 sm:p-6 lg:col-span-5">
          <div className="h-4 w-44 rounded-sm bg-muted" />
          <div className="mt-2 h-3 w-56 rounded-sm bg-muted/70" />
          <div className="mt-6 flex items-center gap-5">
            <div className="size-[152px] shrink-0 rounded-full border-[10px] border-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-32 rounded-sm bg-muted" />
              <div className="h-3 w-full rounded-sm bg-muted/70" />
              <div className="h-3 w-4/5 rounded-sm bg-muted/70" />
            </div>
          </div>
          <div className="mt-6 grid grid-cols-4 gap-4 border-t border-border/70 pt-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="space-y-2">
                <div className="h-3 w-14 rounded-sm bg-muted/70" />
                <div className="h-5 w-8 rounded-sm bg-muted" />
              </div>
            ))}
          </div>
        </div>
        <div className="animate-pulse bg-card p-5 sm:p-6 lg:col-span-7">
          <div className="h-4 w-32 rounded-sm bg-muted" />
          <div className="mt-4 h-3 w-full rounded-sm bg-muted" />
          <div className="mt-5 grid grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="flex items-center justify-between gap-2">
                <div className="h-3 w-16 rounded-sm bg-muted/70" />
                <div className="h-5 w-6 rounded-sm bg-muted" />
              </div>
            ))}
          </div>
          <div className="mt-12 grid grid-cols-4 gap-px border-t border-border/70 pt-5">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="space-y-2">
                <div className="h-3 w-20 rounded-sm bg-muted/70" />
                <div className="h-7 w-10 rounded-sm bg-muted" />
                <div className="h-3 w-24 rounded-sm bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="animate-pulse rounded-lg border border-border bg-card p-5 lg:col-span-7">
          <div className="h-4 w-36 rounded-sm bg-muted" />
          <div className="mt-5 space-y-4">
            {[0, 1, 2].map((item) => (
              <div key={item} className="space-y-2 border-b border-border/60 pb-4 last:border-0">
                <div className="h-4 w-3/4 rounded-sm bg-muted" />
                <div className="h-3 w-1/2 rounded-sm bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
        <div className="animate-pulse rounded-lg border border-border bg-card p-5 lg:col-span-5">
          <div className="h-4 w-40 rounded-sm bg-muted" />
          <div className="mt-5 space-y-4">
            {[0, 1].map((item) => (
              <div key={item} className="space-y-2 border-b border-border/60 pb-4 last:border-0">
                <div className="h-4 w-2/3 rounded-sm bg-muted" />
                <div className="h-3 w-3/4 rounded-sm bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="animate-pulse rounded-lg border border-border bg-card p-5 lg:col-span-7">
          <div className="h-4 w-32 rounded-sm bg-muted" />
          <div className="mt-5 space-y-4">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="flex items-center justify-between gap-4">
                <div className="h-4 w-28 rounded-sm bg-muted/70" />
                <div className="h-4 w-40 rounded-sm bg-muted" />
                <div className="h-4 w-20 rounded-sm bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
        <div className="animate-pulse rounded-lg border border-border bg-card p-5 lg:col-span-5">
          <div className="h-4 w-36 rounded-sm bg-muted" />
          <div className="mt-5 space-y-4">
            {[0, 1].map((item) => (
              <div key={item} className="space-y-2 border-b border-border/60 pb-4 last:border-0">
                <div className="h-4 w-2/3 rounded-sm bg-muted" />
                <div className="h-3 w-1/2 rounded-sm bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
      </div>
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

function DashboardPage() {
  const timeZone = useCompanyTimezone();
  const search = Route.useSearch();
  const {
    isSuperAdmin,
    selectedCompanyId,
    selectedCompany,
    companies,
    setSelectedCompanyId,
    companiesLoading,
    companiesError,
    reloadCompanies,
  } = useWorkspace();
  const [checklistsOpen, setChecklistsOpen] = useState(false);

  const isGlobalSuperView = isSuperAdmin && !search.empresa;
  const requestedCompanyId = isSuperAdmin ? (search.empresa ?? null) : selectedCompanyId;
  const effectiveCompanyId = isSuperAdmin
    ? requestedCompanyId && companies.some((company) => company.id === requestedCompanyId)
      ? requestedCompanyId
      : null
    : selectedCompanyId;

  useEffect(() => {
    if (
      isSuperAdmin &&
      search.empresa &&
      companies.some((company) => company.id === search.empresa)
    ) {
      setSelectedCompanyId(search.empresa);
    }
  }, [isSuperAdmin, search.empresa, companies, setSelectedCompanyId]);

  const query = useQuery({
    queryKey: ["dashboard", effectiveCompanyId],
    queryFn: () => fetchDashboardData(effectiveCompanyId as string),
    enabled: Boolean(effectiveCompanyId) && !isGlobalSuperView,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  if (isGlobalSuperView) {
    return <SuperAdminDashboard />;
  }

  const data = query.data;
  const effectiveCompany =
    companies.find((company) => company.id === effectiveCompanyId) ?? selectedCompany;
  const companyIsInactive =
    effectiveCompany !== null &&
    (!effectiveCompany.is_active ||
      (effectiveCompany.status !== null && effectiveCompany.status !== "active"));

  const waitingForWorkspace = companiesLoading && !effectiveCompanyId && !companiesError;
  const waitingForDashboard = Boolean(effectiveCompanyId) && query.isLoading;
  const isInitialLoading = waitingForWorkspace || waitingForDashboard;

  const machineNames = data ? buildMachineLabelMap(data.machines) : new Map<string, string>();
  const operatorNames = data ? buildOperatorNameMap(data.operators) : new Map<string, string>();
  const lastUpdated = data ? `Atualizado às ${formatTime(data.fetchedAt, timeZone)}` : EMPTY_VALUE;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Painel da operação
          </h1>
          {effectiveCompany?.name && (
            <p className="mt-2 flex items-center gap-1.5 text-base font-semibold leading-tight text-foreground sm:text-lg">
              <Building2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="break-words">{effectiveCompany.name}</span>
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>{formatLongDate(timeZone)}</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>
              {waitingForDashboard
                ? "Buscando dados da operação..."
                : data
                  ? lastUpdated
                  : EMPTY_VALUE}
            </span>
            {companyIsInactive && (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Empresa inativa
              </span>
            )}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          {isSuperAdmin ? (
            <Button asChild variant="outline" className="h-10 border-border bg-card">
              <Link to="/dashboard" search={{}}>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Painel geral
              </Link>
            </Button>
          ) : (
            <CompanySwitcher className="min-w-0 flex-1 sm:flex-none" />
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={!effectiveCompanyId || query.isFetching}
            aria-label="Atualizar dados do painel"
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
            Carregando dados do painel...
          </span>
          <DashboardSkeleton />
        </>
      ) : !effectiveCompanyId ? (
        <Panel>
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-border bg-background/40 text-muted-foreground">
              <Building2 className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-semibold text-foreground">
              Nenhuma empresa disponível
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {isSuperAdmin
                ? "Selecione uma empresa no painel geral ou na visão global de empresas."
                : "Seu usuário não tem acesso a uma empresa ativa. Fale com o administrador para liberar o acesso."}
            </p>
            {isSuperAdmin && (
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link to="/dashboard" search={{}}>
                  Voltar ao painel geral
                </Link>
              </Button>
            )}
          </div>
        </Panel>
      ) : query.isError ? (
        <ErrorPanel
          title="Não foi possível carregar o painel"
          message="Os dados desta empresa não puderam ser lidos agora. Verifique a conexão e tente novamente."
          onRetry={() => void query.refetch()}
        />
      ) : data && effectiveCompanyId ? (
        <div key={effectiveCompanyId} className="space-y-5">
          <StatusBand
            stats={data.stats}
            logs={data.logs}
            onOpenChecklists={() => setChecklistsOpen(true)}
          />

          <div
            className="dashboard-reveal grid gap-5 lg:grid-cols-12"
            style={{ animationDelay: "70ms" }}
          >
            <div className="lg:col-span-7">
              <AlertsPanel
                alerts={data.alerts}
                totalOpen={data.stats.open_alerts}
                machineNames={machineNames}
              />
            </div>
            <div className="lg:col-span-5">
              <MachinesPanel machines={data.machines} totalMachines={data.stats.total_machines} />
            </div>
          </div>

          <div
            className="dashboard-reveal grid gap-5 lg:grid-cols-12"
            style={{ animationDelay: "130ms" }}
          >
            <div className="lg:col-span-7">
              <RecentLogs
                logs={data.logs}
                machineNames={machineNames}
                operatorNames={operatorNames}
              />
            </div>
            <div className="lg:col-span-5">
              <MaintenancePanel
                orders={data.orders}
                totalOpen={data.stats.open_maintenance_orders}
                machineNames={machineNames}
              />
            </div>
          </div>

          <ChecklistTodayDialog
            open={checklistsOpen}
            onOpenChange={setChecklistsOpen}
            logs={data.logs}
            logItems={data.logItems}
            machineNames={machineNames}
            operatorNames={operatorNames}
            timeZone={timeZone}
          />
        </div>
      ) : null}
    </div>
  );
}
