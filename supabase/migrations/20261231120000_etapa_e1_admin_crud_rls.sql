-- Etapa E1: RLS/limites para CRUD de máquinas/operadores, edição da própria
-- empresa, conta do usuário e trava de escrita somente admin.
--
-- REVISÃO OBRIGATÓRIA ANTES DE APLICAR EM PRODUÇÃO.
-- Não altera colunas; usa apenas colunas existentes.
-- Idempotente: pode ser executado mais de uma vez.
--
-- Regras:
-- 1. SELECT de companies/users/machines/operators continua isolado por tenant
--    (super_admin vê tudo).
-- 2. INSERT/UPDATE em machines/operators: somente admin da própria empresa ou
--    super_admin; usuário comum e outra empresa recebem 42501 (PostgREST 403).
-- 3. UPDATE de companies: somente admin da própria empresa ou super_admin
--    (configurações, dados da empresa e notificações); trigger garante 42501.
-- 4. Usuário autenticado atualiza apenas o próprio users.name/email/phone;
--    colunas sensíveis (role/is_active/company_id) já são bloqueadas pelo trigger
--    guard_user_sensitive_columns existente.
-- 5. Limite de máquinas: trigger passa a valer também na reativação
--    (UPDATE is_active=false -> true) e ao mover máquina ativa de empresa.
-- 6. E-mail alterado no Supabase Auth é sincronizado em public.users.email.

begin;

-- ---------------------------------------------------------------------------
-- 1) Helper de escrita administrativa
-- ---------------------------------------------------------------------------
create or replace function public.sec_current_user_can_manage_company(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.sec_current_user_is_active(), false)
    and (
      coalesce(public.sec_current_user_is_super_admin(), false)
      or (
        p_company_id is not null
        and public.sec_current_user_company_id() = p_company_id
        and coalesce(public.sec_company_is_active(p_company_id), false)
        and exists (
          select 1
          from public.users u
          where u.id = auth.uid()
            and u.role = 'admin'
            and u.company_id = p_company_id
            and u.is_active = true
        )
      )
    );
$$;

revoke all on function public.sec_current_user_can_manage_company(uuid) from public;
revoke all on function public.sec_current_user_can_manage_company(uuid) from anon;
grant execute on function public.sec_current_user_can_manage_company(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2) companies: update somente admin da própria empresa/super_admin (403 via trigger)
-- ---------------------------------------------------------------------------
alter table public.companies enable row level security;

drop policy if exists "Authenticated users can update companies" on public.companies;
drop policy if exists sec_companies_update_guard on public.companies;
drop policy if exists companies_update_attempt on public.companies;

-- Qualquer usuário ativo autenticado pode tentar; o trigger abaixo autoriza ou
-- devolve 42501. O SELECT restritivo existente continua escondendo outros tenants.
create policy companies_update_attempt
on public.companies
for update
to authenticated
using (public.sec_current_user_is_active())
with check (public.sec_current_user_is_active());

create or replace function public.guard_company_write_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- service_role/backend e execuções internas sem JWT passam
  if auth.uid() is null then
    return new;
  end if;

  if not coalesce(public.sec_current_user_can_manage_company(old.id), false) then
    raise exception 'forbidden: company settings restricted to company admin'
      using errcode = '42501';
  end if;

  if new.id is distinct from old.id then
    raise exception 'forbidden: company id cannot be changed'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_company_write_access() from public;
revoke all on function public.guard_company_write_access() from anon;

drop trigger if exists guard_company_write_access_trg on public.companies;
create trigger guard_company_write_access_trg
before update on public.companies
for each row
execute function public.guard_company_write_access();

-- ---------------------------------------------------------------------------
-- 3) machines: leitura por tenant + escrita admin + trigger 403 e limite na reativação
-- ---------------------------------------------------------------------------
alter table public.machines enable row level security;

