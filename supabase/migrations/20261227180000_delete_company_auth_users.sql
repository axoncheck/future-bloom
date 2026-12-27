-- Excluir empresa deve apagar também as contas de login (auth.users) dos
-- usuários da empresa — sem isso fica conta fantasma bloqueando recadastro
-- com o mesmo email (profile some, login Auth continua existindo).
-- Substitui delete_company (20261227170000) mantendo: só super_admin +
-- confirmação digitando o nome conferida no banco.
-- NÃO EXECUTAR sem autorização expressa (aguardando aprovação do bloco).

CREATE OR REPLACE FUNCTION public.delete_company(p_company_id uuid, p_confirm_name text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_user_ids uuid[];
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

  -- Contas de login da empresa capturadas ANTES de apagar os profiles.
  -- (Nunca apaga a conta de quem está executando a exclusão.)
  SELECT array_agg(id) INTO v_user_ids
  FROM public.users WHERE company_id = p_company_id;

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

  -- NOVO: contas de login (auth.users) dos usuários da empresa — sem isso o
  -- email fica preso numa conta fantasma e não consegue se recadastrar.
  -- Exclui o executor (auth.uid()) para o super_admin não se deletar sem querer.
  IF v_user_ids IS NOT NULL THEN
    DELETE FROM auth.users
    WHERE id = ANY (v_user_ids)
      AND id <> COALESCE(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid);
  END IF;

  DELETE FROM public.users WHERE company_id = p_company_id;
  DELETE FROM public.signup_requests WHERE company_id = p_company_id;
  DELETE FROM public.companies WHERE id = p_company_id;
  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_company(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_company(uuid, text) TO authenticated;
