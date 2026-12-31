import type { Database } from "@/integrations/supabase/types";
import { EMPTY_VALUE, LOG_STATUS_META, formatMeasurement, metaFor } from "@/lib/dashboard";
import {
  itemStatusChip,
  itemStatusKey,
  itemStatusLabel,
  type ChecklistItemStatusKey,
} from "@/lib/machine-checklist";
import { supabase } from "@/lib/supabase";
import { dateKeyInTimeZone, DEFAULT_COMPANY_TIMEZONE, safeTimeZone } from "@/lib/time";
import { checklistDb } from "@/lib/untyped-db";

type MachineRow = Database["public"]["Tables"]["machines"]["Row"];
type OperatorRow = Database["public"]["Tables"]["operators"]["Row"];

export type ChecklistLog = {
  id: string;
  machine_id: string | null;
  operator_id: string | null;
  log_date: string | null;
  status: string | null;
  horimeter: number | null;
  start_horimeter: number | null;
  end_horimeter: number | null;
  checklist_mode?: string | null;
  template_id?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  summary?: string | null;
  observations?: string | null;
};

export type ChecklistLogItem = {
  id: string;
  daily_log_id: string;
  template_item_id?: string | null;
  item_name?: string | null;
  response_value?: string | null;
  is_within_normal?: boolean | null;
  ai_notes?: string | null;
  created_at?: string | null;
};

export type ChecklistMachine = Pick<MachineRow, "id" | "identifier" | "brand" | "model">;

export type ChecklistOperator = Pick<OperatorRow, "id" | "name">;

export type ChecklistsData = {
  logs: ChecklistLog[];
  machines: ChecklistMachine[];
  operators: ChecklistOperator[];
  items: ChecklistLogItem[];
  fetchedAt: string;
};

export type ChecklistDetailItemView = {
  id: string;
  name: string;
  statusKey: ChecklistItemStatusKey;
  statusLabel: string;
  statusChip: string;
  observation: string | null;
};

export type ChecklistView = {
  id: string;
  dateKey: string | null;
  dateLabel: string;
  statusKey: string;
  statusLabel: string;
  statusChip: string;
  machineLabel: string;
  operatorLabel: string;
  modeLabel: string;
  startedAtLabel: string;
  completedAtLabel: string;
  summary: string | null;
  horimeterLabel: string;
  startHorimeterLabel: string;
  endHorimeterLabel: string;
  items: ChecklistDetailItemView[];
};

export type ChecklistStatusOption = {
  value: string;
  label: string;
};

export const CHECKLIST_PERIOD_OPTIONS = [
  { value: "all", label: "Todo período" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "month", label: "Este mês" },
] as const;

export type ChecklistPeriodFilter = (typeof CHECKLIST_PERIOD_OPTIONS)[number]["value"];

const STATUS_DISPLAY_ORDER = ["in_progress", "pending", "partial", "completed", "missed"];

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function assertNoError(error: { message?: string } | null, context: string) {
  if (error) {
    throw new Error(`${context}: ${error.message ?? "erro desconhecido"}`);
  }
}

/**
 * Reads only. Every query goes through the publishable/anon client so RLS
 * remains the single source of access control. No writes, no RPCs.
 */
