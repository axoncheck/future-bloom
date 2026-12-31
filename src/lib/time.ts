export const DEFAULT_COMPANY_TIMEZONE = "America/Sao_Paulo";

/** Valida um fuso IANA; qualquer valor ausente/inválido cai no default do banco. */
export function safeTimeZone(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return DEFAULT_COMPANY_TIMEZONE;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: raw }).format(new Date());
    return raw;
  } catch {
    return DEFAULT_COMPANY_TIMEZONE;
  }
}

/** Data-calendário YYYY-MM-DD de `now` no fuso informado. */
export function dateKeyInTimeZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}
