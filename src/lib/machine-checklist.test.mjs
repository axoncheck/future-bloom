import test from "node:test";
import assert from "node:assert/strict";

import {
  CHECKLIST_RECENT_HISTORY_LIMIT,
  CUSTOM_MODE_LABEL,
  FREE_MODE_LABEL,
  buildMachineChecklistView,
  formatCompanyDateTime,
  itemStatusKey,
  resolveMachineTemplate,
} from "./machine-checklist.ts";

const templates = [
  {
    id: "tpl-company",
    company_id: "comp-1",
    category_id: "cat-1",
    name: "Escavadeira Padrão",
    is_active: true,
  },
  {
    id: "tpl-inactive",
    company_id: "comp-1",
    category_id: "cat-2",
    name: "Modelo inativo",
    is_active: false,
  },
  {
    id: "tpl-other",
    company_id: "comp-2",
    category_id: "cat-1",
    name: "Modelo de outra empresa",
    is_active: true,
  },
  {
    id: "tpl-system",
    company_id: null,
    category_id: "cat-1",
    name: "Modelo do sistema",
    is_active: true,
  },
];

const templateItems = [
  {
    id: "ci-2",
    template_id: "tpl-company",
    question: "Filtro de ar",
    required: true,
    order_index: 2,
    alert_severity: "critical",
  },
  {
    id: "ci-1",
    template_id: "tpl-company",
    question: "Óleo do motor",
    required: true,
    order_index: 1,
    alert_severity: null,
  },
  {
    id: "ci-3",
    template_id: "tpl-company",
    question: "Graxa",
    required: false,
    order_index: 3,
    alert_severity: "low",
  },
  {
    id: "ci-4",
    template_id: "tpl-company",
    question: "Pressão dos pneus",
    required: true,
    order_index: 4,
    alert_severity: "medium",
  },
  {
    id: "ci-other",
    template_id: "tpl-other",
    question: "Vazamento hidráulico",
    required: true,
    order_index: 1,
    alert_severity: "critical",
  },
  {
    id: "ci-system",
    template_id: "tpl-system",
    question: "Item do sistema",
    required: true,
    order_index: 1,
    alert_severity: "critical",
  },
];

const operators = new Map([
  ["op-1", "Ana Souza"],
  ["op-2", "Bruno Lima"],
]);

test("modo livre ignora modelos de sistema/outra empresa e mostra histórico livre pelo item_name", () => {
  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-free",
    timezone: "America/Cuiaba",
    templates,
    templateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-free",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-29",
        status: "completed",
        checklist_mode: "free",
        template_id: null,
        start_horimeter: 1419.2,
        end_horimeter: 1420,
        horimeter: 1420,
        worked_hours: 0.8,
        started_at: "2026-12-29T12:00:00Z",
        completed_at: "2026-12-29T13:00:00Z",
        created_at: "2026-12-29T12:00:00Z",
      },
    ],
    logItems: [
      {
        id: "li-1",
        daily_log_id: "log-free",
        template_item_id: null,
        item_name: "graxa",
        response_value: "ok",
        is_within_normal: true,
        ai_notes: "conferido",
        created_at: "2026-12-29T12:40:00Z",
      },
      {
        id: "li-2",
        daily_log_id: "log-free",
        template_item_id: null,
        item_name: "dentes",
        response_value: "ok",
        is_within_normal: true,
        ai_notes: "conferido",
        created_at: "2026-12-29T12:40:00Z",
      },
    ],
  });

  assert.equal(view.modeKey, "free");
  assert.equal(view.modeLabel, FREE_MODE_LABEL);
  assert.equal(view.templateId, null);
  assert.deepEqual(view.templateItems, []);
  assert.equal(view.ongoing.length, 0);
  assert.equal(view.history.length, 1);

  const log = view.history[0];
  assert.equal(log.modeKey, "free");
  assert.equal(log.modeLabel, "Livre");
  assert.equal(log.statusLabel, "Concluído");
  assert.equal(log.operatorName, "Ana Souza");
  assert.equal(log.dateLabel, "29/12/2026");
  assert.equal(log.startedAtLabel, "29/12/2026 08:00");
  assert.equal(log.measurementLabel, "1.419,2 h → 1.420 h");
  assert.equal(log.workedLabel, "0,8 h");
  assert.deepEqual(
    log.items.map((item) => item.name),
    ["graxa", "dentes"],
  );
  assert.deepEqual(log.pendingMandatoryItems, []);
  assert.deepEqual(log.problems, []);
});

