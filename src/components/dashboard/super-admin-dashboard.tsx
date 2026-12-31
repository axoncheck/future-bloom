import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Bell,
  Building2,
  ClipboardList,
  Clock,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import { Panel } from "@/components/dashboard/panel";
import { CompanyCard } from "@/components/empresas/company-card";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { BACKEND_URL } from "@/lib/api";
import {
  ALERT_SEVERITY_META,
  EMPTY_VALUE,
  formatCount,
  formatDateTimeInTimeZone,
  metaFor,
} from "@/lib/dashboard";
import { fetchSuperAdminData } from "@/lib/super-admin";
import { DEFAULT_COMPANY_TIMEZONE } from "@/lib/time";
import { cn } from "@/lib/utils";

function formatPlanPrice(priceCents: number | null | undefined): string {
  const cents = Number(priceCents ?? 0);
  if (!Number.isFinite(cents) || cents <= 0) return "Grátis";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4">
      <p className="flex items-start gap-1.5 text-[11px] font-medium leading-snug text-muted-foreground sm:text-xs">
        <Icon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 break-words">{label}</span>
      </p>
      <p className="mt-1.5 font-display text-2xl font-semibold leading-none tabular-nums text-foreground sm:mt-2 sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:mt-1.5 sm:text-xs">
        {hint}
      </p>
    </div>
  );
}

