import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Navigate,
  Outlet,
  createFileRoute,
  Link,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { AlertTriangle, Building2, Plus, RefreshCw, Search, X } from "lucide-react";

import { Panel, PanelEmpty } from "@/components/dashboard/panel";
import { CompanyCard } from "@/components/empresas/company-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCompanyTimezone, useWorkspace } from "@/contexts/WorkspaceContext";
import {
  fetchCompaniesOverview,
  filterCompaniesByName,
  isCompanyInactive,
  type CompaniesOverviewData,
} from "@/lib/companies";
import { EMPTY_VALUE, formatCount, formatLongDate, formatTime } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/empresas")({
  head: () => ({
    meta: [
      { title: "Empresas — Visão Global — AxonCheck" },
      {
        name: "description",
        content:
          "Visão global das empresas: busca por nome, CNPJ protegido e contadores reais de máquinas, operadores, checklists de hoje e alertas abertos.",
      },
      { property: "og:title", content: "Empresas — Visão Global — AxonCheck" },
      {
        property: "og:description",
        content: "Carteira de empresas com indicadores operacionais atualizados.",
      },
    ],
  }),
  component: CompaniesLayout,
});

function CompaniesSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2" aria-hidden="true">
      {[0, 1, 2, 3].map((item) => (
        <div
          key={item}
          className={cn(
            "animate-pulse rounded-lg border border-border bg-card p-5 shadow-sm",
            item > 1 && "hidden lg:block",
          )}
        >
          <div className="flex items-center gap-3">
            <div className="size-11 shrink-0 rounded-md bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-5 w-36 rounded-sm bg-muted" />
              <div className="h-3 w-24 rounded-sm bg-muted/70" />
            </div>
            <div className="h-6 w-16 rounded-full bg-muted" />
          </div>
          <div className="mt-4 h-[68px] rounded-md bg-muted/60" />
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border/60 pt-4">
            {[0, 1, 2, 3].map((metric) => (
              <div key={metric} className="space-y-2">
                <div className="h-3 w-20 rounded-sm bg-muted/70" />
                <div className="h-7 w-12 rounded-sm bg-muted" />
                <div className="h-3 w-24 rounded-sm bg-muted/70" />
              </div>
            ))}
          </div>
          <div className="mt-5 h-8 w-44 rounded-md bg-muted/60" />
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

function CompaniesToolbar({
  data,
  filteredCount,
  searchActive,
  search,
  onSearchChange,
}: {
  data: CompaniesOverviewData;
  filteredCount: number;
  searchActive: boolean;
  search: string;
  onSearchChange: (value: string) => void;
}) {
  const total = data.companies.length;
  const activeCount = data.companies.filter((item) => !isCompanyInactive(item.company)).length;
  const inactiveCount = total - activeCount;

  return (
    <section
      aria-label="Resumo e busca de empresas"
      className="dashboard-reveal flex flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-sm sm:px-5 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span className="text-sm font-medium text-foreground">
          {formatCount(total)} {total === 1 ? "empresa" : "empresas"}
        </span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-2 rounded-full bg-success" aria-hidden="true" />
          Ativas
          <span className="font-display text-base font-semibold tabular-nums text-foreground">
            {formatCount(activeCount)}
          </span>
        </span>
        {inactiveCount > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="size-2 rounded-full bg-steel" aria-hidden="true" />
            Inativas
            <span className="font-display text-base font-semibold tabular-nums text-foreground">
              {formatCount(inactiveCount)}
            </span>
          </span>
        )}
        {searchActive && (
          <span className="text-xs text-muted-foreground" role="status">
            Exibindo{" "}
            <span className="font-medium text-foreground">{formatCount(filteredCount)}</span> de{" "}
            {formatCount(total)}
          </span>
        )}
      </div>

      <div className="relative w-full lg:w-80">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="company-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscar empresa por nome..."
          aria-label="Buscar empresa por nome"
          autoComplete="off"
          spellCheck={false}
          className="h-10 bg-background pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {search !== "" && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Limpar busca"
            className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

function CompaniesLayout() {
  const isCompaniesList = useRouterState({
    select: (state) => state.matches[state.matches.length - 1]?.routeId === Route.id,
  });
  const { isSuperAdmin } = useWorkspace();

  if (!isCompaniesList) {
    return <Outlet />;
  }

  if (!isSuperAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <CompaniesPage />;
}

function CompaniesPage() {
  const timeZone = useCompanyTimezone();
  const { profile, setSelectedCompanyId } = useWorkspace();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: ["companies-overview", profile.id],
    queryFn: () => fetchCompaniesOverview(),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const companies = useMemo(() => query.data?.companies ?? [], [query.data]);
  const filtered = useMemo(() => filterCompaniesByName(companies, search), [companies, search]);
  const searchActive = search.trim() !== "";

  const lastUpdated = query.data
    ? `Atualizado às ${formatTime(query.data.fetchedAt, timeZone)}`
    : EMPTY_VALUE;

  function handleSelect(companyId: string) {
    setSelectedCompanyId(companyId);
    void navigate({ to: "/dashboard", search: { empresa: companyId } });
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <Building2 className="size-3.5" aria-hidden="true" />
            Empresas
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Visão Global
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>{formatLongDate(timeZone)}</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>
              {query.isLoading ? "Buscando empresas..." : query.data ? lastUpdated : EMPTY_VALUE}
            </span>
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button asChild className="h-10 flex-1 sm:flex-none">
            <Link to="/empresas/nova">
              <Plus className="size-4" />
              Nova Empresa
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            aria-label="Atualizar dados das empresas"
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

      {query.isError ? (
        <ErrorPanel
          title="Não foi possível carregar as empresas"
          message="Os dados das empresas não puderam ser lidos agora. Verifique a conexão e tente novamente."
          onRetry={() => void query.refetch()}
        />
      ) : query.isLoading ? (
        <>
          <span role="status" className="sr-only">
            Carregando empresas...
          </span>
          <CompaniesSkeleton />
        </>
      ) : query.data && companies.length === 0 ? (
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
      ) : query.data ? (
        <div className="min-w-0 space-y-5">
          <CompaniesToolbar
            data={query.data}
            filteredCount={filtered.length}
            searchActive={searchActive}
            search={search}
            onSearchChange={setSearch}
          />

          {filtered.length > 0 ? (
            <div className="grid min-w-0 gap-5 lg:grid-cols-2">
              {filtered.map((item, index) => (
                <CompanyCard
                  key={item.company.id}
                  view={item}
                  onSelect={handleSelect}
                  style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                />
              ))}
            </div>
          ) : (
            <Panel>
              <PanelEmpty
                icon={Search}
                title="Nenhuma empresa encontrada"
                description={`Nenhum resultado para "${search.trim()}". Verifique o nome ou limpe a busca.`}
              />
              <div className="flex justify-center px-6 pb-8">
                <Button type="button" variant="outline" size="sm" onClick={() => setSearch("")}>
                  Limpar busca
                </Button>
              </div>
            </Panel>
          )}
        </div>
      ) : null}
    </div>
  );
}
