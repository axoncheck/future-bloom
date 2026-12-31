-- Permissões de cliente x empresa (defesa no banco, não só na UI).
--
-- Regras garantidas por RLS + triggers + privilégios:
--   1. Usuário comum (cliente) só enxerga a própria empresa ativa e os dados dela.
--   2. Usuário comum NÃO cria empresa (INSERT em companies só super_admin / service_role / trigger de signup).
--   3. Usuário comum NÃO altera plano (companies.plan_type, companies.status,
--      companies.is_active e subscriptions ficam restritos ao super_admin).
--   4. Usuário comum NÃO lista outras empresas nem altera/apaga empresa de outro tenant.
--   5. subscriptions/plans não aceitam escrita direta de authenticated/anon;
--      super_admin altera plano pelas RPCs (activate_plan) e backend usa service_role.
--
-- Idempotente: pode ser executado mais de uma vez.
-- Requer as tabelas/funções já existentes em produção (auth.users, public.users,
-- public.companies, public.subscriptions, public.plans).
-- NÃO EXECUTAR sem autorização expressa caso a intenção seja só versionar.

begin;

-- ---------------------------------------------------------------------------
-- 1) Helpers de acesso (regra única: perfil ativo + e-mail confirmado + empresa ativa)
-- ---------------------------------------------------------------------------
create or replace function public.sec_current_user_email_confirmed()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select au.email_confirmed_at is not null
       from auth.users au
      where au.id = auth.uid()),
    false
  );
$$;

revoke execute on function public.sec_current_user_email_confirmed() from public;
revoke execute on function public.sec_current_user_email_confirmed() from anon;
grant execute on function public.sec_current_user_email_confirmed() to authenticated, service_role;

create or replace function public.sec_current_user_is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select (u.role = 'super_admin' and u.is_active = true)
       from public.users u
      where u.id = auth.uid()),
    false
  )
  and public.sec_current_user_email_confirmed();
$$;

revoke execute on function public.sec_current_user_is_super_admin() from public;
revoke execute on function public.sec_current_user_is_super_admin() from anon;
grant execute on function public.sec_current_user_is_super_admin() to authenticated, service_role;

create or replace function public.sec_current_user_is_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select u.is_active from public.users u where u.id = auth.uid()),
    false
  )
  and public.sec_current_user_email_confirmed();
$$;

revoke execute on function public.sec_current_user_is_active() from public;
grant execute on function public.sec_current_user_is_active() to authenticated, anon, service_role;

create or replace function public.sec_current_user_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select u.company_id
  from public.users u
  where u.id = auth.uid()
    and u.is_active = true
    and public.sec_current_user_email_confirmed()
  limit 1;
$$;

revoke execute on function public.sec_current_user_company_id() from public;
grant execute on function public.sec_current_user_company_id() to authenticated, anon, service_role;

create or replace function public.sec_company_is_active(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select (c.status = 'active' and c.is_active = true)
       from public.companies c
      where c.id = p_company_id),
    false
  );
$$;

revoke execute on function public.sec_company_is_active(uuid) from public;
grant execute on function public.sec_company_is_active(uuid) to authenticated, anon, service_role;

-- ---------------------------------------------------------------------------
-- 2) companies: leitura só da própria empresa; escrita de cadastro/plano/
--    ativação/exclusão só super_admin. Cliente só atualiza campos editáveis
--    da própria empresa ativa (ex.: configurações/fuso/notificações).
-- ---------------------------------------------------------------------------
alter table public.companies enable row level security;

revoke insert, update, delete on public.companies from anon;

drop policy if exists sec_companies_deny_anon on public.companies;
create policy sec_companies_deny_anon
on public.companies
as restrictive
for all
to anon
using (false)
with check (false);

drop policy if exists sec_companies_select on public.companies;
create policy sec_companies_select
on public.companies
as restrictive
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    public.sec_current_user_is_super_admin()
    or (
      id = public.sec_current_user_company_id()
      and public.sec_company_is_active(id)
    )
  )
);

drop policy if exists sec_companies_insert_super_admin on public.companies;
create policy sec_companies_insert_super_admin
on public.companies
as restrictive
for insert
to authenticated
with check (
  public.sec_current_user_is_active()
  and public.sec_current_user_is_super_admin()
);

