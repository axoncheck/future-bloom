import { Navigate, createFileRoute } from "@tanstack/react-router";

import { CompanySettings } from "@/components/empresas/company-settings";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export const Route = createFileRoute("/_authenticated/empresas/$id/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações da Empresa — AxonCheck" },
      { name: "description", content: "Configure fuso horário, lembretes e plano da empresa." },
    ],
  }),
  component: CompanySettingsPage,
});

function CompanySettingsPage() {
  const { id } = Route.useParams();
  const { isSuperAdmin, profile } = useWorkspace();

  if (!isSuperAdmin && profile.company_id !== id) {
    return <Navigate to="/dashboard" replace />;
  }

  return <CompanySettings companyId={id} />;
}
