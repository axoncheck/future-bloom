import type { DashboardStats } from "@/integrations/supabase/types";
import {
  countTodayInProgress,
  EMPTY_VALUE,
  formatCount,
  formatPercent,
  MACHINE_STATUS_META,
  resolveCompliance,
  toFiniteNumber,
  type DashboardLog,
} from "@/lib/dashboard";
import { cn } from "@/lib/utils";

function ComplianceDial({ value }: { value: number | null }) {
  const size = 152;
  const stroke = 10;
  const center = size / 2;
  const radius = (size - stroke) / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  const progress = value ?? 0;
  const dashOffset = circumference * (1 - progress / 100);
  const tone = value === null ? "text-steel" : value >= 80 ? "text-success" : "text-primary";

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        value === null ? "Sem dados de conformidade" : `Conformidade de ${formatPercent(value)}`
      }
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {/* Fine tick ring — industrial gauge reference marks */}
        <circle
          cx={center}
          cy={center}
          r={size / 2 - 2.5}
          fill="none"
          strokeWidth="2"
          strokeDasharray="1.5 6.5"
          className="stroke-border"
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={value === null ? "3 6" : undefined}
          className="stroke-muted"
        />
        {value !== null && value > 0 && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
            className={cn("stroke-current", tone)}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn(
            "font-display text-4xl font-semibold leading-none tabular-nums",
            value === null ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {formatPercent(value)}
        </span>
        <span className="mt-1 text-xs text-muted-foreground">
          {value === null ? "sem dados" : "conformidade"}
        </span>
      </div>
    </div>
  );
}

function ComplianceSummary({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <>
        <p className="text-sm font-medium text-foreground">Sem checklists hoje</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          A conformidade não é calculada sem checklist registrado hoje — não exibimos 100% sem
          dados.
        </p>
      </>
    );
  }

  if (value === 0) {
    return (
      <>
        <p className="text-sm font-medium text-foreground">Nenhum checklist concluído</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Existem registros no período, mas nenhum foi concluído.
        </p>
      </>
    );
  }

  const headline =
    value >= 80
      ? "Operação em dia"
      : value >= 50
        ? "Atenção moderada"
        : "Precisa de acompanhamento";
  return (
    <>
      <p className={cn("text-sm font-medium", value >= 80 ? "text-success" : "text-primary")}>
        {headline}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Índice de checklists concluídos sobre os registros do período.
      </p>
    </>
  );
}