drop policy if exists sec_companies_update_guard on public.companies;
create policy sec_companies_update_guard
on public.companies
as restrictive
for update
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    public.sec_current_user_is_super_admin()
    or (
      id = public.sec_current_user_company_id()
      and public.sec_company_is_active(id)
    )
  )
)
with check (
  public.sec_current_user_is_active()
  and (
    public.sec_current_user_is_super_admin()
    or (
      id = public.sec_current_user_company_id()
      and status = 'active'
      and is_active = true
    )
  )
);

drop policy if exists sec_companies_delete_super_admin on public.companies;
create policy sec_companies_delete_super_admin
on public.companies
as restrictive
for delete
to authenticated
using (
  public.sec_current_user_is_active()
  and public.sec_current_user_is_super_admin()
);

-- Trava de coluna: cliente nunca altera plano/status/ativação, mesmo que
-- alguma policy permissiva futura permita UPDATE.
create or replace function public.guard_company_sensitive_columns()
returns trigger
language plpgsql
as $$
begin
  if (new.plan_type is distinct from old.plan_type
      or new.status is distinct from old.status
      or new.is_active is distinct from old.is_active)
     and not coalesce(public.sec_current_user_is_super_admin(), false)
     and coalesce(auth.role(), '') <> 'service_role'
     and session_user <> 'postgres' then
    raise exception 'forbidden: plan/status/is_active restricted to super_admin'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_company_sensitive_columns() from public;
revoke execute on function public.guard_company_sensitive_columns() from anon;

drop trigger if exists guard_company_sensitive_columns_trg on public.companies;
create trigger guard_company_sensitive_columns_trg
  before update on public.companies
  for each row execute function public.guard_company_sensitive_columns();

-- Trava de INSERT: cliente não cria empresa. Signup público (trigger security
-- definer sem auth.uid), service_role, postgres e super_admin continuam passando.
create or replace function public.guard_company_insert_super_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not coalesce(public.sec_current_user_is_super_admin(), false)
     and coalesce(auth.role(), '') <> 'service_role'
     and session_user <> 'postgres' then
    raise exception 'forbidden: only super_admin can create companies'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_company_insert_super_admin() from public;
revoke execute on function public.guard_company_insert_super_admin() from anon;

drop trigger if exists guard_company_insert_super_admin_trg on public.companies;
create trigger guard_company_insert_super_admin_trg
  before insert on public.companies
  for each row execute function public.guard_company_insert_super_admin();

-- ---------------------------------------------------------------------------
-- 3) subscriptions/plans: cliente só lê a assinatura da própria empresa;
--    não altera plano/assinatura por API direta (RPC activate_plan é super_admin).
-- ---------------------------------------------------------------------------
alter table public.subscriptions enable row level security;

revoke all on public.subscriptions from anon;
revoke insert, update, delete on public.subscriptions from authenticated;
grant select on public.subscriptions to authenticated;

drop policy if exists sec_subscriptions_deny_anon on public.subscriptions;
create policy sec_subscriptions_deny_anon
on public.subscriptions
as restrictive
for all
to anon
using (false)
with check (false);

drop policy if exists sec_subscriptions_select on public.subscriptions;
create policy sec_subscriptions_select
on public.subscriptions
as restrictive
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    public.sec_current_user_is_super_admin()
    or (
      company_id = public.sec_current_user_company_id()
      and public.sec_company_is_active(company_id)
    )
  )
);

drop policy if exists sec_subscriptions_insert_super_admin on public.subscriptions;
create policy sec_subscriptions_insert_super_admin
on public.subscriptions
as restrictive
for insert
to authenticated
with check (
  public.sec_current_user_is_active()
  and public.sec_current_user_is_super_admin()
);

drop policy if exists sec_subscriptions_update_super_admin on public.subscriptions;
create policy sec_subscriptions_update_super_admin
on public.subscriptions
as restrictive
for update
to authenticated
using (
  public.sec_current_user_is_active()
  and public.sec_current_user_is_super_admin()
)
with check (
  public.sec_current_user_is_active()
  and public.sec_current_user_is_super_admin()
);

drop policy if exists sec_subscriptions_delete_super_admin on public.subscriptions;
create policy sec_subscriptions_delete_super_admin
on public.subscriptions
as restrictive
for delete
to authenticated
using (
  public.sec_current_user_is_active()
  and public.sec_current_user_is_super_admin()
);

-- Catálogo de planos é somente leitura para cliente.
revoke insert, update, delete on public.plans from anon, authenticated;
grant select on public.plans to authenticated;

notify pgrst, 'reload schema';

commit;
