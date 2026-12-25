import type { Database } from "@/integrations/supabase/types";
import { EMPTY_VALUE, formatCount, toFiniteNumber } from "@/lib/dashboard";
import { maskCNPJ, PLAN_OPTIONS, unmask } from "@/lib/masks";
import { supabase } from "@/lib/supabase";

type CompanyRow = Database["public"]["Tables"]["companies"]["Row"];

/**
 * "Checklists hoje" is resolved against the local calendar date of the
 * operation (America/Cuiaba), never against UTC. `daily_logs.log_date` is a
 * local calendar date, so it is compared directly with the local date key.
 */
export const CHECKLIST_TIMEZONE = "America/Cuiaba";

export type CompanyOverviewItem = Pick<
  CompanyRow,
  | "id"
  | "name"
  | "legal_name"
  | "document"
  | "plan_type"
  | "status"
  | "is_active"
  | "created_at"
  | "address_city"
  | "address_state"
>;

export type CompanyCounters = {
  machines: number | null;
  operators: number | null;
  todayChecklists: number | null;
  openAlerts: number | null;
};

export type CompanyOverview = {
  company: CompanyOverviewItem;
  counters: CompanyCounters;
};

export type CompaniesOverviewData = {
  companies: CompanyOverview[];
  referenceDate: string;
  fetchedAt: string;
};

const COMPANY_COLUMNS =
  "id, name, legal_name, document, plan_type, status, is_active, created_at, address_city, address_state";

function assertNoError(error: { message?: string } | null, context: string) {
  if (error) {
    throw new Error(`${context}: ${error.message ?? "erro desconhecido"}`);
  }
}

/** Returns the calendar date (YYYY-MM-DD) of `now` in the given IANA timezone. */
export function dateKeyInTimeZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

type CountResponse = { count?: number | null; error?: unknown } | null | undefined;

/**
 * Exact count via HEAD. Any transport/RLS/parse failure resolves to null so the
 * UI renders "—" instead of inventing a zero.
 */
async function safeCount(builder: PromiseLike<unknown>): Promise<number | null> {
  try {
    const result = (await builder) as CountResponse;
    if (!result || result.error) return null;
    const parsed = toFiniteNumber(result.count);
    if (parsed === null || parsed < 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function fetchCompanyCounters(
  companyId: string,
  referenceDate: string,
): Promise<CompanyCounters> {
  const [machines, operators, todayChecklists, openAlerts] = await Promise.all([
    safeCount(
      supabase
        .from("machines")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId),
    ),
    safeCount(
      supabase
        .from("operators")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId),
    ),
    safeCount(
      supabase
        .from("daily_logs")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .eq("log_date", referenceDate),
    ),
    safeCount(
      supabase
        .from("alerts")
        .select("id", { count: "exact", head: true })
        .eq("company_id", companyId)
        .in("status", ["open", "acknowledged"]),
    ),
  ]);

  return { machines, operators, todayChecklists, openAlerts };
}

/**
 * Reads only. Every query goes through the publishable/anon client so RLS
 * remains the single source of access control. No writes, no RPCs, no schema
 * or policy changes.
 */
export async function fetchCompaniesOverview(
  now: Date = new Date(),
): Promise<CompaniesOverviewData> {
  const referenceDate = dateKeyInTimeZone(CHECKLIST_TIMEZONE, now);

  const { data, error } = await supabase
    .from("companies")
    .select(COMPANY_COLUMNS)
    .order("name", { ascending: true });

  assertNoError(error, "Falha ao carregar empresas");

  const rows = (data ?? []) as unknown as CompanyOverviewItem[];
  const companies = await Promise.all(
    rows.map(async (company) => ({
      company,
      counters: await fetchCompanyCounters(company.id, referenceDate),
    })),
  );

  return { companies, referenceDate, fetchedAt: new Date().toISOString() };
}

/* -------------------------------------------------------------------------- */
/* CNPJ masking — masked by default, placeholder (all zeros) is invalid.      */
/* -------------------------------------------------------------------------- */

export type CnpjDisplay = {
  hasCnpj: boolean;
  masked: string;
  revealed: string;
};

const MASKED_CNPJ = "••.•••.•••/••••-••";
const PLACEHOLDER_CNPJ = "00000000000000";

export function getCnpjDisplay(value: string | null | undefined): CnpjDisplay {
  const digits = value ? unmask(value) : "";
  // Missing, incomplete or placeholder-only documents are not real CNPJs:
  // they render "—" and expose no reveal control.
  if (digits.length !== 14 || digits === PLACEHOLDER_CNPJ) {
    return { hasCnpj: false, masked: EMPTY_VALUE, revealed: EMPTY_VALUE };
  }
  return {
    hasCnpj: true,
    masked: MASKED_CNPJ,
    revealed: maskCNPJ(digits),
  };
}

/* -------------------------------------------------------------------------- */
/* Presentation helpers                                                        */
/* -------------------------------------------------------------------------- */

export type CompanyStatusInfo = {
  label: string;
  inactive: boolean;
};

const INACTIVE_STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  rejected: "Rejeitada",
  inactive: "Inativa",
  suspended: "Suspensa",
  canceled: "Cancelada",
  cancelled: "Cancelada",
};

