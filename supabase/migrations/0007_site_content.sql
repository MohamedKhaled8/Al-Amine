-- =============================================================================
-- 0007 · Editable public-page content (student home)
-- -----------------------------------------------------------------------------
-- One JSON document per page. Anyone (even signed-out visitors) can read it so
-- the public student home renders the edited copy; only admins can change it.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.site_content (
  id          TEXT        PRIMARY KEY,
  data        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  updated_by  UUID        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT site_content_id_check CHECK (id IN ('student-home')),
  CONSTRAINT site_content_data_object CHECK (jsonb_typeof(data) = 'object')
);

COMMENT ON TABLE public.site_content IS 'Editable copy of public pages, edited from the admin dashboard.';

CREATE OR REPLACE FUNCTION public.site_content_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_site_content_touch ON public.site_content;
CREATE TRIGGER trg_site_content_touch
  BEFORE INSERT OR UPDATE ON public.site_content
  FOR EACH ROW EXECUTE FUNCTION public.site_content_touch();

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS site_content_select ON public.site_content;
CREATE POLICY site_content_select ON public.site_content
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS site_content_insert ON public.site_content;
CREATE POLICY site_content_insert ON public.site_content
  FOR INSERT TO authenticated WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS site_content_update ON public.site_content;
CREATE POLICY site_content_update ON public.site_content
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

GRANT SELECT ON public.site_content TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_content TO authenticated;
