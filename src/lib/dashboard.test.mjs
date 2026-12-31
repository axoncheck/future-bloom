import test from "node:test";
import assert from "node:assert/strict";

import { alertStatusBucket, isOpenAlertStatus } from "./alert-status.ts";
import { resolveCompliance } from "./dashboard-rules.ts";

function stats(overrides = {}) {
  return {
    open_alerts: 0,
    machines_idle: 0,
    total_machines: 0,
    compliance_rate: 85.71,
    critical_alerts: 0,
    active_operators: 0,
    machines_offline: 0,
    machines_working: 0,
    today_checklists: { total: 0, missed: 0, partial: 0, pending: 0, completed: 0 },
    machines_maintenance: 0,
    open_maintenance_orders: 0,
    ...overrides,
  };
}

function log(status, logDate, id = "log-1") {
  return {
    id,
    log_date: logDate,
    status,
    machine_id: "m-1",
    operator_id: "op-1",
    horimeter: 100,
    worked_hours: null,
    summary: null,
    created_at: `${logDate}T12:00:00Z`,
    completed_at: null,
  };
}

function todayKey(timeZone = "America/Sao_Paulo") {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

test("conformidade sem checklist hoje é sem dado (nunca 100%)", () => {
  assert.equal(resolveCompliance(stats({ compliance_rate: 100 }), []), null);
  assert.equal(resolveCompliance(stats({ compliance_rate: 85.71 }), []), null);
});

test("conformidade de hoje com checklist em andamento é 0%, não 100% histórico", () => {
  const result = resolveCompliance(stats(), [log("in_progress", todayKey())]);
  assert.equal(result, 0);
});

test("conformidade de hoje usa concluídos / total de hoje, incluindo andamento", () => {
  const today = todayKey();
  assert.equal(
    resolveCompliance(
      stats({ today_checklists: { total: 1, completed: 1, pending: 0, partial: 0, missed: 0 } }),
      [log("in_progress", today)],
    ),
    50,
  );
  assert.equal(
    resolveCompliance(
      stats({ today_checklists: { total: 2, completed: 2, pending: 0, partial: 0, missed: 0 } }),
      [],
    ),
    100,
  );
  // Log em andamento de ontem não conta como hoje.
  assert.equal(resolveCompliance(stats(), [log("in_progress", "2026-01-01")]), null);
});

test("status canônico de alerta aberto é o mesmo em todas as telas", () => {
  assert.equal(isOpenAlertStatus("open"), true);
  assert.equal(isOpenAlertStatus("acknowledged"), true);
  assert.equal(isOpenAlertStatus("resolved"), false);
  assert.equal(isOpenAlertStatus("dismissed"), false);
  assert.equal(alertStatusBucket("open"), "open");
  assert.equal(alertStatusBucket("acknowledged"), "open");
  assert.equal(alertStatusBucket("resolved"), "resolved");
  assert.equal(alertStatusBucket("dismissed"), "dismissed");
});
