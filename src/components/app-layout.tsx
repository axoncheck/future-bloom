import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { CreditCard, LogOut, UserRound } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { fetchCompanySubscription, isSubscriptionExpired } from "@/lib/subscriptions";
import axonLogo from "@/assets/axon-logo.png";

export function AppLayout() {
  const { userName, user, signOut } = useAuth();
  const { selectedCompanyId } = useWorkspace();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const subscriptionQuery = useQuery({
    queryKey: ["company-subscription", selectedCompanyId],
    queryFn: () => fetchCompanySubscription(selectedCompanyId as string),
    enabled: Boolean(selectedCompanyId),
    staleTime: 60_000,
  });
  const subscriptionExpired = subscriptionQuery.data
    ? isSubscriptionExpired(subscriptionQuery.data.subscription)
    : false;

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    navigate({ to: "/login", replace: true });
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/60 bg-background/80 px-4 shadow-[0_1px_2px_0_rgba(15,23,42,0.03)] backdrop-blur-md md:px-6">
            <div className="flex items-center gap-3">
              <SidebarTrigger />
              <img src={axonLogo} alt="Axon" className="size-8 rounded-md object-contain" />
              <div className="hidden sm:block">
                <p className="text-sm font-semibold tracking-tight text-foreground">
                  Diário de Bordo Digital
                </p>
                <p className="text-xs text-muted-foreground">Controle operacional AxonCheck</p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate text-sm font-medium text-foreground">{userName}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
              <Button asChild variant="ghost" size="sm" className="px-2">
                <Link to="/conta" aria-label="Minha conta">
                  <UserRound className="size-4" />
                  <span className="hidden md:inline">Minha conta</span>
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="size-4" />
                Sair
              </Button>
            </div>
          </header>
          <main className="flex-1 overflow-x-hidden p-4 md:p-6">
            {subscriptionExpired && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3"
              >
                <p className="flex items-center gap-2 text-sm font-medium">
                  <CreditCard className="size-4" />
                  Assinatura vencida — novos checklists estão bloqueados. Seus dados estão
                  preservados.
                </p>
                <Button asChild size="sm">
                  <Link to="/assinar">Ver assinatura</Link>
                </Button>
              </div>
            )}
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
