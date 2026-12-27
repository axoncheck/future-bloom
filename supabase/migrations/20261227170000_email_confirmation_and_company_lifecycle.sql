-- Ajustes sobre a fila de aprovação (migration 20261227160000):
--  2) Fila só lista pedidos com email já confirmado no Auth.
--  3) Empresa desativada (is_active=false ou status<>'active') não aceita checklist novo.
--  3/4/5) Desativar/reativar/excluir empresa via RPCs super_admin-only, com
--         confirmação digitando o nome conferida também no banco.
-- NÃO EXECUTAR sem autorização expressa (aguardando aprovação dos blocos).

-- ---------------------------------------------------------------------------
-- 2) email_confirmed_at em signup_requests + sincronia com auth.users
-- ---------------------------------------------------------------------------
ALTER TABLE public.signup_requests
  ADD COLUMN IF NOT EXISTS email_confirmed_at timestamptz;

UPDATE public.signup_requests sr
SET email_confirmed_at = au.email_confirmed_at
FROM auth.users au
WHERE au.id = sr.auth_user_id
  AND au.email_confirmed_at IS NOT NULL
  AND sr.email_confirmed_at IS NULL;

CREATE OR REPLACE FUNCTION public.sync_signup_email_confirmation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL THEN
    UPDATE public.signup_requests
    SET email_confirmed_at = NEW.email_confirmed_at
    WHERE auth_user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_signup_email_confirmation_trg ON auth.users;
CREATE TRIGGER sync_signup_email_confirmation_trg
  AFTER UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_signup_email_confirmation();

-- handle_public_signup: passa a gravar email_confirmed_at já no nascimento
-- (null no signup público com confirmação; preenchido se criado confirmado).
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

    INSERT INTO public.companies (name, legal_name, document)
    VALUES (v_company_name, v_company_name, 'PEND-' || left(replace(NEW.id::text, '-', ''), 13))
    RETURNING id INTO v_company_id;

    PERFORM set_config('app.public_signup', '1', true);
    INSERT INTO public.users (id, name, email, phone, role, is_active, company_id, password_hash)
    VALUES (
      NEW.id, v_name, NEW.email,
      NULLIF(NEW.raw_user_meta_data ->> 'phone', ''),
      'admin', false, v_company_id, ''
    )
    ON CONFLICT (id) DO NOTHING;
    PERFORM set_config('app.public_signup', '0', true);

    INSERT INTO public.signup_requests (auth_user_id, name, email, phone, company_name, company_id, email_confirmed_at)
    VALUES (
      NEW.id, v_name, NEW.email,
      NULLIF(NEW.raw_user_meta_data ->> 'phone', ''),
      v_company_name, v_company_id, NEW.email_confirmed_at
    )
    ON CONFLICT (auth_user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3) Checklist novo exige empresa ativa (is_active + status), além da
--    subscription vigente. Leitura/conclusão de logs existentes não mudam.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_subscription_on_daily_log()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_end timestamptz;
  v_status text;
  v_company_active boolean;
  v_company_status text;
BEGIN
  IF NEW.company_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT is_active, status INTO v_company_active, v_company_status
  FROM public.companies WHERE id = NEW.company_id;
  IF FOUND AND (NOT v_company_active OR (v_company_status IS NOT NULL AND v_company_status <> 'active')) THEN
    RAISE EXCEPTION 'company_inactive: company is not active' USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(s.current_period_end, s.trial_ends_at), s.status
  INTO v_end, v_status
  FROM public.subscriptions s
  WHERE s.company_id = NEW.company_id
  ORDER BY s.created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF v_status IN ('canceled', 'cancelled', 'suspended') OR (v_end IS NOT NULL AND v_end < now()) THEN
    RAISE EXCEPTION 'subscription_expired: company subscription is not active'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3/4/5) Desativar / reativar / excluir empresa — só super_admin, com
--        confirmação digitando o nome conferida no banco.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.deactivate_company(p_company_id uuid, p_confirm_name text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  IF NOT COALESCE(public.sec_current_user_is_super_admin(), false) THEN
    RAISE EXCEPTION 'forbidden: only super_admin can deactivate companies' USING ERRCODE = '42501';
  END IF;
  SELECT name INTO v_name FROM public.companies WHERE id = p_company_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF lower(btrim(p_confirm_name)) <> lower(btrim(v_name)) THEN
    RAISE EXCEPTION 'company_name_mismatch' USING ERRCODE = '22023';
  END IF;
  UPDATE public.companies SET is_active = false WHERE id = p_company_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.reactivate_company(p_company_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT COALESCE(public.sec_current_user_is_super_admin(), false) THEN
    RAISE EXCEPTION 'forbidden: only super_admin can reactivate companies' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.companies WHERE id = p_company_id) THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0002';
  END IF;
  UPDATE public.companies SET is_active = true, status = 'active' WHERE id = p_company_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_company(p_company_id uuid, p_confirm_name text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
BEGIN
  IF NOT COALESCE(public.sec_current_user_is_super_admin(), false) THEN
    RAISE EXCEPTION 'forbidden: only super_admin can delete companies' USING ERRCODE = '42501';
  END IF;
  SELECT name INTO v_name FROM public.companies WHERE id = p_company_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'company_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF lower(btrim(p_confirm_name)) <> lower(btrim(v_name)) THEN
    RAISE EXCEPTION 'company_name_mismatch' USING ERRCODE = '22023';
  END IF;

  -- Filhos por empresa (blocos tolerantes a tabela/coluna ausente no schema).
  BEGIN DELETE FROM public.daily_log_items WHERE daily_log_id IN (SELECT id FROM public.daily_logs WHERE company_id = p_company_id); EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.maintenance_items WHERE maintenance_order_id IN (SELECT id FROM public.maintenance_orders WHERE company_id = p_company_id); EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.checklist_template_items WHERE template_id IN (SELECT id FROM public.checklist_templates WHERE company_id = p_company_id); EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.daily_logs WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.alert_notifications WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.alerts WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.audit_logs WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.fuel_logs WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.horimeter_readings WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.maintenance_orders WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.maintenance_plans WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.maintenance_requests WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.photos WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.notification_contacts WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.machines WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.mechanics WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.operators WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.checklist_templates WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.machine_categories WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.company_sessions WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.whatsapp_conversations WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.whatsapp_sessions WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.payments WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;
  BEGIN DELETE FROM public.subscriptions WHERE company_id = p_company_id; EXCEPTION WHEN undefined_table OR undefined_column THEN NULL; END;

  DELETE FROM public.users WHERE company_id = p_company_id;
  DELETE FROM public.signup_requests WHERE company_id = p_company_id;
  DELETE FROM public.companies WHERE id = p_company_id;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.deactivate_company(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.reactivate_company(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.delete_company(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.deactivate_company(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reactivate_company(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_company(uuid, text) TO authenticated;
