import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CreditCard, Loader2, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/dashboard/panel";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  fetchCompanySubscription,
  isSubscriptionExpired,
  isTrialSubscription,
  subscriptionEffectiveEnd,
} from "@/lib/subscriptions";

export const Route = createFileRoute("/_authenticated/assinar")({
  head: () => ({
    meta: [{ title: "Assinatura — AxonCheck" }],
  }),
  component: SubscribePage,
});

const SUPPORT_WHATSAPP = "5565992334119";

const PLAN_CATALOG = [
  { name: "Basic", monthly: "R$ 199/mês", annual: "R$ 1.990/ano" },
  { name: "Pro", monthly: "R$ 499/mês", annual: "R$ 4.990/ano" },
  { name: "Enterprise", monthly: "Sob consulta", annual: "Sob consulta" },
] as const;

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-BR");
}

function SubscribePage() {
  const { selectedCompany, selectedCompanyId } = useWorkspace();

  const query = useQuery({
    queryKey: ["company-subscription", selectedCompanyId],
    queryFn: () => fetchCompanySubscription(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 30_000,
  });

  const whatsappUrl = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
    "Olá, preciso assinar/renovar o plano do AxonCheck para a minha empresa.",
  )}`;

  const current = query.data;
  const expired = current ? isSubscriptionExpired(current.subscription) : false;
  const trial = current ? isTrialSubscription(current.subscription) : false;
  const end = current ? subscriptionEffectiveEnd(current.subscription) : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <header>
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          <CreditCard className="size-3.5" /> Assinatura
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {expired ? "Assinatura vencida" : "Sua assinatura"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {selectedCompany ? `${selectedCompany.name} · ` : ""}
          {expired
            ? "O período terminou: novos checklists estão bloqueados, mas todos os dados estão preservados."
            : trial
              ? "Você está no período de teste com acesso completo."
              : "Assinatura ativa."}
        </p>
      </header>

      <Panel>
        <div className="space-y-4 px-5 py-5">
          {query.isLoading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Carregando assinatura...
            </p>
          ) : query.isError ? (
            <p className="text-sm text-destructive">
              Não foi possível carregar os dados da assinatura.
            </p>
          ) : !current ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma assinatura vinculada a esta empresa. Fale com o suporte para ativar.
            </p>
          ) : (
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Plano</dt>
                <dd className="font-medium">{current.plan?.name ?? current.subscription.plan_id}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt>
                <dd className="font-medium">
                  {expired ? "Vencida" : trial ? "Em teste" : "Ativa"}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">Vencimento</dt>
                <dd className="font-medium">{formatDate(end?.toISOString() ?? null)}</dd>
              </div>
              {current.plan && (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    Limite de máquinas
                  </dt>
                  <dd className="font-medium">
                    {current.plan.max_machines ?? "Sem limite"}
                  </dd>
                </div>
              )}
            </dl>
          )}

          <Button asChild className="w-full sm:w-auto">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-4" /> Falar com o suporte para assinar
            </a>
          </Button>
        </div>
      </Panel>

      <Panel>
        <div className="space-y-4 px-5 py-5">
          <h2 className="text-base font-semibold">Planos disponíveis</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {PLAN_CATALOG.map((plan) => (
              <div key={plan.name} className="rounded-md border px-4 py-3">
                <p className="font-semibold">{plan.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{plan.monthly}</p>
                <p className="text-sm text-muted-foreground">{plan.annual}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            A ativação é feita manualmente pela equipe após a confirmação. Nenhuma cobrança é
            automática nesta etapa.
          </p>
        </div>
      </Panel>
    </div>
  );
}
