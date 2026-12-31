import type { Database } from "@/integrations/supabase/types";
import { ALERT_SEVERITY_META, ALERT_TYPE_LABELS, EMPTY_VALUE, metaFor } from "@/lib/dashboard";
import { supabase } from "@/lib/supabase";
import { dateKeyInTimeZone, DEFAULT_COMPANY_TIMEZONE, safeTimeZone } from "@/lib/time";

type AlertRow = Database["public"]["Tables"]["alerts"]["Row"];
type MachineRow = Database["public"]["Tables"]["machines"]["Row"];

export type AlertItem = Pick<
  AlertRow,
  | "id"
  | "machine_id"
  | "alert_type"
  | "severity"
  | "status"
  | "title"
  | "description"
  | "resolved_at"
  | "created_at"
>;

export type AlertMachine = Pick<MachineRow, "id" | "identifier" | "brand" | "model">;

export type AlertsData = {
  alerts: AlertItem[];
  machines: AlertMachine[];
  fetchedAt: string;
};

export type AlertStatusBucket = "open" | "resolved" | "dismissed" | "other";

export type AlertStatusFilter = "all" | AlertStatusBucket;

export type AlertSeverityFilter = string;

export type AlertView = {
  id: string;
  titleLabel: string;
  descriptionLabel: string;
  machineLabel: string;
  typeKey: string;
  typeLabel: string;
  severityKey: string;
  severityLabel: string;
  severityChip: string;
  statusKey: string;
  statusLabel: string;
  statusChip: string;
  bucket: AlertStatusBucket;
  isOpen: boolean;
  showResolvedAt: boolean;
  dateLabel: string;
  timeLabel: string;
  resolvedAtLabel: string;
  createdAtMs: number | null;
};

export type AlertStatusOption = {
  value: AlertStatusFilter;
  label: string;
};

export type AlertSeverityOption = {
  value: string;
  label: string;
};

export type AlertsSummary = {
  total: number;
  open: number;
  resolved: number;
};

const NEUTRAL_CHIP = "border-border bg-muted/60 text-muted-foreground";