export function isCompanyInactive(
  company: Pick<CompanyOverviewItem, "is_active" | "status">,
): boolean {
  const status = company.status?.trim().toLowerCase() ?? null;
  return !company.is_active || (status !== null && status !== "active");
}

export function getCompanyStatus(
  company: Pick<CompanyOverviewItem, "is_active" | "status">,
): CompanyStatusInfo {
  if (!isCompanyInactive(company)) return { label: "Ativa", inactive: false };
  const status = company.status?.trim().toLowerCase() ?? "";
  return { label: INACTIVE_STATUS_LABELS[status] ?? "Inativa", inactive: true };
}

export function getPlanLabel(planType: string | null | undefined): string {
  const value = planType?.trim();
  if (!value) return EMPTY_VALUE;
  return PLAN_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function formatCompanyName(name: string | null | undefined): string {
  const trimmed = name?.trim();
  return trimmed ? trimmed : EMPTY_VALUE;
}

export function formatCompanyLocation(
  company: Pick<CompanyOverviewItem, "address_city" | "address_state">,
): string {
  const city = company.address_city?.trim() ?? "";
  const state = company.address_state?.trim() ?? "";
  if (city && state) return `${city} · ${state}`;
  return city || state || EMPTY_VALUE;
}

/* -------------------------------------------------------------------------- */
/* Search by name (accent/case insensitive)                                    */
/* -------------------------------------------------------------------------- */

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function filterCompaniesByName(
  companies: CompanyOverview[],
  query: string,
): CompanyOverview[] {
  const needle = normalizeSearchText(query);
  if (!needle) return companies;
  return companies.filter((item) => normalizeSearchText(item.company.name).includes(needle));
}

/* -------------------------------------------------------------------------- */
/* Counter presentation                                                        */
/* -------------------------------------------------------------------------- */

export type CompanyCounterKind = "machines" | "operators" | "todayChecklists" | "openAlerts";

/**
 * Safe counter text: real zero renders "0"; missing/failed counts render "—".
 * No percentage is derived anywhere, so no red "0%" state can exist.
 */
export function formatCompanyCounter(value: unknown): string {
  return formatCount(value);
}

export function companyCounterHint(kind: CompanyCounterKind, value: number | null): string {
  if (value === null) return EMPTY_VALUE;
  switch (kind) {
    case "machines":
      return value === 0 ? "Nenhuma cadastrada" : "Frota da empresa";
    case "operators":
      return value === 0 ? "Nenhum cadastrado" : "Equipe de campo";
    case "todayChecklists":
      return value === 0 ? "Nenhum registro hoje" : "Registros de hoje";
    case "openAlerts":
      return value === 0 ? "Nada em aberto" : value === 1 ? "Alerta aberto" : "Alertas abertos";
  }
}
