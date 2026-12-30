import test from "node:test";
import assert from "node:assert/strict";

import {
  SYSTEM_SUGGESTION_COPY_LIMIT,
  availableCategoriesForNewTemplate,
  buildCopiedItemInsertPayloads,
  buildItemActivePayload,
  buildItemInsertPayload,
  buildItemOrderPayloads,
  buildItemUpdatePayload,
  buildSystemSuggestionCopy,
  buildTemplateActivePayload,
  buildTemplateInsertPayload,
  buildTemplateUpdatePayload,
  canManageChecklistTemplates,
  countActiveItems,
  findSystemSuggestion,
  formatChecklistEditorError,
  normalizeCriticality,
  reorderItemList,
  validateItemDraft,
  validateNewTemplateDraft,
  validateTemplateName,
} from "./checklist-editor.ts";

const templates = [
  {
    id: "tpl-company-a",
    company_id: "comp-1",
    category_id: "cat-1",
    name: "Checklist Escavadeira",
    description: "Modelo da empresa",
    is_system: false,
    is_active: true,
  },
  {
    id: "tpl-system",
    company_id: null,
    category_id: "cat-2",
    name: "Sugestão do sistema",
    description: "Sugestão",
    is_system: true,
    is_active: true,
  },
  {
    id: "tpl-other-company",
    company_id: "comp-2",
    category_id: "cat-2",
    name: "Modelo de outra empresa",
    description: null,
    is_system: false,
    is_active: true,
  },
];

const categories = [
  { id: "cat-1", company_id: null, name: "Escavadeira", is_active: true },
  { id: "cat-2", company_id: null, name: "Caminhão", is_active: true },
  { id: "cat-3", company_id: "comp-1", name: "Drone", is_active: true },
  { id: "cat-4", company_id: null, name: "Inativa", is_active: false },
  { id: "cat-other", company_id: "comp-2", name: "Categoria de outra empresa", is_active: true },
];

test("permissão do editor: somente admin ativo da empresa ou super_admin", () => {
  assert.equal(canManageChecklistTemplates({ role: "admin", is_active: true }, false), true);
  assert.equal(canManageChecklistTemplates({ role: "admin", is_active: true }, true), true);
  assert.equal(canManageChecklistTemplates({ role: "super_admin", is_active: true }, true), true);
  assert.equal(canManageChecklistTemplates({ role: "manager", is_active: true }, false), false);
  assert.equal(canManageChecklistTemplates({ role: "secretary", is_active: true }, false), false);
  assert.equal(canManageChecklistTemplates({ role: "mechanic", is_active: true }, false), false);
  assert.equal(canManageChecklistTemplates({ role: "admin", is_active: false }, true), false);
  assert.equal(canManageChecklistTemplates({ role: "admin", is_active: false }, false), false);
  assert.equal(canManageChecklistTemplates(null, true), false);
});

test("cópia enxuta do sistema remove inativos/medição/duplicatas e limita a quantidade", () => {
  const systemItems = [
    {
      id: "s1",
      template_id: "tpl-system",
      question: "Horímetro",
      required: true,
      order_index: 1,
      alert_severity: "low",
      is_active: true,
    },
    {
      id: "s2",
      template_id: "tpl-system",
      question: "Óleo hidráulico",
      required: true,
      order_index: 2,
      alert_severity: "high",
      is_active: true,
    },
    {
      id: "s3",
      template_id: "tpl-system",
      question: "oleo hidraulico",
      required: false,
      order_index: 2,
      alert_severity: "low",
      is_active: true,
    },
    {
      id: "s4",
      template_id: "tpl-system",
      question: "Filtro de ar",
      required: true,
      order_index: 3,
      alert_severity: "critical",
      is_active: false,
    },
    ...Array.from({ length: 12 }, (_, index) => ({
      id: `ok-${index}`,
      template_id: "tpl-system",
      question: `Item ${String(index + 1).padStart(2, "0")}`,
      required: index % 2 === 0,
      order_index: index + 4,
      alert_severity: index === 0 ? "critical" : "medium",
      is_active: true,
    })),
  ];

  const copied = buildSystemSuggestionCopy(systemItems);
  assert.equal(copied.length, SYSTEM_SUGGESTION_COPY_LIMIT);
  assert.equal(copied[0].question, "Óleo hidráulico");
  assert.equal(copied[0].required, true);
  assert.equal(copied[0].criticality, "high");
  assert.ok(copied.every((item) => item.question !== "Horímetro"));
  assert.ok(copied.every((item) => item.question !== "Filtro de ar"));
  assert.equal(
    copied.filter((item) => item.question.toLowerCase() === "oleo hidraulico").length,
    0,
  );
  assert.equal(new Set(copied.map((item) => item.question)).size, copied.length);
});

test("sugestão do sistema só aparece para categoria com modelo de sistema ativo", () => {
  const systemItems = [
    {
      id: "s1",
      template_id: "tpl-system",
      question: "Óleo do motor",
      required: true,
      order_index: 1,
      alert_severity: "high",
      is_active: true,
    },
  ];
  const suggestion = findSystemSuggestion(templates, systemItems, "cat-2");
  assert.equal(suggestion?.template.id, "tpl-system");
  assert.equal(suggestion?.items.length, 1);
  assert.equal(findSystemSuggestion(templates, systemItems, "cat-1"), null);
});

