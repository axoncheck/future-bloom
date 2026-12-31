import { Building2, ChevronDown } from "lucide-react";

import { useWorkspace } from "@/contexts/WorkspaceContext";
import { ROLE_LABELS } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

function isInactive(company: { is_active: boolean; status: string | null }) {
  return !company.is_active || (company.status !== null && company.status !== "active");
}

export function CompanySwitcher({ className }: { className?: string }) {
  const {
    profile,
    isSuperAdmin,
    companies,
    companiesLoading,
    selectedCompanyId,
    selectedCompany,
    setSelectedCompanyId,
  } = useWorkspace();

  const roleLabel = ROLE_LABELS[profile.role] ?? profile.role ?? "—";

  if (isSuperAdmin) {
    return (
      <div className={cn("flex w-full flex-col gap-1.5 sm:w-auto", className)}>
        <label htmlFor="company-switcher" className="text-xs font-medium text-muted-foreground">
          Empresa
        </label>
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" />
          <select
            id="company-switcher"
            aria-label="Empresa selecionada"
            value={selectedCompanyId ?? ""}
            onChange={(event) => setSelectedCompanyId(event.target.value)}
            disabled={companiesLoading || companies.length === 0}
            className="h-10 w-full min-w-[220px] cursor-pointer appearance-none rounded-md border border-border bg-card pl-9 pr-9 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-ring/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {companies.length === 0 ? (
              <option value="">
                {companiesLoading ? "Carregando empresas..." : "Nenhuma empresa disponível"}
              </option>
            ) : (
              <option value="">Selecione uma empresa...</option>
            )}
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
                {isInactive(company) ? " (inativa)" : ""}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-md border border-border bg-card/70 px-3 py-2",
        className,
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-primary/10 text-primary">
        <Building2 className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">
          {selectedCompany?.name ?? (companiesLoading ? "Carregando..." : "—")}
        </p>
        <p className="truncate text-xs text-muted-foreground">{roleLabel}</p>
      </div>
    </div>
  );
}