test("modo personalizado resolve apenas modelo ativo da própria empresa, em ordem e com obrigatórios", () => {
  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-1",
    timezone: "America/Cuiaba",
    templates,
    templateItems,
    logs: [],
    logItems: [],
  });

  assert.equal(view.modeKey, "custom");
  assert.equal(view.modeLabel, CUSTOM_MODE_LABEL);
  assert.equal(view.templateId, "tpl-company");
  assert.equal(view.templateName, "Escavadeira Padrão");
  assert.deepEqual(
    view.templateItems.map((item) => item.id),
    ["ci-1", "ci-2", "ci-3", "ci-4"],
  );
  assert.deepEqual(
    view.templateItems.map((item) => item.order),
    [1, 2, 3, 4],
  );
  assert.deepEqual(
    view.templateItems.map((item) => item.requiredLabel),
    ["Obrigatório", "Obrigatório", "Opcional", "Obrigatório"],
  );
  assert.equal(view.templateItems[1].criticalityLabel, "Crítico");
  assert.equal(view.templateItems[3].criticalityLabel, "Atenção");
  assert.ok(view.templateItems.every((item) => !item.id.startsWith("ci-other")));
  assert.ok(view.templateItems.every((item) => !item.id.startsWith("ci-system")));

  assert.equal(resolveMachineTemplate("comp-1", "cat-2", templates), null);
  assert.equal(resolveMachineTemplate("comp-1", "cat-1", templates)?.id, "tpl-company");
});

test("checklist em andamento personalizado mostra operador, fuso, medição, conferidos, pendências e problemas", () => {
  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-1",
    timezone: "America/Cuiaba",
    templates,
    templateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-ongoing",
        machine_id: "mach-1",
        operator_id: "op-2",
        log_date: "2026-12-29",
        status: "in_progress",
        checklist_mode: "custom",
        template_id: "tpl-company",
        start_horimeter: 338,
        horimeter: 338,
        started_at: "2026-12-29T12:30:00Z",
      },
    ],
    logItems: [
      {
        id: "li-2",
        daily_log_id: "log-ongoing",
        template_item_id: "ci-2",
        item_name: "Filtro de ar (registrado)",
        response_value: "atencao",
        is_within_normal: false,
        ai_notes: "Filtro saturado",
        created_at: "2026-12-29T12:40:00Z",
      },
      {
        id: "li-1",
        daily_log_id: "log-ongoing",
        template_item_id: "ci-1",
        item_name: "Óleo do motor",
        response_value: "ok",
        is_within_normal: true,
        created_at: "2026-12-29T12:35:00Z",
      },
    ],
    alerts: [
      {
        id: "alert-1",
        daily_log_id: "log-ongoing",
        machine_id: "mach-1",
        severity: "high",
        status: "open",
        title: "Alerta de filtro",
        description: "Trocar filtro de ar",
      },
      {
        id: "alert-foreign",
        daily_log_id: "log-from-other-company",
        machine_id: "mach-1",
        severity: "critical",
        status: "open",
        title: "Alerta de outra empresa",
        description: "Não deve aparecer",
      },
    ],
  });

  assert.equal(view.ongoing.length, 1);
  assert.equal(view.history.length, 0);
  const log = view.ongoing[0];
  assert.equal(log.isOngoing, true);
  assert.equal(log.statusLabel, "Em andamento");
  assert.equal(log.modeLabel, "Personalizado");
  assert.equal(log.operatorName, "Bruno Lima");
  assert.equal(log.startedAtLabel, "29/12/2026 08:30");
  assert.equal(log.measurementLabel, "338 h");
  assert.equal(log.checkedCount, 2);
  assert.deepEqual(
    log.items.map((item) => item.name),
    ["Óleo do motor", "Filtro de ar (registrado)"],
  );
  assert.deepEqual(log.pendingMandatoryItems, [
    { id: "ci-4", order: 4, name: "Pressão dos pneus" },
  ]);
  assert.equal(log.problems.length, 2);
  assert.equal(log.problems[0].source, "item");
  assert.equal(log.problems[0].title, "Filtro de ar (registrado)");
  assert.equal(log.problems[0].detail, "Filtro saturado");
  assert.equal(log.problems[0].severityLabel, "Atenção");
  assert.equal(log.problems[1].source, "alert");
  assert.equal(log.problems[1].title, "Alerta de filtro");
  assert.equal(log.problems[1].severityLabel, "Alta");
  assert.equal(log.problems[1].statusLabel, "Aberto");
  assert.ok(log.problems.every((problem) => !problem.title.includes("outra empresa")));
});

