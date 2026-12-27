import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/lib/supabase";

export type SubscriptionRow = Database["public"]["Tables"]["subscriptions"]["Row"];
export type PlanRow = Database["public"]["Tables"]["plans"]["Row"];

export type CompanySubscription = {
  subscription: SubscriptionRow;
  plan: PlanRow | null;
};

/** Latest subscription for a company + its plan row (plans.max_machines enforces limits). */
export async function fetchCompanySubscription(
  companyId: string,
): Promise<CompanySubscription | null> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("company_id", companyId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const subscription = data as SubscriptionRow;
  let plan: PlanRow | null = null;
  if (subscription.plan_id) {
    const { data: planData, error: planError } = await supabase
      .from("plans")
      .select("*")
      .eq("id", subscription.plan_id)
      .maybeSingle();
    if (planError) throw planError;
    plan = (planData as PlanRow | null) ?? null;
  }
  return { subscription, plan };
}

export function subscriptionEffectiveEnd(subscription: SubscriptionRow): Date | null {
  const raw = subscription.current_period_end ?? subscription.trial_ends_at;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Mirrors the DB trigger: expired when the effective end is in the past. */
export function isSubscriptionExpired(subscription: SubscriptionRow): boolean {
  if (["canceled", "cancelled", "suspended"].includes(subscription.status)) return true;
  const end = subscriptionEffectiveEnd(subscription);
  return end !== null && end.getTime() < Date.now();
}

export function isTrialSubscription(subscription: SubscriptionRow): boolean {
  return subscription.status === "trial" || subscription.plan_id === "trial";
}
