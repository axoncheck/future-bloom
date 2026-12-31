// View model puro da aba Checklist do painel da máquina.
// Sem imports de runtime para também ser testável via Node (type stripping).

export const DEFAULT_COMPANY_TIMEZONE = "America/Sao_Paulo";
export const CHECKLIST_RECENT_HISTORY_LIMIT = 8;
export const FREE_MODE_LABEL = "Livre";
export const CUSTOM_MODE_LABEL = "Personalizado";
export const CHECKLIST_EDITOR_NOTICE =
  "Modelo em modo somente leitura aqui. O editor do modelo fica na aba Checklist Personalizado do menu.";

export type MachineChecklistModeKey = "free" | "custom";
export type ChecklistItemStatusKey = "ok" | "atencao" | "critico" | "other";

export type RawChecklistTemplate = {
  id: string;
  company_id: string | null;
  category_id: string | null;
  name: string | null;
  description?: string | null;
  is_system?: boolean | null;
  is_active?: boolean | null;
  created_at?: string | null;
};

export type RawChecklistTemplateItem = {
  id: string;
  template_id: string;
  question: string | null;
  field_type?: string | null;
  required?: boolean | null;
  order_index?: number | null;
  alert_severity?: string | null;
  alert_if?: unknown;
  is_active?: boolean | null;
  created_at?: string | null;
};

export type RawDailyLogItem = {
  id: string;
  daily_log_id: string;
  template_item_id?: string | null;
  item_name?: string | null;
  response_value?: string | null;
  response_type?: string | null;
  is_within_normal?: boolean | null;
  ai_notes?: string | null;
  created_at?: string | null;
};

export type RawMachineChecklistLog = {
  id: string;
  machine_id: string | null;
  operator_id: string | null;
  log_date?: string | null;
  status?: string | null;
  checklist_mode?: string | null;
  template_id?: string | null;
  horimeter?: number | null;
  start_horimeter?: number | null;
  end_horimeter?: number | null;
  odometer?: number | null;
  start_odometer?: number | null;
  end_odometer?: number | null;
  worked_hours?: number | null;
  worked_km?: number | null;
  summary?: string | null;
  observations?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
};

export type RawChecklistAlert = {
  id: string;
  daily_log_id?: string | null;
  machine_id?: string | null;
  alert_type?: string | null;
  severity?: string | null;
  status?: string | null;
  title?: string | null;
  description?: string | null;
  created_at?: string | null;
};

export type TemplateItemCriticalityKey = "critical" | "attention" | "low" | "normal";

export type TemplateItemView = {
  id: string;
  order: number;
  orderIndex: number;
  question: string;
  required: boolean;
  requiredLabel: string;
  criticalityKey: TemplateItemCriticalityKey;
  criticalityLabel: string;
  criticalityChip: string;
};

export type ChecklistLogItemView = {
  id: string;
  templateItemId: string | null;
  name: string;
  statusKey: ChecklistItemStatusKey;
  statusLabel: string;
  statusChip: string;
  observation: string | null;
  isProblem: boolean;
};

export type ChecklistPendingItemView = {
  id: string;
  order: number;
  name: string;
};

export type ChecklistProblemView = {
  id: string;
  source: "item" | "alert";
  title: string;
  detail: string | null;
  severityKey: string;
  severityLabel: string;
  severityChip: string;
  statusKey: string;
  statusLabel: string;
};

export type ChecklistLogView = {
  id: string;
  machineId: string | null;
  modeKey: MachineChecklistModeKey;
  modeLabel: string;
  statusKey: string;
  statusLabel: string;
  statusChip: string;
  isOngoing: boolean;
  operatorName: string;
  dateLabel: string;
  startedAtLabel: string;
  completedAtLabel: string;
  timezone: string;
  initialMeasurementLabel: string;
  finalMeasurementLabel: string;
  measurementLabel: string;
  workedLabel: string | null;
  items: ChecklistLogItemView[];
  checkedCount: number;
  pendingMandatoryItems: ChecklistPendingItemView[];
  problems: ChecklistProblemView[];
  observations: string | null;
};

export type MachineChecklistView = {
  modeKey: MachineChecklistModeKey;
  modeLabel: string;
  modeDescription: string;
  templateId: string | null;
  templateName: string | null;
  templateItems: TemplateItemView[];
  ongoing: ChecklistLogView[];
  history: ChecklistLogView[];
  historyTotal: number;
  timezone: string;
  editorNotice: string;
};

