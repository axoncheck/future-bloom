import type { DashboardStats, Database } from "@/integrations/supabase/types";
import { supabase } from "@/lib/supabase";
import { dateKeyInTimeZone, DEFAULT_COMPANY_TIMEZONE, safeTimeZone } from "@/lib/time";

type AlertRow = Database["public"]["Tables"]["alerts"]["Row"];
type DailyLogRow = Database["public"]["Tables"]["daily_logs"]["Row"];
type MachineRow = Database["public"]["Tables"]["machines"]["Row"];
type MaintenanceOrderRow = Database["public"]["Tables"]["maintenance_orders"]["Row"];
type OperatorRow = Database["public"]["Tables"]["operators"]["Row"];

export type DashboardAlert = Pick<
  AlertRow,
  | "id"
  | "machine_id"
  | "alert_type"
  | "severity"
  | "status"
  | "title"
  | "description"
  | "created_at"
  | "resolved_at"
>;

export type DashboardMachine = Pick<
  MachineRow,
  | "id"
  | "identifier"
  | "brand"
  | "model"
  | "status"
  | "current_operator_id"
  | "last_horimeter"
  | "last_horimeter_at"
  | "last_checklist_at"
>;

export type DashboardLog = Pick<
  DailyLogRow,
  | "id"
  | "log_date"
  | "status"
  | "machine_id"
  | "operator_id"
  | "horimeter"
  | "worked_hours"
  | "summary"
  | "created_at"
  | "completed_at"
>;

export type DashboardOrder = Pick<
  MaintenanceOrderRow,
  "id" | "machine_id" | "title" | "priority" | "status" | "scheduled_date" | "created_at"
>;

export type DashboardOperator = Pick<OperatorRow, "id" | "name" | "is_active">;

export type DashboardData = {
  stats: DashboardStats;
  alerts: DashboardAlert[];
  machines: DashboardMachine[];
  logs: DashboardLog[];
  orders: DashboardOrder[];
  operators: DashboardOperator[];
  fetchedAt: string;
};

const EMPTY_STATS: DashboardStats = {
  open_alerts: null,
  machines_idle: null,
  total_machines: null,
  compliance_rate: null,
  critical_alerts: null,
  active_operators: null,
  machines_offline: null,
  machines_working: null,
  today_checklists: null,
  machines_maintenance: null,
  open_maintenance_orders: null,
};

function assertNoError(error: { message?: string } | null, context: string) {
  if (error) {
    throw new Error(`${context}: ${error.message ?? "erro desconhecido"}`);
  }
}

/**
 * Reads only. All queries go through the publishable/anon client so the
 * database RLS policies remain the single source of access control.
 */
