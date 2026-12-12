-- =============================================================================
-- 0004 · Live dashboard records + library file storage
-- -----------------------------------------------------------------------------
-- Mirrors the local backend (server/data.mjs) so the app behaves the same on
-- Supabase: one JSON row per record, grouped by collection, with the same
-- per-collection write roles, plus a public "library" bucket for sheikh photos
-- and recitation audio/video.
-- =============================================================================

-- ---------------------------------------------------------------- records
CREATE TABLE IF NOT EXISTS public.app_records (
  collection  TEXT        NOT NULL,
  id          TEXT        NOT NULL,
  data        JSONB       NOT NULL DEFAULT '{}'::jsonb,
  created_by  UUID        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection, id),
  CONSTRAINT app_records_collection_check CHECK (collection IN (
    'students', 'teachers', 'attendance', 'teacherSessions', 'payments', 'library', 'reciters'
  ))
);

CREATE INDEX IF NOT EXISTS idx_app_records_updated ON public.app_records (updated_at DESC);

-- a single counter every client polls to know when to refetch
CREATE TABLE IF NOT EXISTS public.app_data_version (
  id      BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  version BIGINT  NOT NULL DEFAULT 0,
  last_tx BIGINT
);
INSERT INTO public.app_data_version (id, version) VALUES (true, 0) ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.app_records_touch()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    NEW.created_at := OLD.created_at;
    NEW.created_by := OLD.created_by;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_records_bump_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- one bump per transaction: an upsert fires both INSERT and UPDATE statement
  -- triggers, and clients treat any skipped number as "someone else wrote"
  UPDATE public.app_data_version
     SET version = version + 1, last_tx = txid_current()
   WHERE id AND last_tx IS DISTINCT FROM txid_current();
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_app_records_touch ON public.app_records;
CREATE TRIGGER trg_app_records_touch
  BEFORE UPDATE ON public.app_records
  FOR EACH ROW EXECUTE FUNCTION public.app_records_touch();

DROP TRIGGER IF EXISTS trg_app_records_version ON public.app_records;
CREATE TRIGGER trg_app_records_version
  AFTER INSERT OR UPDATE OR DELETE ON public.app_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.app_records_bump_version();

CREATE OR REPLACE FUNCTION public.app_data_version()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT version FROM public.app_data_version WHERE id;
$$;

-- same rules as server/data.mjs WRITE_ROLES / PUBLIC_READ
CREATE OR REPLACE FUNCTION public.app_can_read(target TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN target IN ('library', 'reciters') THEN auth.uid() IS NOT NULL
    ELSE public.is_staff()
  END;
$$;

CREATE OR REPLACE FUNCTION public.app_can_write(target TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN target IN ('students', 'attendance', 'library', 'reciters') THEN public.is_staff()
    WHEN target IN ('teachers', 'teacherSessions') THEN public.is_supervisor_or_above()
    WHEN target = 'payments' THEN public.is_admin_or_above()
    ELSE false
  END;
$$;

ALTER TABLE public.app_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_data_version ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_records_select ON public.app_records;
CREATE POLICY app_records_select ON public.app_records
  FOR SELECT TO authenticated USING (public.app_can_read(collection));

DROP POLICY IF EXISTS app_records_insert ON public.app_records;
CREATE POLICY app_records_insert ON public.app_records
  FOR INSERT TO authenticated WITH CHECK (public.app_can_write(collection));

DROP POLICY IF EXISTS app_records_update ON public.app_records;
CREATE POLICY app_records_update ON public.app_records
  FOR UPDATE TO authenticated
  USING (public.app_can_write(collection))
  WITH CHECK (public.app_can_write(collection));

DROP POLICY IF EXISTS app_records_delete ON public.app_records;
CREATE POLICY app_records_delete ON public.app_records
  FOR DELETE TO authenticated USING (public.app_can_write(collection));

DROP POLICY IF EXISTS app_data_version_select ON public.app_data_version;
CREATE POLICY app_data_version_select ON public.app_data_version
  FOR SELECT TO authenticated USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_records TO authenticated;
GRANT SELECT ON public.app_data_version TO authenticated;
GRANT EXECUTE ON FUNCTION public.app_data_version() TO authenticated;

-- ---------------------------------------------------------------- storage
-- Public read so audio can stream to any player; only staff can upload/delete.
-- The per-file cap here is the most the plan allows: Free projects stop at
-- 50 MB per file whatever this says (raise it in Storage settings on Pro).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'library',
  'library',
  true,
  1073741824,
  ARRAY['audio/*', 'video/*', 'image/*']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS library_files_insert ON storage.objects;
CREATE POLICY library_files_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'library' AND public.is_staff());

DROP POLICY IF EXISTS library_files_update ON storage.objects;
CREATE POLICY library_files_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'library' AND public.is_staff())
  WITH CHECK (bucket_id = 'library' AND public.is_staff());

DROP POLICY IF EXISTS library_files_delete ON storage.objects;
CREATE POLICY library_files_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'library' AND public.is_staff());