function Metric({
  label,
  value,
  hint,
  onClick,
}: {
  label: string;
  value: string;
  hint: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      <span className="mt-1 block">
        <span className="block font-display text-3xl font-semibold leading-none tabular-nums text-foreground">
          {value}
        </span>
        <span className="mt-1.5 block text-xs leading-snug text-muted-foreground">{hint}</span>
      </span>
    </>
  );

  if (onClick) {
    return (
      <div className="bg-card">
        <button
          type="button"
          onClick={onClick}
          aria-label={`${label}: abrir detalhe com itens`}
          className="h-full w-full px-4 py-4 text-left transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60 sm:px-5"
        >
          {content}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-card px-4 py-4 sm:px-5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1">
        <span className="block font-display text-3xl font-semibold leading-none tabular-nums text-foreground">
          {value}
        </span>
        <span className="mt-1.5 block text-xs leading-snug text-muted-foreground">{hint}</span>
      </dd>
    </div>
  );
}

const FLEET_STATUSES = [
  { key: "machines_working", status: "working" },
  { key: "machines_idle", status: "idle" },
  { key: "machines_maintenance", status: "maintenance" },
  { key: "machines_offline", status: "offline" },
] as const;

export function StatusBand({
  stats,
  logs,
  onOpenChecklists,
}: {
  stats: DashboardStats;
  logs: DashboardLog[];
  onOpenChecklists?: () => void;
}) {
  const compliance = resolveCompliance(stats, logs);
  const today = stats.today_checklists;
  const totalMachines = toFiniteNumber(stats.total_machines);
  const hasMachines = totalMachines !== null && totalMachines > 0;

  const fleet = FLEET_STATUSES.map(({ key, status }) => ({
    meta: MACHINE_STATUS_META[status],
    count: toFiniteNumber(stats[key]),
  }));
  const knownFleetCount = fleet.reduce((sum, item) => sum + (item.count ?? 0), 0);
  const railHasSegments = hasMachines && knownFleetCount > 0;

  const openOrders = toFiniteNumber(stats.open_maintenance_orders);
  const activeOperators = toFiniteNumber(stats.active_operators);
  const openAlerts = toFiniteNumber(stats.open_alerts);
  const criticalAlerts = toFiniteNumber(stats.critical_alerts);
  const inProgressToday = countTodayInProgress(logs);
  const rpcTodayTotal = toFiniteNumber(today?.total);
  const todayTotal = rpcTodayTotal === null ? null : rpcTodayTotal + inProgressToday;
  const todayCompleted = toFiniteNumber(today?.completed);
  const todayPending = toFiniteNumber(today?.pending);

  const criticalHint =
    criticalAlerts === null
      ? EMPTY_VALUE
      : criticalAlerts > 0
        ? `${formatCount(criticalAlerts)} ${criticalAlerts === 1 ? "crítico" : "críticos"}`
        : "Nenhum crítico";

  const ordersHint =
    openOrders === null
      ? EMPTY_VALUE
      : openOrders === 0
        ? "Nada em aberto"
        : "Aguardando atendimento";

  const operatorsHint =
    activeOperators === null
      ? EMPTY_VALUE
      : activeOperators === 0
        ? "Nenhum operador ativo"
        : "Disponíveis para registro";

  const checklistHintParts: string[] = [];
  if (todayTotal !== null && todayTotal > 0) {
    checklistHintParts.push(
      `${formatCount(todayCompleted)} ${todayCompleted === 1 ? "concluído" : "concluídos"}`,
    );
    if (inProgressToday > 0) {
      checklistHintParts.push(`${formatCount(inProgressToday)} em andamento`);
    }
    if (todayPending !== null && todayPending > 0) {
      checklistHintParts.push(
        `${formatCount(todayPending)} ${todayPending === 1 ? "pendente" : "pendentes"}`,
      );
    }
  }
  const checklistsHint =
    todayTotal === null
      ? EMPTY_VALUE
      : todayTotal === 0
        ? "Nenhum checklist hoje"
        : checklistHintParts.join(", ");

  const breakdown = [
    { label: "Concluídos", value: todayCompleted },
    { label: "Andamento", value: todayTotal === null ? null : inProgressToday },
    { label: "Pendentes", value: todayPending },
    { label: "Parciais", value: toFiniteNumber(today?.partial) },
    { label: "Perdidos", value: toFiniteNumber(today?.missed) },
  ];

  const railLabel = hasMachines
    ? `Distribuição da frota: ${fleet
        .map((item) => `${item.meta.label} ${formatCount(item.count)}`)
        .join(", ")}`
    : "Sem máquinas cadastradas";

  return (
    <section
      aria-label="Resumo operacional"
      className="dashboard-reveal grid gap-px overflow-hidden rounded-lg border border-border bg-border/60 shadow-sm lg:grid-cols-12"
    >
      {/* Left — compliance gauge */}
      <div className="bg-card p-5 sm:p-6 lg:col-span-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Conformidade de hoje
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Checklist diário enviado pelos operadores
            </p>
          </div>
          <span className="rounded-full border border-border bg-background/40 px-2.5 py-1 text-xs font-medium text-muted-foreground">
            Hoje
          </span>
        </div>

        <div className="mt-5 flex items-center gap-5">
          <ComplianceDial value={compliance} />
          <div className="min-w-0">
            <ComplianceSummary value={compliance} />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-3 gap-x-4 gap-y-3 border-t border-border/70 pt-4 sm:grid-cols-5">
          {breakdown.map((item) => (
            <div key={item.label}>
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="mt-0.5 font-display text-xl font-semibold leading-none tabular-nums text-foreground">
                {formatCount(item.value)}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Right — fleet rail + day counters */}
      <div className="flex flex-col bg-card lg:col-span-7">
        <div className="flex flex-1 flex-col justify-center p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold tracking-tight text-foreground">Frota agora</h2>
            <span className="text-xs text-muted-foreground">
              {totalMachines === null
                ? EMPTY_VALUE
                : totalMachines === 0
                  ? "Nenhuma máquina cadastrada"
                  : `${formatCount(totalMachines)} ${totalMachines === 1 ? "máquina" : "máquinas"}`}
            </span>
          </div>

          <div
            role="img"
            aria-label={railLabel}
            className="mt-4 flex h-3 w-full gap-1 overflow-hidden rounded-sm bg-muted/70"
          >
            {railHasSegments ? (
              fleet.map((item) =>
                item.count && item.count > 0 ? (
                  <span
                    key={item.meta.label}
                    className={cn("h-full rounded-sm", item.meta.bar)}
                    style={{ flexGrow: item.count, flexBasis: 0 }}
                  />
                ) : null,
              )
            ) : (
              <span className="h-full w-full bg-steel/40" />
            )}
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
            {fleet.map((item) => (
              <div key={item.meta.label} className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span
                    className={cn("size-2 shrink-0 rounded-full", item.meta.dot)}
                    aria-hidden="true"
                  />
                  {item.meta.label}
                </dt>
                <dd className="font-display text-xl font-semibold leading-none tabular-nums text-foreground">
                  {formatCount(item.count)}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <dl className="grid grid-cols-2 gap-px border-t border-border/70 bg-border/50 sm:grid-cols-4">
          <Metric label="Alertas abertos" value={formatCount(openAlerts)} hint={criticalHint} />
          <Metric label="OS abertas" value={formatCount(openOrders)} hint={ordersHint} />
          <Metric
            label="Operadores ativos"
            value={formatCount(activeOperators)}
            hint={operatorsHint}
          />
          <Metric
            label="Checklists hoje"
            value={formatCount(todayTotal)}
            hint={checklistsHint}
            onClick={onOpenChecklists}
          />
        </dl>
      </div>
    </section>
  );
}