export async function fetchDashboardData(companyId: string): Promise<DashboardData> {
  const [statsResult, alertsResult, machinesResult, logsResult, ordersResult, operatorsResult] =
    await Promise.all([
      supabase.rpc("get_dashboard_stats", { p_company_id: companyId }),
      supabase
        .from("alerts")
        .select(
          "id, machine_id, alert_type, severity, status, title, description, created_at, resolved_at",
        )
        .eq("company_id", companyId)
        .in("status", ["open", "acknowledged"])
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("machines")
        .select(
          "id, identifier, brand, model, status, current_operator_id, last_horimeter, last_horimeter_at, last_checklist_at",
        )
        .eq("company_id", companyId)
        .order("identifier", { ascending: true })
        .limit(40),
      supabase
        .from("daily_logs")
        .select(
          "id, log_date, status, machine_id, operator_id, horimeter, worked_hours, summary, created_at, completed_at",
        )
        .eq("company_id", companyId)
        .order("log_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(8),
      supabase
        .from("maintenance_orders")
        .select("id, machine_id, title, priority, status, scheduled_date, created_at")
        .eq("company_id", companyId)
        .in("status", ["open", "in_progress"])
        .order("created_at", { ascending: false })
        .limit(6),
      supabase
        .from("operators")
        .select("id, name, is_active")
        .eq("company_id", companyId)
        .limit(100),
    ]);

  assertNoError(statsResult.error, "Falha ao carregar indicadores");
  assertNoError(alertsResult.error, "Falha ao carregar alertas");
  assertNoError(machinesResult.error, "Falha ao carregar máquinas");
  assertNoError(logsResult.error, "Falha ao carregar diários");
  assertNoError(ordersResult.error, "Falha ao carregar ordens de serviço");
  assertNoError(operatorsResult.error, "Falha ao carregar operadores");

  const rawStats = (statsResult.data ?? {}) as Partial<DashboardStats>;

  return {
    stats: { ...EMPTY_STATS, ...rawStats },
    alerts: (alertsResult.data ?? []) as unknown as DashboardAlert[],
    machines: (machinesResult.data ?? []) as unknown as DashboardMachine[],
    logs: (logsResult.data ?? []) as unknown as DashboardLog[],
    orders: (ordersResult.data ?? []) as unknown as DashboardOrder[],
    operators: (operatorsResult.data ?? []) as unknown as DashboardOperator[],
    fetchedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Safe value helpers — no NaN, no Infinity, missing data always renders "—". */
/* -------------------------------------------------------------------------- */

export const EMPTY_VALUE = "—";

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function clampPercent(value: unknown): number | null {
  const number = toFiniteNumber(value);
  if (number === null) return null;
  return Math.min(100, Math.max(0, number));
}

export function formatCount(value: unknown): string {
  const number = toFiniteNumber(value);
  if (number === null) return EMPTY_VALUE;
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(number);
}

export function formatPercent(value: unknown): string {
  const number = clampPercent(value);
  if (number === null) return EMPTY_VALUE;
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(number)}%`;
}

export function formatNumber(value: unknown, maximumFractionDigits = 1): string {
  const number = toFiniteNumber(value);
  if (number === null) return EMPTY_VALUE;
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits }).format(number);
}

export function formatMeasurement(value: unknown, unit: string): string {
  const formatted = formatNumber(value);
  if (formatted === EMPTY_VALUE) return EMPTY_VALUE;
  return `${formatted} ${unit}`;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  // Date-only strings (YYYY-MM-DD) are calendar dates, not UTC midnight.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatLogDate(value: unknown, timeZone: string = DEFAULT_COMPANY_TIMEZONE): string {
  const date = parseDate(value);
  if (!date) return EMPTY_VALUE;
  const tz = safeTimeZone(timeZone);
  const sameYear =
    dateKeyInTimeZone(tz, date).slice(0, 4) === dateKeyInTimeZone(tz, new Date()).slice(0, 4);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: tz,
    day: "2-digit",
    month: "2-digit",
    ...(sameYear ? {} : { year: "2-digit" as const }),
  }).format(date);
}

export function formatTime(value: unknown, timeZone: string = DEFAULT_COMPANY_TIMEZONE): string {
  const date = parseDate(value);
  if (!date) return EMPTY_VALUE;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatLongDate(
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  date: Date = new Date(),
): string {
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatRelativeTime(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): string {
  const date = parseDate(value);
  if (!date) return EMPTY_VALUE;
  const tz = safeTimeZone(timeZone);

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return formatTime(date, tz);

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;

  const days = Math.floor(hours / 24);
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} dias`;

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
  }).format(date);
}

/**
 * get_dashboard_stats().today_checklists counts closed statuses only
 * (completed, pending, partial, missed) and leaves `in_progress` out.
 * Summing today's in-progress logs keeps the "today" counter aligned with
 * compliance_rate (completed / all logs).
 */
export function countTodayInProgress(
  logs: DashboardLog[],
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): number {
  const tz = safeTimeZone(timeZone);
  const today = dateKeyInTimeZone(tz, now);
  return logs.filter((log) => {
    if (log.status !== "in_progress") return false;
    if (log.log_date === today) return true;
    const created = parseDate(log.created_at);
    return created !== null && dateKeyInTimeZone(tz, created) === today;
  }).length;
}

/**
 * The RPC returns compliance_rate = 0 when there are no logs in the period.
 * Treat that case as "sem dado" (—) instead of painting a red 0%.
 */
export function resolveCompliance(stats: DashboardStats, logs: DashboardLog[]): number | null {
  const rate = clampPercent(stats.compliance_rate);
  if (rate === null) return null;

  const todayTotal = toFiniteNumber(stats.today_checklists?.total) ?? 0;
  if (rate === 0 && todayTotal === 0 && !hasRecentLogs(logs)) return null;
  return rate;
}

function hasRecentLogs(logs: DashboardLog[], now: Date = new Date()): boolean {
  const cutoff = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  return logs.some((log) => {
    const date = parseDate(log.created_at) ?? parseDate(log.log_date);
    return date !== null && date.getTime() >= cutoff;
  });
}