drop policy if exists sec_machines_select_tenant on public.machines;
create policy sec_machines_select_tenant
on public.machines
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    coalesce(public.sec_current_user_is_super_admin(), false)
    or (
      company_id = public.sec_current_user_company_id()
      and coalesce(public.sec_company_is_active(company_id), false)
    )
  )
);

drop policy if exists sec_machines_select_guard on public.machines;
create policy sec_machines_select_guard
on public.machines
as restrictive
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    coalesce(public.sec_current_user_is_super_admin(), false)
    or (
      company_id = public.sec_current_user_company_id()
      and coalesce(public.sec_company_is_active(company_id), false)
    )
  )
);

drop policy if exists machines_insert_admin on public.machines;
create policy machines_insert_admin
on public.machines
for insert
to authenticated
with check (public.sec_current_user_can_manage_company(company_id));

drop policy if exists sec_machines_insert_admin on public.machines;
create policy sec_machines_insert_admin
on public.machines
as restrictive
for insert
to authenticated
with check (public.sec_current_user_can_manage_company(company_id));

drop policy if exists machines_update_attempt on public.machines;
create policy machines_update_attempt
on public.machines
for update
to authenticated
using (public.sec_current_user_is_active())
with check (public.sec_current_user_is_active());

drop policy if exists sec_machines_delete_admin on public.machines;
create policy sec_machines_delete_admin
on public.machines
as restrictive
for delete
to authenticated
using (public.sec_current_user_can_manage_company(company_id));

create or replace function public.guard_machine_write_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not coalesce(public.sec_current_user_can_manage_company(new.company_id), false) then
      raise exception 'forbidden: machines restricted to company admin'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if not coalesce(public.sec_current_user_can_manage_company(old.company_id), false)
     or not coalesce(public.sec_current_user_can_manage_company(new.company_id), false) then
    raise exception 'forbidden: machines restricted to company admin'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_machine_write_access() from public;
revoke all on function public.guard_machine_write_access() from anon;

drop trigger if exists guard_machine_write_access_trg on public.machines;
create trigger guard_machine_write_access_trg
before insert or update on public.machines
for each row
execute function public.guard_machine_write_access();

-- Limite por plano: bloqueia INSERT ativo e reativação (UPDATE false -> true).
create or replace function public.enforce_machine_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit integer;
  v_count integer;
  v_exclude uuid := null;
begin
  if new.company_id is null or new.is_active is not true then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Edição de máquina já ativa na mesma empresa não altera a contagem.
    if old.is_active is true and new.company_id is not distinct from old.company_id then
      return new;
    end if;
    v_exclude := old.id;
  end if;

  select p.max_machines into v_limit
  from public.subscriptions s
  join public.plans p on p.id = s.plan_id
  where s.company_id = new.company_id
  order by s.created_at desc
  limit 1;

  if v_limit is null then
    return new; -- sem subscription ou plano ilimitado
  end if;

  select count(*) into v_count
  from public.machines
  where company_id = new.company_id
    and is_active = true
    and (v_exclude is null or id <> v_exclude);

  if v_count >= v_limit then
    raise exception 'machine_limit_exceeded: limit % reached', v_limit
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_machine_limit_trg on public.machines;
create trigger enforce_machine_limit_trg
before insert or update of is_active, company_id on public.machines
for each row
execute function public.enforce_machine_limit();

-- ---------------------------------------------------------------------------
-- 4) operators: leitura por tenant + escrita admin + trigger 403
-- ---------------------------------------------------------------------------
alter table public.operators enable row level security;

drop policy if exists sec_operators_select_tenant on public.operators;
create policy sec_operators_select_tenant
on public.operators
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    coalesce(public.sec_current_user_is_super_admin(), false)
    or (
      company_id = public.sec_current_user_company_id()
      and coalesce(public.sec_company_is_active(company_id), false)
    )
  )
);

