import type { Database } from "@/integrations/supabase/types";
import { OPEN_ALERT_STATUSES } from "@/lib/alert-status";
import {
  EMPTY_VALUE,
  clampPercent,
  formatCount,
  formatMeasurement,
  toFiniteNumber,
  type DashboardAlert,
  type DashboardOperator,
} from "@/lib/dashboard";
import {
  buildMachineChecklistView,
  DEFAULT_COMPANY_TIMEZONE,
  type MachineChecklistView,
  type RawChecklistAlert,
  type RawChecklistTemplate,
  type RawChecklistTemplateItem,
  type RawDailyLogItem,
  type RawMachineChecklistLog,
} from "@/lib/machine-checklist";
import { supabase } from "@/lib/supabase";
import { dateKeyInTimeZone, safeTimeZone } from "@/lib/time";

type MachineRow = Database["public"]["Tables"]["machines"]["Row"];
type MachineCategoryRow = Database["public"]["Tables"]["machine_categories"]["Row"];
type DailyLogRow = Database["public"]["Tables"]["daily_logs"]["Row"];
type FuelLogRow = Database["public"]["Tables"]["fuel_logs"]["Row"];
type MaintenancePlanRow = Database["public"]["Tables"]["maintenance_plans"]["Row"];
type MaintenanceOrderRow = Database["public"]["Tables"]["maintenance_orders"]["Row"];

export type MachineListItem = Pick<
  MachineRow,
  | "id"
  | "company_id"
  | "category_id"
  | "identifier"
  | "brand"
  | "model"
  | "year"
  | "color"
  | "serial_number"
  | "status"
  | "is_active"
  | "current_operator_id"
  | "current_horimeter"
  | "last_horimeter"
  | "last_horimeter_at"
  | "last_checklist_at"
  | "last_odometer"
  | "last_odometer_at"
  | "requires_hour_meter"
  | "photo_url"
  | "notes"
>;

export type MachineCategoryItem = Pick<
  MachineCategoryRow,
  "id" | "company_id" | "name" | "measurement_type" | "is_active"
>;

export type MachineLog = Pick<
  DailyLogRow,
  | "id"
  | "machine_id"
  | "operator_id"
  | "log_date"
  | "status"
  | "horimeter"
  | "start_horimeter"
  | "end_horimeter"
  | "worked_hours"
  | "worked_km"
  | "summary"
  | "observations"
  | "started_at"
  | "completed_at"
  | "created_at"
> & {
  // Newer columns not present in the generated types file. Kept local to the
  // checklist data layer without regenerating supabase/types.ts.
  template_id: RawMachineChecklistLog["template_id"];
  checklist_mode: RawMachineChecklistLog["checklist_mode"];
  odometer: RawMachineChecklistLog["odometer"];
  start_odometer: RawMachineChecklistLog["start_odometer"];
  end_odometer: RawMachineChecklistLog["end_odometer"];
};

type UntypedQueryError = { message?: string } | null;
type UntypedResult<T> = { data: T[] | null; error: UntypedQueryError };

type UntypedQueryBuilder<T> = PromiseLike<UntypedResult<T>> & {
  eq(column: string, value: unknown): UntypedQueryBuilder<T>;
  in(column: string, values: readonly unknown[]): UntypedQueryBuilder<T>;
  not(column: string, operator: string, value: unknown): UntypedQueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): UntypedQueryBuilder<T>;
  limit(count: number): UntypedQueryBuilder<T>;
};

type UntypedSupabase = {
  from<T>(table: string): { select(columns: string): UntypedQueryBuilder<T> };
};

// Read-only handle for tables/columns that exist in production but were not
// generated in src/integrations/supabase/types.ts yet.
const checklistDb = supabase as unknown as UntypedSupabase;

function emptyChecklistResult<T>(): Promise<UntypedResult<T>> {
  return Promise.resolve({ data: [], error: null });
}

export type MachineFuelLog = Pick<
  FuelLogRow,
  | "id"
  | "machine_id"
  | "operator_id"
  | "liters"
  | "fuel_type"
  | "hour_meter"
  | "odometer"
  | "cost"
  | "log_date"
  | "created_at"
  | "source"
  | "notes"
>;