test("categorias disponíveis excluem as já usadas e categorias de outra empresa", () => {
  const available = availableCategoriesForNewTemplate(categories, templates, "comp-1");
  assert.deepEqual(
    available.map((category) => category.id),
    ["cat-2", "cat-3"],
  );
  assert.ok(!available.some((category) => category.id === "cat-4"));
  assert.ok(!available.some((category) => category.id === "cat-other"));
});

test("validação de modelo e item bloqueia campos vazios/duplicados", () => {
  assert.match(validateTemplateName(" "), /Informe/);
  assert.equal(validateTemplateName("Checklist diário"), null);
  assert.match(validateNewTemplateDraft({ name: "Modelo", categoryId: "" }), /categoria/);
  assert.match(
    validateNewTemplateDraft({
      name: "Modelo",
      categoryId: "cat-1",
      categoryAlreadyHasTemplate: true,
    }),
    /já possui/,
  );
  assert.equal(validateNewTemplateDraft({ name: "Modelo", categoryId: "cat-1" }), null);

  assert.match(validateItemDraft({ question: "", required: true, criticality: "low" }), /Informe/);
  assert.equal(
    validateItemDraft({ question: "Óleo do motor", required: true, criticality: "critical" }),
    null,
  );
});

test("payloads do editor gravam empresa/modelo e itens sem foto obrigatória", () => {
  const templatePayload = buildTemplateInsertPayload("comp-1", {
    categoryId: "cat-2",
    name: "  Checklist Caminhão  ",
    description: "  Antes do turno ",
  });
  assert.deepEqual(templatePayload, {
    company_id: "comp-1",
    category_id: "cat-2",
    name: "Checklist Caminhão",
    description: "Antes do turno",
    is_system: false,
    is_active: true,
    frequency: "daily",
  });
  assert.deepEqual(buildTemplateUpdatePayload({ name: "Novo nome", description: "" }), {
    name: "Novo nome",
    description: null,
  });
  assert.deepEqual(buildTemplateActivePayload(false), { is_active: false });

  const itemPayload = buildItemInsertPayload(
    "tpl-company-a",
    { question: "  Filtro de ar ", required: true, criticality: "critical" },
    2,
  );
  assert.deepEqual(itemPayload, {
    template_id: "tpl-company-a",
    question: "Filtro de ar",
    field_type: "text",
    required: true,
    order_index: 2,
    alert_severity: "critical",
    is_active: true,
  });
  assert.equal(itemPayload.field_type, "text");
  assert.ok(!("requires_photo" in itemPayload));
  assert.deepEqual(
    buildItemUpdatePayload({ question: "Filtro de ar", required: false, criticality: "high" }),
    { question: "Filtro de ar", required: false, alert_severity: "high" },
  );
  assert.deepEqual(buildItemActivePayload(false), { is_active: false });

  const copiedPayloads = buildCopiedItemInsertPayloads("tpl-company-a", [
    { question: "Óleo do motor", required: true, criticality: "high" },
    { question: "Graxa", required: false, criticality: "low" },
  ]);
  assert.deepEqual(
    copiedPayloads.map((row) => row.order_index),
    [1, 2],
  );
  assert.ok(copiedPayloads.every((row) => row.field_type === "text" && row.is_active === true));
});

test("reordenar troca posições e renumera ordem; payloads de ordem refletem a lista", () => {
  const items = [
    { id: "a", order_index: 5 },
    { id: "b", order_index: 9 },
    { id: "c", order_index: 12 },
  ];
  const movedDown = reorderItemList(items, 0, 1);
  assert.deepEqual(
    movedDown.map((item) => [item.id, item.order_index]),
    [
      ["b", 1],
      ["a", 2],
      ["c", 3],
    ],
  );
  const movedUp = reorderItemList(movedDown, 2, -1);
  assert.deepEqual(
    movedUp.map((item) => [item.id, item.order_index]),
    [
      ["b", 1],
      ["c", 2],
      ["a", 3],
    ],
  );
  assert.deepEqual(buildItemOrderPayloads(movedUp), [
    { id: "b", order_index: 1 },
    { id: "c", order_index: 2 },
    { id: "a", order_index: 3 },
  ]);
});

test("contagem de ativos e erros de RLS têm mensagem amigável", () => {
  assert.equal(
    countActiveItems([
      { id: "1", template_id: "t", question: "A", required: true, order_index: 1, is_active: true },
      {
        id: "2",
        template_id: "t",
        question: "B",
        required: true,
        order_index: 2,
        is_active: false,
      },
      { id: "3", template_id: "t", question: "C", required: true, order_index: 3 },
    ]),
    2,
  );
  assert.match(
    formatChecklistEditorError({
      code: "42501",
      message: "new row violates row-level security policy",
    }),
    /Sem permissão/,
  );
});
