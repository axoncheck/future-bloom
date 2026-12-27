import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Clock, Loader2, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/dashboard/panel";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  approveSignupRequest,
  fetchPendingSignupRequests,
  rejectSignupRequest,
  type SignupRequestRow,
} from "@/lib/cadastros";

export const Route = createFileRoute("/_authenticated/cadastros-pendentes")({
  head: () => ({
    meta: [{ title: "Cadastros Pendentes — AxonCheck" }],
  }),
  component: PendingSignupsPage,
});

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function PendingSignupsPage() {
  const { isSuperAdmin, profile } = useWorkspace();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState<{ id: string; action: "approve" | "reject" } | null>(
    null,
  );
  const [actingId, setActingId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["signup-requests-pending", profile.id],
    queryFn: fetchPendingSignupRequests,
    enabled: isSuperAdmin,
    retry: false,
    staleTime: 30_000,
  });

  if (!isSuperAdmin) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <Panel>
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <ShieldAlert className="size-8 text-muted-foreground" />
            <h1 className="mt-4 text-xl font-semibold">Acesso restrito</h1>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              A fila de aprovação de cadastros é visível apenas para o administrador do sistema.
            </p>
          </div>
        </Panel>
      </div>
    );
  }

  async function act(request: SignupRequestRow, action: "approve" | "reject") {
    setActingId(request.id);
    try {
      if (action === "approve") {
        await approveSignupRequest(request.id);
        toast.success("Empresa criada e acesso liberado em teste de 14 dias.");
      } else {
        await rejectSignupRequest(request.id);
        toast.success("Cadastro recusado. O usuário permanece sem acesso.");
      }
      setConfirming(null);
      await queryClient.invalidateQueries({ queryKey: ["signup-requests-pending"] });
      await queryClient.invalidateQueries({ queryKey: ["companies-overview"] });
    } catch (error) {
      toast.error("Não foi possível concluir a ação.", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1100px] space-y-5">
      <header>
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          <Clock className="size-3.5" /> Aprovação
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Cadastros pendentes</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cadastros aguardando liberação. Ao aprovar, a empresa é criada ativa com teste de 14 dias
          (sistema completo, limite de 5 máquinas).
        </p>
      </header>

      {query.isLoading ? (
        <Panel>
          <p className="flex items-center gap-2 px-6 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Carregando cadastros pendentes...
          </p>
        </Panel>
      ) : query.isError ? (
        <Panel>
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-destructive">Não foi possível carregar a fila de aprovação.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-4"
              onClick={() => void query.refetch()}
            >
              Tentar novamente
            </Button>
          </div>
        </Panel>
      ) : (query.data?.length ?? 0) === 0 ? (
        <Panel>
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            Nenhum cadastro aguardando liberação.
          </p>
        </Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {query.data?.map((request) => (
            <Panel key={request.id}>
              <div className="space-y-4 px-5 py-5">
                <div>
                  <p className="text-base font-semibold">{request.name}</p>
                  <p className="text-sm text-muted-foreground">{request.company_name}</p>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">Email</dt>
                    <dd className="break-all">{request.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">Telefone</dt>
                    <dd>{request.phone ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                      Data do cadastro
                    </dt>
                    <dd>{formatDate(request.created_at)}</dd>
                  </div>
                </dl>
                {confirming?.id === request.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="w-full text-sm text-muted-foreground">
                      {confirming.action === "approve"
                        ? "Aprovar cria a empresa ativa com teste de 14 dias. Confirmar?"
                        : "Recusar mantém este cadastro sem acesso. Confirmar?"}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant={confirming.action === "reject" ? "destructive" : "default"}
                      disabled={actingId === request.id}
                      onClick={() => void act(request, confirming.action)}
                    >
                      {actingId === request.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : confirming.action === "approve" ? (
                        <Check className="size-4" />
                      ) : (
                        <X className="size-4" />
                      )}
                      {confirming.action === "approve" ? "Confirmar aprovação" : "Confirmar recusa"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={actingId === request.id}
                      onClick={() => setConfirming(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setConfirming({ id: request.id, action: "approve" })}
                    >
                      <Check className="size-4" /> Aprovar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirming({ id: request.id, action: "reject" })}
                    >
                      <X className="size-4" /> Recusar
                    </Button>
                  </div>
                )}
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}
