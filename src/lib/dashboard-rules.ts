import { dateKeyInTimeZone, DEFAULT_COMPANY_TIMEZONE, safeTimeZone } from "./time.ts";

type ComplianceStatsLike = {
  compliance_rate?: number | null;
  today_checklists?: {
    total?: number | null;
    completed?: number | null;
  } | null;
};

type ComplianceLogLike = {
  status?: string | null;
  log_date?: string | null;
  created_at?: string | null;
};

function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function countTodayInProgress(
  logs: ComplianceLogLike[],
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
 * Conformidade HONESTA do dia:
 * - sem checklist hoje => null ("—"/sem dados), nunca 100% histórico;
 * - com checklists hoje => concluídos de hoje / total de hoje (inclui andamento).
 * O compliance_rate da RPC é histórico e não pode ser exibido como "de hoje".
 */
export function resolveCompliance(
  stats: ComplianceStatsLike,
  logs: ComplianceLogLike[],
): number | null {
  const closedTotal = toNumber(stats.today_checklists?.total);
  const closedCompleted = toNumber(stats.today_checklists?.completed);
  if (closedTotal === null || closedCompleted === null) return null;

  const todayTotal = closedTotal + countTodayInProgress(logs);
  if (todayTotal <= 0) return null;

  const completed = Math.min(todayTotal, Math.max(0, closedCompleted));
  return Math.round((completed / todayTotal) * 1000) / 10;
}
