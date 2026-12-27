-- Fila de aprovação de cadastros + teste (14d/5 máq.) + ativação manual de plano.
-- Construída SOBRE subscriptions/plans existentes (sem campos paralelos em companies).
-- Requer, em produção: sec_current_user_is_super_admin(), tabelas plans/subscriptions.
-- NÃO EXECUTAR sem autorização expressa (aguardando aprovação do SQL completo).
--
-- Correção correlata aplicada em produção em 2026-12-27 (função pré-existente,
-- NÃO recriada por esta migration): create_audit_log lia request.headers sem
-- proteção e derrubava o signup público inteiro (500 Database error). Corrigido
-- com leitura protegida: current_setting('request.headers', true) com coalesce
-- para '{}' quando ausente (signup público não tem request.headers).
-- Idem a exceção em prevent_privilege_escalation para app.public_signup='1'
-- (exige apenas profile inativo + role='admin'; ver §4) e a constraint
-- plans_billing_cycle_check aceitando 'annual' (ver §1).

-- ---------------------------------------------------------------------------
-- 1) Catálogo de planos: trial (14d/5 máq.) + linhas anuais espelhando as mensais.
--    'crescer' (Ouro) sai das novas ativações, sem apagar histórico/pagamentos.
--    Ajuste aplicado em produção durante a execução: a constraint
--    plans_billing_cycle_check só aceitava 'monthly'; passa a aceitar 'annual'.
-- ---------------------------------------------------------------------------
ALTER TABLE public.plans DROP CONSTRAINT IF EXISTS plans_billing_cycle_check;
ALTER TABLE public.plans ADD CONSTRAINT plans_billing_cycle_check
  CHECK (billing_cycle IN ('monthly', 'annual'));
INSERT INTO public.plans (id, name, description, price_cents, billing_cycle, max_machines, max_operators, max_users, trial_days, sort_order, is_active)
VALUES ('trial', 'Plano Trial', 'Teste de 14 dias, sistema completo, limite de 5 máquinas', 0, 'monthly', 5, NULL, NULL, 14, 0, true)
ON CONFLICT (id) DO UPDATE
  SET price_cents = EXCLUDED.price_cents, max_machines = EXCLUDED.max_machines,
      trial_days = EXCLUDED.trial_days, is_active = true;

INSERT INTO public.plans (id, name, description, price_cents, billing_cycle, max_machines, max_operators, max_users, trial_days, sort_order, is_active)
SELECT 'iniciar_anual', 'Plano Bronze Anual', description, 199000, 'annual',
       max_machines, max_operators, max_users, trial_days, sort_order, true
FROM public.plans WHERE id = 'iniciar'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.plans (id, name, description, price_cents, billing_cycle, max_machines, max_operators, max_users, trial_days, sort_order, is_active)
SELECT 'operar_anual', 'Plano Prata Anual', description, 499000, 'annual',
       max_machines, max_operators, max_users, trial_days, sort_order, true
FROM public.plans WHERE id = 'operar'
ON CONFLICT (id) DO NOTHING;

UPDATE public.plans SET is_active = false WHERE id = 'crescer';

-- ---------------------------------------------------------------------------
-- 2) K3 — conservação: subscriptions trial JÁ VENCIDAS de empresas pré-existentes
--    viram active até 2027-12-31 (precedente das enterprises atuais).
--    Executado uma vez: trials futuros não são afetados por este UPDATE.
-- ---------------------------------------------------------------------------
UPDATE public.subscriptions
SET status = 'active',
    current_period_end = '2027-12-31T23:59:59+00:00'::timestamptz,
    trial_ends_at = NULL,
    updated_at = now()
WHERE status = 'trial'
  AND COALESCE(current_period_end, trial_ends_at) < now()
  AND created_at < '2026-12-27T00:00:00Z'::timestamptz; -- só pré-existentes (rerun-safe)

-- ---------------------------------------------------------------------------
-- 3) Fila de aprovação
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.signup_requests (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id  uuid NOT NULL UNIQUE REFERENCES auth.users (id) ON DELETE CASCADE,
  name          text NOT NULL,
  email         text NOT NULL,
  phone         text,
  company_name  text NOT NULL,
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'approved', 'rejected')),
  company_id    uuid REFERENCES public.companies (id),
  reviewed_by   uuid,
  reviewed_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS signup_requests_status_created_idx
  ON public.signup_requests (status, created_at DESC);

