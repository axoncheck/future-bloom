import { Navigate, createFileRoute } from "@tanstack/react-router";

import { CompanySwitcher } from "@/components/company-switcher";
import { CompanySettings } from "@/components/empresas/company-settings";
import { Panel } from "@/components/dashboard/panel";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — AxonCheck" }] }),
  component: ConfiguracoesPage,
});

function ConfiguracoesPage() {
  const { isSuperAdmin, profile, selectedCompanyId, companiesLoading, companiesError } =
    useWorkspace();

  if (!isSuperAdmin && profile.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  if (isSuperAdmin) {
    return (
      <div className="space-y-5">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Configurações
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Selecione a empresa para editar dados, fuso e notificações.
            </p>
          </div>
          <CompanySwitcher />
        </div>
        {companiesError ? (
          <Panel>
            <p className="px-5 py-6 text-center text-sm text-destructive">{companiesError}</p>
          </Panel>
        ) : companiesLoading ? (
          <Panel>
            <p className="px-5 py-6 text-center text-sm text-muted-foreground">
              Carregando empresas...
            </p>
          </Panel>
        ) : selectedCompanyId ? (
          <CompanySettings companyId={selectedCompanyId} />
        ) : (
          <Panel>
            <p className="px-5 py-6 text-center text-sm text-muted-foreground">
              Nenhuma empresa disponível para configurar.
            </p>
          </Panel>
        )}
      </div>
    );
  }

  if (!profile.company_id) {
    return <Navigate to="/dashboard" replace />;
  }

  return <CompanySettings companyId={profile.company_id} />;
}
