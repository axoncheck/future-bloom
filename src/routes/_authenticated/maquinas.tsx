import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Building2, Plus, RefreshCw, Truck } from "lucide-react";
import { toast } from "sonner";

import { CompanySwitcher } from "@/components/company-switcher";
import { Panel, PanelEmpty } from "@/components/dashboard/panel";
import { MachineCard } from "@/components/machines/machine-card";
import {
  MachineFormDialog,
  type MachineFormPayload,
} from "@/components/machines/machine-form-dialog";
import { MachinePanel } from "@/components/machines/machine-panel";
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
import { useCompanyTimezone, useWorkspace } from "@/contexts/WorkspaceContext";
import {
  EMPTY_VALUE,
  formatCount,
  formatLongDate,
  formatTime,
  machineStatusFor,
  MACHINE_STATUS_META,
} from "@/lib/dashboard";
import {
  buildMachineViews,
  fetchMachinesData,
  type MachineListItem,
  type MachineView,
} from "@/lib/machines";
import {
  isMachineLimitReached,
  machineLimitForPlan,
  machineLimitUpgradeMessage,
} from "@/lib/plan-limits";
import { fetchCompanySubscription } from "@/lib/subscriptions";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

function machineWriteError(error: unknown): string {
  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : String(error ?? "");
  if (message.includes("machine_limit_exceeded")) {
    return "Limite de máquinas do plano atingido. Faça upgrade do plano para cadastrar ou reativar máquinas.";
  }
  if (
    message.includes("row-level security") ||
    message.includes("permission") ||
    message.includes("42501")
  ) {
    return "Sem permissão para alterar máquinas desta empresa.";
  }
  if (message.toLowerCase().includes("duplicate")) {
    return "Já existe uma máquina com este identificador nesta empresa.";
  }
  return "Não foi possível salvar a máquina. Tente novamente.";
}

export const Route = createFileRoute("/_authenticated/maquinas")({
  head: () => ({
    meta: [
      { title: "Máquinas — AxonCheck" },
      {
        name: "description",
        content:
          "Máquinas, operador de hoje, horímetro, diesel, manutenção preventiva e histórico operacional.",
      },
      { property: "og:title", content: "Máquinas — AxonCheck" },
      {
        property: "og:description",
        content: "Cards clicáveis com painel completo de cada máquina do AxonCheck.",
      },
    ],
  }),
  component: MachinesPage,
});

function MachinesSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-lg border border-border bg-card p-5 shadow-sm"
        >
          <div className="h-8 w-36 rounded-sm bg-muted" />
          <div className="mt-2 h-4 w-48 rounded-sm bg-muted/70" />
          <div className="mt-6 grid grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((metric) => (
              <div key={metric} className="space-y-2">
                <div className="h-3 w-20 rounded-sm bg-muted/70" />
                <div className="h-5 w-24 rounded-sm bg-muted" />
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2 border-t border-border/70 pt-4">
            <div className="h-4 w-40 rounded-sm bg-muted/70" />
            <div className="h-2 w-full rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorPanel({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <Panel className="border-destructive/25">
      <div className="flex flex-col items-center px-6 py-10 text-center" role="alert">
        <span className="flex size-11 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" aria-hidden="true" />
        </span>
        <h2 className="mt-3 text-base font-semibold text-foreground">{title}</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Tentar novamente
        </Button>
      </div>
    </Panel>
  );
}

function FleetSummary({ views }: { views: MachineView[] }) {
  const counts = useMemo(() => {
    const byStatus = new Map<string, number>();
    let inactive = 0;
    for (const view of views) {
      const key = view.machine.status ?? "";
      byStatus.set(key, (byStatus.get(key) ?? 0) + 1);
      if (!view.machine.is_active) inactive += 1;
    }
    return { byStatus, inactive };
  }, [views]);

  const items = [
    ...Object.entries(MACHINE_STATUS_META).map(([key, meta]) => ({
      key,
      label: meta.label,
      dot: meta.dot,
      count: counts.byStatus.get(key) ?? 0,
    })),
    ...[...counts.byStatus.entries()]
      .filter(([key]) => !MACHINE_STATUS_META[key])
      .map(([key, count]) => ({
        key,
        label: machineStatusFor(key).label,
        dot: machineStatusFor(key).dot,
        count,
      })),
  ];

  return (
    <div className="dashboard-reveal flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 shadow-sm sm:px-5">
      <span className="text-sm font-medium text-foreground">
        {formatCount(views.length)} {views.length === 1 ? "máquina" : "máquinas"}
      </span>
      {items.map((item) => (
        <span
          key={item.key || "sem-status"}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
        >
          <span className={cn("size-2 rounded-full", item.dot)} aria-hidden="true" />
          {item.label}
          <span className="font-display text-base font-semibold tabular-nums text-foreground">
            {formatCount(item.count)}
          </span>
        </span>
      ))}
      {counts.inactive > 0 && (
        <span className="text-xs text-muted-foreground">
          {formatCount(counts.inactive)} inativa{counts.inactive === 1 ? "" : "s"}
        </span>
      )}
    </div>
  );
}