export async function fetchChecklistsData(companyId: string): Promise<ChecklistsData> {
  const [logsResult, machinesResult, operatorsResult] = await Promise.all([
    supabase
      .from("daily_logs")
      .select(
        "id, machine_id, operator_id, log_date, status, horimeter, start_horimeter, end_horimeter, checklist_mode, template_id, started_at, completed_at, summary, observations",
      )
      .eq("company_id", companyId)
      .order("log_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("machines")
      .select("id, identifier, brand, model")
      .eq("company_id", companyId)
      .order("identifier", { ascending: true, nullsFirst: false })
      .limit(200),
    supabase
      .from("operators")
      .select("id, name")
      .eq("company_id", companyId)
      .order("name", { ascending: true })
      .limit(200),
  ]);

  assertNoError(logsResult.error, "Falha ao carregar checklists");
  assertNoError(machinesResult.error, "Falha ao carregar máquinas");
  assertNoError(operatorsResult.error, "Falha ao carregar operadores");

  const logs = (logsResult.data ?? []) as unknown as ChecklistLog[];
  const logIds = logs.map((log) => log.id).filter(Boolean);
  const items: ChecklistLogItem[] = [];
  // IDs em blocos para não estourar o tamanho da URL do PostgREST.
  for (let offset = 0; offset < logIds.length; offset += 100) {
    const chunk = logIds.slice(offset, offset + 100);
    const itemsResult = await checklistDb
      .from<ChecklistLogItem>("daily_log_items")
      .select(
        "id, daily_log_id, template_item_id, item_name, response_value, is_within_normal, ai_notes, created_at",
      )
      .in("daily_log_id", chunk)
      .order("created_at", { ascending: true })
      .limit(5000);
    assertNoError(itemsResult.error, "Falha ao carregar itens dos checklists");
    items.push(...((itemsResult.data ?? []) as unknown as ChecklistLogItem[]));
  }

  return {
    logs,
    machines: (machinesResult.data ?? []) as unknown as ChecklistMachine[],
    operators: (operatorsResult.data ?? []) as unknown as ChecklistOperator[],
    items,
    fetchedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Datas no fuso da empresa                                                    */
/* -------------------------------------------------------------------------- */

/** Validates a date-only `YYYY-MM-DD` calendar key without applying UTC shifts. */
function parseChecklistDateKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = DATE_KEY_PATTERN.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const check = new Date(0);
  check.setUTCHours(0, 0, 0, 0);
  check.setUTCFullYear(year, month - 1, day);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function formatChecklistReferenceDate(
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): string {
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatChecklistDate(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): string {
  const key = parseChecklistDateKey(value);
  if (!key) return EMPTY_VALUE;
  const tz = safeTimeZone(timeZone);

  // Meio-dia UTC evita trocar o dia-calendário em fusos brasileiros.
  const middayUtc = new Date(`${key}T12:00:00.000Z`);
  if (Number.isNaN(middayUtc.getTime())) return EMPTY_VALUE;

  const sameYear = key.slice(0, 4) === dateKeyInTimeZone(tz, now).slice(0, 4);
  const options: Intl.DateTimeFormatOptions = {
    timeZone: tz,
    day: "2-digit",
    month: "2-digit",
  };
  if (!sameYear) options.year = "2-digit";

  const formatted = new Intl.DateTimeFormat("pt-BR", options).format(middayUtc);
  return formatted || EMPTY_VALUE;
}

export function formatChecklistTime(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
): string {
  if (typeof value !== "string" || value.trim() === "") return EMPTY_VALUE;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return EMPTY_VALUE;

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function shiftDateKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  const shiftedYear = String(shifted.getUTCFullYear()).padStart(4, "0");
  const shiftedMonth = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const shiftedDay = String(shifted.getUTCDate()).padStart(2, "0");
  return `${shiftedYear}-${shiftedMonth}-${shiftedDay}`;
}

function periodBounds(
  period: ChecklistPeriodFilter,
  timeZone: string,
  now: Date,
): { from: string; to: string } | null {
  if (period === "all") return null;

  const today = dateKeyInTimeZone(timeZone, now);
  if (period === "month") {
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }

  const daysBack = period === "7d" ? 6 : 29;
  return { from: shiftDateKey(today, -daysBack), to: today };
}

/* -------------------------------------------------------------------------- */
/* Derived view model and filters                                              */
/* -------------------------------------------------------------------------- */

function normalizeStatus(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function machineLabelFor(machine: ChecklistMachine | undefined): string {
  if (!machine) return EMPTY_VALUE;

  const identifier = machine.identifier?.trim();
  const model = [machine.brand?.trim(), machine.model?.trim()].filter(Boolean).join(" ");
  const parts = [identifier, model].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(" · ") : EMPTY_VALUE;
}

export function buildChecklistStatusOptions(logs: ChecklistLog[]): ChecklistStatusOption[] {
  const present = new Set<string>();
  for (const log of logs) {
    const status = normalizeStatus(log.status);
    if (status) present.add(status);
  }

  const ordered = [
    ...STATUS_DISPLAY_ORDER.filter((status) => present.has(status)),
    ...[...present]
      .filter((status) => !STATUS_DISPLAY_ORDER.includes(status))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
  ];

  return [
    { value: "all", label: "Todos" },
    ...ordered.map((status) => ({ value: status, label: metaFor(LOG_STATUS_META, status).label })),
  ];
}

export function buildChecklistViews(
  data: ChecklistsData,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): ChecklistView[] {
  const machinesById = new Map(data.machines.map((machine) => [machine.id, machine]));
  const operatorsById = new Map(data.operators.map((operator) => [operator.id, operator]));
  const itemsByLog = new Map<string, ChecklistLogItem[]>();
  for (const item of data.items ?? []) {
    if (!item?.daily_log_id) continue;
    const list = itemsByLog.get(item.daily_log_id) ?? [];
    list.push(item);
    itemsByLog.set(item.daily_log_id, list);
  }

  return data.logs.map((log) => {
    const status = normalizeStatus(log.status);
    const statusMeta = metaFor(LOG_STATUS_META, status);
    const machine = log.machine_id ? machinesById.get(log.machine_id) : undefined;
    const operator = log.operator_id ? operatorsById.get(log.operator_id) : undefined;
    const operatorName = operator?.name?.trim();
    const mode = normalizeStatus(log.checklist_mode);
    const modeLabel = mode === "custom" ? "Personalizado" : "Livre";
    const detailItems = (itemsByLog.get(log.id) ?? []).map((item) => {
      const statusKey = itemStatusKey(item.response_value, item.is_within_normal);
      return {
        id: item.id,
        name: item.item_name?.trim() || "Item sem nome",
        statusKey,
        statusLabel: itemStatusLabel(item.response_value, item.is_within_normal),
        statusChip: itemStatusChip(item.response_value, item.is_within_normal),
        observation: item.ai_notes?.trim() || null,
      };
    });

    return {
      id: log.id,
      dateKey: parseChecklistDateKey(log.log_date),
      dateLabel: formatChecklistDate(log.log_date, timeZone, now),
      statusKey: status || "unknown",
      statusLabel: statusMeta.label || EMPTY_VALUE,
      statusChip: statusMeta.chip,
      machineLabel: machineLabelFor(machine),
      operatorLabel: operatorName || EMPTY_VALUE,
      modeLabel,
      startedAtLabel: formatChecklistTime(log.started_at, timeZone),
      completedAtLabel: formatChecklistTime(log.completed_at, timeZone),
      summary: log.summary?.trim() || log.observations?.trim() || null,
      horimeterLabel: formatMeasurement(log.horimeter, "h"),
      startHorimeterLabel: formatMeasurement(log.start_horimeter, "h"),
      endHorimeterLabel: formatMeasurement(log.end_horimeter, "h"),
      items: detailItems,
    };
  });
}

export function filterChecklistViews(
  views: ChecklistView[],
  status: string,
  period: ChecklistPeriodFilter,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): ChecklistView[] {
  if (status === "all" && period === "all") return views;

  const bounds = periodBounds(period, timeZone, now);
  return views.filter((view) => {
    if (status !== "all" && view.statusKey !== status) return false;
    if (!bounds) return true;
    if (!view.dateKey) return false;
    return view.dateKey >= bounds.from && view.dateKey <= bounds.to;
  });
}
