import type { Database } from "@/integrations/supabase/types";
import { EMPTY_VALUE } from "@/lib/dashboard";
import { maskPhone } from "@/lib/masks";
import { supabase } from "@/lib/supabase";

type OperatorRow = Database["public"]["Tables"]["operators"]["Row"];
type MachineRow = Database["public"]["Tables"]["machines"]["Row"];
type DailyLogRow = Database["public"]["Tables"]["daily_logs"]["Row"];

export type OperatorItem = Pick<
  OperatorRow,
  | "id"
  | "name"
  | "phone"
  | "photo_url"
  | "is_active"
  | "notes"
  | "last_interaction_at"
  | "created_at"
>;

export type OperatorMachine = Pick<
  MachineRow,
  "id" | "identifier" | "brand" | "model" | "status" | "is_active" | "current_operator_id"
>;

export type OperatorLog = Pick<
  DailyLogRow,
  | "id"
  | "machine_id"
  | "operator_id"
  | "log_date"
  | "status"
  | "horimeter"
  | "created_at"
  | "completed_at"
>;

export type OperatorsData = {
  operators: OperatorItem[];
  machines: OperatorMachine[];
  logs: OperatorLog[];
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
export async function fetchOperatorsData(companyId: string): Promise<OperatorsData> {
  const [operatorsResult, machinesResult, logsResult] = await Promise.all([
    supabase
      .from("operators")
      .select("id, name, phone, photo_url, is_active, notes, last_interaction_at, created_at")
      .eq("company_id", companyId)
      .order("name", { ascending: true })
      .limit(200),
    supabase
      .from("machines")
      .select("id, identifier, brand, model, status, is_active, current_operator_id")
      .eq("company_id", companyId)
      .order("identifier", { ascending: true, nullsFirst: false })
      .limit(200),
    supabase
      .from("daily_logs")
      .select("id, machine_id, operator_id, log_date, status, horimeter, created_at, completed_at")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .order("log_date", { ascending: false })
      .limit(300),
  ]);

  assertNoError(operatorsResult.error, "Falha ao carregar operadores");
  assertNoError(machinesResult.error, "Falha ao carregar máquinas");
  assertNoError(logsResult.error, "Falha ao carregar diários");

  return {
    operators: (operatorsResult.data ?? []) as unknown as OperatorItem[],
    machines: (machinesResult.data ?? []) as unknown as OperatorMachine[],
    logs: (logsResult.data ?? []) as unknown as OperatorLog[],
    fetchedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Phone masking                                                               */
/* -------------------------------------------------------------------------- */

export type PhoneDisplay = {
  hasPhone: boolean;
  masked: string;
  revealed: string;
};

function nationalPhoneDigits(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  const national =
    digits.startsWith("55") && (digits.length === 12 || digits.length === 13)
      ? digits.slice(2)
      : digits;
  if (national.length !== 10 && national.length !== 11) return null;
  return national;
}

/**
 * Phones are masked by default. The revealed form only formats the national
 * part (DDD + number); a leading country code 55 is never shown as DDD.
 */
export function getPhoneDisplay(value: string | null | undefined): PhoneDisplay {
  const national = nationalPhoneDigits(value);
  if (!national) {
    return { hasPhone: false, masked: EMPTY_VALUE, revealed: EMPTY_VALUE };
  }
  const ddd = national.slice(0, 2);
  const subscriber = national.slice(2);
  const last4 = subscriber.slice(-4);
  const dots = subscriber.length === 9 ? "•••••" : "••••";
  return {
    hasPhone: true,
    masked: `(${ddd}) ${dots}-${last4}`,
    revealed: maskPhone(national),
  };
}

/* -------------------------------------------------------------------------- */
/* Derived view model                                                          */
/* -------------------------------------------------------------------------- */

export type OperatorView = {
  operator: OperatorItem;
  initials: string;
  phone: PhoneDisplay;
  assignedMachines: OperatorMachine[];
  todayLogsCount: number;
  lastLog: OperatorLog | null;
  lastMachine: OperatorMachine | null;
  lastActivityAt: string | null;
};

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isTodayLog(log: OperatorLog, now: Date): boolean {
  const today = localDateKey(now);
  if (log.log_date === today) return true;
  const created = parseDate(log.created_at);
  return created !== null && localDateKey(created) === today;
}

export function operatorInitials(name: string | null | undefined): string {
  const parts = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return EMPTY_VALUE;
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

export function operatorMachineLabel(
  machine: Pick<OperatorMachine, "identifier"> | null | undefined,
): string {
  const identifier = machine?.identifier?.trim();
  return identifier ? `Máquina ${identifier}` : EMPTY_VALUE;
}

export function buildOperatorViews(data: OperatorsData, now: Date = new Date()): OperatorView[] {
  const machinesById = new Map(data.machines.map((machine) => [machine.id, machine]));
  const machinesByOperator = new Map<string, OperatorMachine[]>();
  for (const machine of data.machines) {
    if (!machine.current_operator_id) continue;
    const list = machinesByOperator.get(machine.current_operator_id) ?? [];
    list.push(machine);
    machinesByOperator.set(machine.current_operator_id, list);
  }

  const logsByOperator = new Map<string, OperatorLog[]>();
  for (const log of data.logs) {
    if (!log.operator_id) continue;
    const list = logsByOperator.get(log.operator_id) ?? [];
    list.push(log);
    logsByOperator.set(log.operator_id, list);
  }

  return data.operators.map((operator) => {
    const logs = logsByOperator.get(operator.id) ?? [];
    const lastLog = logs[0] ?? null;
    const lastMachine = lastLog?.machine_id ? (machinesById.get(lastLog.machine_id) ?? null) : null;

    return {
      operator,
      initials: operatorInitials(operator.name),
      phone: getPhoneDisplay(operator.phone),
      assignedMachines: machinesByOperator.get(operator.id) ?? [],
      todayLogsCount: logs.filter((log) => isTodayLog(log, now)).length,
      lastLog,
      lastMachine,
      lastActivityAt: lastLog?.completed_at ?? lastLog?.created_at ?? lastLog?.log_date ?? null,
    };
  });
}
