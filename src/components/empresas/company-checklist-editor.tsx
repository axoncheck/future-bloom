import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ClipboardList,
  Copy,
  FilePlus2,
  Info,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  CHECKLIST_CRITICALITY_OPTIONS,
  availableCategoriesForNewTemplate,
  countActiveItems,
  criticalityChip,
  criticalityLabel,
  findSystemSuggestion,
  formatChecklistEditorError,
  normalizeCriticality,
  reorderItemList,
  resolveCategoryName,
  sortChecklistItems,
  validateItemDraft,
  validateNewTemplateDraft,
  validateTemplateName,
  type ChecklistCategoryRecord,
  type ChecklistCriticalityKey,
  type ChecklistItemRecord,
  type ChecklistTemplateRecord,
  type ItemDraft,
  type NewTemplateOrigin,
} from "@/lib/checklist-editor";
import {
  createCompanyChecklistItem,
  createCompanyChecklistTemplate,
  fetchChecklistEditorData,
  reorderCompanyChecklistItems,
  setCompanyChecklistItemActive,
  setCompanyChecklistTemplateActive,
  updateCompanyChecklistItem,
  updateCompanyChecklistTemplate,
  type ChecklistEditorData,
} from "@/lib/checklist-editor-data";
import { cn } from "@/lib/utils";

function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        className,
      )}
    >
      {children}
    </span>
  );
}

function sortTemplates(templates: ChecklistTemplateRecord[]): ChecklistTemplateRecord[] {
  return [...templates].sort(
    (a, b) =>
      String(a.name ?? "").localeCompare(String(b.name ?? ""), "pt-BR") ||
      String(a.id).localeCompare(String(b.id)),
  );
}

function findCategory(
  categories: ChecklistCategoryRecord[],
  categoryId: string | null | undefined,
): ChecklistCategoryRecord | null {
  if (!categoryId) return null;
  return categories.find((category) => category.id === categoryId) ?? null;
}

function CriticalitySelect({
  id,
  value,
  onValueChange,
  disabled,
}: {
  id: string;
  value: ChecklistCriticalityKey;
  onValueChange: (value: ChecklistCriticalityKey) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => onValueChange(normalizeCriticality(next))}
      disabled={disabled}
    >
      <SelectTrigger id={id} className="h-9">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CHECKLIST_CRITICALITY_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function TemplateListButton({
  template,
  categoryName,
  items,
  selected,
  onSelect,
}: {
  template: ChecklistTemplateRecord;
  categoryName: string;
  items: ChecklistItemRecord[];
  selected: boolean;
  onSelect: () => void;
}) {
  const activeCount = countActiveItems(items);
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        selected
          ? "border-primary/50 bg-primary/[0.07] shadow-sm"
          : "border-border/70 bg-background/30 hover:border-border hover:bg-accent/40",
      )}
      aria-pressed={selected}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-sm font-semibold leading-snug text-foreground">
          {template.name || "Modelo sem nome"}
        </p>
        <Pill
          className={
            template.is_active
              ? "border-success/25 bg-success/10 text-success"
              : "border-border bg-muted/60 text-muted-foreground"
          }
        >
          {template.is_active ? "Ativo" : "Inativo"}
        </Pill>
      </div>
      <p className="mt-1.5 truncate text-xs text-muted-foreground">{categoryName}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {activeCount} {activeCount === 1 ? "item ativo" : "itens ativos"}
        {items.length > activeCount ? ` · ${items.length - activeCount} inativo(s)` : ""}
      </p>
    </button>
  );
}

