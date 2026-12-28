-- WhatsApp do dono (alertas imediatos + relatorio diario) e log de envios.
-- Aprovado em 2026-12-28 com os ajustes:
--   - daily_report_enabled nasce false (liga quando o dono preenche o numero e ativa na tela);
--   - horario 18:00 configuravel (daily_report_time);
--   - campos do dono editaveis somente por admin da empresa ou super_admin;
--   - sem backfill de notification_contacts.
-- NAO EXECUTAR sem autorizacao expressa (bloco final enviado para o usuario executar).
BEGIN;

-- 1) Numero do dono + configuracao do relatorio diario
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS owner_whatsapp text,
  ADD COLUMN IF NOT EXISTS daily_report_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS daily_report_time time without time zone NOT NULL DEFAULT '18:00';

ALTER TABLE public.companies
  DROP CONSTRAINT IF EXISTS companies_owner_whatsapp_br_check;

ALTER TABLE public.companies
  ADD CONSTRAINT companies_owner_whatsapp_br_check
  CHECK (owner_whatsapp IS NULL OR owner_whatsapp ~ '^55[1-9]{2}9[0-9]{8}$');

-- O relatorio diario so pode ficar ligado quando ha numero do dono preenchido.
ALTER TABLE public.companies
  DROP CONSTRAINT IF EXISTS companies_daily_report_requires_owner_check;

ALTER TABLE public.companies
  ADD CONSTRAINT companies_daily_report_requires_owner_check
  CHECK (NOT daily_report_enabled OR owner_whatsapp IS NOT NULL);

COMMENT ON COLUMN public.companies.owner_whatsapp IS
  'WhatsApp do dono em formato canonico brasileiro sem +: 55DDD9XXXXXXXX';
COMMENT ON COLUMN public.companies.daily_report_enabled IS
  'Liga/desliga o relatorio diario ao dono; nasce false e so pode ser true com owner_whatsapp preenchido.';
COMMENT ON COLUMN public.companies.daily_report_time IS
  'Horario local (companies.timezone) do relatorio diario ao dono. Default 18:00.';

-- 2) Trava de coluna: somente admin da empresa ou super_admin altera os campos do dono.
CREATE OR REPLACE FUNCTION public.guard_company_owner_notify_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.owner_whatsapp IS DISTINCT FROM OLD.owner_whatsapp
      OR NEW.daily_report_enabled IS DISTINCT FROM OLD.daily_report_enabled
      OR NEW.daily_report_time IS DISTINCT FROM OLD.daily_report_time)
     AND auth.uid() IS NOT NULL
     AND NOT COALESCE(public.sec_current_user_is_super_admin(), false)
     AND NOT EXISTS (
       SELECT 1
       FROM public.users u
       WHERE u.id = auth.uid()
         AND u.company_id = OLD.id
         AND u.role = 'admin'
         AND u.is_active = true
         AND COALESCE(public.sec_current_user_email_confirmed(), false)
     ) THEN
    RAISE EXCEPTION 'forbidden: owner WhatsApp settings restricted to company admin'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_company_owner_notify_fields() FROM PUBLIC;

DROP TRIGGER IF EXISTS guard_company_owner_notify_fields_trg ON public.companies;
CREATE TRIGGER guard_company_owner_notify_fields_trg
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_company_owner_notify_fields();

-- 3) Log/idempotencia dos envios ao dono (alertas e relatorio diario)
CREATE TABLE IF NOT EXISTS public.whatsapp_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  alert_id uuid REFERENCES public.alerts(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('alert', 'daily_report')),
  recipient_phone text NOT NULL,
  template_name text NOT NULL,
  dedupe_key text NOT NULL UNIQUE,
  meta_message_id text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  error_code text,
  error_message text,
  last_attempt_at timestamptz,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_notifications_company_created_idx
  ON public.whatsapp_notifications (company_id, created_at DESC);

ALTER TABLE public.whatsapp_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_notifications FROM anon;
REVOKE ALL ON public.whatsapp_notifications FROM authenticated;
GRANT ALL ON public.whatsapp_notifications TO service_role;

DROP TRIGGER IF EXISTS update_whatsapp_notifications_updated_at ON public.whatsapp_notifications;
CREATE TRIGGER update_whatsapp_notifications_updated_at
  BEFORE UPDATE ON public.whatsapp_notifications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

COMMIT;
