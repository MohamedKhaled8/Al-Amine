-- =============================================================================
-- 0008 · Faculty (هيئة التدريس) with per-teacher media libraries, and FAQ
-- -----------------------------------------------------------------------------
-- faculty_members  one row per teacher (stable UUID); public when published
-- faculty_media    audio/video owned by exactly one teacher (FK, cascade)
-- faq_items        managed questions shown on the student home
--
-- Reads:  teacher list/profile and FAQ are public (published rows only);
--         recordings require a signed-in account. Admins see everything.
-- Writes: admins only (is_admin_or_above), enforced here by RLS.
-- Files:  the public "library" bucket (0004) under
--           faculty/<teacher_id>/profile/<file>
--           faculty/<teacher_id>/audio/<media_id>/<file>
--           faculty/<teacher_id>/video/<media_id>/<file>
--         The row keeps storage_path so a delete removes exactly its object.
-- =============================================================================

-- ------------------------------------------------------------------ teachers
CREATE TABLE IF NOT EXISTS public.faculty_members (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  title         TEXT        NOT NULL DEFAULT '' CHECK (char_length(title) <= 160),
  bio           TEXT        NOT NULL DEFAULT '' CHECK (char_length(bio) <= 3000),
  photo_url     TEXT,
  photo_path    TEXT,
  sort_order    INTEGER     NOT NULL DEFAULT 0,
  is_published  BOOLEAN     NOT NULL DEFAULT true,
  audio_count   INTEGER     NOT NULL DEFAULT 0,
  video_count   INTEGER     NOT NULL DEFAULT 0,
  created_by    UUID        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faculty_members_listing
  ON public.faculty_members (is_published, sort_order, created_at);

-- ------------------------------------------------------------------ media
CREATE TABLE IF NOT EXISTS public.faculty_media (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id        UUID        NOT NULL REFERENCES public.faculty_members(id) ON DELETE CASCADE,
  kind              TEXT        NOT NULL CHECK (kind IN ('audio', 'video')),
  title             TEXT        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 2 AND 200),
  description       TEXT        NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  collection        TEXT        NOT NULL DEFAULT '' CHECK (char_length(collection) <= 120),
  source            TEXT        NOT NULL CHECK (source IN ('upload', 'link')),
  media_url         TEXT        NOT NULL CHECK (media_url ~* '^https?://|^/api/files/'),
  storage_path      TEXT,
  mime              TEXT,
  size_bytes        BIGINT      CHECK (size_bytes IS NULL OR size_bytes >= 0),
  duration_seconds  INTEGER     CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  sort_order        INTEGER     NOT NULL DEFAULT 0,
  is_published      BOOLEAN     NOT NULL DEFAULT true,
  created_by        UUID        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- an uploaded file must say where it lives so it can be cleaned up
  CONSTRAINT faculty_media_upload_has_path CHECK (source <> 'upload' OR storage_path IS NOT NULL),
  -- audio is always an uploaded file; video may be an uploaded file or a link (e.g. YouTube)
  CONSTRAINT faculty_media_audio_is_upload CHECK (kind <> 'audio' OR source = 'upload')
);