test("histórico personalizado parcial usa item_name, pendências obrigatórias e problemas", () => {
  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-1",
    timezone: "America/Cuiaba",
    templates,
    templateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-partial",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-22",
        status: "partial",
        checklist_mode: "custom",
        template_id: "tpl-company",
        start_horimeter: 1416.9,
        end_horimeter: 1419,
        horimeter: 1419,
        worked_hours: 2.1,
        started_at: "2026-12-22T02:24:20Z",
        completed_at: "2026-12-27T18:09:35Z",
      },
    ],
    logItems: [
      {
        id: "li-1",
        daily_log_id: "log-partial",
        template_item_id: "ci-1",
        item_name: "Óleo do motor — nome livre",
        response_value: "critico",
        is_within_normal: false,
        ai_notes: "Vazamento no cárter",
        created_at: "2026-12-22T02:30:00Z",
      },
    ],
    alerts: [
      {
        id: "alert-resolved",
        daily_log_id: "log-partial",
        machine_id: "mach-1",
        severity: "critical",
        status: "resolved",
        title: "Vazamento de óleo",
        description: "Registrado e resolvido",
      },
    ],
  });

  assert.equal(view.history.length, 1);
  const log = view.history[0];
  assert.equal(log.statusLabel, "Parcial");
  assert.equal(log.modeLabel, "Personalizado");
  assert.equal(log.dateLabel, "22/12/2026");
  assert.equal(log.startedAtLabel, "21/12/2026 22:24");
  assert.equal(log.measurementLabel, "1.416,9 h → 1.419 h");
  assert.equal(log.workedLabel, "2,1 h");
  assert.equal(log.items.length, 1);
  assert.equal(log.items[0].name, "Óleo do motor — nome livre");
  assert.equal(log.items[0].statusLabel, "Crítico");
  assert.deepEqual(
    log.pendingMandatoryItems.map((item) => item.name),
    ["Filtro de ar", "Pressão dos pneus"],
  );
  assert.deepEqual(
    log.pendingMandatoryItems.map((item) => item.order),
    [2, 4],
  );
  assert.equal(log.problems.length, 2);
  assert.equal(log.problems[0].title, "Óleo do motor — nome livre");
  assert.equal(log.problems[1].statusLabel, "Resolvido");
});

test("modo livre não é afetado por modelo de outra empresa ou do sistema", () => {
  const foreignTemplates = templates.filter((template) => template.id !== "tpl-company");
  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-1",
    timezone: "America/Cuiaba",
    templates: foreignTemplates,
    templateItems,
    logs: [],
    logItems: [],
  });

  assert.equal(view.modeKey, "free");
  assert.equal(view.templateId, null);
  assert.deepEqual(view.templateItems, []);
});

