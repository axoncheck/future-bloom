export type CanonicalPlanKey = "trial" | "basic" | "pro" | "enterprise";
export type ChangeablePlanType = "basic" | "pro" | "enterprise";
export type BillingPeriod = "monthly" | "annual";

/**
 * Limites canônicos da Etapa H.
 * O banco (plans.max_machines + enforce_machine_limit) é a trava final; estes
 * valores garantem que tela, mensagens e pré-bloqueio usem a mesma regra.
 */
export const PLAN_MACHINE_LIMITS: Record<CanonicalPlanKey, number | null> = {
  trial: 5,
  basic: 10,
  pro: 30,
  enterprise: null,
};

export const PLAN_CHANGE_TARGETS: Record<ChangeablePlanType, Record<BillingPeriod, string>> = {
  basic: { monthly: "iniciar", annual: "iniciar_anual" },
  pro: { monthly: "operar", annual: "operar_anual" },
  enterprise: { monthly: "enterprise", annual: "enterprise" },
};

export function canonicalPlanKey(value: string | null | undefined): CanonicalPlanKey | null {
  switch ((value ?? "").trim().toLowerCase()) {
    case "trial":
      return "trial";
    case "basic":
    case "iniciar":
    case "iniciar_anual":
      return "basic";
    case "pro":
    case "operar":
    case "operar_anual":
    case "crescer":
      return "pro";
    case "enterprise":
      return "enterprise";
    default:
      return null;
  }
}

export function machineLimitForPlan(input: {
  planId?: string | null;
  planType?: string | null;
  planMaxMachines?: number | null;
}): number | null {
  // O plano da assinatura é o mesmo consultado pelo trigger do banco.
  const key = canonicalPlanKey(input.planId) ?? canonicalPlanKey(input.planType);
  if (key) return PLAN_MACHINE_LIMITS[key];
  return input.planMaxMachines ?? null;
}

export function isMachineLimitReached(activeCount: number, limit: number | null): boolean {
  return limit != null && activeCount >= limit;
}

export function machineLimitUpgradeMessage(
  activeCount: number,
  limit: number | null,
): string | null {
  if (limit == null) return null;
  return `Limite do plano atingido (${activeCount} de ${limit} máquinas ativas). Faça upgrade do plano para cadastrar ou reativar máquinas.`;
}

export function planChangeTarget(
  plan: ChangeablePlanType,
  period: BillingPeriod,
): { planId: string; periodDays: number } {
  return {
    planId: PLAN_CHANGE_TARGETS[plan][period],
    periodDays: period === "annual" ? 365 : 30,
  };
}
