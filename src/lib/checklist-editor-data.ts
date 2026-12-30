import {
  buildCopiedItemInsertPayloads,
  buildItemActivePayload,
  buildItemInsertPayload,
  buildItemOrderPayloads,
  buildItemUpdatePayload,
  buildTemplateActivePayload,
  buildTemplateInsertPayload,
  buildTemplateUpdatePayload,
  sortChecklistItems,
  type ChecklistCategoryRecord,
  type ChecklistItemRecord,
  type ChecklistTemplateRecord,
  type CopiedSystemItem,
  type ItemDraft,
} from "@/lib/checklist-editor";
import { supabase } from "@/lib/supabase";

type QueryError = { message?: string; code?: string; details?: string } | null;
type QueryResult<T> = { data: T[] | null; error: QueryError };
type SingleResult<T> = { data: T | null; error: QueryError };

type EditorQueryBuilder<T> = PromiseLike<QueryResult<T>> & {
  select(columns?: string): EditorQueryBuilder<T>;
  insert(values: unknown): EditorQueryBuilder<T>;
  update(values: unknown): EditorQueryBuilder<T>;
  delete(): EditorQueryBuilder<T>;
  eq(column: string, value: unknown): EditorQueryBuilder<T>;
  in(column: string, values: readonly unknown[]): EditorQueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): EditorQueryBuilder<T>;
  limit(count: number): EditorQueryBuilder<T>;
  single(): Promise<SingleResult<T>>;
  maybeSingle(): Promise<SingleResult<T>>;
};

type EditorDb = {
  from<T = unknown>(table: string): EditorQueryBuilder<T>;
};

// Read/write handle for tables not yet present in src/integrations/supabase/types.ts.
// RLS on the publishable client remains the source of access control.
const db = supabase as unknown as EditorDb;

const TEMPLATE_COLUMNS =
  "id, company_id, category_id, name, description, is_system, is_active, created_at, updated_at";
const ITEM_COLUMNS =
  "id, template_id, question, field_type, required, order_index, alert_severity, is_active, created_at, updated_at";

export type ChecklistEditorData = {
  companyId: string;
  companyTemplates: ChecklistTemplateRecord[];
  companyItems: ChecklistItemRecord[];
  systemTemplates: ChecklistTemplateRecord[];
  systemItems: ChecklistItemRecord[];
  categories: ChecklistCategoryRecord[];
};

function editorError(context: string, cause: QueryError): Error & { code?: string } {
  const error = new Error(cause?.message ? `${context}: ${cause.message}` : context) as Error & {
    code?: string;
  };
  error.code = cause?.code;
  return error;
}

function assertNoError(error: QueryError, context: string): void {
  if (error) throw editorError(context, error);
}

function emptyResult<T>(): Promise<QueryResult<T>> {
  return Promise.resolve({ data: [], error: null });
}

