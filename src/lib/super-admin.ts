import type { Database } from "@/integrations/supabase/types";
import { OPEN_ALERT_STATUSES } from "@/lib/alert-status";
import { fetchPendingSignupRequests, type SignupRequestRow } from "@/lib/cadastros";
import { fetchCompaniesOverview, type CompaniesOverviewData } from "@/lib/companies";
import { toFiniteNumber } from "@/lib/dashboard";
import { supabase } from "@/lib/supabase";

type PlanRow = Database["public"]["Tables"]["plans"]["Row"];
type AlertRow = Database["public"]["Tables"]["alerts"]["Row"];

export type GlobalPlan = Pick<
  PlanRow,
  | "id"
  | "name"
  | "description"
  | "billing_cycle"
  | "price_cents"
  | "max_machines"
  | "max_operators"
  | "max_users"
  | "is_active"
  | "sort_order"
  | "trial_days"
>;

export type GlobalAlert = Pick<
  AlertRow,
  | "id"
  | "company_id"
  | "machine_id"
  | "severity"
  | "status"
  | "title"
  | "description"
  | "created_at"
>;

export type SuperAdminData = {
  overview: CompaniesOverviewData;
  pending: SignupRequestRow[];
  plans: GlobalPlan[];
  alerts: GlobalAlert[];
  openAlertCount: number | null;
  fetchedAt: string;
};

export async function fetchSuperAdminData(): Promise<SuperAdminData> {
  const [overview, pending, plansResult, alertsResult, openCountResult] = await Promise.all([
    fetchCompaniesOverview(),
    fetchPendingSignupRequests(),
    supabase
      .from("plans")
      .select(
        "id, name, description, billing_cycle, price_cents, max_machines, max_operators, max_users, is_active, sort_order, trial_days",
      )
      .order("sort_order", { ascending: true })
      .limit(50),
    supabase
      .from("alerts")
      .select("id, company_id, machine_id, severity, status, title, description, created_at")
      .in("status", [...OPEN_ALERT_STATUSES])
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("alerts")
      .select("id", { count: "exact", head: true })
      .in("status", [...OPEN_ALERT_STATUSES]),
  ]);

  if (plansResult.error) throw plansResult.error;
  if (alertsResult.error) throw alertsResult.error;

  return {
    overview,
    pending,
    plans: (plansResult.data ?? []) as unknown as GlobalPlan[],
    alerts: (alertsResult.data ?? []) as unknown as GlobalAlert[],
    openAlertCount: toFiniteNumber(openCountResult.count),
    fetchedAt: new Date().toISOString(),
  };
}