export type MachineMaintenancePlan = Pick<
  MaintenancePlanRow,
  | "id"
  | "machine_id"
  | "item_name"
  | "interval_hours"
  | "target_hour_meter"
  | "warning_threshold_hours"
  | "last_service_hour_meter"
  | "base_hour_meter"
  | "last_notified_hour_meter"
  | "interval_km"
  | "target_km"
  | "warning_threshold_km"
  | "last_service_km"
  | "base_km"
  | "last_notified_km"
  | "is_active"
>;

export type MachineOrder = Pick<
  MaintenanceOrderRow,
  | "id"
  | "machine_id"
  | "title"
  | "description"
  | "priority"
  | "status"
  | "scheduled_date"
  | "started_at"
  | "completed_at"
  | "cost"
  | "created_at"
  | "updated_at"
>;

export type MachineAlert = DashboardAlert;
export type MachineOperator = DashboardOperator;

export type MachinesData = {
  companyId: string;
  companyTimezone: string;
  machines: MachineListItem[];
  categories: MachineCategoryItem[];
  operators: MachineOperator[];
  logs: MachineLog[];
  fuels: MachineFuelLog[];
  plans: MachineMaintenancePlan[];
  orders: MachineOrder[];
  alerts: MachineAlert[];
  checklistTemplates: RawChecklistTemplate[];
  checklistTemplateItems: RawChecklistTemplateItem[];
  checklistLogItems: RawDailyLogItem[];
  checklistAlerts: RawChecklistAlert[];
  fetchedAt: string;
};

function assertNoError(error: { message?: string } | null, context: string) {
  if (error) {
    throw new Error(`${context}: ${error.message ?? "erro desconhecido"}`);
  }
}

/**
 * Reads only. Every query goes through the publishable/anon client so RLS
 * remains the single source of access control. No writes, no RPCs.
 */
