-- ============================================================================
-- Etapa H — Limites de máquinas por plano + correção da RPC activate_plan
-- STATUS: PROPOSTA PARA REVISÃO. NÃO APLICAR SEM APROVAÇÃO EXPLÍCITA.
--
-- 1) Limites canônicos:
--    Trial = 5 | Basic = 10 | Pro = 30 | Enterprise = ilimitado (NULL)
-- 2) enforce_machine_limit passa a usar o plano da assinatura vigente e,
--    quando a empresa não tem assinatura (legado), o companies.plan_type.
-- 3) Corrige activate_plan: companies.plan_type é enum public.plan_type,
--    então p_plan text precisa de cast explícito. (O diálogo Alterar Plano
--    também foi migrado no frontend para o endpoint do backend.)
-- ============================================================================

begin;

-- Catálogo de planos existente (iniciar/operar são os plan_id de Basic/Pro).
update public.plans
set max_machines = 5,
    description = 'Teste de 14 dias, sistema completo, limite de 5 máquinas',
    updated_at = now()
where id = 'trial';

update public.plans
set max_machines = 10,
    description = 'Para operações com até 10 máquinas',
    updated_at = now()
where id in ('iniciar', 'iniciar_anual');

update public.plans
set max_machines = 30,
    description = 'Para operações com até 30 máquinas',
    updated_at = now()
where id in ('operar', 'operar_anual');

update public.plans
set max_machines = null,
    updated_at = now()
where id = 'enterprise';

-- Limite de máquinas: bloqueia INSERT ativo e reativação (UPDATE false -> true).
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

  -- Assinatura vigente manda (o mesmo plan_id usado pelo frontend/backend).
  -- Sem assinatura (empresa legada), cai no companies.plan_type canônico.
  select
    case
      when p.id is not null then p.max_machines
      else case c.plan_type
        when 'trial' then 5
        when 'basic' then 10
        when 'pro' then 30
        else null -- enterprise = ilimitado
      end
    end
  into v_limit
  from public.companies c
  left join lateral (
    select s.plan_id
    from public.subscriptions s
    where s.company_id = c.id
    order by s.created_at desc
    limit 1
  ) latest on true
  left join public.plans p on p.id = latest.plan_id
  where c.id = new.company_id;

  -- Empresa sem plano reconhecido/ilimitado: não bloqueia.
  if v_limit is null then
    return new;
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

-- Corrige o cast de enum no activate_plan (erro de tipo text x public.plan_type).
create or replace function public.activate_plan(
  p_company_id uuid,
  p_plan text,
  p_period text,
  p_expires_at timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan_id text;
  v_expires timestamptz;
  v_subscription_id uuid;
begin
  if not coalesce(public.sec_current_user_is_super_admin(), false) then
    raise exception 'forbidden: only super_admin can activate plans' using errcode = '42501';
  end if;
  if p_plan not in ('basic', 'pro', 'enterprise') then
    raise exception 'invalid_plan' using errcode = '22023';
  end if;
  if p_period not in ('monthly', 'annual') then
    raise exception 'invalid_period' using errcode = '22023';
  end if;
  if not exists (select 1 from public.companies where id = p_company_id) then
    raise exception 'company_not_found' using errcode = 'P0002';
  end if;

  v_plan_id := case
    when p_plan = 'basic' and p_period = 'monthly' then 'iniciar'
    when p_plan = 'basic' and p_period = 'annual' then 'iniciar_anual'
    when p_plan = 'pro' and p_period = 'monthly' then 'operar'
    when p_plan = 'pro' and p_period = 'annual' then 'operar_anual'
    when p_plan = 'enterprise' then 'enterprise'
  end;

  v_expires := coalesce(
    p_expires_at,
    now() + case p_period when 'annual' then interval '1 year' else interval '1 month' end
  );

  update public.subscriptions
  set plan_id = v_plan_id,
      status = 'active',
      current_period_start = now(),
      current_period_end = v_expires,
      trial_ends_at = null,
      provider = 'manual',
      cancel_at_period_end = false,
      updated_at = now()
  where id = (
    select id
    from public.subscriptions
    where company_id = p_company_id
    order by created_at desc
    limit 1
  )
  returning id into v_subscription_id;

  if v_subscription_id is null then
    insert into public.subscriptions
      (company_id, plan_id, status, current_period_start, current_period_end, trial_ends_at, provider)
    values
      (p_company_id, v_plan_id, 'active', now(), v_expires, null, 'manual')
    returning id into v_subscription_id;
  end if;

  update public.companies
  set plan_type = p_plan::public.plan_type,
      status = 'active',
      is_active = true
  where id = p_company_id;

  return v_subscription_id;
end;
$$;

revoke execute on function public.activate_plan(uuid, text, text, timestamptz) from public;
grant execute on function public.activate_plan(uuid, text, text, timestamptz) to authenticated;

commit;