export async function fetchChecklistEditorData(companyId: string): Promise<ChecklistEditorData> {
  const [templatesResult, systemTemplatesResult, categoriesResult] = await Promise.all([
    db
      .from<ChecklistTemplateRecord>("checklist_templates")
      .select(TEMPLATE_COLUMNS)
      .eq("company_id", companyId)
      .eq("is_system", false)
      .order("name", { ascending: true })
      .limit(100),
    db
      .from<ChecklistTemplateRecord>("checklist_templates")
      .select(TEMPLATE_COLUMNS)
      .eq("is_system", true)
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(100),
    db
      .from<ChecklistCategoryRecord>("machine_categories")
      .select("id, company_id, name, measurement_type, is_active")
      .order("name", { ascending: true })
      .limit(200),
  ]);

  assertNoError(templatesResult.error, "Falha ao carregar modelos da empresa");
  assertNoError(systemTemplatesResult.error, "Falha ao carregar sugestões do sistema");
  assertNoError(categoriesResult.error, "Falha ao carregar categorias de máquina");

  const companyTemplates = ((templatesResult.data ?? []) as unknown as ChecklistTemplateRecord[])
    .filter((template) => template.company_id === companyId && template.is_system !== true)
    .sort(
      (a, b) =>
        String(a.name ?? "").localeCompare(String(b.name ?? ""), "pt-BR") ||
        String(a.id).localeCompare(String(b.id)),
    );
  const systemTemplates = (
    (systemTemplatesResult.data ?? []) as unknown as ChecklistTemplateRecord[]
  )
    .filter(
      (template) =>
        template.company_id === null && template.is_system === true && template.is_active !== false,
    )
    .sort(
      (a, b) =>
        String(a.name ?? "").localeCompare(String(b.name ?? ""), "pt-BR") ||
        String(a.id).localeCompare(String(b.id)),
    );
  const categories = ((categoriesResult.data ?? []) as unknown as ChecklistCategoryRecord[]).filter(
    (category) =>
      category.is_active !== false &&
      (category.company_id === null || category.company_id === companyId),
  );

  const companyTemplateIds = [...new Set(companyTemplates.map((template) => template.id))];
  const systemTemplateIds = [...new Set(systemTemplates.map((template) => template.id))];

  const [companyItemsResult, systemItemsResult] = await Promise.all([
    companyTemplateIds.length > 0
      ? db
          .from<ChecklistItemRecord>("checklist_template_items")
          .select(ITEM_COLUMNS)
          .in("template_id", companyTemplateIds)
          .order("order_index", { ascending: true })
          .order("question", { ascending: true })
          .limit(2000)
      : emptyResult<ChecklistItemRecord>(),
    systemTemplateIds.length > 0
      ? db
          .from<ChecklistItemRecord>("checklist_template_items")
          .select(ITEM_COLUMNS)
          .in("template_id", systemTemplateIds)
          .eq("is_active", true)
          .order("order_index", { ascending: true })
          .order("question", { ascending: true })
          .limit(2000)
      : emptyResult<ChecklistItemRecord>(),
  ]);

  assertNoError(companyItemsResult.error, "Falha ao carregar itens dos modelos");
  assertNoError(systemItemsResult.error, "Falha ao carregar itens das sugestões");

  const companyTemplateIdSet = new Set(companyTemplateIds);
  const systemTemplateIdSet = new Set(systemTemplateIds);

  return {
    companyId,
    companyTemplates,
    companyItems: sortChecklistItems(
      ((companyItemsResult.data ?? []) as unknown as ChecklistItemRecord[]).filter((item) =>
        companyTemplateIdSet.has(item.template_id),
      ),
    ),
    systemTemplates,
    systemItems: sortChecklistItems(
      ((systemItemsResult.data ?? []) as unknown as ChecklistItemRecord[]).filter(
        (item) => systemTemplateIdSet.has(item.template_id) && item.is_active !== false,
      ),
    ),
    categories,
  };
}

export async function createCompanyChecklistTemplate(
  companyId: string,
  input: {
    categoryId: string;
    name: string;
    description?: string | null;
    copiedItems: CopiedSystemItem[];
  },
): Promise<{ template: ChecklistTemplateRecord; items: ChecklistItemRecord[] }> {
  const templateResult = await db
    .from<ChecklistTemplateRecord>("checklist_templates")
    .insert(buildTemplateInsertPayload(companyId, input))
    .select(TEMPLATE_COLUMNS)
    .single();
  assertNoError(templateResult.error, "Falha ao criar modelo de checklist");
  const template = templateResult.data;
  if (!template) throw new Error("O modelo criado não foi retornado pelo servidor.");

  if (input.copiedItems.length === 0) {
    return { template, items: [] };
  }

  const itemPayloads = buildCopiedItemInsertPayloads(template.id, input.copiedItems);
  const itemsResult = await db
    .from<ChecklistItemRecord>("checklist_template_items")
    .insert(itemPayloads)
    .select(ITEM_COLUMNS);
  if (itemsResult.error) {
    // Evita deixar um modelo vazio criado pela metade se a cópia dos itens falhar.
    await db
      .from<ChecklistTemplateRecord>("checklist_templates")
      .delete()
      .eq("id", template.id)
      .eq("company_id", companyId);
    throw editorError("Falha ao copiar itens da sugestão", itemsResult.error);
  }

  const insertedItems = Array.isArray(itemsResult.data) ? itemsResult.data : [];
  return { template, items: sortChecklistItems(insertedItems) };
}

