-- =============================================================================
-- 0005 · Guardian phone on profiles
-- -----------------------------------------------------------------------------
-- Sign-up now asks for the student's phone and a guardian (ولي الأمر) phone.
-- Both arrive as sign-up metadata and are copied into public.profiles by the
-- bootstrap trigger. The app requires them on its sign-up form; the trigger
-- does not, so accounts an administrator adds from the dashboard still work.
-- =============================================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS guardian_phone TEXT;

COMMENT ON COLUMN public.profiles.guardian_phone IS 'رقم هاتف ولي الأمر — يُجمع عند التسجيل';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  display_name TEXT;
  contact_phone TEXT;
  guardian TEXT;
BEGIN
  display_name := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF display_name IS NULL THEN
    display_name := split_part(coalesce(NEW.email, 'مستخدم'), '@', 1);
  END IF;
  contact_phone := left(nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'phone', '')), ''), 32);
  guardian := left(nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'guardian_phone', '')), ''), 32);

  -- role/status stay hard-coded: sign-up can never grant a privileged role
  INSERT INTO public.profiles (id, full_name, email, phone, guardian_phone, role, status)
  VALUES (NEW.id, display_name, NEW.email, contact_phone, guardian, 'student', 'active')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
