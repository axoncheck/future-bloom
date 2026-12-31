export const OPEN_ALERT_STATUSES = ["open", "acknowledged"] as const;

export type AlertStatusBucket = "open" | "resolved" | "dismissed" | "other";

function normalize(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** Fonte única de verdade para "alerta aberto" em todas as telas. */
export function isOpenAlertStatus(status: unknown): boolean {
  return (OPEN_ALERT_STATUSES as readonly string[]).includes(normalize(status));
}

export function alertStatusBucket(status: unknown): AlertStatusBucket {
  const value = normalize(status);
  if (isOpenAlertStatus(value)) return "open";
  if (value === "resolved") return "resolved";
  if (value === "dismissed") return "dismissed";
  return "other";
}