ALTER TABLE public.signup_requests ENABLE ROW LEVEL SECURITY;
-- SELECT só super_admin. Sem policy de INSERT/UPDATE/DELETE para authenticated:
-- escrita só pelo trigger (SECURITY DEFINER) e pelas RPCs abaixo.
DROP POLICY IF EXISTS "signup_requests_select_super_admin" ON public.signup_requests;
CREATE POLICY "signup_requests_select_super_admin"
  ON public.signup_requests FOR SELECT TO authenticated
  USING (COALESCE(public.sec_current_user_is_super_admin(), false));

-- ---------------------------------------------------------------------------
-- 4) Trigger de signup público: profile INATIVO + pedido pendente.
--    Só para o formulário público (metadata com a chave 'company');
--    users criados por outros caminhos (ex.: company_id) não são afetados.
--    K6: is_active=false EXPLÍCITO (o default da coluna é true).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_public_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_company_id uuid;
  v_company_name text;
  v_name text;
BEGIN
  IF NEW.raw_user_meta_data ? 'company' THEN
    v_name := COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'name', ''), split_part(NEW.email, '@', 1));
    v_company_name := COALESCE(NULLIF(NEW.raw_user_meta_data ->> 'company', ''), 'Empresa sem nome');

    -- users.company_id é NOT NULL em produção: o signup já cria a empresa
    -- placeholder (defaults: plan_type='trial', status='pending'); o acesso
    -- continua bloqueado porque o profile nasce is_active=false.
    -- legal_name/document são NOT NULL em produção (sem default): placeholder
    -- com razão social = nome fantasia e documento sintético único por signup
    -- ('PEND-' + 13 chars do uuid = 18, limite da coluna); admin corrige depois.
    INSERT INTO public.companies (name, legal_name, document)
    VALUES (v_company_name, v_company_name, 'PEND-' || left(replace(NEW.id::text, '-', ''), 13))
    RETURNING id INTO v_company_id;

    -- Sinal interno para a trava pré-existente prevent_privilege_escalation (produção):
    -- exceção cirúrgica aplicada em 2026-12-27 em prod, espera app.public_signup='1'
    -- e exige apenas profile inativo + role='admin' (company_id placeholder é permitido,
    -- pois users.company_id é NOT NULL em produção).
    PERFORM set_config('app.public_signup', '1', true);
    -- password_hash é NOT NULL em produção (sem default): '' = senha gerida
    -- pelo Supabase Auth (auth.users), nenhum hash local é usado pelo painel.
    INSERT INTO public.users (id, name, email, phone, role, is_active, company_id, password_hash)
    VALUES (
      NEW.id,
      v_name,
      NEW.email,
      NULLIF(NEW.raw_user_meta_data ->> 'phone', ''),
      'admin',
      false,
      v_company_id,
      ''
    )
    ON CONFLICT (id) DO NOTHING;
    PERFORM set_config('app.public_signup', '0', true);

    INSERT INTO public.signup_requests (auth_user_id, name, email, phone, company_name, company_id)
    VALUES (
      NEW.id,
      v_name,
      NEW.email,
      NULLIF(NEW.raw_user_meta_data ->> 'phone', ''),
      v_company_name,
      v_company_id
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_public_signup ON auth.users;
CREATE TRIGGER on_auth_user_created_public_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_public_signup();

-- ---------------------------------------------------------------------------
-- 5) RPCs de aprovação/recusa/ativação — só super_admin (helper existente sec_*)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_signup_request(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.signup_requests%ROWTYPE;
  v_company_id uuid;
BEGIN
  IF NOT COALESCE(public.sec_current_user_is_super_admin(), false) THEN
    RAISE EXCEPTION 'forbidden: only super_admin can approve signups' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.signup_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'signup_request_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'signup_request_not_pending' USING ERRCODE = '22023';
  END IF;

  -- K6: status='active' explícito (default da coluna é 'pending').
  -- Reusa a empresa placeholder criada no signup (users.company_id NOT NULL);
  -- só cria empresa nova se o vínculo ainda não existir (cadastros antigos).
  SELECT company_id INTO v_company_id FROM public.users WHERE id = v_req.auth_user_id;
  IF v_company_id IS NULL THEN
    INSERT INTO public.companies (name, legal_name, document, plan_type, status, is_active)
    VALUES (v_req.company_name, v_req.company_name,
            'PEND-' || left(replace(v_req.auth_user_id::text, '-', ''), 13),
            'trial', 'active', true)
    RETURNING id INTO v_company_id;
  ELSE
    UPDATE public.companies
    SET name = v_req.company_name, legal_name = v_req.company_name,
        plan_type = 'trial', status = 'active', is_active = true
    WHERE id = v_company_id;
  END IF;

  INSERT INTO public.subscriptions
    (company_id, plan_id, status, current_period_start, current_period_end, trial_ends_at, provider)
  VALUES
    (v_company_id, 'trial', 'trial', now(), now() + interval '14 days', now() + interval '14 days', 'manual');

  UPDATE public.users
  SET company_id = v_company_id, is_active = true
  WHERE id = v_req.auth_user_id;

  UPDATE public.signup_requests
  SET status = 'approved', company_id = v_company_id,
      reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_request_id;

  RETURN v_company_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_signup_request(p_request_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.signup_requests%ROWTYPE;
BEGIN
  IF NOT COALESCE(public.sec_current_user_is_super_admin(), false) THEN
    RAISE EXCEPTION 'forbidden: only super_admin can reject signups' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM public.signup_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'signup_request_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'signup_request_not_pending' USING ERRCODE = '22023';
  END IF;

  -- Recusado = sem acesso: profile permanece inativo (company_id é NOT NULL
  -- em produção e a empresa placeholder fica 'pending', inacessível).
  UPDATE public.users
  SET is_active = false
  WHERE id = v_req.auth_user_id;

  UPDATE public.signup_requests
  SET status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
  WHERE id = p_request_id;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_plan(
  p_company_id uuid,
  p_plan text,
  p_period text,
  p_expires_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_id text;
  v_expires timestamptz;
  v_subscription_id uuid;
BEGIN
  IF NOT COALESCE(public.sec_current_user_is_super_admin(), false) THEN
    RAISE EXCEPTION 'forbidden: only super_admin can activate plans' USING ERRCODE = '42501';
  END IF;
  IF p_plan NOT IN ('basic', 'pro', 'enterprise') THEN
    RAISE EXCEPTION 'invalid_plan' USING ERRCODE = '22023';
  END IF;
  IF p_period NOT IN ('monthly', 'annual') THEN
    RAISE EXCEPTION 'invalid_period' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_company_id) THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0002';
  END IF;

  -- Mapeia para o catálogo existente em plans (sem campo paralelo em companies).
  v_plan_id := CASE
    WHEN p_plan = 'basic'      AND p_period = 'monthly' THEN 'iniciar'
    WHEN p_plan = 'basic'      AND p_period = 'annual'  THEN 'iniciar_anual'
    WHEN p_plan = 'pro'        AND p_period = 'monthly' THEN 'operar'
    WHEN p_plan = 'pro'        AND p_period = 'annual'  THEN 'operar_anual'
    WHEN p_plan = 'enterprise'                          THEN 'enterprise'
  END;

  v_expires := COALESCE(p_expires_at,
    now() + CASE p_period WHEN 'annual' THEN interval '1 year' ELSE interval '1 month' END);

  UPDATE public.subscriptions
  SET plan_id = v_plan_id, status = 'active',
      current_period_start = now(), current_period_end = v_expires,
      trial_ends_at = NULL, provider = 'manual', cancel_at_period_end = false,
      updated_at = now()
  WHERE id = (SELECT id FROM public.subscriptions
              WHERE company_id = p_company_id ORDER BY created_at DESC LIMIT 1)
  RETURNING id INTO v_subscription_id;

  IF v_subscription_id IS NULL THEN
    INSERT INTO public.subscriptions
      (company_id, plan_id, status, current_period_start, current_period_end, trial_ends_at, provider)
    VALUES
      (p_company_id, v_plan_id, 'active', now(), v_expires, NULL, 'manual')
    RETURNING id INTO v_subscription_id;
  END IF;

  -- Mantém companies.plan_type/status coerentes (colunas já existentes).
  UPDATE public.companies
  SET plan_type = p_plan, status = 'active', is_active = true
  WHERE id = p_company_id;

  RETURN v_subscription_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.approve_signup_request(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reject_signup_request(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.activate_plan(uuid, text, text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_signup_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_signup_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_plan(uuid, text, text, timestamptz) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6) Travas de coluna: usuário comum NÃO altera role/is_active/company_id
--    (users) nem plan_type/status/is_active (companies) — nem via API direta.
--    Bypass: super_admin (sec_*), service_role (backend) e SQL direto (postgres).
--    As RPCs acima são chamadas por super_admin, portanto passam pela trava.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_user_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role
      OR NEW.is_active IS DISTINCT FROM OLD.is_active
      OR NEW.company_id IS DISTINCT FROM OLD.company_id)
     AND NOT COALESCE(public.sec_current_user_is_super_admin(), false)
     AND COALESCE(auth.role(), '') <> 'service_role'
     AND session_user <> 'postgres' THEN
    RAISE EXCEPTION 'forbidden: role/is_active/company_id restricted to super_admin'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_user_sensitive_columns_trg ON public.users;
CREATE TRIGGER guard_user_sensitive_columns_trg
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.guard_user_sensitive_columns();

CREATE OR REPLACE FUNCTION public.guard_company_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF (NEW.plan_type IS DISTINCT FROM OLD.plan_type
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.is_active IS DISTINCT FROM OLD.is_active)
     AND NOT COALESCE(public.sec_current_user_is_super_admin(), false)
     AND COALESCE(auth.role(), '') <> 'service_role'
     AND session_user <> 'postgres' THEN
    RAISE EXCEPTION 'forbidden: plan/status/is_active restricted to super_admin'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_company_sensitive_columns_trg ON public.companies;
CREATE TRIGGER guard_company_sensitive_columns_trg
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.guard_company_sensitive_columns();

-- ---------------------------------------------------------------------------
-- 7) Enforcement de escrita: limite de máquinas (plans.max_machines da
--    subscription vigente) e vencimento (bloqueia checklist NOVO; leituras e
--    conclusão de logs existentes não são tocadas). Sem subscription = legado
--    sem enforcement (não quebra empresas criadas pelo painel atual).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_machine_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit integer;
  v_count integer;
BEGIN
  IF NEW.company_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.max_machines INTO v_limit
  FROM public.subscriptions s
  JOIN public.plans p ON p.id = s.plan_id
  WHERE s.company_id = NEW.company_id
  ORDER BY s.created_at DESC
  LIMIT 1;

  IF v_limit IS NULL THEN
    RETURN NEW; -- sem subscription ou plano ilimitado
  END IF;

  SELECT count(*) INTO v_count FROM public.machines
  WHERE company_id = NEW.company_id AND is_active;

  IF v_count >= v_limit THEN
    RAISE EXCEPTION 'machine_limit_exceeded: limit % reached', v_limit
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_machine_limit_trg ON public.machines;
CREATE TRIGGER enforce_machine_limit_trg
  BEFORE INSERT ON public.machines
  FOR EACH ROW EXECUTE FUNCTION public.enforce_machine_limit();

CREATE OR REPLACE FUNCTION public.enforce_subscription_on_daily_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_end timestamptz;
  v_status text;
BEGIN
  IF NEW.company_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(s.current_period_end, s.trial_ends_at), s.status
  INTO v_end, v_status
  FROM public.subscriptions s
  WHERE s.company_id = NEW.company_id
  ORDER BY s.created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW; -- legado sem subscription: não bloqueia
  END IF;

  IF v_status IN ('canceled', 'cancelled', 'suspended') OR (v_end IS NOT NULL AND v_end < now()) THEN
    RAISE EXCEPTION 'subscription_expired: company subscription is not active'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_subscription_on_daily_log_trg ON public.daily_logs;
CREATE TRIGGER enforce_subscription_on_daily_log_trg
  BEFORE INSERT ON public.daily_logs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_subscription_on_daily_log();