export async function updateCompanyChecklistTemplate(
  companyId: string,
  templateId: string,
  input: { name: string; description?: string | null },
): Promise<ChecklistTemplateRecord> {
  const result = await db
    .from<ChecklistTemplateRecord>("checklist_templates")
    .update(buildTemplateUpdatePayload(input))
    .eq("id", templateId)
    .eq("company_id", companyId)
    .select(TEMPLATE_COLUMNS)
    .single();
  assertNoError(result.error, "Falha ao salvar dados do modelo");
  if (!result.data) throw new Error("O modelo atualizado não foi retornado pelo servidor.");
  return result.data;
}

export async function setCompanyChecklistTemplateActive(
  companyId: string,
  templateId: string,
  isActive: boolean,
): Promise<ChecklistTemplateRecord> {
  const result = await db
    .from<ChecklistTemplateRecord>("checklist_templates")
    .update(buildTemplateActivePayload(isActive))
    .eq("id", templateId)
    .eq("company_id", companyId)
    .select(TEMPLATE_COLUMNS)
    .single();
  assertNoError(result.error, "Falha ao atualizar status do modelo");
  if (!result.data) throw new Error("O modelo atualizado não foi retornado pelo servidor.");
  return result.data;
}

export async function createCompanyChecklistItem(
  templateId: string,
  input: ItemDraft,
  orderIndex: number,
): Promise<ChecklistItemRecord> {
  const result = await db
    .from<ChecklistItemRecord>("checklist_template_items")
    .insert(buildItemInsertPayload(templateId, input, orderIndex))
    .select(ITEM_COLUMNS)
    .single();
  assertNoError(result.error, "Falha ao adicionar item");
  if (!result.data) throw new Error("O item criado não foi retornado pelo servidor.");
  return result.data;
}

export async function updateCompanyChecklistItem(
  templateId: string,
  itemId: string,
  input: ItemDraft,
): Promise<ChecklistItemRecord> {
  const result = await db
    .from<ChecklistItemRecord>("checklist_template_items")
    .update(buildItemUpdatePayload(input))
    .eq("id", itemId)
    .eq("template_id", templateId)
    .select(ITEM_COLUMNS)
    .single();
  assertNoError(result.error, "Falha ao salvar item");
  if (!result.data) throw new Error("O item atualizado não foi retornado pelo servidor.");
  return result.data;
}

export async function setCompanyChecklistItemActive(
  templateId: string,
  itemId: string,
  isActive: boolean,
): Promise<ChecklistItemRecord> {
  const result = await db
    .from<ChecklistItemRecord>("checklist_template_items")
    .update(buildItemActivePayload(isActive))
    .eq("id", itemId)
    .eq("template_id", templateId)
    .select(ITEM_COLUMNS)
    .single();
  assertNoError(result.error, "Falha ao atualizar status do item");
  if (!result.data) throw new Error("O item atualizado não foi retornado pelo servidor.");
  return result.data;
}

export async function reorderCompanyChecklistItems(
  templateId: string,
  items: Pick<ChecklistItemRecord, "id" | "order_index">[],
): Promise<void> {
  const payloads = buildItemOrderPayloads(items);
  for (const payload of payloads) {
    const result = await db
      .from<ChecklistItemRecord>("checklist_template_items")
      .update({ order_index: payload.order_index })
      .eq("id", payload.id)
      .eq("template_id", templateId)
      .select("id, order_index")
      .single();
    assertNoError(result.error, "Falha ao reordenar itens");
  }
}
