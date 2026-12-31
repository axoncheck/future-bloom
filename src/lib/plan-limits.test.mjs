import test from "node:test";
import assert from "node:assert/strict";

import {
  canonicalPlanKey,
  isMachineLimitReached,
  machineLimitForPlan,
  machineLimitUpgradeMessage,
  planChangeTarget,
  PLAN_MACHINE_LIMITS,
} from "./plan-limits.ts";

test("Etapa H: limites canônicos por plano", () => {
  assert.deepEqual(PLAN_MACHINE_LIMITS, {
    trial: 5,
    basic: 10,
    pro: 30,
    enterprise: null,
  });
  assert.equal(machineLimitForPlan({ planId: "trial" }), 5);
  assert.equal(machineLimitForPlan({ planId: "iniciar", planMaxMachines: 3 }), 10);
  assert.equal(machineLimitForPlan({ planId: "iniciar_anual", planMaxMachines: 3 }), 10);
  assert.equal(machineLimitForPlan({ planId: "operar", planMaxMachines: 10 }), 30);
  assert.equal(machineLimitForPlan({ planId: "operar_anual", planMaxMachines: 10 }), 30);
  assert.equal(machineLimitForPlan({ planId: "enterprise", planMaxMachines: null }), null);
  assert.equal(machineLimitForPlan({ planType: "basic" }), 10);
  assert.equal(machineLimitForPlan({ planType: "pro" }), 30);
  assert.equal(machineLimitForPlan({ planType: "enterprise" }), null);
});

test("Etapa H: bloqueio e mensagem clara de upgrade", () => {
  assert.equal(isMachineLimitReached(4, 5), false);
  assert.equal(isMachineLimitReached(5, 5), true);
  assert.equal(isMachineLimitReached(10, 10), true);
  assert.equal(isMachineLimitReached(30, 30), true);
  assert.equal(isMachineLimitReached(999, null), false);
  assert.equal(machineLimitUpgradeMessage(999, null), null);
  const message = machineLimitUpgradeMessage(10, 10);
  assert.match(message, /Limite do plano atingido \(10 de 10 máquinas ativas\)/);
  assert.match(message, /upgrade/i);
});

test("Etapa H: alteração de plano usa plan_id existente e período correto", () => {
  assert.deepEqual(planChangeTarget("basic", "monthly"), {
    planId: "iniciar",
    periodDays: 30,
  });
  assert.deepEqual(planChangeTarget("basic", "annual"), {
    planId: "iniciar_anual",
    periodDays: 365,
  });
  assert.deepEqual(planChangeTarget("pro", "monthly"), {
    planId: "operar",
    periodDays: 30,
  });
  assert.deepEqual(planChangeTarget("pro", "annual"), {
    planId: "operar_anual",
    periodDays: 365,
  });
  assert.deepEqual(planChangeTarget("enterprise", "annual"), {
    planId: "enterprise",
    periodDays: 365,
  });
  // O diálogo não envia mais "basic"/"pro" para a RPC antiga.
  assert.notEqual(planChangeTarget("basic", "monthly").planId, "basic");
  assert.equal(canonicalPlanKey("iniciar_anual"), "basic");
  assert.equal(canonicalPlanKey("operar_anual"), "pro");
});
