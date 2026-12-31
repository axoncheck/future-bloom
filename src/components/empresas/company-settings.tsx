import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import type { Database } from "@/integrations/supabase/types";
import { setCompanySubscription } from "@/lib/api";
import { formatDateInTimeZone } from "@/lib/dashboard";
import { maskCNPJ, maskPhone, UF_LIST, unmask } from "@/lib/masks";
import { machineLimitForPlan, planChangeTarget, type ChangeablePlanType } from "@/lib/plan-limits";
import { fetchCompanySubscription, type CompanySubscription } from "@/lib/subscriptions";
import { supabase } from "@/lib/supabase";
import {
  maskOwnerWhatsappInput,
  normalizeBrazilianWhatsapp,
  normalizeReportTimeInput,
  ownerWhatsappToInput,
} from "@/lib/whatsapp";

type Company = Database["public"]["Tables"]["companies"]["Row"];
type PlanType = "trial" | "basic" | "pro" | "enterprise";

const TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília (America/Sao_Paulo)" },
  { value: "America/Cuiaba", label: "Cuiabá (America/Cuiaba)" },
  { value: "America/Manaus", label: "Manaus (America/Manaus)" },
  { value: "America/Fortaleza", label: "Fortaleza (America/Fortaleza)" },
] as const;

const PLAN_META: Record<
  PlanType,
  { label: string; price: string; badge: string; machines: string }
> = {
  trial: {
    label: "Trial",
    price: "Grátis por 30 dias",
    badge: "bg-muted text-muted-foreground",
    machines: "Até 5 máquinas",
  },
  basic: {
    label: "Basic",
    price: "R$ 199/mês ou R$ 1.990/ano",
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
    machines: "Até 10 máquinas",
  },
  pro: {
    label: "Pro",
    price: "R$ 499/mês ou R$ 4.990/ano",
    badge: "bg-purple-500/15 text-purple-700 dark:text-purple-400",
    machines: "Até 30 máquinas",
  },
  enterprise: {
    label: "Enterprise",
    price: "Sob consulta",
    badge: "bg-amber-500/20 text-amber-800 dark:text-amber-300",
    machines: "Máquinas ilimitadas",
  },
};

type Settings = {
  timezone: string;
};

type CompanyProfileForm = {
  name: string;
  document: string;
  email: string;
  phone: string;
  address_city: string;
  address_state: string;
};

const EMPTY_COMPANY_FORM: CompanyProfileForm = {
  name: "",
  document: "",
  email: "",
  phone: "",
  address_city: "",
  address_state: "",
};

function parseSettings(raw: unknown, companyTimezone?: string | null): Settings {
  const obj = (raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}) ?? {};
  const isValidTimezone = (value: unknown): value is string =>
    typeof value === "string" && TIMEZONES.some((t) => t.value === value);
  // companies.timezone é a fonte usada pelo backend; settings.timezone fica como fallback legado.
  const timezone = isValidTimezone(companyTimezone)
    ? companyTimezone
    : isValidTimezone(obj.timezone)
      ? obj.timezone
      : "America/Sao_Paulo";
  return { timezone };
}

function companyFormFromRow(row: Company): CompanyProfileForm {
  return {
    name: row.name ?? "",
    document: row.document ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    address_city: row.address_city ?? "",
    address_state: row.address_state ?? "",
  };
}

