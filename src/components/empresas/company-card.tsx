import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bell,
  Building2,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  FileText,
  MapPin,
  Pencil,
  Settings,
  Truck,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  companyCounterHint,
  formatCompanyCounter,
  formatCompanyLocation,
  formatCompanyName,
  getCnpjDisplay,
  getCompanyStatus,
  getPlanLabel,
  isCompanyInactive,
  type CompanyCounterKind,
  type CompanyOverview,
} from "@/lib/companies";
import { EMPTY_VALUE, formatLogDate } from "@/lib/dashboard";
import { safeTimeZone } from "@/lib/time";
import { cn } from "@/lib/utils";

function Metric({
  icon: Icon,
  label,
  value,
  hint,
  alert,
}: {
  icon: typeof Truck;
  label: string;
  value: string;
  hint: string;
  alert?: boolean;
}) {
  const missing = value === EMPTY_VALUE;
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={cn(
          "mt-1.5 font-display text-3xl font-semibold leading-none tabular-nums",
          missing ? "text-muted-foreground" : alert ? "text-destructive" : "text-foreground",
        )}
        title={value}
      >
        {value}
      </dd>
      <dd className="mt-1.5 truncate text-xs text-muted-foreground" title={hint}>
        {hint}
      </dd>
    </div>
  );
}

const COUNTER_DEFS: Array<{
  kind: CompanyCounterKind;
  label: string;
  icon: typeof Truck;
}> = [
  { kind: "machines", label: "Máquinas", icon: Truck },
  { kind: "operators", label: "Operadores", icon: Users },
  { kind: "todayChecklists", label: "Checklists hoje", icon: ClipboardList },
  { kind: "openAlerts", label: "Alertas abertos", icon: Bell },
];

export function CompanyCard({
  view,
  onSelect,
  style,
}: {
  view: CompanyOverview;
  onSelect: (companyId: string) => void;
  style?: React.CSSProperties;
}) {
  const [revealed, setRevealed] = useState(false);
  const { company, counters } = view;

  const name = formatCompanyName(company.name);
  const labelName = name === EMPTY_VALUE ? "empresa" : name;
  const legalName = company.legal_name?.trim() ? company.legal_name.trim() : EMPTY_VALUE;
  const status = getCompanyStatus(company);
  const inactive = isCompanyInactive(company);
  const planLabel = getPlanLabel(company.plan_type);
  const location = formatCompanyLocation(company);
  const createdAt = company.created_at
    ? formatLogDate(company.created_at, safeTimeZone(company.timezone))
    : EMPTY_VALUE;

  // CNPJ is hidden by default; invalid/placeholder documents render "—" only.
  const cnpj = getCnpjDisplay(company.document);
  const cnpjText = cnpj.hasCnpj && revealed ? cnpj.revealed : cnpj.masked;

  return (
    <article
      data-company-id={company.id}
      style={style}
      className={cn(
        "dashboard-reveal group relative flex h-full min-w-0 flex-col rounded-lg border border-border bg-card p-5 shadow-sm transition-all",
        "hover:-translate-y-0.5 hover:border-ring/50 hover:shadow-md",
      )}
    >
      {/* Full-card click target: selects the company and opens the dashboard. */}
      <button
        type="button"
        onClick={() => onSelect(company.id)}
        aria-label={`Selecionar ${labelName} e abrir o dashboard`}
        className="absolute inset-0 z-0 cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      />

      <div className="pointer-events-none relative z-0 flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary ring-1 ring-primary/20"
            aria-hidden="true"
          >
            <Building2 className="size-5" />
          </span>

          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-semibold leading-tight text-foreground">
              {name}
            </h2>
            <p className="mt-0.5 break-words text-xs text-muted-foreground">{legalName}</p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                inactive
                  ? "border-steel/30 bg-steel/10 text-steel"
                  : "border-success/25 bg-success/10 text-success",
              )}
            >
              <span
                className={cn("size-1.5 rounded-full", inactive ? "bg-steel" : "bg-success")}
                aria-hidden="true"
              />
              {status.label}
            </span>
            <ChevronRight
              className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            Plano {planLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            {location}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Criada em {createdAt}
          </span>
        </div>

        <div className="mt-4 flex min-w-0 items-center justify-between gap-3 rounded-md border border-border/70 bg-background/40 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                CNPJ
              </span>
              <span
                className="block truncate text-sm font-medium tabular-nums text-foreground"
                title={cnpjText}
              >
                {cnpjText}
              </span>
            </span>
          </div>
          {cnpj.hasCnpj && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRevealed((current) => !current)}
              aria-pressed={revealed}
              aria-label={
                revealed ? `Ocultar CNPJ de ${labelName}` : `Mostrar CNPJ de ${labelName}`
              }
              className="pointer-events-auto relative z-10 h-8 shrink-0 border-border bg-card px-2 text-xs text-foreground hover:border-ring/50 hover:bg-accent"
            >
              {revealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              <span className="hidden sm:inline">{revealed ? "Ocultar" : "Mostrar"}</span>
            </Button>
          )}
        </div>

        <dl className="mb-5 mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border/70 pt-4">
          {COUNTER_DEFS.map((def) => {
            const value = counters[def.kind];
            return (
              <Metric
                key={def.kind}
                icon={def.icon}
                label={def.label}
                value={formatCompanyCounter(value)}
                hint={companyCounterHint(def.kind, value)}
                alert={def.kind === "openAlerts" && value !== null && value > 0}
              />
            );
          })}
        </dl>

        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="pointer-events-auto relative z-10 h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <Link to="/empresas/$id/editar" params={{ id: company.id }}>
              <Pencil aria-hidden="true" />
              Editar
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="pointer-events-auto relative z-10 h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <Link to="/empresas/$id/configuracoes" params={{ id: company.id }}>
              <Settings aria-hidden="true" />
              Configurações
            </Link>
          </Button>
          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary">
            Abrir dashboard
            <ChevronRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </article>
  );
}
