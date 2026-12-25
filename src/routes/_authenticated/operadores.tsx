import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Building2, RefreshCw, Users } from "lucide-react";

import { CompanySwitcher } from "@/components/company-switcher";
import { Panel, PanelEmpty } from "@/components/dashboard/panel";
import { OperatorCard } from "@/components/operators/operator-card";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { EMPTY_VALUE, formatCount, formatLongDate, formatTime } from "@/lib/dashboard";
import { buildOperatorViews, fetchOperatorsData, type OperatorView } from "@/lib/operators";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/operadores")({
  head: () => ({
    meta: [
      { title: "Operadores — AxonCheck" },
      {
        name: "description",
        content:
          "Operadores da empresa selecionada, com telefone mascarado, máquinas atribuídas e atividade recente.",
      },
      { property: "og:title", content: "Operadores — AxonCheck" },
      {
        property: "og:description",
        content: "Cards de operadores do AxonCheck com dados operacionais atualizados.",
      },
    ],
  }),
  component: OperatorsPage,
});

function OperatorsSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-lg border border-border bg-card p-5 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="size-11 shrink-0 rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-5 w-32 rounded-sm bg-muted" />
              <div className="h-3 w-24 rounded-sm bg-muted/70" />
            </div>
            <div className="h-6 w-16 rounded-full bg-muted" />
          </div>
          <div className="mt-4 h-12 rounded-md bg-muted/60" />
          <div className="mt-5 grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((metric) => (
              <div key={metric} className="space-y-2">
                <div className="h-3 w-20 rounded-sm bg-muted/70" />
                <div className="h-5 w-24 rounded-sm bg-muted" />
              </div>
            ))}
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

function OperatorsSummary({ views }: { views: OperatorView[] }) {
  const active = views.filter((view) => view.operator.is_active).length;
  const inactive = views.length - active;
  const withTodayActivity = views.filter((view) => view.todayLogsCount > 0).length;

  const items = [
    { label: "Ativos", count: active, dot: "bg-success" },
    { label: "Inativos", count: inactive, dot: "bg-steel" },
    { label: "Com atividade hoje", count: withTodayActivity, dot: "bg-info" },
  ];

  return (
    <div className="dashboard-reveal flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm sm:px-5">
      <span className="text-sm font-medium text-foreground">
        {formatCount(views.length)} {views.length === 1 ? "operador" : "operadores"}
      </span>
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <span className={cn("size-2 rounded-full", item.dot)} aria-hidden="true" />
          {item.label}
          <span className="font-display text-base font-semibold tabular-nums text-foreground">
            {formatCount(item.count)}
          </span>
        </span>
      ))}
    </div>
  );
}

function OperatorsPage() {
  const { selectedCompanyId, selectedCompany, companiesLoading, companiesError, reloadCompanies } =
    useWorkspace();

  const query = useQuery({
    queryKey: ["operators", selectedCompanyId],
    queryFn: () => fetchOperatorsData(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const views = useMemo(() => (query.data ? buildOperatorViews(query.data) : []), [query.data]);

  const companyIsInactive =
    selectedCompany !== null &&
    (!selectedCompany.is_active ||
      (selectedCompany.status !== null && selectedCompany.status !== "active"));
  const waitingForWorkspace = companiesLoading && !selectedCompanyId && !companiesError;
  const waitingForOperators = Boolean(selectedCompanyId) && query.isLoading;
  const isInitialLoading = waitingForWorkspace || waitingForOperators;
  const lastUpdated = query.data
    ? `Atualizado às ${formatTime(query.data.fetchedAt)}`
    : EMPTY_VALUE;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Operadores
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>{formatLongDate()}</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>
              {waitingForOperators
                ? "Buscando operadores..."
                : query.data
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

        <div className="flex w-full min-w-0 items-end gap-2 sm:w-auto">
          <CompanySwitcher className="min-w-0 flex-1 sm:flex-none" />
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={!selectedCompanyId || query.isFetching}
            aria-label="Atualizar dados dos operadores"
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
            Carregando operadores...
          </span>
          <OperatorsSkeleton />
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
          title="Não foi possível carregar os operadores"
          message="Os dados desta empresa não puderam ser lidos agora. Verifique a conexão e tente novamente."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <div key={selectedCompanyId} className="min-w-0 space-y-5">
          <OperatorsSummary views={views} />

          {views.length > 0 ? (
            <div className="grid min-w-0 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {views.map((view, index) => (
                <OperatorCard
                  key={view.operator.id}
                  view={view}
                  style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                />
              ))}
            </div>
          ) : (
            <Panel>
              <PanelEmpty
                icon={Users}
                title="Nenhum operador cadastrado"
                description="Os operadores desta empresa aparecerão aqui com telefone protegido e atividade recente."
              />
            </Panel>
          )}
        </div>
      ) : null}
    </div>
  );
}