const EMPTY_VALUE = "—";

const ITEM_STATUS_META: Record<ChecklistItemStatusKey, { label: string; chip: string }> = {
  ok: {
    label: "OK",
    chip: "border-success/25 bg-success/10 text-success",
  },
  atencao: {
    label: "Atenção",
    chip: "border-primary/30 bg-primary/10 text-primary",
  },
  critico: {
    label: "Crítico",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  other: {
    label: "Registrado",
    chip: "border-border bg-muted/60 text-muted-foreground",
  },
};

const TEMPLATE_CRITICALITY_META: Record<
  TemplateItemCriticalityKey,
  { label: string; chip: string }
> = {
  critical: {
    label: "Crítico",
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  attention: {
    label: "Atenção",
    chip: "border-primary/30 bg-primary/10 text-primary",
  },
  low: {
    label: "Baixa",
    chip: "border-info/25 bg-info/10 text-info",
  },
  normal: {
    label: "Normal",
    chip: "border-border bg-muted/60 text-muted-foreground",
  },
};

const LOG_STATUS_META: Record<string, { label: string; chip: string }> = {
  in_progress: {
    label: "Em andamento",
    chip: "border-info/25 bg-info/10 text-info",
  },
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
};

const ALERT_SEVERITY_META: Record<string, { label: string; chip: string }> = {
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

const ALERT_STATUS_LABEL: Record<string, string> = {
  open: "Aberto",
  acknowledged: "Reconhecido",
  resolved: "Resolvido",
  dismissed: "Dispensado",
};

const NEUTRAL_CHIP = "border-border bg-muted/60 text-muted-foreground";

function stripAccents(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function parseTimestamp(value: unknown): number | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  const time = date.getTime();
  return Number.isNaN(time) ? null : time;
}

export function safeCompanyTimezone(timezone: unknown): string {
  const value = cleanText(timezone);
  if (!value) return DEFAULT_COMPANY_TIMEZONE;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return DEFAULT_COMPANY_TIMEZONE;
  }
}

export function formatCompanyDateTime(value: unknown, timezone: string): string {
  if (typeof value !== "string" || !value.trim()) return EMPTY_VALUE;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return EMPTY_VALUE;
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: safeCompanyTimezone(timezone),
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(date)
      .replace(",", "");
  } catch {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: DEFAULT_COMPANY_TIMEZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
}

export function formatCompanyDate(value: unknown, timezone: string): string {
  if (typeof value !== "string" || !value.trim()) return EMPTY_VALUE;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return EMPTY_VALUE;
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: safeCompanyTimezone(timezone),
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: DEFAULT_COMPANY_TIMEZONE,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(date);
  }
}

export function formatMeasurementNumber(value: unknown, unit: "h" | "km"): string {
  const number = toFiniteNumber(value);
  if (number === null) return EMPTY_VALUE;
  const formatted = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(number);
  return `${formatted} ${unit}`;
}

export function itemStatusKey(
  value: unknown,
  isWithinNormal?: boolean | null,
): ChecklistItemStatusKey {
  const normalized = stripAccents(value).trim().replace(/\s+/g, " ");
  let key: ChecklistItemStatusKey = "other";

  if (normalized) {
    if (
      /^(ok|normal|true|sim|conforme|bom|boa|tranquilo|positivo|feito|trocado|troquei|substituido|novo|nova|cheio|cheia)$/.test(
        normalized,
      ) ||
      /\b(tudo ok|tudo certo|esta ok|esta bom|sem problema|nao tem problema)\b/.test(normalized)
    ) {
      key = "ok";
    } else if (
      /^(critico|critical|problema|urgente|nao|nao ok|nao esta ok|false|quebrado|quebrada|vazando|vazamento|ruim|baixo|baixa|seco|seca|sem)$/.test(
        normalized,
      ) ||
      /\b(critico|critical|problema|urgente|quebr\w*|vazand\w*|vazamento|nao ok|nao esta ok|nao funciona\w*|faltando|ruim|baixo|baixa|seco|seca|sem)\b/.test(
        normalized,
      )
    ) {
      key = "critico";
    } else if (
      /^(atencao|attention|warning|medio|media|desgastado|desgastada|observar|monitorar|acompanhar)$/.test(
        normalized,
      ) ||
      /\b(atencao|attention|warning|desgast\w*|meio|velho|velha|observar|monitorar|acompanhar|no limite)\b/.test(
        normalized,
      )
    ) {
      key = "atencao";
    }
  }

  if ((key === "other" || key === "ok") && isWithinNormal === false) return "atencao";
  return key;
}

export function itemStatusLabel(value: unknown, isWithinNormal?: boolean | null): string {
  return ITEM_STATUS_META[itemStatusKey(value, isWithinNormal)].label;
}

export function itemStatusChip(value: unknown, isWithinNormal?: boolean | null): string {
  return ITEM_STATUS_META[itemStatusKey(value, isWithinNormal)].chip;
}

export function criticalityForTemplateItem(
  item: RawChecklistTemplateItem,
): TemplateItemCriticalityKey {
  const severity = stripAccents(item.alert_severity).trim();
  if (["critical", "critico", "high", "alta"].includes(severity)) return "critical";
  if (["medium", "medio", "attention", "atencao"].includes(severity)) return "attention";
  if (["low", "baixa"].includes(severity)) return "low";
  return "normal";
}

function sortedTemplateItems(items: RawChecklistTemplateItem[]): RawChecklistTemplateItem[] {
  return [...items].sort((a, b) => {
    const orderA = toFiniteNumber(a.order_index);
    const orderB = toFiniteNumber(b.order_index);
    const safeA = orderA === null ? Number.MAX_SAFE_INTEGER : orderA;
    const safeB = orderB === null ? Number.MAX_SAFE_INTEGER : orderB;
    if (safeA !== safeB) return safeA - safeB;
    const byQuestion = cleanText(a.question).localeCompare(cleanText(b.question), "pt-BR");
    if (byQuestion !== 0) return byQuestion;
    return String(a.id).localeCompare(String(b.id));
  });
}

export function templateItemViews(items: RawChecklistTemplateItem[]): TemplateItemView[] {
  return sortedTemplateItems(items).map((item, index) => {
    const criticalityKey = criticalityForTemplateItem(item);
    const meta = TEMPLATE_CRITICALITY_META[criticalityKey];
    const required = item.required !== false;
    const orderIndex = toFiniteNumber(item.order_index) ?? 0;
    return {
      id: item.id,
      order: index + 1,
      orderIndex,
      question: cleanText(item.question) || "Item sem nome",
      required,
      requiredLabel: required ? "Obrigatório" : "Opcional",
      criticalityKey,
      criticalityLabel: meta.label,
      criticalityChip: meta.chip,
    };
  });
}

export function resolveMachineTemplate(
  companyId: string,
  categoryId: string | null | undefined,
  templates: RawChecklistTemplate[],
): RawChecklistTemplate | null {
  if (!companyId || !categoryId) return null;
  return (
    templates
      .filter(
        (template) =>
          template.company_id === companyId &&
          template.category_id === categoryId &&
          template.is_active !== false,
      )
      .sort(
        (a, b) =>
          cleanText(a.name).localeCompare(cleanText(b.name), "pt-BR") ||
          String(a.id).localeCompare(String(b.id)),
      )[0] ?? null
  );
}

function resolveLogMode(log: RawMachineChecklistLog): MachineChecklistModeKey {
  const explicit = stripAccents(log.checklist_mode).trim();
  if (explicit === "free") return "free";
  if (explicit === "custom") return "custom";
  return log.template_id ? "custom" : "free";
}

function logStatusMeta(statusKey: string): { label: string; chip: string } {
  return LOG_STATUS_META[statusKey] ?? { label: statusKey || EMPTY_VALUE, chip: NEUTRAL_CHIP };
}

function logStartedAtLabel(log: RawMachineChecklistLog, timezone: string): string {
  if (log.started_at) return formatCompanyDateTime(log.started_at, timezone);
  if (log.created_at) return formatCompanyDateTime(log.created_at, timezone);
  if (log.log_date) return formatCompanyDate(log.log_date, timezone);
  return EMPTY_VALUE;
}

function logCompletedAtLabel(log: RawMachineChecklistLog, timezone: string): string {
  return log.completed_at ? formatCompanyDateTime(log.completed_at, timezone) : EMPTY_VALUE;
}

function measurementValues(
  log: RawMachineChecklistLog,
  isKm: boolean,
  isOngoing: boolean,
): { initial: number | null; final: number | null; worked: number | null } {
  const initial = isKm
    ? (toFiniteNumber(log.start_odometer) ?? toFiniteNumber(log.odometer))
    : (toFiniteNumber(log.start_horimeter) ?? toFiniteNumber(log.horimeter));
  const explicitFinal = isKm ? toFiniteNumber(log.end_odometer) : toFiniteNumber(log.end_horimeter);
  const fallbackFinal = isKm ? toFiniteNumber(log.odometer) : toFiniteNumber(log.horimeter);
  const final = explicitFinal ?? (isOngoing ? null : fallbackFinal);
  const explicitWorked = isKm ? toFiniteNumber(log.worked_km) : toFiniteNumber(log.worked_hours);
  const computedWorked =
    initial !== null && final !== null && final >= initial ? final - initial : null;
  return { initial, final, worked: explicitWorked ?? computedWorked };
}

function buildLogProblems(
  items: ChecklistLogItemView[],
  alerts: RawChecklistAlert[],
): ChecklistProblemView[] {
  const itemProblems: ChecklistProblemView[] = items
    .filter((item) => item.isProblem)
    .map((item) => {
      const critical = item.statusKey === "critico";
      return {
        id: `item-${item.id}`,
        source: "item" as const,
        title: item.name,
        detail: item.observation,
        severityKey: critical ? "critical" : "medium",
        severityLabel: critical ? "Crítico" : "Atenção",
        severityChip: item.statusChip,
        statusKey: item.statusKey,
        statusLabel: item.statusLabel,
      };
    });

  const alertProblems: ChecklistProblemView[] = alerts.map((alert) => {
    const severityKey = stripAccents(alert.severity).trim() || "unknown";
    const severityMeta = ALERT_SEVERITY_META[severityKey] ?? {
      label: cleanText(alert.severity) || EMPTY_VALUE,
      chip: NEUTRAL_CHIP,
    };
    const statusKey = stripAccents(alert.status).trim() || "unknown";
    return {
      id: `alert-${alert.id}`,
      source: "alert" as const,
      title: cleanText(alert.title) || "Alerta",
      detail: cleanText(alert.description) || null,
      severityKey,
      severityLabel: severityMeta.label,
      severityChip: severityMeta.chip,
      statusKey,
      statusLabel: ALERT_STATUS_LABEL[statusKey] ?? (cleanText(alert.status) || EMPTY_VALUE),
    };
  });

  return [...itemProblems, ...alertProblems];
}

export function buildMachineChecklistView({
  companyId,
  machineId = null,
  categoryId = null,
  isKm = false,
  logs,
  logItems,
  templates,
  templateItems,
  alerts = [],
  operatorNames = new Map<string, string>(),
  timezone = DEFAULT_COMPANY_TIMEZONE,
  recentLimit = CHECKLIST_RECENT_HISTORY_LIMIT,
}: {
  companyId: string;
  machineId?: string | null;
  categoryId?: string | null;
  isKm?: boolean;
  logs: RawMachineChecklistLog[];
  logItems: RawDailyLogItem[];
  templates: RawChecklistTemplate[];
  templateItems: RawChecklistTemplateItem[];
  alerts?: RawChecklistAlert[];
  operatorNames?: Map<string, string>;
  timezone?: string | null;
  recentLimit?: number;
}): MachineChecklistView {
  const resolvedTimezone = safeCompanyTimezone(timezone);
  const ownTemplates = templates.filter((template) => template.company_id === companyId);
  const ownTemplatesById = new Map(ownTemplates.map((template) => [template.id, template]));
  const currentTemplate = resolveMachineTemplate(companyId, categoryId, ownTemplates);
  // Item desativado não é vigente: não aparece no modelo atual nem é cobrado
  // como pendência. O histórico continua usando o snapshot de daily_log_items.
  const activeTemplateItems = templateItems.filter((item) => item.is_active !== false);
  const currentTemplateItems = currentTemplate
    ? sortedTemplateItems(
        activeTemplateItems.filter((item) => item.template_id === currentTemplate.id),
      )
    : [];

  const ownTemplateItemsById = new Map<string, RawChecklistTemplateItem>();
  for (const item of activeTemplateItems) {
    if (ownTemplatesById.has(item.template_id)) ownTemplateItemsById.set(item.id, item);
  }

  const itemsByLog = new Map<string, RawDailyLogItem[]>();
  for (const item of logItems) {
    if (!item?.daily_log_id) continue;
    const list = itemsByLog.get(item.daily_log_id) ?? [];
    list.push(item);
    itemsByLog.set(item.daily_log_id, list);
  }

  const alertsByLog = new Map<string, RawChecklistAlert[]>();
  for (const alert of alerts) {
    if (!alert?.daily_log_id) continue;
    const list = alertsByLog.get(alert.daily_log_id) ?? [];
    list.push(alert);
    alertsByLog.set(alert.daily_log_id, list);
  }

  const orderedLogs = logs
    .filter(
      (log) =>
        Boolean(log?.id) && log.status != null && (!machineId || log.machine_id === machineId),
    )
    .map((log, index) => ({ log, index }))
    .sort((a, b) => {
      const timeA =
        parseTimestamp(a.log.started_at) ??
        parseTimestamp(a.log.created_at) ??
        parseTimestamp(a.log.log_date) ??
        Number.NEGATIVE_INFINITY;
      const timeB =
        parseTimestamp(b.log.started_at) ??
        parseTimestamp(b.log.created_at) ??
        parseTimestamp(b.log.log_date) ??
        Number.NEGATIVE_INFINITY;
      if (timeA !== timeB) return timeB - timeA;
      return a.index - b.index;
    })
    .map((entry) => entry.log);

  const toLogView = (log: RawMachineChecklistLog): ChecklistLogView => {
    const modeKey = resolveLogMode(log);
    const statusKey = stripAccents(log.status).trim() || "unknown";
    const statusMeta = logStatusMeta(statusKey);
    const isOngoing = statusKey === "in_progress";
    const unit: "h" | "km" = isKm ? "km" : "h";
    const rawItems = (itemsByLog.get(log.id) ?? [])
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => cleanText(item.response_value) !== "");

    const sortedItems = rawItems.sort((a, b) => {
      const templateA = a.item.template_item_id
        ? ownTemplateItemsById.get(a.item.template_item_id)
        : undefined;
      const templateB = b.item.template_item_id
        ? ownTemplateItemsById.get(b.item.template_item_id)
        : undefined;
      const orderA =
        templateA === undefined ? null : (toFiniteNumber(templateA.order_index) ?? Infinity);
      const orderB =
        templateB === undefined ? null : (toFiniteNumber(templateB.order_index) ?? Infinity);
      if (orderA !== null && orderB !== null && orderA !== orderB) return orderA - orderB;
      if (orderA !== null && orderB === null) return -1;
      if (orderA === null && orderB !== null) return 1;
      const timeA = parseTimestamp(a.item.created_at);
      const timeB = parseTimestamp(b.item.created_at);
      if (timeA !== null && timeB !== null && timeA !== timeB) return timeA - timeB;
      return a.index - b.index;
    });

    const items: ChecklistLogItemView[] = sortedItems.map(({ item }) => {
      const templateItem = item.template_item_id
        ? ownTemplateItemsById.get(item.template_item_id)
        : undefined;
      const statusKeyItem = itemStatusKey(item.response_value, item.is_within_normal);
      return {
        id: item.id,
        templateItemId: item.template_item_id ?? null,
        name: cleanText(item.item_name) || cleanText(templateItem?.question) || "Item sem nome",
        statusKey: statusKeyItem,
        statusLabel: ITEM_STATUS_META[statusKeyItem].label,
        statusChip: ITEM_STATUS_META[statusKeyItem].chip,
        observation: cleanText(item.ai_notes) || null,
        isProblem:
          statusKeyItem === "atencao" ||
          statusKeyItem === "critico" ||
          item.is_within_normal === false,
      };
    });

    const answeredTemplateItemIds = new Set(
      rawItems.map(({ item }) => item.template_item_id).filter((id): id is string => Boolean(id)),
    );

    let pendingMandatoryItems: ChecklistPendingItemView[] = [];
    if (modeKey === "custom" && log.template_id) {
      // Não retroatividade: o histórico só pode cobrar pendências do modelo
      // que estava registrado neste próprio log (template_id), nunca do modelo
      // atual criado depois. Sem template_id/da empresa => sem pendências.
      const logTemplate = ownTemplatesById.get(log.template_id) ?? null;
      const logTime =
        parseTimestamp(log.started_at) ??
        parseTimestamp(log.created_at) ??
        parseTimestamp(log.log_date);
      const templateTime = logTemplate ? parseTimestamp(logTemplate.created_at) : null;
      const templateExistedAtLog =
        logTemplate !== null &&
        (templateTime === null || logTime === null || templateTime <= logTime);
      if (logTemplate && templateExistedAtLog) {
        pendingMandatoryItems = sortedTemplateItems(
          activeTemplateItems.filter((item) => {
            if (item.template_id !== logTemplate.id) return false;
            const itemTime = parseTimestamp(item.created_at);
            // Item novo adicionado depois do registro também não vira pendência retroativa.
            return itemTime === null || logTime === null || itemTime <= logTime;
          }),
        )
          .map((item, index) => ({ item, order: index + 1 }))
          .filter(({ item }) => item.required !== false)
          .filter(({ item }) => !answeredTemplateItemIds.has(item.id))
          .map(({ item, order }) => ({
            id: item.id,
            order,
            name: cleanText(item.question) || "Item sem nome",
          }));
      }
    }

    const measurements = measurementValues(log, isKm, isOngoing);
    const initialMeasurementLabel = formatMeasurementNumber(measurements.initial, unit);
    const finalMeasurementLabel = formatMeasurementNumber(measurements.final, unit);
    const measurementLabel =
      initialMeasurementLabel !== EMPTY_VALUE && finalMeasurementLabel !== EMPTY_VALUE
        ? `${initialMeasurementLabel} → ${finalMeasurementLabel}`
        : initialMeasurementLabel !== EMPTY_VALUE
          ? initialMeasurementLabel
          : finalMeasurementLabel;
    const workedLabel =
      measurements.worked === null ? null : formatMeasurementNumber(measurements.worked, unit);

    const operatorName =
      (log.operator_id ? operatorNames.get(log.operator_id) : undefined)?.trim() || EMPTY_VALUE;

    const startedAtLabel = logStartedAtLabel(log, resolvedTimezone);
    const dateLabel = log.log_date
      ? formatCompanyDate(log.log_date, resolvedTimezone)
      : startedAtLabel;

    return {
      id: log.id,
      machineId: log.machine_id,
      modeKey,
      modeLabel: modeKey === "custom" ? CUSTOM_MODE_LABEL : FREE_MODE_LABEL,
      statusKey,
      statusLabel: statusMeta.label,
      statusChip: statusMeta.chip,
      isOngoing,
      operatorName,
      dateLabel,
      startedAtLabel,
      completedAtLabel: logCompletedAtLabel(log, resolvedTimezone),
      timezone: resolvedTimezone,
      initialMeasurementLabel,
      finalMeasurementLabel,
      measurementLabel,
      workedLabel,
      items,
      checkedCount: items.length,
      pendingMandatoryItems,
      problems: buildLogProblems(items, alertsByLog.get(log.id) ?? []),
      observations: cleanText(log.summary) || null,
    };
  };

  const logViews = orderedLogs.map(toLogView);
  const ongoing = logViews.filter((log) => log.isOngoing);
  const historyAll = logViews.filter((log) => !log.isOngoing);
  const safeLimit = Math.max(0, Math.trunc(recentLimit));
  const history = historyAll.slice(0, safeLimit);

  return {
    modeKey: currentTemplate ? "custom" : "free",
    modeLabel: currentTemplate ? CUSTOM_MODE_LABEL : FREE_MODE_LABEL,
    modeDescription: currentTemplate
      ? "Modelo da própria empresa para esta categoria, com itens na ordem de conferência e obrigatoriedade definida."
      : "Empresa sem modelo personalizado para esta categoria. O operador registra livremente o que conferiu, sem lista obrigatória.",
    templateId: currentTemplate?.id ?? null,
    templateName: currentTemplate ? cleanText(currentTemplate.name) || "Modelo da empresa" : null,
    templateItems: currentTemplate ? templateItemViews(currentTemplateItems) : [],
    ongoing,
    history,
    historyTotal: historyAll.length,
    timezone: resolvedTimezone,
    editorNotice: CHECKLIST_EDITOR_NOTICE,
  };
}