test("histórico recente ordena por início, limita a constante e separa em andamento", () => {
  assert.equal(CHECKLIST_RECENT_HISTORY_LIMIT, 8);

  const logs = [
    {
      id: "log-old",
      machine_id: "mach-1",
      operator_id: "op-1",
      log_date: "2026-12-20",
      status: "completed",
      checklist_mode: "free",
      template_id: null,
      started_at: "2026-12-20T12:00:00Z",
      created_at: "2026-12-20T12:00:00Z",
    },
    {
      id: "log-new",
      machine_id: "mach-1",
      operator_id: "op-1",
      log_date: "2026-12-29",
      status: "completed",
      checklist_mode: "free",
      template_id: null,
      started_at: "2026-12-29T12:00:00Z",
      created_at: "2026-12-29T12:00:00Z",
    },
    {
      id: "log-ongoing",
      machine_id: "mach-1",
      operator_id: "op-2",
      log_date: "2026-12-30",
      status: "in_progress",
      checklist_mode: "free",
      template_id: null,
      started_at: "2026-12-30T12:00:00Z",
      created_at: "2026-12-30T12:00:00Z",
    },
    {
      id: "log-other-machine",
      machine_id: "mach-2",
      operator_id: "op-1",
      log_date: "2026-12-30",
      status: "completed",
      checklist_mode: "free",
      template_id: null,
      started_at: "2026-12-30T12:00:00Z",
      created_at: "2026-12-30T12:00:00Z",
    },
  ];

  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-free",
    timezone: "America/Cuiaba",
    templates,
    templateItems,
    operatorNames: operators,
    logs,
    logItems: [],
    recentLimit: 1,
  });

  assert.equal(view.ongoing.length, 1);
  assert.equal(view.ongoing[0].id, "log-ongoing");
  assert.equal(view.historyTotal, 2);
  assert.equal(view.history.length, 1);
  assert.equal(view.history[0].id, "log-new");
});

test("medição em km e fuso inválido usam unidade e fallback corretos", () => {
  assert.equal(formatCompanyDateTime("2026-12-29T12:00:00Z", "America/Cuiaba"), "29/12/2026 08:00");
  assert.equal(formatCompanyDateTime("2026-12-29T12:00:00Z", "Fuso/Inválido"), "29/12/2026 09:00");

  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-free",
    isKm: true,
    timezone: "Fuso/Inválido",
    templates,
    templateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-km",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-29",
        status: "completed",
        checklist_mode: "free",
        template_id: null,
        start_odometer: 1000,
        end_odometer: 1125.5,
        odometer: 1125.5,
        worked_km: 125.5,
        started_at: "2026-12-29T12:00:00Z",
      },
    ],
    logItems: [],
  });

  assert.equal(view.timezone, "America/Sao_Paulo");
  assert.equal(view.history[0].startedAtLabel, "29/12/2026 09:00");
  assert.equal(view.history[0].measurementLabel, "1.000 km → 1.125,5 km");
  assert.equal(view.history[0].workedLabel, "125,5 km");
});

test("item inativo não aparece como vigente nem entra nas pendências do checklist", () => {
  const itemsWithInactive = [
    ...templateItems.map((item) => ({ ...item, is_active: true })),
    {
      id: "ci-inactive",
      template_id: "tpl-company",
      question: "Item desativado no editor",
      required: true,
      order_index: 0,
      alert_severity: "critical",
      is_active: false,
    },
  ];
  const view = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-1",
    timezone: "America/Cuiaba",
    templates,
    templateItems: itemsWithInactive,
    operatorNames: operators,
    logs: [
      {
        id: "log-ongoing",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-30",
        status: "in_progress",
        checklist_mode: "custom",
        template_id: "tpl-company",
        start_horimeter: 1421.5,
        started_at: "2026-12-30T11:35:00Z",
      },
    ],
    logItems: [
      {
        id: "li-1",
        daily_log_id: "log-ongoing",
        template_item_id: "ci-1",
        item_name: "Óleo do motor",
        response_value: "ok",
        is_within_normal: true,
        created_at: "2026-12-30T11:40:00Z",
      },
    ],
  });

  assert.equal(view.modeKey, "custom");
  assert.deepEqual(
    view.templateItems.map((item) => item.id),
    ["ci-1", "ci-2", "ci-3", "ci-4"],
  );
  assert.ok(!view.templateItems.some((item) => item.question.includes("desativado")));
  assert.deepEqual(
    view.ongoing[0].pendingMandatoryItems.map((item) => item.name),
    ["Filtro de ar", "Pressão dos pneus"],
  );
});