function MachinesPage() {
  const timeZone = useCompanyTimezone();
  const queryClient = useQueryClient();
  const {
    profile,
    isSuperAdmin,
    selectedCompanyId,
    selectedCompany,
    companiesLoading,
    companiesError,
    reloadCompanies,
  } = useWorkspace();
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState<MachineListItem | null>(null);
  const [savingMachine, setSavingMachine] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<MachineView | null>(null);

  const canManageCompany =
    Boolean(selectedCompanyId) &&
    (isSuperAdmin ||
      (profile.role === "admin" && profile.company_id === selectedCompanyId && profile.is_active));

  const query = useQuery({
    queryKey: ["machines", selectedCompanyId],
    queryFn: () => fetchMachinesData(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const subscriptionQuery = useQuery({
    queryKey: ["company-subscription", selectedCompanyId],
    queryFn: () => fetchCompanySubscription(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 60_000,
  });

  const views = useMemo(() => (query.data ? buildMachineViews(query.data) : []), [query.data]);
  const selectedView = useMemo(
    () => views.find((view) => view.machine.id === selectedMachineId) ?? null,
    [views, selectedMachineId],
  );
  const activeCount = views.filter((view) => view.machine.is_active).length;
  const machineLimit = machineLimitForPlan({
    planId: subscriptionQuery.data?.subscription.plan_id,
    planType: selectedCompany?.plan_type,
    planMaxMachines: subscriptionQuery.data?.plan?.max_machines,
  });
  const atMachineLimit = isMachineLimitReached(activeCount, machineLimit);
  const upgradeMessage = machineLimitUpgradeMessage(activeCount, machineLimit);

  async function refreshMachines() {
    await queryClient.invalidateQueries({ queryKey: ["machines", selectedCompanyId] });
    await queryClient.invalidateQueries({ queryKey: ["company-subscription", selectedCompanyId] });
    await queryClient.invalidateQueries({ queryKey: ["workspace-companies"] });
  }

  async function handleSaveMachine(payload: MachineFormPayload) {
    if (!selectedCompanyId || !canManageCompany) {
      toast.error("Sem permissão para alterar máquinas desta empresa.");
      return;
    }
    if (!editingMachine && atMachineLimit && upgradeMessage) {
      toast.error(upgradeMessage);
      setFormOpen(false);
      return;
    }
    setSavingMachine(true);
    try {
      if (editingMachine) {
        const { error } = await supabase
          .from("machines")
          .update(payload)
          .eq("id", editingMachine.id);
        if (error) throw error;
        toast.success("Máquina atualizada.");
        setSelectedMachineId(editingMachine.id);
      } else {
        const { error } = await supabase.from("machines").insert({
          ...payload,
          company_id: selectedCompanyId,
          is_active: true,
        });
        if (error) throw error;
        toast.success("Máquina cadastrada.");
      }
      setFormOpen(false);
      setEditingMachine(null);
      await refreshMachines();
    } catch (error) {
      toast.error(machineWriteError(error));
    } finally {
      setSavingMachine(false);
    }
  }

  async function handleToggleMachineActive(view: MachineView, nextActive: boolean) {
    if (!canManageCompany) {
      toast.error("Sem permissão para alterar máquinas desta empresa.");
      return;
    }
    if (nextActive && atMachineLimit) {
      toast.error(
        upgradeMessage ??
          `Limite do plano atingido (${activeCount} de ${machineLimit} máquinas ativas). Faça upgrade do plano para reativar.`,
      );
      return;
    }
    setTogglingId(view.machine.id);
    try {
      const { error } = await supabase
        .from("machines")
        .update({ is_active: nextActive })
        .eq("id", view.machine.id);
      if (error) throw error;
      toast.success(nextActive ? "Máquina reativada." : "Máquina desativada.");
      await refreshMachines();
    } catch (error) {
      toast.error(machineWriteError(error));
    } finally {
      setTogglingId(null);
    }
  }

  const companyIsInactive =
    selectedCompany !== null &&
    (!selectedCompany.is_active ||
      (selectedCompany.status !== null && selectedCompany.status !== "active"));
  const waitingForWorkspace = companiesLoading && !selectedCompanyId && !companiesError;
  const waitingForMachines = Boolean(selectedCompanyId) && query.isLoading;
  const isInitialLoading = waitingForWorkspace || waitingForMachines;
  const lastUpdated = query.data
    ? `Atualizado às ${formatTime(query.data.fetchedAt, timeZone)}`
    : EMPTY_VALUE;

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5">
      <header className="dashboard-reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-4xl font-semibold leading-none tracking-tight text-foreground sm:text-5xl">
            Máquinas
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
            <span>{formatLongDate(timeZone)}</span>
            <span className="size-1 rounded-full bg-muted-foreground/50" aria-hidden="true" />
            <span>
              {waitingForMachines ? "Buscando máquinas..." : query.data ? lastUpdated : EMPTY_VALUE}
            </span>
            {companyIsInactive && (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                Empresa inativa
              </span>
            )}
            {selectedCompanyId && !subscriptionQuery.isLoading && (
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-xs font-medium",
                  atMachineLimit
                    ? "border-destructive/30 bg-destructive/10 text-destructive"
                    : "border-border bg-muted/50 text-muted-foreground",
                )}
              >
                {machineLimit != null
                  ? `${activeCount} de ${machineLimit} máquinas ativas no plano`
                  : `${activeCount} máquinas ativas · sem limite no plano`}
                {atMachineLimit ? " · limite atingido" : ""}
              </span>
            )}
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
          <div className="flex w-full items-end gap-2 sm:w-auto">
            <CompanySwitcher className="min-w-0 flex-1 sm:flex-none" />
            <Button
              type="button"
              variant="outline"
              onClick={() => void query.refetch()}
              disabled={!selectedCompanyId || query.isFetching}
              aria-label="Atualizar dados das máquinas"
              className="h-10 w-10 shrink-0 border-border bg-card px-0 sm:w-auto sm:px-3.5"
            >
              <RefreshCw
                className={cn(
                  "size-4",
                  query.isFetching && "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Atualizar</span>
            </Button>
          </div>
          {canManageCompany && (
            <Button
              type="button"
              className="h-10 w-full sm:w-auto"
              disabled={subscriptionQuery.isLoading}
              title={atMachineLimit ? (upgradeMessage ?? undefined) : undefined}
              onClick={() => {
                if (atMachineLimit && upgradeMessage) {
                  toast.error(upgradeMessage);
                  return;
                }
                setEditingMachine(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              Nova máquina
            </Button>
          )}
        </div>
      </header>

      {atMachineLimit && upgradeMessage && selectedCompanyId && !query.isError && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{upgradeMessage}</p>
        </div>
      )}

      {companiesError ? (
        <ErrorPanel
          title="Não foi possível carregar as empresas"
          message={companiesError}
          onRetry={reloadCompanies}
        />
      ) : isInitialLoading ? (
        <>
          <span role="status" className="sr-only">
            Carregando máquinas...
          </span>
          <MachinesSkeleton />
        </>
      ) : !selectedCompanyId ? (
        <Panel>
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full border border-border bg-background/40 text-muted-foreground">
              <Building2 className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-semibold text-foreground">
              Nenhuma empresa disponível
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Seu usuário não tem acesso a uma empresa ativa. Fale com o administrador para liberar
              o acesso.
            </p>
          </div>
        </Panel>
      ) : query.isError ? (
        <ErrorPanel
          title="Não foi possível carregar as máquinas"
          message="Os dados desta empresa não puderam ser lidos agora. Verifique a conexão e tente novamente."
          onRetry={() => void query.refetch()}
        />
      ) : query.data ? (
        <div key={selectedCompanyId} className="space-y-5">
          <FleetSummary views={views} />

          {views.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {views.map((view, index) => (
                <MachineCard
                  key={view.machine.id}
                  view={view}
                  onSelect={(selected) => setSelectedMachineId(selected.machine.id)}
                  style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                />
              ))}
            </div>
          ) : (
            <Panel>
              <PanelEmpty
                icon={Truck}
                title="Nenhuma máquina cadastrada"
                description="As máquinas desta empresa aparecerão aqui com operador, horímetro, diesel e manutenção."
              />
            </Panel>
          )}
        </div>
      ) : null}

      <MachinePanel
        view={selectedView}
        open={Boolean(selectedView)}
        canManage={canManageCompany}
        busy={selectedView ? togglingId === selectedView.machine.id : false}
        canReactivate={!atMachineLimit}
        onEdit={() => {
          if (!selectedView) return;
          setEditingMachine(selectedView.machine);
          setSelectedMachineId(null);
          setFormOpen(true);
        }}
        onToggleActive={(nextActive) => {
          if (!selectedView) return;
          if (nextActive) {
            void handleToggleMachineActive(selectedView, true);
          } else {
            setConfirmDeactivate(selectedView);
          }
        }}
        onOpenChange={(open) => {
          if (!open) setSelectedMachineId(null);
        }}
      />

      <MachineFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingMachine(null);
        }}
        machine={editingMachine}
        categories={query.data?.categories ?? []}
        operators={query.data?.operators ?? []}
        submitting={savingMachine}
        onSubmit={handleSaveMachine}
      />

      <AlertDialog
        open={Boolean(confirmDeactivate)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeactivate(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar máquina?</AlertDialogTitle>
            <AlertDialogDescription>
              A máquina {confirmDeactivate?.machine.identifier ?? ""} fica inativa e deixa de
              aceitar novos checklists, mas o histórico é preservado. Você pode reativá-la depois
              respeitando o limite do plano.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(togglingId)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={Boolean(togglingId)}
              onClick={() => {
                const target = confirmDeactivate;
                setConfirmDeactivate(null);
                if (target) void handleToggleMachineActive(target, false);
              }}
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
