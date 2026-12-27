import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/lib/supabase";

export type SignupRequestRow = Database["public"]["Tables"]["signup_requests"]["Row"];

/**
 * Pending signups feed with Auth-confirmed email only (unconfirmed signups stay
 * hidden until they confirm). Readable only by super_admin (RLS on signup_requests).
 */
export async function fetchPendingSignupRequests(): Promise<SignupRequestRow[]> {
  const { data, error } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("status", "pending")
    .not("email_confirmed_at", "is", null)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as SignupRequestRow[];
}

/** Creates the company + trial subscription and activates the linked user. Super_admin only (DB). */
export async function approveSignupRequest(requestId: string): Promise<string> {
  const { data, error } = await supabase.rpc("approve_signup_request", {
    p_request_id: requestId,
  });
  if (error) throw error;
  return data as string;
}

/** Marks the request rejected; the user remains without access. Super_admin only (DB). */
export async function rejectSignupRequest(requestId: string): Promise<void> {
  const { error } = await supabase.rpc("reject_signup_request", {
    p_request_id: requestId,
  });
  if (error) throw error;
}