test("modelo novo não se aplica retroativamente a checklist antigo", () => {
  const oldTemplates = [
    ...templates,
    {
      id: "tpl-new-after-log",
      company_id: "comp-1",
      category_id: "cat-3",
      name: "Modelo criado depois",
      is_active: true,
      created_at: "2026-12-31T10:00:00Z",
    },
  ];
  const oldTemplateItems = [
    ...templateItems,
    {
      id: "ci-new-after-log",
      template_id: "tpl-new-after-log",
      question: "Item novo obrigatório",
      required: true,
      order_index: 1,
      alert_severity: "critical",
      created_at: "2026-12-31T10:00:00Z",
    },
  ];

  // 1) Log antigo com template de sistema/legado que não é modelo da empresa:
  // não pode herdar o modelo atual da categoria nem suas pendências.
  const legacy = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-1",
    timezone: "America/Cuiaba",
    templates,
    templateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-legacy",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-28",
        status: "completed",
        checklist_mode: "custom",
        template_id: "tpl-system",
        horimeter: 1419,
        started_at: "2026-12-28T19:42:45Z",
        completed_at: "2026-12-29T01:50:40Z",
      },
    ],
    logItems: [
      {
        id: "li-legacy",
        daily_log_id: "log-legacy",
        template_item_id: "sys-old-item",
        item_name: "Óleo do motor",
        response_value: "ok",
        is_within_normal: true,
        created_at: "2026-12-28T20:00:00Z",
      },
    ],
  });
  assert.equal(legacy.history.length, 1);
  assert.deepEqual(
    legacy.history[0].items.map((item) => item.name),
    ["Óleo do motor"],
  );
  assert.deepEqual(legacy.history[0].pendingMandatoryItems, []);

  // 2) Log anterior à criação do modelo (mesmo template_id): sem pendências.
  const beforeTemplate = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-3",
    timezone: "America/Cuiaba",
    templates: oldTemplates,
    templateItems: oldTemplateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-before-template",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-28",
        status: "partial",
        checklist_mode: "custom",
        template_id: "tpl-new-after-log",
        started_at: "2026-12-28T12:00:00Z",
      },
    ],
    logItems: [],
  });
  assert.deepEqual(beforeTemplate.history[0].pendingMandatoryItems, []);

  // 3) Item adicionado depois do log não vira pendência retroativa.
  const afterItem = buildMachineChecklistView({
    companyId: "comp-1",
    machineId: "mach-1",
    categoryId: "cat-3",
    timezone: "America/Cuiaba",
    templates: oldTemplates,
    templateItems: oldTemplateItems,
    operatorNames: operators,
    logs: [
      {
        id: "log-older-item",
        machine_id: "mach-1",
        operator_id: "op-1",
        log_date: "2026-12-30",
        status: "partial",
        checklist_mode: "custom",
        template_id: "tpl-new-after-log",
        started_at: "2026-12-30T12:00:00Z",
      },
    ],
    logItems: [],
  });
  assert.deepEqual(afterItem.history[0].pendingMandatoryItems, []);
});

test("status livre reconhece ok, atenção, crítico e item fora do normal", () => {
  assert.equal(itemStatusKey("ok"), "ok");
  assert.equal(itemStatusKey("tudo ok", true), "ok");
  assert.equal(itemStatusKey("atencao"), "atencao");
  assert.equal(itemStatusKey("critico"), "critico");
  assert.equal(itemStatusKey("ok", false), "atencao");
  assert.equal(itemStatusKey("sem problema", true), "ok");
});
