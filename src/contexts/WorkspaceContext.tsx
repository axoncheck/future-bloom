import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/lib/supabase";
import { safeTimeZone } from "@/lib/time";

type UserRow = Database["public"]["Tables"]["users"]["Row"];
type CompanyRow = Database["public"]["Tables"]["companies"]["Row"];

export type WorkspaceProfile = Pick<
  UserRow,
  "id" | "name" | "email" | "role" | "company_id" | "is_active"
>;

export type WorkspaceCompany = Pick<
  CompanyRow,
  "id" | "name" | "status" | "is_active" | "timezone"
>;

type WorkspaceContextValue = {
  profile: WorkspaceProfile;
  isSuperAdmin: boolean;
  companies: WorkspaceCompany[];
  companiesLoading: boolean;
  companiesError: string | null;
  selectedCompanyId: string | null;
  selectedCompany: WorkspaceCompany | null;
  setSelectedCompanyId: (companyId: string) => void;
  reloadCompanies: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

function storageKey(userId: string) {
  return `axoncheck:workspace-company:${userId}`;
}

function readStoredCompany(userId: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

function storeCompany(userId: string, companyId: string | null) {
  try {
    if (companyId) window.localStorage.setItem(storageKey(userId), companyId);
    else window.localStorage.removeItem(storageKey(userId));
  } catch {
    // Storage may be unavailable (private mode). Selection still works in memory.
  }
}

export function WorkspaceProvider({
  profile,
  children,
}: {
  profile: WorkspaceProfile;
  children: ReactNode;
}) {
  const isSuperAdmin = profile.role === "super_admin" && profile.is_active;
  const [storedCompanyId, setStoredCompanyId] = useState<string | null>(() =>
    readStoredCompany(profile.id),
  );

  useEffect(() => {
    setStoredCompanyId(readStoredCompany(profile.id));
  }, [profile.id]);

  const companiesQuery = useQuery({
    queryKey: ["workspace-companies", profile.id],
    queryFn: async (): Promise<WorkspaceCompany[]> => {
      // RLS decides which companies are visible: super_admin sees all,
      // every other role sees only their own active company.
      const { data, error } = await supabase
        .from("companies")
        .select("id, name, status, is_active, timezone")
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as WorkspaceCompany[];
    },
    staleTime: 60_000,
  });

  const companies = useMemo(() => {
    const rows = companiesQuery.data ?? [];
    // Defense in depth: RLS already limits non-admin users to their own company.
    if (isSuperAdmin) return rows;
    return rows.filter((company) => company.id === profile.company_id);
  }, [companiesQuery.data, isSuperAdmin, profile.company_id]);

  const selectedCompanyId = useMemo(() => {
    if (!companiesQuery.data) return null;

    if (isSuperAdmin) {
      const hasStored = storedCompanyId && companies.some((c) => c.id === storedCompanyId);
      if (hasStored) return storedCompanyId;
      const hasOwn = profile.company_id && companies.some((c) => c.id === profile.company_id);
      if (hasOwn) return profile.company_id;
      const active = companies.find((c) => c.status === "active" && c.is_active);
      return active?.id ?? companies[0]?.id ?? null;
    }

    if (profile.company_id && companies.some((c) => c.id === profile.company_id)) {
      return profile.company_id;
    }
    return companies[0]?.id ?? null;
  }, [companies, companiesQuery.data, isSuperAdmin, profile.company_id, storedCompanyId]);

  const setSelectedCompanyId = useCallback(
    (companyId: string) => {
      if (!isSuperAdmin) return;
      if (!companies.some((c) => c.id === companyId)) return;
      setStoredCompanyId(companyId);
      storeCompany(profile.id, companyId);
    },
    [companies, isSuperAdmin, profile.id],
  );

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) ?? null,
    [companies, selectedCompanyId],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      profile,
      isSuperAdmin,
      companies,
      companiesLoading: companiesQuery.isLoading,
      companiesError: companiesQuery.error
        ? "Não foi possível carregar as empresas disponíveis."
        : null,
      selectedCompanyId,
      selectedCompany,
      setSelectedCompanyId,
      reloadCompanies: () => {
        void companiesQuery.refetch();
      },
    }),
    [
      companies,
      companiesQuery,
      isSuperAdmin,
      profile,
      selectedCompany,
      selectedCompanyId,
      setSelectedCompanyId,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace deve ser usado dentro de WorkspaceProvider.");
  return context;
}

/** Fuso da empresa selecionada; nunca usa o fuso do navegador. */
export function useCompanyTimezone(): string {
  const context = useContext(WorkspaceContext);
  if (!context) return safeTimeZone(null);
  return safeTimeZone(context.selectedCompany?.timezone ?? null);
}
