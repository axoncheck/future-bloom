import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  ListChecks,
  Settings,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import axonLogo from "@/assets/axon-logo.png";

const superAdminItems = [
  { title: "Painel geral", url: "/dashboard", icon: LayoutDashboard },
  { title: "Empresas", url: "/empresas", icon: Building2 },
  { title: "Cadastros Pendentes", url: "/cadastros-pendentes", icon: UserCheck },
  { title: "Checklist Personalizado", url: "/checklist-personalizado", icon: ListChecks },
  { title: "Operadores", url: "/operadores", icon: Users },
  { title: "Máquinas", url: "/maquinas", icon: Truck },
  { title: "Checklists", url: "/checklists", icon: ClipboardCheck },
  { title: "Alertas", url: "/alertas", icon: Bell },
  { title: "Configurações", url: "/configuracoes", icon: Settings },
] as const;

const clientAdminItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Operadores", url: "/operadores", icon: Users },
  { title: "Máquinas", url: "/maquinas", icon: Truck },
  { title: "Checklists", url: "/checklists", icon: ClipboardCheck },
  { title: "Checklist Personalizado", url: "/checklist-personalizado", icon: ListChecks },
  { title: "Alertas", url: "/alertas", icon: Bell },
  { title: "Configurações", url: "/configuracoes", icon: Settings },
] as const;

const clientUserItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Operadores", url: "/operadores", icon: Users },
  { title: "Máquinas", url: "/maquinas", icon: Truck },
  { title: "Checklists", url: "/checklists", icon: ClipboardCheck },
  { title: "Alertas", url: "/alertas", icon: Bell },
] as const;

export function AppSidebar() {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const { isSuperAdmin, profile } = useWorkspace();
  const collapsed = state === "collapsed";
  const currentPath = useRouterState({ select: (router) => router.location.pathname });
  const baseItems = isSuperAdmin
    ? superAdminItems
    : profile.role === "admin"
      ? clientAdminItems
      : clientUserItems;
  // Blindagem contra duplicidade: mantém apenas o primeiro item de cada rota
  // e de cada título (case/acentos normalizados).
  const seenRoutes = new Set<string>();
  const seenTitles = new Set<string>();
  const items = baseItems.filter((item) => {
    const normalizedTitle = item.title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();
    if (seenRoutes.has(item.url) || seenTitles.has(normalizedTitle)) return false;
    seenRoutes.add(item.url);
    seenTitles.add(normalizedTitle);
    return true;
  });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-3">
          <img
            src={axonLogo}
            alt="Axon"
            className="size-9 shrink-0 rounded-md object-contain ring-1 ring-sidebar-border"
          />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
                AxonCheck
              </p>
              <p className="truncate text-xs text-muted-foreground">Diário de Bordo</p>
            </div>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setOpenMobile(false)}
              aria-label="Fechar menu"
              className="ml-auto inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-sidebar-border bg-background/60 text-sidebar-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navegação</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = currentPath === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                      <Link
                        to={item.url}
                        search={item.url === "/dashboard" ? { empresa: undefined } : undefined}
                        className="flex items-center gap-2"
                        onClick={() => {
                          if (isMobile) setOpenMobile(false);
                        }}
                      >
                        <item.icon className="size-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  );
}
