-- ============================================================================
-- Al-Amin System
-- Migration: 0003_auth_hardening.sql
-- Description: Authentication hardening, server-side RBAC and profile bootstrap.
--
-- This migration is additive and non-destructive:
--   * new users always receive the regular `student` role from a trigger,
--   * privileged columns (role / status / email) become immutable for users,
--   * role and status administration happens through audited SECURITY DEFINER
--     RPCs that enforce: admin-only, no self-editing, last-admin protection,
--   * `ensure_own_profile()` repairs profiles created before the trigger.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_service_request()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
AS $$
  -- Only the trusted service-role key / direct SQL (no end-user JWT) can pass.
  SELECT coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
      OR auth.uid() IS NULL;
$$;

-- ----------------------------------------------------------------------------
-- 2. Profile bootstrap trigger
--    Signing up can never grant a privileged role: metadata is only used for
--    display fields, and the role/status are hard-coded to the safe defaults.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  display_name TEXT;
  contact_phone TEXT;
BEGIN
  display_name := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF display_name IS NULL THEN
    display_name := split_part(coalesce(NEW.email, 'مستخدم'), '@', 1);
  END IF;
  contact_phone := nullif(trim(coalesce(NEW.raw_user_meta_data ->> 'phone', '')), '');

  INSERT INTO public.profiles (id, full_name, email, phone, role, status)
  VALUES (NEW.id, display_name, NEW.email, contact_phone, 'student', 'active')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Repair any account that pre-dates the trigger.
INSERT INTO public.profiles (id, full_name, email, role, status)
SELECT
  u.id,
  coalesce(
    nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
    split_part(coalesce(u.email, 'مستخدم'), '@', 1)
  ),
  u.email,
  'student',
  'active'
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Column protection
--    RLS already blocks role changes for self-updates, this trigger makes the
--    rule unambiguous and also protects status/email.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_service_request() OR public.is_admin_or_above() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'role_changes_require_admin' USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'status_changes_require_admin' USING ERRCODE = '42501';
  END IF;

  IF NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'email_changes_require_verification' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protected_columns ON public.profiles;
CREATE TRIGGER trg_profiles_protected_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- Defense in depth: end users may only write display columns. Role, status,
-- email and timestamps are changed exclusively by the audited RPCs above or by
-- the trusted service role. This also removes any "admin edits own role
-- directly from the browser" path, independently of RLS policies.
REVOKE UPDATE ON public.profiles FROM authenticated, anon;
GRANT UPDATE (full_name, phone, avatar_url) ON public.profiles TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Own profile repair (safe for authenticated users)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_own_profile()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result public.profiles;
  display_name TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO result FROM public.profiles WHERE id = auth.uid();
  IF FOUND THEN
    RETURN result;
  END IF;

  SELECT coalesce(
    nullif(trim(coalesce(raw_user_meta_data ->> 'full_name', '')), ''),
    split_part(coalesce(email, 'مستخدم'), '@', 1)
  )
  INTO display_name
  FROM auth.users
  WHERE id = auth.uid();

  INSERT INTO public.profiles (id, full_name, email, role, status)
  SELECT
    id,
    coalesce(display_name, 'مستخدم'),
    email,
    'student',
    'active'
  FROM auth.users
  WHERE id = auth.uid()
  ON CONFLICT (id) DO NOTHING
  RETURNING * INTO result;

  IF result.id IS NULL THEN
    SELECT * INTO result FROM public.profiles WHERE id = auth.uid();
  END IF;

  IF result.id IS NULL THEN
    RAISE EXCEPTION 'profile_not_found' USING ERRCODE = 'P0002';
  END IF;

  RETURN result;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Administrative RPCs (server-side authorization)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS SETOF public.profiles
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin_or_above() THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT * FROM public.profiles
    ORDER BY created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  target_id UUID,
  new_role public.user_role
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.profiles;
  target public.profiles;
  active_admins INTEGER;
  result public.profiles;
BEGIN
  SELECT * INTO actor FROM public.profiles WHERE id = auth.uid();
  IF actor.id IS NULL OR actor.status <> 'active'
     OR actor.role NOT IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  IF target_id = actor.id THEN
    RAISE EXCEPTION 'cannot_change_own_role' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO target FROM public.profiles WHERE id = target_id;
  IF target.id IS NULL THEN
    RAISE EXCEPTION 'target_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF target.role = 'super_admin' AND actor.role <> 'super_admin' THEN
    RAISE EXCEPTION 'cannot_modify_super_admin' USING ERRCODE = '42501';
  END IF;

  IF new_role = 'super_admin' AND actor.role <> 'super_admin' THEN
    RAISE EXCEPTION 'only_super_admin_can_grant_super_admin' USING ERRCODE = '42501';
  END IF;

  IF target.role IN ('super_admin', 'admin')
     AND new_role NOT IN ('super_admin', 'admin') THEN
    SELECT count(*) INTO active_admins
    FROM public.profiles
    WHERE role IN ('super_admin', 'admin') AND status = 'active';
    IF active_admins <= 1 THEN
      RAISE EXCEPTION 'last_admin_protected' USING ERRCODE = '23514';
    END IF;
  END IF;

  UPDATE public.profiles
  SET role = new_role
  WHERE id = target_id
  RETURNING * INTO result;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, old_values, new_values)
  VALUES (
    actor.id,
    'admin.user.role_changed',
    'profiles',
    target_id,
    jsonb_build_object('role', target.role),
    jsonb_build_object('role', new_role)
  );

  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_status(
  target_id UUID,
  new_status public.user_status
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor public.profiles;
  target public.profiles;
  active_admins INTEGER;
  result public.profiles;
BEGIN
  SELECT * INTO actor FROM public.profiles WHERE id = auth.uid();
  IF actor.id IS NULL OR actor.status <> 'active'
     OR actor.role NOT IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  IF target_id = actor.id THEN
    RAISE EXCEPTION 'cannot_change_own_status' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO target FROM public.profiles WHERE id = target_id;
  IF target.id IS NULL THEN
    RAISE EXCEPTION 'target_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF target.role = 'super_admin' AND actor.role <> 'super_admin' THEN
    RAISE EXCEPTION 'cannot_modify_super_admin' USING ERRCODE = '42501';
  END IF;

  IF target.role IN ('super_admin', 'admin') AND new_status <> 'active' THEN
    SELECT count(*) INTO active_admins
    FROM public.profiles
    WHERE role IN ('super_admin', 'admin') AND status = 'active';
    IF active_admins <= 1 THEN
      RAISE EXCEPTION 'last_admin_protected' USING ERRCODE = '23514';
    END IF;
  END IF;

  UPDATE public.profiles
  SET status = new_status
  WHERE id = target_id
  RETURNING * INTO result;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, old_values, new_values)
  VALUES (
    actor.id,
    'admin.user.status_changed',
    'profiles',
    target_id,
    jsonb_build_object('status', target.status),
    jsonb_build_object('status', new_status)
  );

  RETURN result;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Execution privileges
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.admin_list_users() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_user_role(UUID, public.user_role) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_user_status(UUID, public.user_status) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ensure_own_profile() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, public.user_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(UUID, public.user_status) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_own_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_own_profile() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_list_users() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, public.user_role) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(UUID, public.user_status) TO service_role;

-- Documents the state expected by the client. Supabase project settings must
-- additionally enable "Confirm email" so unverified passwords cannot sign in.
COMMENT ON FUNCTION public.handle_new_user() IS
  'Creates a regular (student) profile for every new auth user. Never reads role from metadata.';