function ItemEditorForm({
  idPrefix,
  draft,
  onChange,
  disabled,
  error,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
  disabled?: boolean;
  error: string | null;
  submitLabel: string;
  onSubmit: () => void;
  onCancel?: () => void;
}) {
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-question`} className="text-xs font-medium">
          Nome / pergunta do item
        </Label>
        <Input
          id={`${idPrefix}-question`}
          value={draft.question}
          maxLength={200}
          onChange={(event) => onChange({ ...draft, question: event.target.value })}
          placeholder="Ex.: Nível de óleo do motor"
          disabled={disabled}
          autoComplete="off"
        />
      </div>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <div className="flex items-center gap-2">
          <Switch
            id={`${idPrefix}-required`}
            checked={draft.required}
            onCheckedChange={(checked) => onChange({ ...draft, required: Boolean(checked) })}
            disabled={disabled}
          />
          <Label htmlFor={`${idPrefix}-required`} className="text-xs font-medium">
            Obrigatório
          </Label>
        </div>
        <div className="w-40 space-y-1">
          <Label htmlFor={`${idPrefix}-criticality`} className="text-[11px] font-medium">
            Criticidade
          </Label>
          <CriticalitySelect
            id={`${idPrefix}-criticality`}
            value={draft.criticality}
            onValueChange={(criticality) => onChange({ ...draft, criticality })}
            disabled={disabled}
          />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={disabled}>
              <X />
              Cancelar
            </Button>
          )}
          <Button type="submit" size="sm" disabled={disabled}>
            {idPrefix === "edit-item" ? <Save /> : <Plus />}
            {submitLabel}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

function ItemRow({
  index,
  total,
  item,
  busy,
  editing,
  editDraft,
  editError,
  onEditDraftChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onMove,
  onToggleActive,
}: {
  index: number;
  total: number;
  item: ChecklistItemRecord;
  busy: boolean;
  editing: boolean;
  editDraft: ItemDraft;
  editError: string | null;
  onEditDraftChange: (draft: ItemDraft) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onMove: (direction: -1 | 1) => void;
  onToggleActive: (next: boolean) => void;
}) {
  const active = item.is_active !== false;
  const required = item.required === true;
  const criticality = normalizeCriticality(item.alert_severity);

  return (
    <li
      className={cn(
        "rounded-md border px-3 py-2.5",
        active ? "border-border/70 bg-card/50" : "border-border/40 bg-muted/20",
      )}
    >
      {editing ? (
        <ItemEditorForm
          idPrefix="edit-item"
          draft={editDraft}
          onChange={onEditDraftChange}
          disabled={busy}
          error={editError}
          submitLabel="Salvar item"
          onSubmit={onSaveEdit}
          onCancel={onCancelEdit}
        />
      ) : (
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full border font-display text-xs font-semibold tabular-nums",
              active
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border bg-muted/60 text-muted-foreground",
            )}
            aria-label={`Ordem ${index + 1}`}
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                "break-words text-sm font-medium leading-snug",
                active ? "text-foreground" : "text-muted-foreground line-through decoration-border",
              )}
            >
              {item.question}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Pill
                className={
                  required
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted/60 text-muted-foreground"
                }
              >
                {required ? "Obrigatório" : "Opcional"}
              </Pill>
              <Pill className={criticalityChip(criticality)}>
                Criticidade: {criticalityLabel(criticality)}
              </Pill>
              {!active && (
                <Pill className="border-border bg-muted/60 text-muted-foreground">Inativo</Pill>
              )}
            </div>
            {!active && (
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Não será exibido como vigente nem cobrado no checklist do WhatsApp.
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`Mover ${item.question} para cima`}
              title="Mover para cima"
              disabled={busy || index === 0}
              onClick={() => onMove(-1)}
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`Mover ${item.question} para baixo`}
              title="Mover para baixo"
              disabled={busy || index === total - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2"
              onClick={onStartEdit}
              disabled={busy}
              aria-label={`Editar item ${item.question}`}
            >
              <Pencil />
              Editar
            </Button>
            <Switch
              checked={active}
              onCheckedChange={(checked) => onToggleActive(Boolean(checked))}
              disabled={busy}
              aria-label={`${active ? "Desativar" : "Ativar"} item ${item.question}`}
              title={active ? "Desativar item" : "Ativar item"}
            />
          </div>
        </div>
      )}
    </li>
  );
}

export function CompanyChecklistEditor({ companyId }: { companyId: string }) {
  const [data, setData] = useState<ChecklistEditorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState("");
  const [templateDescription, setTemplateDescription] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [togglingTemplate, setTogglingTemplate] = useState(false);

  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newOrigin, setNewOrigin] = useState<NewTemplateOrigin>("system_copy");
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDescription, setNewTemplateDescription] = useState("");
  const [newTemplateError, setNewTemplateError] = useState<string | null>(null);
  const [creatingTemplate, setCreatingTemplate] = useState(false);

  const [newItemDraft, setNewItemDraft] = useState<ItemDraft>({
    question: "",
    required: true,
    criticality: "medium",
  });
  const [newItemError, setNewItemError] = useState<string | null>(null);
  const [addingItem, setAddingItem] = useState(false);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemDraft, setEditItemDraft] = useState<ItemDraft>({
    question: "",
    required: true,
    criticality: "medium",
  });
  const [editItemError, setEditItemError] = useState<string | null>(null);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const loadData = useCallback(
    async (options?: { preferredTemplateId?: string | null; silent?: boolean }) => {
      if (!options?.silent) {
        setLoading(true);
        setLoadError(null);
      }
      try {
        const next = await fetchChecklistEditorData(companyId);
        setData(next);
        setSelectedTemplateId((current) => {
          const preferred = options?.preferredTemplateId ?? current;
          if (preferred && next.companyTemplates.some((template) => template.id === preferred)) {
            return preferred;
          }
          return next.companyTemplates[0]?.id ?? null;
        });
      } catch (error) {
        const message = formatChecklistEditorError(error);
        if (options?.silent) toast.error(message);
        else {
          setLoadError(message);
          setData(null);
        }
      } finally {
        if (!options?.silent) setLoading(false);
      }
    },
    [companyId],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedTemplate = useMemo(
    () => data?.companyTemplates.find((template) => template.id === selectedTemplateId) ?? null,
    [data, selectedTemplateId],
  );
  const selectedTemplateItems = useMemo(
    () =>
      selectedTemplate && data
        ? sortChecklistItems(
            data.companyItems.filter((item) => item.template_id === selectedTemplate.id),
          )
        : [],
    [data, selectedTemplate],
  );

  useEffect(() => {
    setTemplateName(selectedTemplate?.name ?? "");
    setTemplateDescription(selectedTemplate?.description ?? "");
    setEditingItemId(null);
    setEditItemError(null);
    setNewItemError(null);
  }, [selectedTemplate?.id, selectedTemplate?.name, selectedTemplate?.description]);

  const availableCategories = useMemo(
    () =>
      data
        ? availableCategoriesForNewTemplate(data.categories, data.companyTemplates, companyId)
        : [],
    [companyId, data],
  );

  const selectedNewCategory = useMemo(
    () => findCategory(data?.categories ?? [], newCategoryId),
    [data?.categories, newCategoryId],
  );

  const systemSuggestion = useMemo(
    () =>
      data ? findSystemSuggestion(data.systemTemplates, data.systemItems, newCategoryId) : null,
    [data, newCategoryId],
  );

  const detailsDirty = Boolean(
    selectedTemplate &&
    (templateName.trim() !== (selectedTemplate.name ?? "").trim() ||
      templateDescription.trim() !== (selectedTemplate.description ?? "").trim()),
  );
  const selectedActiveCount = countActiveItems(selectedTemplateItems);
  const itemBusy = addingItem || savingItemId !== null || togglingItemId !== null || reordering;

  function updateData(updater: (current: ChecklistEditorData) => ChecklistEditorData) {
    setData((current) => (current ? updater(current) : current));
  }

  function openNewTemplateDialog() {
    if (!data) return;
    const first = availableCategories[0] ?? null;
    const suggestion = first
      ? findSystemSuggestion(data.systemTemplates, data.systemItems, first.id)
      : null;
    setNewErrorNull();
    setNewTemplateCategory(first?.id ?? "");
    setNewOrigin(suggestion ? "system_copy" : "blank");
    setNewTemplateName(first ? `Checklist ${first.name}` : "");
    setNewTemplateDescription("");
    setNewDialogOpen(true);
  }

  function setNewErrorNull() {
    setNewTemplateError(null);
  }

  function setNewTemplateCategory(categoryId: string) {
    setNewCategoryId(categoryId);
  }

  function handleNewCategoryChange(categoryId: string) {
    setNewCategoryId(categoryId);
    const category = findCategory(data?.categories ?? [], categoryId);
    if (category) setNewTemplateName(`Checklist ${category.name}`);
    if (data) {
      const suggestion = findSystemSuggestion(data.systemTemplates, data.systemItems, categoryId);
      setNewOrigin(suggestion ? "system_copy" : "blank");
    }
    setNewTemplateError(null);
  }

  async function handleCreateTemplate() {
    if (!data) return;
    const categoryAlreadyHasTemplate = data.companyTemplates.some(
      (template) =>
        template.company_id === companyId &&
        template.is_system !== true &&
        template.category_id === newCategoryId,
    );
    const validation = validateNewTemplateDraft({
      name: newTemplateName,
      categoryId: newCategoryId,
      categoryAlreadyHasTemplate,
    });
    if (validation) {
      setNewTemplateError(validation);
      return;
    }
    const copiedItems =
      newOrigin === "system_copy" && systemSuggestion ? systemSuggestion.items : [];
    setCreatingTemplate(true);
    setNewTemplateError(null);
    try {
      const created = await createCompanyChecklistTemplate(companyId, {
        categoryId: newCategoryId,
        name: newTemplateName,
        description: newTemplateDescription,
        copiedItems,
      });
      updateData((current) => ({
        ...current,
        companyTemplates: sortTemplates([...current.companyTemplates, created.template]),
        companyItems: [...current.companyItems, ...created.items],
      }));
      setSelectedTemplateId(created.template.id);
      setNewDialogOpen(false);
      toast.success("Modelo criado e salvo.", {
        description:
          copiedItems.length > 0
            ? `${copiedItems.length} itens copiados da sugestão enxuta do sistema.`
            : "Modelo iniciado do zero, pronto para receber itens.",
      });
    } catch (error) {
      setNewTemplateError(formatChecklistEditorError(error));
    } finally {
      setCreatingTemplate(false);
    }
  }

  async function handleSaveTemplateDetails() {
    if (!selectedTemplate) return;
    const nameError = validateTemplateName(templateName);
    if (nameError) {
      toast.error(nameError);
      return;
    }
    setSavingTemplate(true);
    try {
      const updated = await updateCompanyChecklistTemplate(companyId, selectedTemplate.id, {
        name: templateName,
        description: templateDescription,
      });
      updateData((current) => ({
        ...current,
        companyTemplates: sortTemplates(
          current.companyTemplates.map((template) =>
            template.id === updated.id ? updated : template,
          ),
        ),
      }));
      setTemplateName(updated.name);
      setTemplateDescription(updated.description ?? "");
      toast.success("Dados do modelo salvos.");
    } catch (error) {
      toast.error(formatChecklistEditorError(error));
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleTemplateActiveChange(next: boolean) {
    if (!selectedTemplate) return;
    setTogglingTemplate(true);
    try {
      const updated = await setCompanyChecklistTemplateActive(companyId, selectedTemplate.id, next);
      updateData((current) => ({
        ...current,
        companyTemplates: current.companyTemplates.map((template) =>
          template.id === updated.id ? updated : template,
        ),
      }));
      toast.success(next ? "Modelo ativado." : "Modelo desativado.", {
        description: next
          ? "As máquinas desta categoria passam a usar este modelo."
          : "As máquinas desta categoria voltam ao modo livre.",
      });
    } catch (error) {
      toast.error(formatChecklistEditorError(error));
    } finally {
      setTogglingTemplate(false);
    }
  }

  async function handleAddItem() {
    if (!selectedTemplate) return;
    const validation = validateItemDraft(newItemDraft);
    if (validation) {
      setNewItemError(validation);
      return;
    }
    setAddingItem(true);
    setNewItemError(null);
    try {
      const created = await createCompanyChecklistItem(
        selectedTemplate.id,
        newItemDraft,
        selectedTemplateItems.length + 1,
      );
      updateData((current) => ({
        ...current,
        companyItems: [...current.companyItems, created],
      }));
      setNewItemDraft({ question: "", required: true, criticality: "medium" });
      toast.success("Item adicionado.");
    } catch (error) {
      setNewItemError(formatChecklistEditorError(error));
    } finally {
      setAddingItem(false);
    }
  }

  function startEditItem(item: ChecklistItemRecord) {
    setEditingItemId(item.id);
    setEditItemDraft({
      question: item.question,
      required: item.required === true,
      criticality: normalizeCriticality(item.alert_severity),
    });
    setEditItemError(null);
  }

  function cancelEditItem() {
    setEditingItemId(null);
    setEditItemError(null);
  }

  async function handleSaveEditItem(itemId: string) {
    if (!selectedTemplate) return;
    const validation = validateItemDraft(editItemDraft);
    if (validation) {
      setEditItemError(validation);
      return;
    }
    setSavingItemId(itemId);
    setEditItemError(null);
    try {
      const updated = await updateCompanyChecklistItem(selectedTemplate.id, itemId, editItemDraft);
      updateData((current) => ({
        ...current,
        companyItems: current.companyItems.map((item) => (item.id === updated.id ? updated : item)),
      }));
      setEditingItemId(null);
      toast.success("Item atualizado.");
    } catch (error) {
      setEditItemError(formatChecklistEditorError(error));
    } finally {
      setSavingItemId(null);
    }
  }

  async function handleToggleItemActive(item: ChecklistItemRecord, next: boolean) {
    if (!selectedTemplate) return;
    setTogglingItemId(item.id);
    try {
      const updated = await setCompanyChecklistItemActive(selectedTemplate.id, item.id, next);
      updateData((current) => ({
        ...current,
        companyItems: current.companyItems.map((row) => (row.id === updated.id ? updated : row)),
      }));
      toast.success(next ? "Item ativado." : "Item desativado.", {
        description: next
          ? "O item volta a aparecer no checklist vigente."
          : "O item não será exibido como vigente nem cobrado no checklist do WhatsApp.",
      });
    } catch (error) {
      toast.error(formatChecklistEditorError(error));
    } finally {
      setTogglingItemId(null);
    }
  }

  async function handleMoveItem(index: number, direction: -1 | 1) {
    if (!selectedTemplate) return;
    const nextItems = reorderItemList(selectedTemplateItems, index, direction);
    if (nextItems.every((item, position) => item.id === selectedTemplateItems[position]?.id)) {
      return;
    }
    setReordering(true);
    try {
      await reorderCompanyChecklistItems(selectedTemplate.id, nextItems);
      updateData((current) => ({
        ...current,
        companyItems: [
          ...current.companyItems.filter((item) => item.template_id !== selectedTemplate.id),
          ...nextItems,
        ],
      }));
      setEditingItemId(null);
      toast.success("Ordem do checklist atualizada.");
    } catch (error) {
      toast.error(formatChecklistEditorError(error));
      await loadData({ silent: true });
    } finally {
      setReordering(false);
    }
  }

  return (
    <section className="rounded-lg border bg-card p-6" aria-labelledby="checklist-editor-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2
            id="checklist-editor-title"
            className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"
          >
            <ListChecks className="size-4 text-primary" aria-hidden="true" />
            Checklist personalizado
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Crie o modelo da empresa por categoria de máquina. Sem modelo ativo, a categoria opera
            em modo livre. Itens desativados não são exibidos como vigentes nem cobrados no
            WhatsApp.
          </p>
        </div>
        <Button
          type="button"
          onClick={openNewTemplateDialog}
          disabled={loading || !data || availableCategories.length === 0}
          className="shrink-0"
          title={
            data && availableCategories.length === 0
              ? "Todas as categorias de máquina já possuem modelo da empresa."
              : undefined
          }
        >
          <Plus />
          Novo modelo
        </Button>
      </div>

      {loading ? (
        <div className="mt-5 space-y-2" role="status">
          <div className="h-4 w-44 animate-pulse rounded bg-muted" />
          <div className="h-20 w-full animate-pulse rounded-lg bg-muted/60" />
        </div>
      ) : loadError ? (
        <div
          className="mt-5 flex flex-col items-center rounded-lg border border-destructive/25 bg-destructive/[0.04] px-5 py-6 text-center"
          role="alert"
        >
          <p className="text-sm font-medium text-foreground">
            Não foi possível carregar os modelos de checklist.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{loadError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void loadData()}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : !data ? null : data.companyTemplates.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-border/80 bg-background/30 p-6 text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
            <ClipboardList className="size-5" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-base font-semibold text-foreground">
            Ainda não há modelo personalizado
          </h3>
          <p className="mx-auto mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Crie o primeiro modelo copiando uma sugestão enxuta do sistema ou começando do zero.
            Depois você pode adicionar, editar, reordenar e desativar itens.
          </p>
          <Button
            type="button"
            className="mt-4"
            onClick={openNewTemplateDialog}
            disabled={availableCategories.length === 0}
          >
            <Plus />
            Criar primeiro modelo
          </Button>
          {availableCategories.length === 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Todas as categorias de máquina já possuem modelo da empresa.
            </p>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Modelos da empresa
              </p>
              <Pill className="border-border bg-muted/60 text-muted-foreground">
                {data.companyTemplates.length}
              </Pill>
            </div>
            <div className="space-y-2">
              {data.companyTemplates.map((template) => {
                const items = data.companyItems.filter((item) => item.template_id === template.id);
                return (
                  <TemplateListButton
                    key={template.id}
                    template={template}
                    categoryName={resolveCategoryName(data.categories, template.category_id)}
                    items={items}
                    selected={template.id === selectedTemplateId}
                    onSelect={() => setSelectedTemplateId(template.id)}
                  />
                );
              })}
            </div>
            <p className="flex items-start gap-1.5 px-1 pt-1 text-[11px] leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />A sugestão do sistema
              é apenas uma base de cópia; ela não é editada pela empresa.
            </p>
          </div>

          {selectedTemplate && (
            <div className="min-w-0 space-y-4">
              <div className="rounded-lg border border-border/70 bg-background/30 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Modelo em edição
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <h3 className="break-words font-display text-2xl font-semibold leading-none text-foreground">
                        {selectedTemplate.name || "Modelo sem nome"}
                      </h3>
                      <Pill className="border-border bg-muted/60 text-muted-foreground">
                        {resolveCategoryName(data.categories, selectedTemplate.category_id)}
                      </Pill>
                      <Pill
                        className={
                          selectedTemplate.is_active
                            ? "border-success/25 bg-success/10 text-success"
                            : "border-border bg-muted/60 text-muted-foreground"
                        }
                      >
                        {selectedTemplate.is_active ? "Ativo" : "Inativo"}
                      </Pill>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="text-right">
                      <p className="text-xs font-medium text-foreground">Modelo ativo</p>
                      <p className="max-w-[190px] text-[11px] leading-snug text-muted-foreground">
                        {selectedTemplate.is_active
                          ? "Usado pelas máquinas desta categoria"
                          : "Categoria opera em modo livre"}
                      </p>
                    </div>
                    <Switch
                      checked={selectedTemplate.is_active}
                      onCheckedChange={(checked) =>
                        void handleTemplateActiveChange(Boolean(checked))
                      }
                      disabled={togglingTemplate || savingTemplate}
                      aria-label="Ativar ou desativar modelo"
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="checklist-template-name" className="text-xs font-medium">
                      Nome do modelo
                    </Label>
                    <Input
                      id="checklist-template-name"
                      value={templateName}
                      maxLength={120}
                      onChange={(event) => setTemplateName(event.target.value)}
                      placeholder="Ex.: Checklist diário de escavadeira"
                      disabled={savingTemplate || togglingTemplate}
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="checklist-template-description" className="text-xs font-medium">
                      Descrição{" "}
                      <span className="font-normal text-muted-foreground">(opcional)</span>
                    </Label>
                    <Input
                      id="checklist-template-description"
                      value={templateDescription}
                      maxLength={200}
                      onChange={(event) => setTemplateDescription(event.target.value)}
                      placeholder="Ex.: Conferência diária antes do turno"
                      disabled={savingTemplate || togglingTemplate}
                      autoComplete="off"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    A categoria é definida na criação e não muda depois.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSaveTemplateDetails()}
                    disabled={!detailsDirty || savingTemplate || !templateName.trim()}
                  >
                    {savingTemplate ? <RefreshCw className="animate-spin" /> : <Save />}
                    {savingTemplate ? "Salvando..." : "Salvar modelo"}
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-border/70 bg-background/30 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ListChecks className="size-4 text-primary" aria-hidden="true" />
                      Itens do modelo
                      <span className="rounded-full border border-border bg-muted/60 px-1.5 py-0.5 font-display text-[11px] font-semibold leading-none tabular-nums text-muted-foreground">
                        {selectedTemplateItems.length}
                      </span>
                    </h4>
                    <p className="mt-1 max-w-xl text-[11px] leading-relaxed text-muted-foreground">
                      A ordem abaixo é a ordem de conferência. Itens inativos ficam guardados no
                      editor, mas não entram no checklist vigente nem são cobrados no WhatsApp.
                    </p>
                  </div>
                  <Pill
                    className={
                      selectedActiveCount > 0
                        ? "border-success/25 bg-success/10 text-success"
                        : "border-border bg-muted/60 text-muted-foreground"
                    }
                  >
                    {selectedActiveCount} {selectedActiveCount === 1 ? "ativo" : "ativos"}
                  </Pill>
                </div>

                {selectedTemplateItems.length > 0 ? (
                  <ol className="mt-3 space-y-2">
                    {selectedTemplateItems.map((item, index) => {
                      const active = item.is_active !== false;
                      const busy = itemBusy || togglingTemplate;
                      return (
                        <ItemRow
                          key={item.id}
                          index={index}
                          total={selectedTemplateItems.length}
                          item={item}
                          busy={busy}
                          editing={editingItemId === item.id}
                          editDraft={editItemDraft}
                          editError={editItemError}
                          onEditDraftChange={setEditItemDraft}
                          onStartEdit={() => startEditItem(item)}
                          onCancelEdit={cancelEditItem}
                          onSaveEdit={() => void handleSaveEditItem(item.id)}
                          onMove={(direction) => void handleMoveItem(index, direction)}
                          onToggleActive={(next) => void handleToggleItemActive(item, next)}
                        />
                      );
                    })}
                  </ol>
                ) : (
                  <div className="mt-3 rounded-md border border-dashed border-border/80 bg-background/20 px-4 py-5 text-center">
                    <p className="text-sm font-medium text-foreground">Nenhum item ainda</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Adicione o primeiro item abaixo. Sem itens ativos, o checklist personalizado
                      não tem o que conferir.
                    </p>
                  </div>
                )}

                <div className="mt-4 border-t border-border/60 pt-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Plus className="size-3.5 text-primary" aria-hidden="true" />
                    Adicionar item
                  </p>
                  <div className="mt-2.5">
                    <ItemEditorForm
                      idPrefix="new-item"
                      draft={newItemDraft}
                      onChange={(draft) => {
                        setNewItemDraft(draft);
                        if (newItemError) setNewItemError(null);
                      }}
                      disabled={addingItem || togglingTemplate}
                      error={newItemError}
                      submitLabel={addingItem ? "Adicionando..." : "Adicionar item"}
                      onSubmit={() => void handleAddItem()}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog open={newDialogOpen} onOpenChange={setNewDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Novo modelo de checklist</DialogTitle>
            <DialogDescription>
              Escolha a categoria de máquina e como começar. O modelo fica salvo na empresa e pode
              ser ajustado depois.
            </DialogDescription>
          </DialogHeader>

          {availableCategories.length === 0 ? (
            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              Todas as categorias de máquina já possuem modelo da empresa. Edite o modelo existente
              na lista.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-template-category" className="text-xs font-medium">
                  Categoria de máquina
                </Label>
                <Select value={newCategoryId} onValueChange={handleNewCategoryChange}>
                  <SelectTrigger id="new-template-category">
                    <SelectValue placeholder="Selecione a categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableCategories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Categorias que já têm modelo da empresa não aparecem aqui.
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-medium">Como começar</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setNewOrigin("system_copy")}
                    disabled={!systemSuggestion}
                    aria-pressed={newOrigin === "system_copy"}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-50",
                      newOrigin === "system_copy"
                        ? "border-primary/50 bg-primary/[0.07]"
                        : "border-border/70 bg-background/30 hover:bg-accent/40",
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <Copy className="size-4 text-primary" aria-hidden="true" />
                      Copiar sugestão do sistema
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                      {systemSuggestion
                        ? `Cópia enxuta com ${systemSuggestion.items.length} ${systemSuggestion.items.length === 1 ? "item" : "itens"} da categoria.`
                        : "Não há sugestão do sistema para esta categoria."}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewOrigin("blank")}
                    aria-pressed={newOrigin === "blank"}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      newOrigin === "blank"
                        ? "border-primary/50 bg-primary/[0.07]"
                        : "border-border/70 bg-background/30 hover:bg-accent/40",
                    )}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <FilePlus2 className="size-4 text-primary" aria-hidden="true" />
                      Começar do zero
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                      Cria o modelo vazio para você adicionar os itens manualmente.
                    </span>
                  </button>
                </div>
              </div>

              {newOrigin === "system_copy" && systemSuggestion && (
                <div className="rounded-md border border-border/70 bg-background/30 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Itens que serão copiados ({systemSuggestion.items.length})
                  </p>
                  {systemSuggestion.items.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {systemSuggestion.items.map((item, index) => (
                        <li
                          key={`${item.question}-${index}`}
                          className="flex items-start gap-2 text-xs text-foreground"
                        >
                          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 font-display text-[10px] font-semibold text-primary">
                            {index + 1}
                          </span>
                          <span className="min-w-0 break-words">
                            {item.question}
                            <span className="text-muted-foreground">
                              {" "}
                              · {item.required ? "obrigatório" : "opcional"} ·{" "}
                              {criticalityLabel(item.criticality)}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">
                      A sugestão do sistema não tem itens ativos para copiar; o modelo será criado
                      vazio.
                    </p>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-template-name" className="text-xs font-medium">
                    Nome do modelo
                  </Label>
                  <Input
                    id="new-template-name"
                    value={newTemplateName}
                    maxLength={120}
                    onChange={(event) => {
                      setNewTemplateName(event.target.value);
                      if (newTemplateError) setNewTemplateError(null);
                    }}
                    placeholder={
                      selectedNewCategory ? `Checklist ${selectedNewCategory.name}` : "Checklist"
                    }
                    disabled={creatingTemplate}
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-template-description" className="text-xs font-medium">
                    Descrição <span className="font-normal text-muted-foreground">(opcional)</span>
                  </Label>
                  <Textarea
                    id="new-template-description"
                    value={newTemplateDescription}
                    maxLength={200}
                    onChange={(event) => setNewTemplateDescription(event.target.value)}
                    placeholder="Ex.: Conferência diária antes do turno"
                    disabled={creatingTemplate}
                    className="min-h-[38px] resize-none py-2"
                  />
                </div>
              </div>

              {newTemplateError && (
                <p
                  role="alert"
                  className="rounded-md border border-destructive/25 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive"
                >
                  {newTemplateError}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setNewDialogOpen(false)}
              disabled={creatingTemplate}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => void handleCreateTemplate()}
              disabled={creatingTemplate || availableCategories.length === 0}
            >
              {creatingTemplate ? <RefreshCw className="animate-spin" /> : <Check />}
              {creatingTemplate ? "Criando..." : "Criar modelo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
