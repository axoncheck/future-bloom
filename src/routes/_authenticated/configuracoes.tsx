import { Navigate, createFileRoute } from "@tanstack/react-router";

import { CompanySettings } from "@/components/empresas/company-settings";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — AxonCheck" }] }),
  component: ConfiguracoesPage,
});

function ConfiguracoesPage() {
  const { isSuperAdmin, profile } = useWorkspace();

  // Super admin configura cada empresa pela Visão Global (/empresas).
  if (isSuperAdmin) {
    return <Navigate to="/empresas" replace />;
  }

  if (!profile.company_id) {
    return <Navigate to="/dashboard" replace />;
  }

  return <CompanySettings companyId={profile.company_id} />;
}