-- one teacher's library, one kind, in display order: the only list query
CREATE INDEX IF NOT EXISTS idx_faculty_media_library
  ON public.faculty_media (teacher_id, kind, is_published, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_faculty_media_collection
  ON public.faculty_media (teacher_id, kind, collection);

-- ------------------------------------------------------------------ FAQ
CREATE TABLE IF NOT EXISTS public.faq_items (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  question      TEXT        NOT NULL CHECK (char_length(btrim(question)) BETWEEN 3 AND 300),
  answer        TEXT        NOT NULL CHECK (char_length(btrim(answer)) BETWEEN 1 AND 4000),
  sort_order    INTEGER     NOT NULL DEFAULT 0,
  is_published  BOOLEAN     NOT NULL DEFAULT true,
  created_by    UUID        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_faq_items_listing ON public.faq_items (is_published, sort_order);

-- ------------------------------------------------------------------ triggers
DROP TRIGGER IF EXISTS trg_faculty_members_updated_at ON public.faculty_members;
CREATE TRIGGER trg_faculty_members_updated_at
  BEFORE UPDATE ON public.faculty_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_faculty_media_updated_at ON public.faculty_media;
CREATE TRIGGER trg_faculty_media_updated_at
  BEFORE UPDATE ON public.faculty_media
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_faq_items_updated_at ON public.faq_items;
CREATE TRIGGER trg_faq_items_updated_at
  BEFORE UPDATE ON public.faq_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Published-item counts live on the teacher row so the public cards never
-- need to read (or be allowed to read) the media table.
CREATE OR REPLACE FUNCTION public.faculty_refresh_counts(target UUID)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.faculty_members m
     SET audio_count = (SELECT count(*) FROM public.faculty_media
                         WHERE teacher_id = target AND kind = 'audio' AND is_published),
         video_count = (SELECT count(*) FROM public.faculty_media
                         WHERE teacher_id = target AND kind = 'video' AND is_published)
   WHERE m.id = target;
$$;
REVOKE ALL ON FUNCTION public.faculty_refresh_counts(UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.faculty_media_counts_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM public.faculty_refresh_counts(OLD.teacher_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND (TG_OP = 'INSERT' OR NEW.teacher_id IS DISTINCT FROM OLD.teacher_id
      OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.is_published IS DISTINCT FROM OLD.is_published) THEN
    PERFORM public.faculty_refresh_counts(NEW.teacher_id);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_faculty_media_counts ON public.faculty_media;
CREATE TRIGGER trg_faculty_media_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.faculty_media
  FOR EACH ROW EXECUTE FUNCTION public.faculty_media_counts_trigger();

-- a media row may never move to another teacher (its files live under the owner)
CREATE OR REPLACE FUNCTION public.faculty_media_keep_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.teacher_id IS DISTINCT FROM OLD.teacher_id THEN
    RAISE EXCEPTION 'faculty_media.teacher_id cannot change' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_faculty_media_keep_owner ON public.faculty_media;
CREATE TRIGGER trg_faculty_media_keep_owner
  BEFORE UPDATE ON public.faculty_media
  FOR EACH ROW EXECUTE FUNCTION public.faculty_media_keep_owner();

-- ------------------------------------------------------------------ ordering
-- Rewrites sort_order from an ordered id list in one statement. SECURITY
-- INVOKER: RLS still decides whether the caller may update these rows.
CREATE OR REPLACE FUNCTION public.reorder_faq_items(ids UUID[])
RETURNS VOID
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.faq_items f SET sort_order = o.pos
    FROM unnest(ids) WITH ORDINALITY AS o(id, pos)
   WHERE f.id = o.id;
$$;

CREATE OR REPLACE FUNCTION public.reorder_faculty_members(ids UUID[])
RETURNS VOID
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.faculty_members f SET sort_order = o.pos
    FROM unnest(ids) WITH ORDINALITY AS o(id, pos)
   WHERE f.id = o.id;
$$;

CREATE OR REPLACE FUNCTION public.reorder_faculty_media(teacher UUID, ids UUID[])
RETURNS VOID
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.faculty_media f SET sort_order = o.pos
    FROM unnest(ids) WITH ORDINALITY AS o(id, pos)
   WHERE f.id = o.id AND f.teacher_id = teacher;
$$;

-- Distinct collection names of one teacher's library (for the filter chips),
-- answered from idx_faculty_media_collection instead of shipping every row.
-- SECURITY INVOKER, so callers only see collections of rows RLS lets them read.
CREATE OR REPLACE FUNCTION public.faculty_media_collections(teacher UUID, media_kind TEXT)
RETURNS SETOF TEXT
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT collection FROM public.faculty_media
   WHERE teacher_id = teacher AND kind = media_kind AND collection <> ''
   ORDER BY collection;
$$;

-- ------------------------------------------------------------------ RLS
ALTER TABLE public.faculty_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty_media   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faq_items       ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS faculty_members_select ON public.faculty_members;
CREATE POLICY faculty_members_select ON public.faculty_members
  FOR SELECT TO anon, authenticated
  USING (is_published OR public.is_admin_or_above());

DROP POLICY IF EXISTS faculty_members_write ON public.faculty_members;
CREATE POLICY faculty_members_write ON public.faculty_members
  FOR ALL TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS faculty_media_select ON public.faculty_media;
CREATE POLICY faculty_media_select ON public.faculty_media
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_above()
    OR (is_published AND EXISTS (
      SELECT 1 FROM public.faculty_members m WHERE m.id = teacher_id AND m.is_published
    ))
  );

DROP POLICY IF EXISTS faculty_media_write ON public.faculty_media;
CREATE POLICY faculty_media_write ON public.faculty_media
  FOR ALL TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

DROP POLICY IF EXISTS faq_items_select ON public.faq_items;
CREATE POLICY faq_items_select ON public.faq_items
  FOR SELECT TO anon, authenticated
  USING (is_published OR public.is_admin_or_above());

DROP POLICY IF EXISTS faq_items_write ON public.faq_items;
CREATE POLICY faq_items_write ON public.faq_items
  FOR ALL TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

GRANT SELECT ON public.faculty_members, public.faq_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.faculty_members, public.faculty_media, public.faq_items TO authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_faq_items(UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_faculty_members(UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_faculty_media(UUID, UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.faculty_media_collections(UUID, TEXT) TO authenticated;

-- ------------------------------------------------------------------ seed
-- The questions that used to be hard-coded on the student home (once only).
INSERT INTO public.faq_items (question, answer, sort_order)
SELECT q, a, pos FROM (VALUES
  (1, 'هل برنامج مجمع الأمين التعليمي مجاني بالكامل؟',
      'نعم، البرنامج الأساسي في مجمع الأمين التعليمي مجاني بالكامل، دون أي رسوم أو تكاليف، ويشمل المحاضرات والمقررات والاختبارات.'),
  (2, 'ما هي مدة البرنامج؟',
      'تم تصميم البرنامج لاستكماله على مدى عامين. يتألف كل عام من مستويين، حيث يستمر كل مستوى لمدة 12 أسبوعًا.'),
  (3, 'هل يمكنني التسجيل في البرنامج إذا لم أتحدث اللغة العربية؟',
      'نعم، يوفر مجمع الأمين التعليمي مسارات ومواد مساعدة تناسب مختلف المستويات. يمكنك اختيار المسار المناسب لك خلال عملية التسجيل.'),
  (4, 'هل يمكنني التسجيل في البرنامج في أي وقت أم يجب أن أنتظر بداية دورة تسجيل جديدة؟',
      'يمكن التسجيل في البرنامج خلال فترات التسجيل المعلنة في البوابة، كما يتم فتح باب التسجيل لفترة محددة قبل بداية كل مستوى دراسي.'),
  (5, 'متى تبدأ الدورة الجديدة من البرنامج؟',
      'تبدأ دورة جديدة من البرنامج كل 6 أشهر تقريباً، ويمكنك التسجيل الآن لحجز مقعدك في الدورة القادمة.'),
  (6, 'هل هناك شهادة تُمنح للمشارك عند إكمال البرنامج بنجاح؟',
      'نعم، عند اجتياز جميع المستويات الدراسية الأربعة بنجاح، ستتلقى شهادة إتمام وتخرج معتمدة من مجمع الأمين التعليمي.')
) AS seed(pos, q, a)
WHERE NOT EXISTS (SELECT 1 FROM public.faq_items);
