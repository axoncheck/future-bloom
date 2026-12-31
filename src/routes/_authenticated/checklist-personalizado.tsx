import { Navigate, createFileRoute } from "@tanstack/react-router";
import { ListChecks } from "lucide-react";

import { CompanySwitcher } from "@/components/company-switcher";
import { Panel } from "@/components/dashboard/panel";
import { CompanyChecklistEditor } from "@/components/empresas/company-checklist-editor";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { canManageChecklistTemplates } from "@/lib/checklist-editor";

export const Route = createFileRoute("/_authenticated/checklist-personalizado")({
  head: () => ({
    meta: [
      { title: "Checklist Personalizado — AxonCheck" },
      {
        name: "description",
        content:
          "Modelos de checklist personalizados da empresa por categoria de máquina, com itens, ordem e obrigatoriedade.",
      },
    ],
  }),
  component: ChecklistPersonalizadoPage,
});

function ChecklistPersonalizadoPage() {
  const {
    isSuperAdmin,
    profile,
    selectedCompanyId,
    selectedCompany,
    companiesLoading,
    companiesError,
  } = useWorkspace();

  if (!canManageChecklistTemplates(profile, isSuperAdmin)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (isSuperAdmin) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              <ListChecks className="size-3.5" aria-hidden="true" />
              Menu
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
              Checklist Personalizado
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Crie e edite os modelos por categoria de máquina. Sem modelo ativo, a categoria opera
              em modo livre.
            </p>
          </div>
          <CompanySwitcher className="min-w-0 sm:w-auto" />
        </header>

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
          <>
            <p className="text-xs text-muted-foreground">
              Empresa selecionada:{" "}
              <span className="font-medium text-foreground">{selectedCompany?.name ?? "—"}</span>
            </p>
            <CompanyChecklistEditor companyId={selectedCompanyId} />
          </>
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

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <header>
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          <ListChecks className="size-3.5" aria-hidden="true" />
          Menu
        </p>
        <h1 className="mt-2 font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
          Checklist Personalizado
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Crie e edite os modelos por categoria de máquina. Sem modelo ativo, a categoria opera em
          modo livre.
        </p>
      </header>
      <CompanyChecklistEditor companyId={profile.company_id} />
    </div>
  );
}
