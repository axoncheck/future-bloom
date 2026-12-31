// View model e payloads puros do editor de checklist personalizado da empresa.
// Sem imports de runtime para também ser testável via Node (type stripping).

export const SYSTEM_SUGGESTION_COPY_LIMIT = 8;
export const CHECKLIST_ITEM_FIELD_TYPE = "text";

export type ChecklistCriticalityKey = "low" | "medium" | "high" | "critical";

export const CHECKLIST_CRITICALITY_OPTIONS: {
  value: ChecklistCriticalityKey;
  label: string;
  chip: string;
}[] = [
  {
    value: "low",
    label: "Baixa",
    chip: "border-info/25 bg-info/10 text-info",
  },
  {
    value: "medium",
    label: "Média",
    chip: "border-primary/30 bg-primary/10 text-primary",
  },
  {
    value: "high",
    label: "Alta",
    chip: "border-destructive/25 bg-destructive/10 text-destructive",
  },
  {
    value: "critical",
    label: "Crítica",
    chip: "border-destructive/40 bg-destructive/15 text-destructive",
  },
];

export type ChecklistTemplateRecord = {
  id: string;
  company_id: string | null;
  category_id: string | null;
  name: string;
  description: string | null;
  is_system: boolean;
  is_active: boolean;
  frequency?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type ChecklistItemRecord = {
  id: string;
  template_id: string;
  question: string;
  field_type?: string | null;
  required: boolean;
  order_index: number;
  alert_if?: unknown;
  alert_severity?: string | null;
  normal_range_min?: number | null;
  normal_range_max?: number | null;
  options?: unknown;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type ChecklistCategoryRecord = {
  id: string;
  company_id: string | null;
  name: string;
  measurement_type?: string | null;
  is_active?: boolean | null;
};

export type NewTemplateOrigin = "system_copy" | "blank";

export type ItemDraft = {
  question: string;
  required: boolean;
  criticality: ChecklistCriticalityKey;
};

export type CopiedSystemItem = {
  question: string;
  required: boolean;
  criticality: ChecklistCriticalityKey;
};

export type SystemSuggestion = {
  template: ChecklistTemplateRecord;
  items: CopiedSystemItem[];
};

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

function normalizeQuestionKey(value: unknown): string {
  return stripAccents(cleanText(value));
}

export function normalizeCriticality(value: unknown): ChecklistCriticalityKey {
  const normalized = stripAccents(value).trim();
  if (["critical", "critico", "critica"].includes(normalized)) return "critical";
  if (["high", "alta", "alto"].includes(normalized)) return "high";
  if (["medium", "media", "medio", "attention", "atencao"].includes(normalized)) return "medium";
  return "low";
}

export function criticalityLabel(value: unknown): string {
  const key = normalizeCriticality(value);
  return CHECKLIST_CRITICALITY_OPTIONS.find((option) => option.value === key)?.label ?? "Baixa";
}

export function criticalityChip(value: unknown): string {
  const key = normalizeCriticality(value);
  return (
    CHECKLIST_CRITICALITY_OPTIONS.find((option) => option.value === key)?.chip ??
    "border-border bg-muted/60 text-muted-foreground"
  );
}

export function isChecklistItemActive(item: Pick<ChecklistItemRecord, "is_active">): boolean {
  return item.is_active !== false;
}

export function isSystemTemplate(template: ChecklistTemplateRecord): boolean {
  return template.is_system === true || template.company_id === null;
}

export function isEditableCompanyTemplate(
  template: ChecklistTemplateRecord,
  companyId: string,
): boolean {
  return (
    template.company_id === companyId && template.is_system !== true && !isSystemTemplate(template)
  );
}

export function canManageChecklistTemplates(
  profile: { role?: string | null; is_active?: boolean | null } | null | undefined,
  isSuperAdmin: boolean,
): boolean {
  if (!profile) return false;
  if (profile.is_active === false) return false;
  if (isSuperAdmin) return true;
  return profile.role === "admin";
}

export function validateTemplateName(name: unknown): string | null {
  const value = cleanText(name);
  if (!value) return "Informe um nome para o modelo.";
  if (value.length < 2) return "O nome do modelo precisa ter pelo menos 2 caracteres.";
  if (value.length > 120) return "O nome do modelo pode ter no máximo 120 caracteres.";
  return null;
}

export function validateItemDraft(input: ItemDraft): string | null {
  const question = cleanText(input.question);
  if (!question) return "Informe o nome/pergunta do item.";
  if (question.length < 2) return "O item precisa ter pelo menos 2 caracteres.";
  if (question.length > 200) return "O item pode ter no máximo 200 caracteres.";
  if (!CHECKLIST_CRITICALITY_OPTIONS.some((option) => option.value === input.criticality)) {
    return "Criticidade inválida.";
  }
  return null;
}

export function validateNewTemplateDraft(input: {
  name: string;
  categoryId: string;
  categoryAlreadyHasTemplate?: boolean;
}): string | null {
  const nameError = validateTemplateName(input.name);
  if (nameError) return nameError;
  if (!input.categoryId) return "Selecione a categoria de máquina.";
  if (input.categoryAlreadyHasTemplate) {
    return "Esta categoria já possui um modelo da empresa. Edite o modelo existente.";
  }
  return null;
}

export function buildTemplateInsertPayload(
  companyId: string,
  input: { categoryId: string; name: string; description?: string | null },
) {
  return {
    company_id: companyId,
    category_id: input.categoryId,
    name: cleanText(input.name),
    description: cleanText(input.description) || null,
    is_system: false,
    is_active: true,
    frequency: "daily",
  };
}

export function buildTemplateUpdatePayload(input: { name: string; description?: string | null }) {
  return {
    name: cleanText(input.name),
    description: cleanText(input.description) || null,
  };
}

export function buildTemplateActivePayload(isActive: boolean) {
  return { is_active: Boolean(isActive) };
}

export function buildItemInsertPayload(templateId: string, input: ItemDraft, orderIndex: number) {
  return {
    template_id: templateId,
    question: cleanText(input.question),
    field_type: CHECKLIST_ITEM_FIELD_TYPE,
    required: Boolean(input.required),
    order_index: orderIndex,
    alert_severity: normalizeCriticality(input.criticality),
    is_active: true,
  };
}

export function buildItemUpdatePayload(input: ItemDraft) {
  return {
    question: cleanText(input.question),
    required: Boolean(input.required),
    alert_severity: normalizeCriticality(input.criticality),
  };
}

export function buildItemActivePayload(isActive: boolean) {
  return { is_active: Boolean(isActive) };
}

export function buildItemOrderPayloads(
  items: Pick<ChecklistItemRecord, "id" | "order_index">[],
): { id: string; order_index: number }[] {
  return items.map((item, index) => ({ id: item.id, order_index: index + 1 }));
}

export function buildCopiedItemInsertPayloads(templateId: string, copiedItems: CopiedSystemItem[]) {
  return copiedItems.map((item, index) =>
    buildItemInsertPayload(
      templateId,
      {
        question: item.question,
        required: item.required,
        criticality: item.criticality,
      },
      index + 1,
    ),
  );
}

export function isMeasurementQuestion(question: unknown): boolean {
  const normalized = normalizeQuestionKey(question);
  return /\b(horimetro|odometro|quilometragem)\b/.test(normalized);
}

const CRITICALITY_RANK: Record<ChecklistCriticalityKey, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

/**
 * Cópia enxuta da sugestão do sistema: remove itens inativos, itens de medição
 * (o diário já registra medição à parte), duplicatas pelo texto normalizado e
 * limita a quantidade para a empresa começar com uma lista curta e editável.
 */
export function buildSystemSuggestionCopy(
  items: ChecklistItemRecord[],
  limit: number = SYSTEM_SUGGESTION_COPY_LIMIT,
): CopiedSystemItem[] {
  const byQuestion = new Map<string, { item: ChecklistItemRecord; index: number }>();

  items.forEach((item, index) => {
    if (!isChecklistItemActive(item)) return;
    const question = cleanText(item.question);
    const key = normalizeQuestionKey(question);
    if (!key || isMeasurementQuestion(question)) return;
    const existing = byQuestion.get(key);
    if (!existing) {
      byQuestion.set(key, { item, index });
      return;
    }
    const existingOrder = toFiniteNumber(existing.item.order_index) ?? Number.MAX_SAFE_INTEGER;
    const nextOrder = toFiniteNumber(item.order_index) ?? Number.MAX_SAFE_INTEGER;
    const nextCriticality = CRITICALITY_RANK[normalizeCriticality(item.alert_severity)];
    const existingCriticality =
      CRITICALITY_RANK[normalizeCriticality(existing.item.alert_severity)];
    const nextRequired = item.required === true;
    const existingRequired = existing.item.required === true;
    if (
      nextOrder < existingOrder ||
      (nextOrder === existingOrder && nextRequired && !existingRequired) ||
      (nextOrder === existingOrder &&
        nextRequired === existingRequired &&
        nextCriticality > existingCriticality)
    ) {
      byQuestion.set(key, { item, index });
    }
  });

  const max = Math.max(0, Math.trunc(limit));
  return [...byQuestion.values()]
    .sort((a, b) => {
      const orderA = toFiniteNumber(a.item.order_index) ?? Number.MAX_SAFE_INTEGER;
      const orderB = toFiniteNumber(b.item.order_index) ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      const byQuestion = cleanText(a.item.question).localeCompare(
        cleanText(b.item.question),
        "pt-BR",
      );
      if (byQuestion !== 0) return byQuestion;
      return a.index - b.index;
    })
    .slice(0, max)
    .map(({ item }) => ({
      question: cleanText(item.question),
      required: item.required === true,
      criticality: normalizeCriticality(item.alert_severity),
    }));
}

export function findSystemSuggestion(
  systemTemplates: ChecklistTemplateRecord[],
  systemItems: ChecklistItemRecord[],
  categoryId: string | null | undefined,
): SystemSuggestion | null {
  if (!categoryId) return null;
  const template =
    systemTemplates
      .filter(
        (candidate) =>
          isSystemTemplate(candidate) &&
          candidate.is_active !== false &&
          candidate.category_id === categoryId,
      )
      .sort(
        (a, b) =>
          cleanText(a.name).localeCompare(cleanText(b.name), "pt-BR") || a.id.localeCompare(b.id),
      )[0] ?? null;
  if (!template) return null;
  const items = buildSystemSuggestionCopy(
    systemItems.filter((item) => item.template_id === template.id),
  );
  return { template, items };
}

export function availableCategoriesForNewTemplate(
  categories: ChecklistCategoryRecord[],
  companyTemplates: ChecklistTemplateRecord[],
  companyId: string,
): ChecklistCategoryRecord[] {
  const usedCategoryIds = new Set(
    companyTemplates
      .filter((template) => template.company_id === companyId && !template.is_system)
      .map((template) => template.category_id)
      .filter((id): id is string => Boolean(id)),
  );
  const seen = new Set<string>();
  const available: ChecklistCategoryRecord[] = [];
  for (const category of categories) {
    if (category.is_active === false) continue;
    if (category.company_id !== null && category.company_id !== companyId) continue;
    if (usedCategoryIds.has(category.id) || seen.has(category.id)) continue;
    seen.add(category.id);
    available.push(category);
  }
  return available.sort((a, b) => cleanText(a.name).localeCompare(cleanText(b.name), "pt-BR"));
}

export function resolveCategoryName(
  categories: ChecklistCategoryRecord[],
  categoryId: string | null | undefined,
): string {
  if (!categoryId) return "Sem categoria";
  const found = categories.find((category) => category.id === categoryId);
  return cleanText(found?.name) || "Categoria não encontrada";
}

export function sortChecklistItems<T extends Pick<ChecklistItemRecord, "order_index" | "question">>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const orderA = toFiniteNumber(a.order_index) ?? Number.MAX_SAFE_INTEGER;
    const orderB = toFiniteNumber(b.order_index) ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    const byQuestion = cleanText(a.question).localeCompare(cleanText(b.question), "pt-BR");
    if (byQuestion !== 0) return byQuestion;
    return 0;
  });
}

export function reorderItemList<T extends { order_index: number }>(
  items: T[],
  index: number,
  direction: -1 | 1,
): T[] {
  const normalized = items.map((item, position) => ({
    ...item,
    order_index: position + 1,
  }));
  const target = index + direction;
  if (index < 0 || index >= normalized.length || target < 0 || target >= normalized.length) {
    return normalized;
  }
  const next = [...normalized];
  [next[index], next[target]] = [next[target], next[index]];
  return next.map((item, position) => ({ ...item, order_index: position + 1 }));
}

export function countActiveItems(items: ChecklistItemRecord[]): number {
  return items.filter(isChecklistItemActive).length;
}

export function formatChecklistEditorError(error: unknown): string {
  const value = (error && typeof error === "object" ? error : {}) as {
    code?: string;
    message?: string;
  };
  const message = String(value.message ?? "");
  if (
    value.code === "42501" ||
    /row-level security|permission denied|forbidden|rls/i.test(message)
  ) {
    return "Sem permissão para alterar o modelo desta empresa.";
  }
  if (value.code === "23503") {
    return "Categoria ou modelo inválido. Atualize a página e tente novamente.";
  }
  return message.trim() || "Não foi possível salvar o modelo agora. Tente novamente.";
}
