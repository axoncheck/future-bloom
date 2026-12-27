import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { AppLayout } from "@/components/app-layout";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });

    // Access is resolved from public.users and enforced by RLS. An inactive
    // user, an unconfirmed e-mail or a tenant outside the active scope simply
    // resolves to no row here.
    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("id, name, email, role, company_id, is_active")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile || !profile.is_active) {
      await supabase.auth.signOut();
      throw redirect({ to: "/cadastro/aguardando-liberacao", search: { email: undefined } });
    }

    return { user: data.user, profile };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user, profile } = Route.useRouteContext();

  return (
    <WorkspaceProvider key={user.id} profile={profile}>
      <AppLayout />
    </WorkspaceProvider>
  );
}

export function AuthenticatedOutletOnly() {
  return <Outlet />;
}