export function SuperAdminDashboard() {
  const navigate = useNavigate();
  const { setSelectedCompanyId } = useWorkspace();
  const query = useQuery({
    queryKey: ["super-admin-dashboard"],
    queryFn: fetchSuperAdminData,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const data = query.data;
  const companies = data?.overview.companies ?? [];
  const activeCompanies = companies.filter(
    (item) => item.company.is_active && item.company.status === "active",
  );
  const pendingCount = data?.pending.length ?? 0;
  const openAlerts = data?.openAlertCount ?? null;
  const activePlans = data?.plans.filter((plan) => plan.is_active) ?? [];
  const companyNameById = new Map(companies.map((item) => [item.company.id, item.company.name]));

  function enterCompany(companyId: string) {
    setSelectedCompanyId(companyId);
    void navigate({ to: "/dashboard", search: { empresa: companyId } });
  }

  const lastUpdated = data
    ? `Atualizado às ${formatDateTimeInTimeZone(data.fetchedAt, DEFAULT_COMPANY_TIMEZONE)}`
    : EMPTY_VALUE;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Super Admin
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Painel geral
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>Visão de todas as empresas, cadastros, planos e alertas gerais</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>{query.isLoading ? "Buscando dados..." : data ? lastUpdated : EMPTY_VALUE}</span>
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="h-10 border-border bg-card"
        >
          <RefreshCw
            className={cn("size-4", query.isFetching && "animate-spin motion-reduce:animate-none")}
            aria-hidden="true"
          />
          Atualizar
        </Button>
      </header>

      {query.isError ? (
        <Panel className="border-destructive/25">
          <div className="flex flex-col items-center px-6 py-10 text-center" role="alert">
            <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-foreground">
              Não foi possível carregar o painel geral
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Tente novamente em instantes.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => void query.refetch()}
            >
              Tentar novamente
            </Button>
          </div>
        </Panel>
      ) : query.isLoading || !data ? (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="animate-pulse rounded-lg border border-border bg-card p-3 shadow-sm sm:p-4"
            >
              <div className="h-3 w-20 rounded-sm bg-muted/70 sm:w-24" />
              <div className="mt-3 h-7 w-10 rounded-sm bg-muted sm:h-8 sm:w-12" />
              <div className="mt-2 h-2.5 w-20 rounded-sm bg-muted/70 sm:h-3 sm:w-28" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5">
            <SummaryCard
              icon={Building2}
              label="Empresas"
              value={formatCount(companies.length)}
              hint={`${formatCount(activeCompanies.length)} ativas`}
            />
            <SummaryCard
              icon={UserCheck}
              label="Cadastros pendentes"
              value={formatCount(pendingCount)}
              hint={pendingCount === 0 ? "Fila vazia" : "Aguardando aprovação"}
            />
            <SummaryCard
              icon={ClipboardList}
              label="Planos ativos"
              value={formatCount(activePlans.length)}
              hint="Catálogo de planos"
            />
            <SummaryCard
              icon={Bell}
              label="Alertas abertos"
              value={formatCount(openAlerts)}
              hint="Em todas as empresas"
            />
            <SummaryCard
              icon={Building2}
              label="Máquinas"
              value={formatCount(
                companies.reduce((sum, item) => sum + (item.counters.machines ?? 0), 0),
              )}
              hint="Frota total cadastrada"
            />
          </div>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
                <Building2 className="size-4 text-primary" aria-hidden="true" />
                Todas as empresas
              </h2>
              <Button asChild variant="outline" size="sm">
                <Link to="/empresas">Abrir visão global</Link>
              </Button>
            </div>
            {companies.length > 0 ? (
              <div className="grid min-w-0 gap-5 lg:grid-cols-2">
                {companies.map((item, index) => (
                  <CompanyCard
                    key={item.company.id}
                    view={item}
                    onSelect={enterCompany}
                    style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                  />
                ))}
              </div>
            ) : (
              <Panel>
                <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                  Nenhuma empresa cadastrada.
                </p>
              </Panel>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-12">
            <section className="rounded-lg border border-border bg-card p-5 shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <UserCheck className="size-4 text-primary" aria-hidden="true" />
                  Cadastros pendentes
                  <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 font-display text-xs font-semibold tabular-nums text-muted-foreground">
                    {formatCount(pendingCount)}
                  </span>
                </h2>
                <Button asChild variant="outline" size="sm">
                  <Link to="/cadastros-pendentes">Ver fila</Link>
                </Button>
              </div>
              {data.pending.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  Nenhum cadastro aguardando liberação.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-border/60">
                  {data.pending.slice(0, 5).map((request) => (
                    <li key={request.id} className="py-3 first:pt-0 last:pb-0">
                      <p className="text-sm font-medium text-foreground">{request.name}</p>
                      <p className="text-xs text-muted-foreground">{request.company_name}</p>
                      <p className="mt-1 break-all text-xs text-muted-foreground">
                        {request.email}
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="size-3" aria-hidden="true" />
                        {formatDateTimeInTimeZone(request.created_at, DEFAULT_COMPANY_TIMEZONE)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-border bg-card p-5 shadow-sm lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <ClipboardList className="size-4 text-primary" aria-hidden="true" />
                  Planos
                </h2>
                <Button asChild variant="outline" size="sm">
                  <a href={`${BACKEND_URL}/admin/planos`} target="_blank" rel="noreferrer">
                    Gerenciar planos
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </Button>
              </div>
              {data.plans.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">Nenhum plano cadastrado.</p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {data.plans.map((plan) => {
                    const planCompanies = companies.filter(
                      (item) =>
                        item.company.plan_type === plan.id ||
                        (plan.id === "iniciar" && item.company.plan_type === "basic"),
                    ).length;
                    return (
                      <div
                        key={plan.id}
                        className={cn(
                          "rounded-md border p-3",
                          plan.is_active
                            ? "border-border/70 bg-background/40"
                            : "border-border/40 bg-muted/20 opacity-70",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">{plan.name}</p>
                          <span className="shrink-0 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {plan.is_active ? "Ativo" : "Inativo"}
                          </span>
                        </div>
                        {plan.description && (
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {plan.description}
                          </p>
                        )}
                        <p className="mt-2 text-sm font-medium text-foreground">
                          {formatPlanPrice(plan.price_cents)}
                          {plan.price_cents > 0
                            ? ` / ${plan.billing_cycle === "annual" ? "ano" : "mês"}`
                            : ""}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {plan.max_machines != null
                            ? `Até ${plan.max_machines} máquinas`
                            : "Máquinas sem limite"}
                          {plan.max_operators != null ? ` · ${plan.max_operators} operadores` : ""}
                          {` · ${formatCount(planCompanies)} ${planCompanies === 1 ? "empresa" : "empresas"}`}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Bell className="size-4 text-primary" aria-hidden="true" />
                Alertas gerais
                <span className="rounded-full border border-border bg-muted/60 px-2 py-0.5 font-display text-xs font-semibold tabular-nums text-muted-foreground">
                  {formatCount(openAlerts)}
                </span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Alertas abertos/reconhecidos em todas as empresas
              </p>
            </div>
            {data.alerts.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Nenhum alerta aberto em nenhuma empresa.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border/60">
                {data.alerts.slice(0, 12).map((alert) => {
                  const severity = metaFor(ALERT_SEVERITY_META, alert.severity);
                  return (
                    <li
                      key={alert.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium leading-snug text-foreground">
                          {alert.title?.trim() || "Alerta sem título"}
                        </p>
                        {alert.description?.trim() && (
                          <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
                            {alert.description.trim()}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-muted-foreground">
                          {alert.company_id
                            ? (companyNameById.get(alert.company_id) ?? EMPTY_VALUE)
                            : EMPTY_VALUE}
                          {" · "}
                          {formatDateTimeInTimeZone(alert.created_at, DEFAULT_COMPANY_TIMEZONE)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "inline-flex shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium",
                          severity.chip,
                        )}
                      >
                        {severity.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
