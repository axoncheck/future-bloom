import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Bell, Building2, RefreshCw } from "lucide-react";

import { AlertCard } from "@/components/alertas/alert-card";
import { AlertFilters } from "@/components/alertas/alert-filters";
import { CompanySwitcher } from "@/components/company-switcher";
import { Panel, PanelEmpty } from "@/components/dashboard/panel";
import { Button } from "@/components/ui/button";
import { useCompanyTimezone, useWorkspace } from "@/contexts/WorkspaceContext";
import { EMPTY_VALUE, formatCount } from "@/lib/dashboard";
import {
  buildAlertSeverityOptions,
  buildAlertStatusOptions,
  buildAlertViews,
  fetchAlertsData,
  filterAlertViews,
  formatAlertReferenceDate,
  formatAlertTime,
  summarizeAlerts,
  type AlertSeverityFilter,
  type AlertStatusFilter,
  type AlertsData,
  type AlertsSummary,
} from "@/lib/alertas";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/alertas")({
  head: () => ({
    meta: [
      { title: "Alertas — AxonCheck" },
      {
        name: "description",
        content: "Alertas da empresa selecionada, com máquina, tipo, severidade, status e data.",
      },
      { property: "og:title", content: "Alertas — AxonCheck" },
      {
        property: "og:description",
        content: "Alertas do AxonCheck com filtros por status e severidade.",
      },
    ],
  }),
  component: AlertasPage,
});

function AlertasSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="animate-pulse rounded-lg border border-border bg-card px-5 py-3.5 shadow-sm">
        <div className="h-5 w-64 rounded-sm bg-muted" />
      </div>
      <div className="animate-pulse rounded-lg border border-border bg-card px-5 py-4 shadow-sm">
        <div className="h-10 w-full max-w-md rounded-md bg-muted/70" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="animate-pulse rounded-lg border border-border bg-card p-5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="h-3 w-12 rounded-sm bg-muted/70" />
                <div className="h-7 w-20 rounded-sm bg-muted" />
              </div>
              <div className="h-6 w-24 rounded-full bg-muted" />
            </div>
            <div className="mt-4 space-y-2 border-t border-border/70 pt-4">
              <div className="h-5 w-56 rounded-sm bg-muted" />
              <div className="h-4 w-full rounded-sm bg-muted/70" />
              <div className="h-4 w-3/4 rounded-sm bg-muted/70" />
            </div>
            <div className="mt-4 h-14 rounded-md bg-muted/40" />
            <div className="mt-3 grid grid-cols-2 gap-3">
              {[0, 1].map((metric) => (
                <div key={metric} className="space-y-2 rounded-md bg-muted/40 px-3 py-2.5">
                  <div className="h-3 w-16 rounded-sm bg-muted/70" />
                  <div className="h-4 w-20 rounded-sm bg-muted" />
                </div>
              ))}
            </div>
          </div>
        ))}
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

function AlertsSummaryStrip({ summary }: { summary: AlertsSummary }) {
  return (
    <div
      role="group"
      aria-label="Resumo de alertas"
      className="dashboard-reveal flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm sm:px-5"
    >
      <span className="text-sm font-medium text-foreground">
        {formatCount(summary.total)} {summary.total === 1 ? "alerta" : "alertas"}
      </span>
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="size-2 rounded-full bg-info" aria-hidden="true" />
        Abertos
        <span className="font-display text-base font-semibold tabular-nums text-foreground">
          {formatCount(summary.open)}
        </span>
      </span>
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="size-2 rounded-full bg-success" aria-hidden="true" />
        Resolvidos
        <span className="font-display text-base font-semibold tabular-nums text-foreground">
          {formatCount(summary.resolved)}
        </span>
      </span>
    </div>
  );
}

function AlertsBoard({ data }: { data: AlertsData }) {
  const timeZone = useCompanyTimezone();
  const [statusFilter, setStatusFilter] = useState<AlertStatusFilter>("all");
  const [severityFilter, setSeverityFilter] = useState<AlertSeverityFilter>("all");

  const views = useMemo(() => buildAlertViews(data, timeZone), [data, timeZone]);
  const statusOptions = useMemo(() => buildAlertStatusOptions(views), [views]);
  const severityOptions = useMemo(() => buildAlertSeverityOptions(views), [views]);
  const summary = useMemo(() => summarizeAlerts(views), [views]);
  const activeStatus = statusOptions.some((option) => option.value === statusFilter)
    ? statusFilter
    : "all";
  const activeSeverity = severityOptions.some((option) => option.value === severityFilter)
    ? severityFilter
    : "all";
  const visibleViews = useMemo(
    () => filterAlertViews(views, activeStatus, activeSeverity),
    [views, activeStatus, activeSeverity],
  );

  if (views.length === 0) {
    return (
      <Panel>
        <PanelEmpty
          icon={Bell}
          title="Nenhum alerta registrado"
          description="Os alertas desta empresa aparecerão aqui com máquina, tipo, severidade, status e data."
        />
      </Panel>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      <AlertsSummaryStrip summary={summary} />

      <AlertFilters
        status={activeStatus}
        onStatusChange={setStatusFilter}
        statusOptions={statusOptions}
        severity={activeSeverity}
        onSeverityChange={setSeverityFilter}
        severityOptions={severityOptions}
        visibleCount={visibleViews.length}
        totalCount={views.length}
      />

      {visibleViews.length > 0 ? (
        <div className="grid min-w-0 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visibleViews.map((view, index) => (
            <AlertCard
              key={view.id}
              view={view}
              style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
            />
          ))}
        </div>
      ) : (
        <Panel>
          <PanelEmpty
            icon={Bell}
            title="Nenhum alerta encontrado"
            description="Ajuste os filtros de status ou severidade para ver outros registros."
          />
        </Panel>
      )}
    </div>
  );
}

function AlertasPage() {
  const timeZone = useCompanyTimezone();
  const { selectedCompanyId, selectedCompany, companiesLoading, companiesError, reloadCompanies } =
    useWorkspace();

  const query = useQuery({
    queryKey: ["alertas", selectedCompanyId],
    queryFn: () => fetchAlertsData(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const companyIsInactive =
    selectedCompany !== null &&
    (!selectedCompany.is_active ||
      (selectedCompany.status !== null && selectedCompany.status !== "active"));
  const waitingForWorkspace = companiesLoading && !selectedCompanyId && !companiesError;
  const waitingForAlerts = Boolean(selectedCompanyId) && query.isLoading;
  const isInitialLoading = waitingForWorkspace || waitingForAlerts;
  const lastUpdated = query.data
    ? `Atualizado às ${formatAlertTime(query.data.fetchedAt, timeZone)}`
    : EMPTY_VALUE;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Alertas
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>{formatAlertReferenceDate(timeZone)}</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>
              {waitingForAlerts ? "Buscando alertas..." : query.data ? lastUpdated : EMPTY_VALUE}
            </span>
            {companyIsInactive && (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Empresa inativa
              </span>
            )}
          </p>
        </div>

        <div className="flex w-full min-w-0 items-end gap-2 sm:w-auto">
          <CompanySwitcher className="min-w-0 flex-1 sm:flex-none" />
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={!selectedCompanyId || query.isFetching}
            aria-label="Atualizar dados dos alertas"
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
            Carregando alertas...
          </span>
          <AlertasSkeleton />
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
          title="Não foi possível carregar os alertas"
          message="Os dados desta empresa não puderam ser lidos agora. Verifique a conexão e tente novamente."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <AlertsBoard key={selectedCompanyId} data={query.data} />
      ) : null}
    </div>
  );
}
