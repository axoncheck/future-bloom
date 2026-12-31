import { supabase } from "@/lib/supabase";

export const BACKEND_URL = (
  (import.meta.env.VITE_BACKEND_URL as string | undefined) ||
  "https://spirited-imagination-production-35e0.up.railway.app"
).replace(/\/+$/, "");

export type OperatorWelcomeResult = {
  ok: boolean;
  skipped?: boolean;
  reason?: string;
  messageId?: string | null;
  template?: string;
  message?: string;
};

export async function sendOperatorWelcome(operatorId: string): Promise<OperatorWelcomeResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    return { ok: false, reason: "no_session", message: "Sessão expirada." };
  }
  try {
    const response = await fetch(`${BACKEND_URL}/api/operators/welcome`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ operatorId }),
      signal: AbortSignal.timeout(12000),
    });
    const data = (await response.json().catch(() => null)) as OperatorWelcomeResult | null;
    if (!response.ok) {
      return {
        ok: false,
        reason: data?.reason || `http_${response.status}`,
        message: data?.message || "Não foi possível enviar as boas-vindas.",
      };
    }
    return data ?? { ok: true };
  } catch {
    return {
      ok: false,
      reason: "network_error",
      message: "Backend indisponível para enviar as boas-vindas.",
    };
  }
}