export function formatDateTimeInTimeZone(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
): string {
  const date = parseDate(value);
  if (!date) return EMPTY_VALUE;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export function formatDateInTimeZone(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
): string {
  const date = parseDate(value);
  if (!date) return EMPTY_VALUE;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function machineDisplayName(
  machine: Pick<DashboardMachine, "identifier"> | undefined,
): string {
  const identifier = machine?.identifier?.trim();
  return identifier ? `Máquina ${identifier}` : EMPTY_VALUE;
}

export function buildMachineLabelMap(machines: DashboardMachine[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const machine of machines) {
    const label = machine.identifier?.trim()
      ? `Máquina ${machine.identifier.trim()}`
      : "Máquina sem identificação";
    map.set(machine.id, label);
  }
  return map;
}

export function buildOperatorNameMap(operators: DashboardOperator[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const operator of operators) {
    if (operator.name?.trim()) map.set(operator.id, operator.name.trim());
  }
  return map;
}

/* -------------------------------------------------------------------------- */
/* Presentation metadata                                                      */
/* -------------------------------------------------------------------------- */

type Meta = { label: string; chip: string; dot?: string; bar?: string };

const NEUTRAL_CHIP = "border-border bg-muted/60 text-muted-foreground";

export const MACHINE_STATUS_META: Record<string, Required<Meta>> = {
  working: {
    label: "Trabalhando",
    chip: "border-success/25 bg-success/10 text-success",
    dot: "bg-success",
    bar: "bg-success",
  },
  idle: {
    label: "Ociosa",
    chip: "border-info/25 bg-info/10 text-info",
    dot: "bg-info",
    bar: "bg-info",
  },
  maintenance: {
    label: "Manutenção",
    chip: "border-primary/30 bg-primary/10 text-primary",
    dot: "bg-primary",
    bar: "bg-primary",
  },
  offline: {
    label: "Offline",
    chip: "border-steel/30 bg-steel/10 text-steel",
    dot: "bg-steel",
    bar: "bg-steel",
  },
};

export const LOG_STATUS_META: Record<string, Meta> = {
  completed: {
    label: "Concluído",
    chip: "border-success/25 bg-success/10 text-success",
  },
  partial: {
    label: "Parcial",
    chip: "border-primary/30 bg-primary/10 text-primary",
  },
  pending: {
    label: "Pendente",
    chip: "border-steel/30 bg-steel/10 text-steel",
  },
  missed: {
    label: "Perdido",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  in_progress: {
    label: "Em andamento",
    chip: "border-info/25 bg-info/10 text-info",
  },
};

export const ALERT_SEVERITY_META: Record<string, Meta> = {
  critical: {
    label: "Crítica",
    chip: "border-destructive/35 bg-destructive/10 text-destructive",
  },
  high: {
    label: "Alta",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  medium: {
    label: "Média",
    chip: "border-primary/30 bg-primary/10 text-primary",
  },
  low: {
    label: "Baixa",
    chip: "border-info/25 bg-info/10 text-info",
  },
};

export const ALERT_TYPE_LABELS: Record<string, string> = {
  maintenance: "Manutenção",
  safety: "Segurança",
  anomaly: "Anomalia",
  missed_checklist: "Checklist perdido",
  preventive_maintenance: "Preventiva",
};

export const ORDER_PRIORITY_META: Record<string, Meta> = {
  emergency: {
    label: "Emergência",
    chip: "border-destructive/35 bg-destructive/10 text-destructive",
  },
  high: {
    label: "Alta",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  medium: {
    label: "Média",
    chip: "border-primary/30 bg-primary/10 text-primary",
  },
  low: {
    label: "Baixa",
    chip: "border-info/25 bg-info/10 text-info",
  },
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  open: "Aberta",
  in_progress: "Em andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
};

export const ROLE_LABELS: Record<string, string> = {
  admin: "Administrador",
  manager: "Gestor",
  secretary: "Secretaria",
  mechanic: "Mecânico",
  super_admin: "Super admin",
};

export function metaFor(map: Record<string, Meta>, key: string | null | undefined): Meta {
  if (key && map[key]) return map[key];
  return { label: key?.trim() || EMPTY_VALUE, chip: NEUTRAL_CHIP };
}

export function machineStatusFor(status: string | null | undefined): Required<Meta> {
  if (status && MACHINE_STATUS_META[status]) return MACHINE_STATUS_META[status];
  return {
    label: status?.trim() || EMPTY_VALUE,
    chip: NEUTRAL_CHIP,
    dot: "bg-steel",
    bar: "bg-steel",
  };
}