export async function fetchMachinesData(companyId: string): Promise<MachinesData> {
  const [
    companyResult,
    machinesResult,
    categoriesResult,
    operatorsResult,
    logsResult,
    fuelsResult,
    plansResult,
    ordersResult,
    alertsResult,
    templatesResult,
    checklistAlertsResult,
  ] = await Promise.all([
    supabase.from("companies").select("id, timezone").eq("id", companyId).maybeSingle(),
    supabase
      .from("machines")
      .select(
        "id, company_id, category_id, identifier, brand, model, year, color, serial_number, status, is_active, current_operator_id, current_horimeter, last_horimeter, last_horimeter_at, last_checklist_at, last_odometer, last_odometer_at, requires_hour_meter, photo_url, notes",
      )
      .eq("company_id", companyId)
      .order("identifier", { ascending: true, nullsFirst: false })
      .limit(200),
    supabase
      .from("machine_categories")
      .select("id, company_id, name, measurement_type, is_active")
      .order("name", { ascending: true })
      .limit(100),
    supabase
      .from("operators")
      .select("id, name, is_active")
      .eq("company_id", companyId)
      .order("name", { ascending: true })
      .limit(200),
    supabase
      .from("daily_logs")
      .select(
        "id, machine_id, operator_id, log_date, status, template_id, checklist_mode, horimeter, start_horimeter, end_horimeter, odometer, start_odometer, end_odometer, worked_hours, worked_km, summary, observations, started_at, completed_at, created_at",
      )
      .eq("company_id", companyId)
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("fuel_logs")
      .select(
        "id, machine_id, operator_id, liters, fuel_type, hour_meter, odometer, cost, log_date, created_at, source, notes",
      )
      .eq("company_id", companyId)
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("maintenance_plans")
      .select(
        "id, machine_id, item_name, interval_hours, target_hour_meter, warning_threshold_hours, last_service_hour_meter, base_hour_meter, last_notified_hour_meter, interval_km, target_km, warning_threshold_km, last_service_km, base_km, last_notified_km, is_active",
      )
      .eq("company_id", companyId)
      .order("item_name", { ascending: true })
      .limit(300),
    supabase
      .from("maintenance_orders")
      .select(
        "id, machine_id, title, description, priority, status, scheduled_date, started_at, completed_at, cost, created_at, updated_at",
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("alerts")
      .select(
        "id, machine_id, alert_type, severity, status, title, description, created_at, resolved_at",
      )
      .eq("company_id", companyId)
      .in("status", [...OPEN_ALERT_STATUSES])
      .order("created_at", { ascending: false })
      .limit(100),
    // Own-company templates only. System templates (company_id null) are not
    // used to classify the current mode; without a company template the
    // machine operates in free mode.
    checklistDb
      .from<RawChecklistTemplate>("checklist_templates")
      .select("id, company_id, category_id, name, description, is_system, is_active")
      .eq("company_id", companyId)
      .order("name", { ascending: true })
      .limit(100),
    checklistDb
      .from<RawChecklistAlert>("alerts")
      .select(
        "id, daily_log_id, machine_id, alert_type, severity, status, title, description, created_at",
      )
      .eq("company_id", companyId)
      .not("daily_log_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  assertNoError(companyResult.error, "Falha ao carregar empresa");
  assertNoError(machinesResult.error, "Falha ao carregar máquinas");
  assertNoError(categoriesResult.error, "Falha ao carregar categorias");
  assertNoError(operatorsResult.error, "Falha ao carregar operadores");
  assertNoError(logsResult.error, "Falha ao carregar diários");
  assertNoError(fuelsResult.error, "Falha ao carregar abastecimentos");
  assertNoError(plansResult.error, "Falha ao carregar planos de manutenção");
  assertNoError(ordersResult.error, "Falha ao carregar ordens de serviço");
  assertNoError(alertsResult.error, "Falha ao carregar alertas");
  assertNoError(templatesResult.error, "Falha ao carregar modelos de checklist");
  assertNoError(checklistAlertsResult.error, "Falha ao carregar alertas de checklist");

  const logs = (logsResult.data ?? []) as unknown as MachineLog[];
  const templates = ((templatesResult.data ?? []) as unknown as RawChecklistTemplate[]).filter(
    (template) => template.company_id === companyId,
  );
  const logIds = [...new Set(logs.map((log) => log.id).filter(Boolean))];
  const templateIds = [...new Set(templates.map((template) => template.id).filter(Boolean))];

  const [logItemsResult, templateItemsResult] = await Promise.all([
    logIds.length > 0
      ? checklistDb
          .from<RawDailyLogItem>("daily_log_items")
          .select(
            "id, daily_log_id, template_item_id, item_name, response_value, response_type, is_within_normal, ai_notes, created_at",
          )
          .in("daily_log_id", logIds)
          .order("created_at", { ascending: true })
          .limit(5000)
      : emptyChecklistResult<RawDailyLogItem>(),
    templateIds.length > 0
      ? checklistDb
          .from<RawChecklistTemplateItem>("checklist_template_items")
          .select(
            "id, template_id, question, field_type, required, order_index, alert_severity, is_active, created_at",
          )
          .in("template_id", templateIds)
          .eq("is_active", true)
          .order("order_index", { ascending: true })
          .order("question", { ascending: true })
          .limit(1000)
      : emptyChecklistResult<RawChecklistTemplateItem>(),
  ]);

  assertNoError(logItemsResult.error, "Falha ao carregar itens de checklist");
  assertNoError(templateItemsResult.error, "Falha ao carregar itens de modelo de checklist");

  const ownLogIds = new Set(logIds);
  const ownTemplateIds = new Set(templateIds);
  const checklistLogItems = ((logItemsResult.data ?? []) as unknown as RawDailyLogItem[]).filter(
    (item) => ownLogIds.has(item.daily_log_id),
  );
  const checklistTemplateItems = (
    (templateItemsResult.data ?? []) as unknown as RawChecklistTemplateItem[]
  ).filter((item) => ownTemplateIds.has(item.template_id));
  const checklistAlerts = (
    (checklistAlertsResult.data ?? []) as unknown as RawChecklistAlert[]
  ).filter((alert) => Boolean(alert.daily_log_id && ownLogIds.has(alert.daily_log_id)));

  const companyTimezone =
    typeof companyResult.data?.timezone === "string" && companyResult.data.timezone.trim()
      ? companyResult.data.timezone.trim()
      : DEFAULT_COMPANY_TIMEZONE;

  return {
    companyId,
    companyTimezone,
    machines: (machinesResult.data ?? []) as unknown as MachineListItem[],
    categories: (categoriesResult.data ?? []) as unknown as MachineCategoryItem[],
    operators: (operatorsResult.data ?? []) as unknown as MachineOperator[],
    logs,
    fuels: (fuelsResult.data ?? []) as unknown as MachineFuelLog[],
    plans: (plansResult.data ?? []) as unknown as MachineMaintenancePlan[],
    orders: (ordersResult.data ?? []) as unknown as MachineOrder[],
    alerts: (alertsResult.data ?? []) as unknown as MachineAlert[],
    checklistTemplates: templates,
    checklistTemplateItems,
    checklistLogItems,
    checklistAlerts,
    fetchedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Derived view model                                                          */
/* -------------------------------------------------------------------------- */

export type MeasurementKind = "hour" | "km";

export type MachineMeasurement = {
  kind: MeasurementKind;
  unit: string;
  label: string;
  value: number | null;
  at: string | null;
};

export type OperatorToday = {
  name: string | null;
  source: "checklist de hoje" | "operador atribuído" | null;
};

export type DieselSummary = {
  totalLiters: number | null;
  count: number;
  last: MachineFuelLog | null;
};

export type PlanProgressStatus = "ok" | "warning" | "overdue" | "unknown";

export type PlanProgress = {
  plan: MachineMaintenancePlan;
  status: PlanProgressStatus;
  /** Clamped 0–100 when computable; null means "sem dado" (—), never 0% red. */
  percent: number | null;
  current: number | null;
  base: number | null;
  due: number | null;
  interval: number | null;
  remaining: number | null;
  overdueBy: number | null;
  unit: string;
};

export type HistoryKind = "checklist" | "diesel" | "os";

export type MachineHistoryEntry = {
  id: string;
  kind: HistoryKind;
  at: string | null;
  title: string;
  lines: string[];
  status?: string | null;
  priority?: string | null;
};

export type MachineView = {
  machine: MachineListItem;
  category: MachineCategoryItem | null;
  operatorToday: OperatorToday;
  measurement: MachineMeasurement;
  diesel: DieselSummary;
  plans: PlanProgress[];
  criticalPlan: PlanProgress | null;
  orders: MachineOrder[];
  openOrders: number;
  alerts: MachineAlert[];
  logs: MachineLog[];
  fuels: MachineFuelLog[];
  history: MachineHistoryEntry[];
  checklist: MachineChecklistView;
  timezone: string;
};

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isTodayLog(log: MachineLog, now: Date, timeZone: string): boolean {
  const tz = safeTimeZone(timeZone);
  const today = dateKeyInTimeZone(tz, now);
  if (log.log_date === today) return true;
  const created = parseDate(log.created_at);
  return created !== null && dateKeyInTimeZone(tz, created) === today;
}

export function machineTitle(machine: Pick<MachineListItem, "identifier">): string {
  const identifier = machine.identifier?.trim();
  return identifier ? `Máquina ${identifier}` : EMPTY_VALUE;
}

export function machineSubtitle(
  machine: Pick<MachineListItem, "brand" | "model" | "year">,
  category: MachineCategoryItem | null,
): string {
  const parts = [
    machine.brand?.trim(),
    machine.model?.trim(),
    machine.year != null ? String(machine.year) : undefined,
    category?.name?.trim(),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : EMPTY_VALUE;
}

function resolveMeasurement(
  machine: MachineListItem,
  category: MachineCategoryItem | null,
): MachineMeasurement {
  if (category?.measurement_type === "km") {
    return {
      kind: "km",
      unit: "km",
      label: "Odômetro",
      value: toFiniteNumber(machine.last_odometer),
      at: machine.last_odometer_at,
    };
  }
  return {
    kind: "hour",
    unit: "h",
    label: "Horímetro",
    value: toFiniteNumber(machine.last_horimeter) ?? toFiniteNumber(machine.current_horimeter),
    at: machine.last_horimeter_at,
  };
}

function resolveTodayOperator(
  machine: MachineListItem,
  logs: MachineLog[],
  operatorNames: Map<string, string>,
  now: Date,
  timeZone: string,
): OperatorToday {
  const todayLog = logs.find((log) => {
    if (!isTodayLog(log, now, timeZone)) return false;
    if (!log.operator_id) return false;
    return Boolean(operatorNames.get(log.operator_id));
  });
  if (todayLog?.operator_id) {
    return { name: operatorNames.get(todayLog.operator_id) ?? null, source: "checklist de hoje" };
  }
  if (machine.current_operator_id) {
    const assigned = operatorNames.get(machine.current_operator_id);
    if (assigned) return { name: assigned, source: "operador atribuído" };
  }
  return { name: null, source: null };
}

function summarizeDiesel(fuels: MachineFuelLog[]): DieselSummary {
  // Diesel rows are shown exactly as stored — including possible duplicates.
  // No de-duplication: correcting entries is a manager decision, not the UI's.
  const diesel = fuels.filter((fuel) => (fuel.fuel_type ?? "").trim().toLowerCase() === "diesel");
  const finiteLiters = diesel
    .map((fuel) => toFiniteNumber(fuel.liters))
    .filter((value): value is number => value !== null);
  return {
    totalLiters:
      finiteLiters.length > 0 ? finiteLiters.reduce((sum, value) => sum + value, 0) : null,
    count: diesel.length,
    last: diesel[0] ?? null,
  };
}

export function computePlanProgress(
  plan: MachineMaintenancePlan,
  measurement: MachineMeasurement,
): PlanProgress {
  const isKm = measurement.kind === "km";
  const unit = measurement.unit;
  const current = measurement.value;
  const interval = toFiniteNumber(isKm ? plan.interval_km : plan.interval_hours);
  const base =
    toFiniteNumber(isKm ? plan.last_service_km : plan.last_service_hour_meter) ??
    toFiniteNumber(isKm ? plan.base_km : plan.base_hour_meter);
  const target = toFiniteNumber(isKm ? plan.target_km : plan.target_hour_meter);
  const warning = toFiniteNumber(isKm ? plan.warning_threshold_km : plan.warning_threshold_hours);

  const due =
    target ?? (base !== null && interval !== null && interval > 0 ? base + interval : null);
  const remaining = current !== null && due !== null ? due - current : null;
  const overdueBy = remaining !== null && remaining < 0 ? -remaining : null;

  const rawPercent =
    base !== null && interval !== null && interval > 0 && current !== null
      ? ((current - base) / interval) * 100
      : null;
  const percent = clampPercent(rawPercent);

  let status: PlanProgressStatus = "unknown";
  if (overdueBy !== null && overdueBy > 0) status = "overdue";
  else if (remaining !== null && warning !== null && remaining <= warning) status = "warning";
  else if (remaining !== null || percent !== null) status = "ok";

  return { plan, status, percent, current, base, due, interval, remaining, overdueBy, unit };
}

/** Human status for a plan, e.g. "Vencida há 1.000 h" — never just a full red bar. */
export function formatPlanStatusText(progress: PlanProgress): string {
  if (progress.overdueBy !== null && progress.overdueBy > 0) {
    return `Vencida há ${formatCount(progress.overdueBy)} ${progress.unit}`;
  }
  if (progress.remaining !== null) {
    if (progress.remaining === 0) return "Vence hoje";
    if (progress.remaining > 0) return `Faltam ${formatCount(progress.remaining)} ${progress.unit}`;
  }
  return EMPTY_VALUE;
}

const PLAN_STATUS_RANK: Record<PlanProgressStatus, number> = {
  overdue: 0,
  warning: 1,
  ok: 2,
  unknown: 3,
};

function sortPlanProgress(a: PlanProgress, b: PlanProgress): number {
  const rank = PLAN_STATUS_RANK[a.status] - PLAN_STATUS_RANK[b.status];
  if (rank !== 0) return rank;
  const byOverdue = (b.overdueBy ?? 0) - (a.overdueBy ?? 0);
  if (byOverdue !== 0) return byOverdue;
  return (b.percent ?? -1) - (a.percent ?? -1);
}

function horimeterRangeText(log: MachineLog): string {
  const start = toFiniteNumber(log.start_horimeter);
  const end = toFiniteNumber(log.end_horimeter);
  if (start !== null && end !== null) {
    return `${formatCount(start)} → ${formatCount(end)} h`;
  }
  return formatMeasurement(log.horimeter, "h");
}

function buildHistory(
  logs: MachineLog[],
  fuels: MachineFuelLog[],
  orders: MachineOrder[],
  operatorNames: Map<string, string>,
): MachineHistoryEntry[] {
  const entries: MachineHistoryEntry[] = [];

  for (const log of logs) {
    const firstLine = log.summary
      ?.split("\n")
      .map((line) => line.trim())
      .find(Boolean);
    entries.push({
      id: `log-${log.id}`,
      kind: "checklist",
      at: log.completed_at ?? log.created_at ?? log.log_date,
      title: firstLine || "Checklist diário",
      lines: [
        `Operador: ${log.operator_id ? (operatorNames.get(log.operator_id) ?? EMPTY_VALUE) : EMPTY_VALUE}`,
        `Horímetro: ${horimeterRangeText(log)}`,
        `Horas trabalhadas: ${formatMeasurement(log.worked_hours, "h")}`,
      ],
      status: log.status,
    });
  }

  // Every fuel row is listed as stored, duplicates included.
  for (const fuel of fuels) {
    entries.push({
      id: `fuel-${fuel.id}`,
      kind: "diesel",
      at: fuel.created_at ?? fuel.log_date,
      title: `${formatMeasurement(fuel.liters, "L")} ${fuel.fuel_type?.trim() || "diesel"}`,
      lines: [
        `Operador: ${fuel.operator_id ? (operatorNames.get(fuel.operator_id) ?? EMPTY_VALUE) : EMPTY_VALUE}`,
        `Horímetro: ${formatMeasurement(fuel.hour_meter, "h")}`,
        `Fonte: ${fuel.source?.trim() || EMPTY_VALUE}`,
      ],
    });
  }

  for (const order of orders) {
    entries.push({
      id: `order-${order.id}`,
      kind: "os",
      at: order.completed_at ?? order.created_at,
      title: order.title?.trim() || EMPTY_VALUE,
      lines: [
        order.description?.trim() ? order.description.trim() : `Prioridade ${EMPTY_VALUE}`,
        order.completed_at ? "Concluída" : "Registro de OS",
      ],
      status: order.status,
      priority: order.priority,
    });
  }

  return entries.sort((a, b) => {
    const timeA = parseDate(a.at)?.getTime() ?? Number.NEGATIVE_INFINITY;
    const timeB = parseDate(b.at)?.getTime() ?? Number.NEGATIVE_INFINITY;
    return timeB - timeA;
  });
}

function groupByMachineId<T extends { machine_id: string | null }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    if (!row.machine_id) continue;
    const list = map.get(row.machine_id) ?? [];
    list.push(row);
    map.set(row.machine_id, list);
  }
  return map;
}

export function buildMachineViews(data: MachinesData, now: Date = new Date()): MachineView[] {
  const timeZone = safeTimeZone(data.companyTimezone);
  const categoryById = new Map(data.categories.map((category) => [category.id, category]));
  const operatorNames = new Map<string, string>();
  for (const operator of data.operators) {
    if (operator.name?.trim()) operatorNames.set(operator.id, operator.name.trim());
  }

  const logsByMachine = groupByMachineId(data.logs);
  const fuelsByMachine = groupByMachineId(data.fuels);
  const plansByMachine = groupByMachineId(data.plans);
  const ordersByMachine = groupByMachineId(data.orders);
  const alertsByMachine = groupByMachineId(data.alerts);

  return data.machines.map((machine) => {
    const category = machine.category_id ? (categoryById.get(machine.category_id) ?? null) : null;
    const measurement = resolveMeasurement(machine, category);
    const logs = logsByMachine.get(machine.id) ?? [];
    const fuels = fuelsByMachine.get(machine.id) ?? [];
    const orders = ordersByMachine.get(machine.id) ?? [];
    const plans = (plansByMachine.get(machine.id) ?? [])
      .filter((plan) => plan.is_active)
      .map((plan) => computePlanProgress(plan, measurement))
      .sort(sortPlanProgress);

    return {
      machine,
      category,
      operatorToday: resolveTodayOperator(machine, logs, operatorNames, now, timeZone),
      measurement,
      diesel: summarizeDiesel(fuels),
      plans,
      criticalPlan: plans[0] ?? null,
      orders,
      openOrders: orders.filter(
        (order) => order.status === "open" || order.status === "in_progress",
      ).length,
      alerts: alertsByMachine.get(machine.id) ?? [],
      logs,
      fuels,
      history: buildHistory(logs, fuels, orders, operatorNames),
      checklist: buildMachineChecklistView({
        companyId: data.companyId,
        machineId: machine.id,
        categoryId: machine.category_id,
        isKm: measurement.kind === "km",
        logs: data.logs,
        logItems: data.checklistLogItems,
        templates: data.checklistTemplates,
        templateItems: data.checklistTemplateItems,
        alerts: data.checklistAlerts,
        operatorNames,
        timezone: data.companyTimezone,
      }),
      timezone: timeZone,
    };
  });
}