export function CompanySettings({ companyId }: { companyId: string }) {
  const navigate = useNavigate();
  const { isSuperAdmin, profile, reloadCompanies } = useWorkspace();
  const canManageCompany =
    isSuperAdmin ||
    (profile.role === "admin" && profile.company_id === companyId && profile.is_active);
  const canEditOwnerWhatsapp = canManageCompany;

  const [company, setCompany] = useState<Company | null>(null);
  const [companyForm, setCompanyForm] = useState<CompanyProfileForm>(EMPTY_COMPANY_FORM);
  const [savingCompany, setSavingCompany] = useState(false);
  const [companyFormError, setCompanyFormError] = useState("");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [settings, setSettings] = useState<Settings>({
    timezone: "America/Sao_Paulo",
  });
  const [ownerWhatsapp, setOwnerWhatsapp] = useState("");
  const [ownerWhatsappError, setOwnerWhatsappError] = useState<string | null>(null);
  const [dailyReportEnabled, setDailyReportEnabled] = useState(false);
  const [dailyReportTime, setDailyReportTime] = useState("18:00");
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivateName, setDeactivateName] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteName, setDeleteName] = useState("");
  const [deletingCompany, setDeletingCompany] = useState(false);

  const [planDialogOpen, setPlanDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanType>("basic");
  const [selectedPeriod, setSelectedPeriod] = useState<"monthly" | "annual">("monthly");
  const [subscription, setSubscription] = useState<CompanySubscription | null>(null);
  const [activeMachinesCount, setActiveMachinesCount] = useState<number | null>(null);
  const [confirmPlanOpen, setConfirmPlanOpen] = useState(false);
  const [changingPlan, setChangingPlan] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("companies")
        .select("*")
        .eq("id", companyId)
        .maybeSingle();
      if (!mounted) return;
      if (error || !data) {
        setNotFound(true);
      } else {
        setCompany(data);
        setCompanyForm(companyFormFromRow(data));
        setCompanyFormError("");
        setSettings(parseSettings(data.settings, data.timezone));
        setOwnerWhatsapp(ownerWhatsappToInput(data.owner_whatsapp));
        setDailyReportEnabled(Boolean(data.daily_report_enabled) && Boolean(data.owner_whatsapp));
        setDailyReportTime(normalizeReportTimeInput(data.daily_report_time));
        setOwnerWhatsappError(null);
        const loadedPlan = data.plan_type as PlanType;
        setSelectedPlan(loadedPlan === "trial" ? "basic" : loadedPlan);
        try {
          setSubscription(await fetchCompanySubscription(companyId));
        } catch {
          setSubscription(null);
        }
        const { count } = await supabase
          .from("machines")
          .select("id", { count: "exact", head: true })
          .eq("company_id", companyId)
          .eq("is_active", true);
        if (mounted) setActiveMachinesCount(count ?? 0);
      }
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [companyId]);

  const currentPlan = company?.plan_type as PlanType | undefined;
  const planMeta = useMemo(() => (currentPlan ? PLAN_META[currentPlan] : null), [currentPlan]);
  const companyPlanLimit = useMemo(() => {
    if (!company) return null;
    return machineLimitForPlan({
      planId: subscription?.subscription.plan_id,
      planType: company.plan_type,
      planMaxMachines: subscription?.plan?.max_machines,
    });
  }, [company, subscription]);

  function goBack() {
    if (isSuperAdmin) {
      void navigate({ to: "/empresas" });
    } else {
      void navigate({ to: "/dashboard" });
    }
  }

  async function refreshCompany() {
    const { data } = await supabase.from("companies").select("*").eq("id", companyId).maybeSingle();
    if (data) setCompany(data);
  }

  async function handleToggleActive(next: boolean) {
    if (!company) return;
    if (!isSuperAdmin) {
      toast.error("Ação restrita ao administrador do sistema.");
      return;
    }
    if (!next) {
      setDeactivateOpen(true);
      return;
    }
    setTogglingActive(true);
    const { error } = await supabase.rpc("reactivate_company", { p_company_id: companyId });
    setTogglingActive(false);
    if (error) {
      toast.error("Não foi possível atualizar o status.", { description: error.message });
      return;
    }
    toast.success("Empresa ativada.");
    await refreshCompany();
  }

  async function confirmDeactivate() {
    if (!isSuperAdmin) return;
    setTogglingActive(true);
    const { error } = await supabase.rpc("deactivate_company", {
      p_company_id: companyId,
      p_confirm_name: deactivateName.trim(),
    });
    setTogglingActive(false);
    setDeactivateOpen(false);
    setDeactivateName("");
    if (error) {
      toast.error("Não foi possível desativar.", { description: error.message });
      return;
    }
    toast.success("Empresa desativada.");
    await refreshCompany();
  }

  async function confirmDeleteCompany() {
    if (!isSuperAdmin) return;
    setDeletingCompany(true);
    const { error } = await supabase.rpc("delete_company", {
      p_company_id: companyId,
      p_confirm_name: deleteName.trim(),
    });
    setDeletingCompany(false);
    setDeleteOpen(false);
    setDeleteName("");
    if (error) {
      toast.error("Não foi possível excluir a empresa.", { description: error.message });
      return;
    }
    toast.success("Empresa excluída definitivamente.");
    navigate({ to: "/empresas" });
  }

  async function handleSaveCompanyProfile() {
    if (!company || !canManageCompany) {
      toast.error("Somente administrador da empresa pode alterar estes dados.");
      return;
    }
    setCompanyFormError("");
    const next = {
      name: companyForm.name.trim(),
      document: companyForm.document.trim(),
      email: companyForm.email.trim().toLowerCase(),
      phone: companyForm.phone.trim(),
      address_city: companyForm.address_city.trim(),
      address_state: companyForm.address_state.trim().toUpperCase(),
    };
    if (next.name.length < 2) {
      setCompanyFormError("Informe o nome da empresa.");
      return;
    }
    const docChanged = next.document !== (company.document ?? "").trim();
    if (docChanged) {
      const digits = unmask(next.document);
      if (digits.length !== 14) {
        setCompanyFormError("CNPJ deve ter 14 dígitos.");
        return;
      }
      next.document = maskCNPJ(digits);
    }
    if (next.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.email)) {
      setCompanyFormError("Informe um e-mail válido.");
      return;
    }
    if (next.address_state && next.address_state.length !== 2) {
      setCompanyFormError("UF inválida.");
      return;
    }
    setSavingCompany(true);
    const { error } = await supabase
      .from("companies")
      .update({
        name: next.name,
        document: next.document || null,
        email: next.email || null,
        phone: next.phone || null,
        address_city: next.address_city || null,
        address_state: next.address_state || null,
      })
      .eq("id", companyId);
    setSavingCompany(false);
    if (error) {
      toast.error("Não foi possível salvar os dados da empresa.", {
        description: error.message,
      });
      return;
    }
    toast.success("Dados da empresa atualizados.");
    await refreshCompany();
    reloadCompanies();
  }

  async function handleSaveSettings() {
    if (!company) return;
    if (!canManageCompany) {
      toast.error("Somente administrador da empresa pode salvar configurações.");
      return;
    }

    let canonicalOwner: string | null = null;
    const reportTime = normalizeReportTimeInput(dailyReportTime);

    if (canEditOwnerWhatsapp) {
      const rawOwner = ownerWhatsapp.trim();
      canonicalOwner = rawOwner ? normalizeBrazilianWhatsapp(rawOwner) : null;
      if (rawOwner && !canonicalOwner) {
        setOwnerWhatsappError(
          "Informe um WhatsApp brasileiro válido com DDD, ex.: (65) 99999-9999.",
        );
        toast.error("Verifique o WhatsApp do dono.");
        return;
      }
      if (dailyReportEnabled && !canonicalOwner) {
        setOwnerWhatsappError("Informe o WhatsApp do dono para ativar o relatório diário.");
        toast.error("Verifique o WhatsApp do dono.");
        return;
      }
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reportTime)) {
        setOwnerWhatsappError(null);
        toast.error("Informe um horário válido para o relatório diário.");
        return;
      }
      setOwnerWhatsappError(null);
    }

    setSavingSettings(true);
    const currentSettings =
      company.settings && typeof company.settings === "object"
        ? (company.settings as Record<string, unknown>)
        : {};
    const {
      auto_reminder_enabled: _legacyReminderEnabled,
      reminder_hours: _legacyReminderHours,
      ...restSettings
    } = currentSettings;
    const nextSettings = {
      ...restSettings,
      timezone: settings.timezone,
    };
    const payload: Database["public"]["Tables"]["companies"]["Update"] = {
      settings: nextSettings,
      // Fonte única usada pelo backend (ex.: relatório diário e end-shift).
      timezone: settings.timezone,
    };
    if (canEditOwnerWhatsapp) {
      payload.owner_whatsapp = canonicalOwner;
      payload.daily_report_enabled = canonicalOwner ? dailyReportEnabled : false;
      payload.daily_report_time = reportTime;
    }

    const { error } = await supabase.from("companies").update(payload).eq("id", companyId);
    setSavingSettings(false);
    if (error) {
      toast.error("Não foi possível salvar.", { description: error.message });
      return;
    }
    toast.success("Configurações atualizadas.");
    await refreshCompany();
    reloadCompanies();
  }

  function handleOwnerWhatsappChange(raw: string) {
    const masked = maskOwnerWhatsappInput(raw);
    setOwnerWhatsapp(masked);
    if (ownerWhatsappError) setOwnerWhatsappError(null);
    if (!normalizeBrazilianWhatsapp(masked)) setDailyReportEnabled(false);
  }

  async function confirmChangePlan() {
    if (!isSuperAdmin) {
      toast.error("Alteração de plano restrita ao administrador do sistema.");
      return;
    }
    const targetPlan: ChangeablePlanType = selectedPlan === "trial" ? "basic" : selectedPlan;
    const target = planChangeTarget(targetPlan, selectedPeriod);
    setChangingPlan(true);
    const result = await setCompanySubscription({
      companyId,
      planId: target.planId,
      status: "active",
      periodDays: target.periodDays,
    });
    setChangingPlan(false);
    setConfirmPlanOpen(false);
    setPlanDialogOpen(false);
    if (!result.ok) {
      toast.error("Não foi possível ativar o plano.", { description: result.error });
      return;
    }
    toast.success("Plano ativado manualmente.");
    await refreshCompany();
    try {
      setSubscription(await fetchCompanySubscription(companyId));
    } catch {
      setSubscription(null);
    }
  }

  const ownerWhatsappValid = Boolean(normalizeBrazilianWhatsapp(ownerWhatsapp));

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl">
        <p className="text-sm text-muted-foreground">Carregando configurações...</p>
      </div>
    );
  }

  if (notFound || !company) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 className="text-2xl font-semibold text-foreground">Empresa não encontrada</h1>
        <Button variant="outline" onClick={goBack}>
          {isSuperAdmin ? "Voltar para empresas" : "Voltar ao dashboard"}
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Configurações da empresa</h1>
          <p className="text-sm text-muted-foreground">{company.name}</p>
        </div>
        <div className="flex gap-2">
          {isSuperAdmin && (
            <Button asChild variant="outline">
              <Link to="/empresas/$id/editar" params={{ id: companyId }}>
                Editar dados
              </Link>
            </Button>
          )}
          <Button variant="ghost" onClick={goBack}>
            Voltar
          </Button>
        </div>
      </div>

      {/* Informações */}
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Informações da empresa
        </h2>
        {canManageCompany ? (
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="company-profile-name">Nome</Label>
                <Input
                  id="company-profile-name"
                  value={companyForm.name}
                  onChange={(event) =>
                    setCompanyForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  disabled={savingCompany}
                  maxLength={120}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-profile-document">CNPJ</Label>
                <Input
                  id="company-profile-document"
                  value={companyForm.document}
                  onChange={(event) =>
                    setCompanyForm((prev) => ({
                      ...prev,
                      document: maskCNPJ(event.target.value),
                    }))
                  }
                  disabled={savingCompany}
                  inputMode="numeric"
                  placeholder="00.000.000/0000-00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-profile-email">E-mail</Label>
                <Input
                  id="company-profile-email"
                  type="email"
                  value={companyForm.email}
                  onChange={(event) =>
                    setCompanyForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                  disabled={savingCompany}
                  maxLength={160}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-profile-phone">Telefone</Label>
                <Input
                  id="company-profile-phone"
                  value={companyForm.phone}
                  onChange={(event) =>
                    setCompanyForm((prev) => ({
                      ...prev,
                      phone: maskPhone(event.target.value),
                    }))
                  }
                  disabled={savingCompany}
                  inputMode="tel"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-profile-city">Cidade</Label>
                <Input
                  id="company-profile-city"
                  value={companyForm.address_city}
                  onChange={(event) =>
                    setCompanyForm((prev) => ({ ...prev, address_city: event.target.value }))
                  }
                  disabled={savingCompany}
                  maxLength={80}
                />
              </div>
              <div className="space-y-2">
                <Label>UF</Label>
                <Select
                  value={companyForm.address_state || undefined}
                  onValueChange={(value) =>
                    setCompanyForm((prev) => ({ ...prev, address_state: value }))
                  }
                  disabled={savingCompany}
                >
                  <SelectTrigger aria-label="UF da empresa">
                    <SelectValue placeholder="UF" />
                  </SelectTrigger>
                  <SelectContent>
                    {UF_LIST.map((uf) => (
                      <SelectItem key={uf} value={uf}>
                        {uf}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {companyFormError && (
              <p role="alert" className="text-xs text-destructive">
                {companyFormError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                onClick={() => void handleSaveCompanyProfile()}
                disabled={savingCompany}
              >
                {savingCompany ? "Salvando..." : "Salvar dados da empresa"}
              </Button>
              {planMeta && (
                <span className="text-xs text-muted-foreground">
                  Plano atual:{" "}
                  <span
                    className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${planMeta.badge}`}
                  >
                    {planMeta.label}
                  </span>
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <ReadOnly label="Nome" value={company.name} />
            <ReadOnly label="CNPJ" value={company.document ?? "—"} />
            <div>
              <p className="text-xs font-medium text-muted-foreground">Plano</p>
              {planMeta && (
                <span
                  className={`mt-2 inline-flex rounded-md px-2 py-1 text-xs font-medium ${planMeta.badge}`}
                >
                  {planMeta.label}
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Status */}
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Status
        </h2>
        <div className="mt-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-foreground">
              Empresa {company.is_active ? "ativa" : "inativa"}
            </p>
            <p className="text-xs text-muted-foreground">
              {isSuperAdmin
                ? "A empresa desativada continua visível na lista, marcada como inativa, e para de aceitar novos checklists."
                : "A empresa desativada para de aceitar novos checklists e os operadores perdem acesso operacional."}
            </p>
          </div>
          <Switch
            checked={company.is_active}
            disabled={togglingActive || !isSuperAdmin}
            onCheckedChange={handleToggleActive}
          />
        </div>
        {!company.is_active && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={togglingActive || !isSuperAdmin}
              onClick={() => void handleToggleActive(true)}
            >
              Reativar empresa
            </Button>
            {!isSuperAdmin && (
              <p className="text-xs text-muted-foreground">
                Reativação restrita ao administrador do sistema.
              </p>
            )}
          </div>
        )}
      </section>

      <AlertDialog
        open={deactivateOpen}
        onOpenChange={(open) => {
          setDeactivateOpen(open);
          if (!open) setDeactivateName("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar empresa?</AlertDialogTitle>
            <AlertDialogDescription>
              A empresa continuará visível marcada como inativa, novos checklists ficam bloqueados e
              os operadores perdem acesso operacional. Você pode reativá-la a qualquer momento. Para
              confirmar, digite o nome da empresa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="deactivate-company-name">Nome da empresa</Label>
            <Input
              id="deactivate-company-name"
              value={deactivateName}
              onChange={(event) => setDeactivateName(event.target.value)}
              placeholder={company.name}
              autoComplete="off"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={togglingActive}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeactivate}
              disabled={
                togglingActive ||
                deactivateName.trim().toLowerCase() !== company.name.trim().toLowerCase()
              }
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Sistema */}
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Configurações do sistema
        </h2>
        <div className="mt-4 space-y-6">
          <div className="space-y-2">
            <Label className="text-xs font-medium">Fuso horário</Label>
            <Select
              value={settings.timezone}
              onValueChange={(v) => setSettings((s) => ({ ...s, timezone: v }))}
              disabled={!canManageCompany || savingSettings}
            >
              <SelectTrigger className="max-w-md" aria-label="Fuso horário da empresa">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Usado em todas as telas e nos horários de relatório/checklists.
            </p>
          </div>
        </div>
      </section>

      {/* Notificações do dono */}
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Notificações do dono
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Alertas imediatos quando um checklist gera alerta em uma máquina e resumo diário por
          empresa.
        </p>
        <div className="mt-4 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="owner-whatsapp" className="text-xs font-medium">
              WhatsApp do dono
            </Label>
            <Input
              id="owner-whatsapp"
              value={ownerWhatsapp}
              onChange={(e) => handleOwnerWhatsappChange(e.target.value)}
              placeholder="(65) 99999-9999"
              inputMode="tel"
              autoComplete="off"
              disabled={!canEditOwnerWhatsapp}
              aria-invalid={ownerWhatsappError ? true : undefined}
              aria-describedby={ownerWhatsappError ? "owner-whatsapp-error" : "owner-whatsapp-help"}
              className="max-w-md"
            />
            {ownerWhatsappError ? (
              <p id="owner-whatsapp-error" className="text-xs text-destructive">
                {ownerWhatsappError}
              </p>
            ) : (
              <p id="owner-whatsapp-help" className="text-xs text-muted-foreground">
                Número brasileiro com DDD. Usado nos alertas imediatos e no relatório diário.
              </p>
            )}
            {!canEditOwnerWhatsapp && (
              <p className="text-xs text-muted-foreground">
                Somente administrador da empresa ou super administrador pode alterar este campo.
              </p>
            )}
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">Relatório diário do dono</p>
              <p className="text-xs text-muted-foreground">
                Envia um resumo por empresa no fim do expediente: máquinas com checklist feito,
                máquinas sem checklist e alertas abertos.
              </p>
            </div>
            <Switch
              checked={dailyReportEnabled}
              disabled={!canEditOwnerWhatsapp || !ownerWhatsappValid}
              onCheckedChange={setDailyReportEnabled}
              aria-label="Relatório diário do dono"
            />
          </div>

          {canEditOwnerWhatsapp && !ownerWhatsappValid && (
            <p className="text-xs text-muted-foreground">
              Preencha um WhatsApp válido para poder ativar o relatório diário.
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="daily-report-time" className="text-xs font-medium">
              Horário do relatório diário
            </Label>
            <Input
              id="daily-report-time"
              type="time"
              value={dailyReportTime}
              onChange={(e) => setDailyReportTime(e.target.value)}
              disabled={!canEditOwnerWhatsapp || !dailyReportEnabled}
              className="max-w-[160px]"
            />
            <p className="text-xs text-muted-foreground">
              Horário local conforme o fuso da empresa (padrão 18:00).
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {!canManageCompany && (
          <p className="text-xs text-muted-foreground">
            Somente administrador da empresa pode salvar configurações.
          </p>
        )}
        {canManageCompany && (
          <Button onClick={handleSaveSettings} disabled={savingSettings}>
            {savingSettings ? "Salvando..." : "Salvar Configurações"}
          </Button>
        )}
      </div>

      {/* Plano */}
      <section className="rounded-lg border bg-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Plano
        </h2>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {planMeta && (
            <div className="space-y-1">
              <span
                className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${planMeta.badge}`}
              >
                {planMeta.label}
              </span>
              <p className="text-sm font-medium text-foreground">{planMeta.price}</p>
              <p className="text-xs text-muted-foreground">
                {companyPlanLimit != null
                  ? `Limite do plano: ${companyPlanLimit} máquinas ativas`
                  : "Limite do plano: máquinas sem limite"}
                {" · "}
                {activeMachinesCount == null
                  ? "Uso: carregando..."
                  : companyPlanLimit != null
                    ? `Uso: ${activeMachinesCount} de ${companyPlanLimit} máquinas ativas`
                    : `Uso: ${activeMachinesCount} máquinas ativas`}
              </p>
              {subscription && (
                <p className="text-xs text-muted-foreground">
                  Assinatura: {subscription.subscription.status}
                  {subscription.subscription.current_period_end
                    ? ` · vence em ${formatDateInTimeZone(
                        subscription.subscription.current_period_end,
                        settings.timezone || company.timezone || "America/Sao_Paulo",
                      )}`
                    : ""}
                </p>
              )}
            </div>
          )}
          {isSuperAdmin ? (
            <Dialog open={planDialogOpen} onOpenChange={setPlanDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">Alterar Plano</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Selecionar plano</DialogTitle>
                  <DialogDescription>
                    Escolha o plano ideal para a operação desta empresa.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 py-2">
                  {(Object.keys(PLAN_META) as PlanType[])
                    .filter((plan) => plan !== "trial")
                    .map((plan) => {
                      const meta = PLAN_META[plan];
                      const active = selectedPlan === plan;
                      return (
                        <button
                          type="button"
                          key={plan}
                          onClick={() => setSelectedPlan(plan)}
                          className={`flex items-center justify-between rounded-lg border p-4 text-left transition ${
                            active ? "border-primary bg-primary/5" : "hover:bg-accent"
                          }`}
                        >
                          <div>
                            <p className="font-medium text-foreground">{meta.label}</p>
                            <p className="text-xs text-muted-foreground">{meta.price}</p>
                            <p className="text-xs text-muted-foreground">{meta.machines}</p>
                          </div>
                          <span
                            className={`rounded-md px-2 py-1 text-xs font-medium ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </button>
                      );
                    })}
                </div>
                <div className="space-y-2">
                  <Label>Período</Label>
                  <Select
                    value={selectedPeriod}
                    onValueChange={(value) => setSelectedPeriod(value as "monthly" | "annual")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Mensal</SelectItem>
                      <SelectItem value="annual">Anual</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Ativação manual, sem cobrança automática. O vencimento é gravado na assinatura.
                  </p>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setPlanDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={() => setConfirmPlanOpen(true)}>Continuar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          ) : (
            <p className="max-w-sm text-xs text-muted-foreground">
              O plano é definido pelo administrador do sistema no momento da ativação. Fale com o
              suporte para solicitar alteração.
            </p>
          )}
        </div>
      </section>

      {isSuperAdmin && (
        <AlertDialog open={confirmPlanOpen} onOpenChange={setConfirmPlanOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar ativação de plano?</AlertDialogTitle>
              <AlertDialogDescription>
                O plano de <strong>{company.name}</strong> será ativado como{" "}
                <strong>{PLAN_META[selectedPlan].label}</strong> (
                {selectedPeriod === "annual" ? "anual" : "mensal"} · {PLAN_META[selectedPlan].price}
                {" · "}
                {PLAN_META[selectedPlan].machines}), com vencimento calculado a partir de hoje.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={changingPlan}>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={confirmChangePlan} disabled={changingPlan}>
                Confirmar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {isSuperAdmin && (
        <section className="rounded-lg border border-destructive/40 bg-card p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-destructive">
            Zona de risco
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Excluir esta empresa apaga definitivamente máquinas, operadores, mecânicos, checklists e
            todo o histórico operacional, alertas, assinatura/pagamentos vinculados e os usuários da
            empresa. Não há como desfazer.
          </p>
          <Button
            type="button"
            variant="destructive"
            className="mt-4"
            onClick={() => setDeleteOpen(true)}
          >
            Excluir empresa
          </Button>
        </section>
      )}

      <AlertDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) setDeleteName("");
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir empresa definitivamente?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação apaga {company.name} e todo o seu histórico: máquinas, operadores,
              checklists, alertas, registros operacionais, assinatura/pagamentos vinculados e
              usuários da empresa. Não é possível desfazer. Para confirmar, digite o nome da
              empresa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-company-name">Nome da empresa</Label>
            <Input
              id="delete-company-name"
              value={deleteName}
              onChange={(event) => setDeleteName(event.target.value)}
              placeholder={company.name}
              autoComplete="off"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingCompany}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteCompany}
              disabled={
                deletingCompany ||
                deleteName.trim().toLowerCase() !== company.name.trim().toLowerCase()
              }
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir definitivamente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}
