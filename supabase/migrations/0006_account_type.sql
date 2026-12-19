-- =============================================================================
-- 0006 · Account type chosen at sign-up (طالب / ولي أمر)
-- -----------------------------------------------------------------------------
-- The sign-up form asks whether the new account belongs to a student or a
-- guardian. It is a descriptive field only: the role (and so every permission)
-- stays the safe default 'student', so choosing "guardian" grants nothing.
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_type TEXT NOT NULL DEFAULT 'student';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_account_type_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_account_type_check CHECK (account_type IN ('student', 'guardian'));
  END IF;
END $$;

COMMENT ON COLUMN public.profiles.account_type IS 'نوع الحساب عند التسجيل: student أو guardian';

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
  kind TEXT;
BEGIN
  display_name := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF display_name IS NULL THEN
    display_name := split_part(coalesce(NEW.email, 'مستخدم'), '@', 1);
  END IF;
  contact_phone := left(nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'phone', '')), ''), 32);
  guardian := left(nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'guardian_phone', '')), ''), 32);
  kind := CASE WHEN NEW.raw_user_meta_data ->> 'account_type' = 'guardian' THEN 'guardian' ELSE 'student' END;

  -- role/status stay hard-coded: sign-up can never grant a privileged role
  INSERT INTO public.profiles (id, full_name, email, phone, guardian_phone, account_type, role, status)
  VALUES (NEW.id, display_name, NEW.email, contact_phone, guardian, kind, 'student', 'active')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