const ALERT_STATUS_META: Record<string, { label: string; chip: string }> = {
  open: {
    label: "Aberto",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  acknowledged: {
    label: "Reconhecido",
    chip: "border-info/25 bg-info/10 text-info",
  },
  resolved: {
    label: "Resolvido",
    chip: "border-success/25 bg-success/10 text-success",
  },
  dismissed: {
    label: "Dispensado",
    chip: NEUTRAL_CHIP,
  },
};

const STATUS_BUCKETS: { value: AlertStatusBucket; label: string }[] = [
  { value: "open", label: "Abertos" },
  { value: "resolved", label: "Resolvidos" },
  { value: "dismissed", label: "Dispensados" },
  { value: "other", label: "Outros" },
];

const ALWAYS_VISIBLE_STATUS_BUCKETS = new Set<AlertStatusBucket>(["open", "resolved"]);

const SEVERITY_DISPLAY_ORDER = ["critical", "high", "medium", "low"];

function assertNoError(error: { message?: string } | null, context: string) {
  if (error) {
    throw new Error(`${context}: ${error.message ?? "erro desconhecido"}`);
  }
}

/**
 * Reads only. Every query goes through the publishable/anon client so RLS
 * remains the single source of access control. No writes, no RPCs.
 */
export async function fetchAlertsData(companyId: string): Promise<AlertsData> {
  const [alertsResult, machinesResult] = await Promise.all([
    supabase
      .from("alerts")
      .select(
        "id, machine_id, alert_type, severity, status, title, description, resolved_at, created_at",
      )
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("machines")
      .select("id, identifier, brand, model")
      .eq("company_id", companyId)
      .order("identifier", { ascending: true, nullsFirst: false })
      .limit(200),
  ]);

  assertNoError(alertsResult.error, "Falha ao carregar alertas");
  assertNoError(machinesResult.error, "Falha ao carregar máquinas");

  return {
    alerts: (alertsResult.data ?? []) as unknown as AlertItem[],
    machines: (machinesResult.data ?? []) as unknown as AlertMachine[],
    fetchedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Datas e horários no fuso da empresa                                        */
/* -------------------------------------------------------------------------- */

function parseTimestamp(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatAlertReferenceDate(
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

export function formatAlertDate(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): string {
  const date = parseTimestamp(value);
  if (!date) return EMPTY_VALUE;
  const tz = safeTimeZone(timeZone);

  const sameYear =
    dateKeyInTimeZone(tz, date).slice(0, 4) === dateKeyInTimeZone(tz, now).slice(0, 4);

  const formatted = new Intl.DateTimeFormat("pt-BR", {
    timeZone: tz,
    day: "2-digit",
    month: "2-digit",
    ...(sameYear ? {} : { year: "2-digit" as const }),
  }).format(date);

  return formatted || EMPTY_VALUE;
}

export function formatAlertTime(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
): string {
  const date = parseTimestamp(value);
  if (!date) return EMPTY_VALUE;

  const formatted = new Intl.DateTimeFormat("pt-BR", {
    timeZone: safeTimeZone(timeZone),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);

  return formatted || EMPTY_VALUE;
}

export function formatAlertDateTime(
  value: unknown,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): string {
  const date = parseTimestamp(value);
  if (!date) return EMPTY_VALUE;
  return `${formatAlertDate(value, timeZone, now)} · ${formatAlertTime(value, timeZone)}`;
}

/* -------------------------------------------------------------------------- */
/* Derived view model, ordering and filters                                   */
/* -------------------------------------------------------------------------- */

function normalizeKey(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanText(value: unknown): string {
  const text = normalizeKey(value);
  return text || EMPTY_VALUE;
}

function alertTypeLabel(value: unknown): string {
  const key = normalizeKey(value);
  if (!key) return EMPTY_VALUE;
  return ALERT_TYPE_LABELS[key] ?? key;
}

function machineLabelFor(machine: AlertMachine | undefined): string {
  if (!machine) return EMPTY_VALUE;

  const identifier = machine.identifier?.trim();
  const model = [machine.brand?.trim(), machine.model?.trim()].filter(Boolean).join(" ");
  const parts = [identifier, model].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(" · ") : EMPTY_VALUE;
}

function bucketForStatus(status: string): AlertStatusBucket {
  if (status === "open" || status === "acknowledged") return "open";
  if (status === "resolved") return "resolved";
  if (status === "dismissed") return "dismissed";
  return "other";
}

function compareAlertViews(a: AlertView, b: AlertView): number {
  if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;

  const timeA = a.createdAtMs ?? Number.NEGATIVE_INFINITY;
  const timeB = b.createdAtMs ?? Number.NEGATIVE_INFINITY;
  if (timeA !== timeB) return timeB - timeA;

  return a.id.localeCompare(b.id);
}

export function buildAlertViews(
  data: AlertsData,
  timeZone: string = DEFAULT_COMPANY_TIMEZONE,
  now: Date = new Date(),
): AlertView[] {
  const machinesById = new Map(data.machines.map((machine) => [machine.id, machine]));

  const views = data.alerts.map((alert): AlertView => {
    const status = normalizeKey(alert.status);
    const statusMeta = status ? ALERT_STATUS_META[status] : undefined;
    const bucket = bucketForStatus(status);
    const severity = normalizeKey(alert.severity);
    const severityMeta = metaFor(ALERT_SEVERITY_META, severity || null);
    const machine = alert.machine_id ? machinesById.get(alert.machine_id) : undefined;
    const createdAt = parseTimestamp(alert.created_at);

    return {
      id: alert.id,
      titleLabel: cleanText(alert.title),
      descriptionLabel: cleanText(alert.description),
      machineLabel: machineLabelFor(machine),
      typeKey: normalizeKey(alert.alert_type) || "unknown",
      typeLabel: alertTypeLabel(alert.alert_type),
      severityKey: severity || "unknown",
      severityLabel: severity ? severityMeta.label || EMPTY_VALUE : EMPTY_VALUE,
      severityChip: severity ? severityMeta.chip : NEUTRAL_CHIP,
      statusKey: status || "unknown",
      statusLabel: statusMeta?.label ?? cleanText(alert.status),
      statusChip: statusMeta?.chip ?? NEUTRAL_CHIP,
      bucket,
      isOpen: bucket === "open",
      showResolvedAt: bucket === "resolved",
      dateLabel: formatAlertDate(alert.created_at, timeZone, now),
      timeLabel: formatAlertTime(alert.created_at, timeZone),
      resolvedAtLabel: formatAlertDateTime(alert.resolved_at, timeZone, now),
      createdAtMs: createdAt ? createdAt.getTime() : null,
    };
  });

  return views.sort(compareAlertViews);
}

export function buildAlertStatusOptions(views: AlertView[]): AlertStatusOption[] {
  const present = new Set(views.map((view) => view.bucket));
  return [
    { value: "all", label: "Todos" },
    ...STATUS_BUCKETS.filter(
      (bucket) => ALWAYS_VISIBLE_STATUS_BUCKETS.has(bucket.value) || present.has(bucket.value),
    ).map((bucket) => ({
      value: bucket.value as AlertStatusFilter,
      label: bucket.label,
    })),
  ];
}

export function buildAlertSeverityOptions(views: AlertView[]): AlertSeverityOption[] {
  const present = new Set(views.map((view) => view.severityKey));
  const ordered = [
    ...SEVERITY_DISPLAY_ORDER.filter((severity) => present.has(severity)),
    ...[...present]
      .filter((severity) => !SEVERITY_DISPLAY_ORDER.includes(severity))
      .sort((a, b) => a.localeCompare(b, "pt-BR")),
  ];

  return [
    { value: "all", label: "Todas" },
    ...ordered.map((severity) => ({
      value: severity,
      label: severity === "unknown" ? EMPTY_VALUE : metaFor(ALERT_SEVERITY_META, severity).label,
    })),
  ];
}

export function filterAlertViews(
  views: AlertView[],
  status: AlertStatusFilter,
  severity: AlertSeverityFilter,
): AlertView[] {
  if (status === "all" && severity === "all") return views;

  return views.filter((view) => {
    if (status !== "all" && view.bucket !== status) return false;
    if (severity !== "all" && view.severityKey !== severity) return false;
    return true;
  });
}

export function summarizeAlerts(views: AlertView[]): AlertsSummary {
  return views.reduce<AlertsSummary>(
    (summary, view) => {
      summary.total += 1;
      if (view.bucket === "open") summary.open += 1;
      else if (view.bucket === "resolved") summary.resolved += 1;
      return summary;
    },
    { total: 0, open: 0, resolved: 0 },
  );
}