drop policy if exists sec_operators_select_guard on public.operators;
create policy sec_operators_select_guard
on public.operators
as restrictive
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    coalesce(public.sec_current_user_is_super_admin(), false)
    or (
      company_id = public.sec_current_user_company_id()
      and coalesce(public.sec_company_is_active(company_id), false)
    )
  )
);

drop policy if exists operators_insert_admin on public.operators;
create policy operators_insert_admin
on public.operators
for insert
to authenticated
with check (public.sec_current_user_can_manage_company(company_id));

drop policy if exists sec_operators_insert_admin on public.operators;
create policy sec_operators_insert_admin
on public.operators
as restrictive
for insert
to authenticated
with check (public.sec_current_user_can_manage_company(company_id));

drop policy if exists operators_update_attempt on public.operators;
create policy operators_update_attempt
on public.operators
for update
to authenticated
using (public.sec_current_user_is_active())
with check (public.sec_current_user_is_active());

drop policy if exists sec_operators_delete_admin on public.operators;
create policy sec_operators_delete_admin
on public.operators
as restrictive
for delete
to authenticated
using (public.sec_current_user_can_manage_company(company_id));

create or replace function public.guard_operator_write_access()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not coalesce(public.sec_current_user_can_manage_company(new.company_id), false) then
      raise exception 'forbidden: operators restricted to company admin'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if not coalesce(public.sec_current_user_can_manage_company(old.company_id), false)
     or not coalesce(public.sec_current_user_can_manage_company(new.company_id), false) then
    raise exception 'forbidden: operators restricted to company admin'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_operator_write_access() from public;
revoke all on function public.guard_operator_write_access() from anon;

drop trigger if exists guard_operator_write_access_trg on public.operators;
create trigger guard_operator_write_access_trg
before insert or update on public.operators
for each row
execute function public.guard_operator_write_access();

-- ---------------------------------------------------------------------------
-- 5) users: leitura por tenant e usuário atualiza apenas o próprio perfil
-- ---------------------------------------------------------------------------
alter table public.users enable row level security;

drop policy if exists sec_users_select_tenant on public.users;
create policy sec_users_select_tenant
on public.users
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    coalesce(public.sec_current_user_is_super_admin(), false)
    or (
      company_id = public.sec_current_user_company_id()
      and coalesce(public.sec_company_is_active(company_id), false)
    )
    or id = auth.uid()
  )
);

drop policy if exists sec_users_select_guard on public.users;
create policy sec_users_select_guard
on public.users
as restrictive
for select
to authenticated
using (
  public.sec_current_user_is_active()
  and (
    coalesce(public.sec_current_user_is_super_admin(), false)
    or (
      company_id = public.sec_current_user_company_id()
      and coalesce(public.sec_company_is_active(company_id), false)
    )
    or id = auth.uid()
  )
);

drop policy if exists users_update_self on public.users;
create policy users_update_self
on public.users
for update
to authenticated
using (id = auth.uid() and public.sec_current_user_is_active())
with check (id = auth.uid() and public.sec_current_user_is_active());

drop policy if exists sec_users_update_self_guard on public.users;
create policy sec_users_update_self_guard
on public.users
as restrictive
for update
to authenticated
using (id = auth.uid() and public.sec_current_user_is_active())
with check (id = auth.uid() and public.sec_current_user_is_active());

create or replace function public.sync_user_email_from_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.users
  set email = new.email
  where id = new.id
    and email is distinct from new.email;
  return new;
end;
$$;

revoke all on function public.sync_user_email_from_auth() from public;
revoke all on function public.sync_user_email_from_auth() from anon;
revoke all on function public.sync_user_email_from_auth() from authenticated;

drop trigger if exists sync_user_email_from_auth_trg on auth.users;
create trigger sync_user_email_from_auth_trg
after update of email on auth.users
for each row
execute function public.sync_user_email_from_auth();

notify pgrst, 'reload schema';

commit;
