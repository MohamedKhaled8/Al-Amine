-- ============================================================================
-- Al-Amin System (نظام مجمع الأمين الإداري والتعليمي)
-- Migration: 0001_initial_schema.sql
-- Description: Core normalized PostgreSQL/Supabase schema, indexes, triggers,
--              Row Level Security (RLS) policies, and Realtime publications.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extensions
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 2. Domain Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.user_role AS ENUM (
  'super_admin',
  'admin',
  'supervisor',
  'teacher',
  'student'
);

CREATE TYPE public.user_status AS ENUM (
  'active',
  'inactive',
  'suspended',
  'pending'
);

CREATE TYPE public.group_member_role AS ENUM (
  'teacher',
  'student'
);

CREATE TYPE public.attendance_status AS ENUM (
  'present',
  'absent',
  'late',
  'excused'
);

CREATE TYPE public.evaluation_period AS ENUM (
  'weekly',
  'monthly'
);

CREATE TYPE public.evaluation_target AS ENUM (
  'student',
  'teacher'
);

CREATE TYPE public.media_asset_type AS ENUM (
  'image',
  'audio',
  'video'
);

-- ----------------------------------------------------------------------------
-- 3. Trigger Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is immutable and cannot be updated or deleted';
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Core Tables
-- ----------------------------------------------------------------------------

-- 4.1 Profiles (linked to auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) > 0),
  email TEXT UNIQUE,
  role public.user_role NOT NULL DEFAULT 'student',
  status public.user_status NOT NULL DEFAULT 'active',
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.2 Academic Groups (Classes / Circles)
CREATE TABLE public.academic_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  code TEXT UNIQUE,
  description TEXT,
  academic_year TEXT NOT NULL CHECK (char_length(trim(academic_year)) > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.3 Group Members (Many-to-Many: teachers & students <-> academic_groups)
CREATE TABLE public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.academic_groups(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role public.group_member_role NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_group_members_group_profile UNIQUE (group_id, profile_id)
);

-- 4.4 Attendance Sessions
CREATE TABLE public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.academic_groups(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  title TEXT,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_attendance_session_window CHECK (
    ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at
  )
);

-- 4.5 Attendance Records
CREATE TABLE public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.attendance_status NOT NULL DEFAULT 'present',
  check_in_at TIMESTAMPTZ,
  check_out_at TIMESTAMPTZ,
  notes TEXT,
  recorded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_attendance_records_session_student UNIQUE (session_id, student_id),
  CONSTRAINT chk_attendance_record_times CHECK (
    check_out_at IS NULL OR check_in_at IS NULL OR check_out_at >= check_in_at
  )
);

-- 4.6 Evaluation Templates
CREATE TABLE public.evaluation_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  period_type public.evaluation_period NOT NULL,
  target_role public.evaluation_target NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.7 Evaluation Criteria (Sub-table)
CREATE TABLE public.evaluation_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.evaluation_templates(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  max_score NUMERIC(6,2) NOT NULL CHECK (max_score > 0),
  weight NUMERIC(5,2) NOT NULL DEFAULT 1.00 CHECK (weight > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.8 Evaluations
CREATE TABLE public.evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES public.evaluation_templates(id) ON DELETE RESTRICT,
  group_id UUID REFERENCES public.academic_groups(id) ON DELETE SET NULL,
  subject_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  evaluator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  period_type public.evaluation_period NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_score NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  max_possible_score NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (max_possible_score >= 0),
  summary_notes TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_evaluation_period_dates CHECK (period_end >= period_start)
);

-- 4.9 Evaluation Scores (Sub-table)
CREATE TABLE public.evaluation_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  evaluation_id UUID NOT NULL REFERENCES public.evaluations(id) ON DELETE CASCADE,
  criterion_id UUID NOT NULL REFERENCES public.evaluation_criteria(id) ON DELETE RESTRICT,
  score NUMERIC(6,2) NOT NULL CHECK (score >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_evaluation_scores_eval_criterion UNIQUE (evaluation_id, criterion_id)
);

-- 4.10 Media Assets (Provider-agnostic registry)
CREATE TABLE public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_type public.media_asset_type NOT NULL,
  provider TEXT NOT NULL CHECK (char_length(trim(provider)) > 0),
  public_id TEXT NOT NULL CHECK (char_length(trim(public_id)) > 0),
  url TEXT NOT NULL CHECK (char_length(trim(url)) > 0),
  title TEXT,
  mime_type TEXT,
  size_bytes BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_media_assets_provider_public_id UNIQUE (provider, public_id)
);

-- 4.11 Lesson Attachments (Sub-table linking groups/sessions to media_assets)
CREATE TABLE public.lesson_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.academic_groups(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.attendance_sessions(id) ON DELETE SET NULL,
  media_asset_id UUID NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4.12 Audit Logs (Immutable security log)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (char_length(trim(action)) > 0),
  entity_type TEXT NOT NULL CHECK (char_length(trim(entity_type)) > 0),
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_profiles_role_status ON public.profiles(role, status);

CREATE INDEX idx_academic_groups_active ON public.academic_groups(is_active, academic_year);
CREATE INDEX idx_group_members_group_id ON public.group_members(group_id);
CREATE INDEX idx_group_members_profile_id ON public.group_members(profile_id);

CREATE INDEX idx_attendance_sessions_group_date ON public.attendance_sessions(group_id, session_date DESC);
CREATE INDEX idx_attendance_records_session_id ON public.attendance_records(session_id);
CREATE INDEX idx_attendance_records_student_id ON public.attendance_records(student_id);
CREATE INDEX idx_attendance_records_recorded_by ON public.attendance_records(recorded_by);

CREATE INDEX idx_evaluation_templates_active ON public.evaluation_templates(is_active, period_type, target_role);
CREATE INDEX idx_evaluation_criteria_template_id ON public.evaluation_criteria(template_id, sort_order);
CREATE INDEX idx_evaluations_subject_id ON public.evaluations(subject_id, period_start DESC);
CREATE INDEX idx_evaluations_evaluator_id ON public.evaluations(evaluator_id);
CREATE INDEX idx_evaluations_group_id ON public.evaluations(group_id);
CREATE INDEX idx_evaluation_scores_evaluation_id ON public.evaluation_scores(evaluation_id);

CREATE INDEX idx_media_assets_type_provider ON public.media_assets(asset_type, provider);
CREATE INDEX idx_media_assets_uploaded_by ON public.media_assets(uploaded_by);
CREATE INDEX idx_lesson_attachments_group_id ON public.lesson_attachments(group_id, sort_order);
CREATE INDEX idx_lesson_attachments_session_id ON public.lesson_attachments(session_id);
CREATE INDEX idx_lesson_attachments_media_asset_id ON public.lesson_attachments(media_asset_id);

CREATE INDEX idx_audit_logs_actor_id ON public.audit_logs(actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. Triggers
-- ----------------------------------------------------------------------------
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_academic_groups_updated_at
  BEFORE UPDATE ON public.academic_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_group_members_updated_at
  BEFORE UPDATE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_attendance_sessions_updated_at
  BEFORE UPDATE ON public.attendance_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_attendance_records_updated_at
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_evaluation_templates_updated_at
  BEFORE UPDATE ON public.evaluation_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_evaluation_criteria_updated_at
  BEFORE UPDATE ON public.evaluation_criteria
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_evaluations_updated_at
  BEFORE UPDATE ON public.evaluations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_evaluation_scores_updated_at
  BEFORE UPDATE ON public.evaluation_scores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_media_assets_updated_at
  BEFORE UPDATE ON public.media_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_lesson_attachments_updated_at
  BEFORE UPDATE ON public.lesson_attachments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- ----------------------------------------------------------------------------
-- 7. RLS Helper Functions (SECURITY DEFINER to avoid recursive RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('super_admin', 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_supervisor_or_above()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('super_admin', 'admin', 'supervisor');
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('super_admin', 'admin', 'supervisor', 'teacher');
$$;

CREATE OR REPLACE FUNCTION public.is_group_member(target_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = target_group_id
      AND gm.profile_id = auth.uid()
      AND gm.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_teacher(target_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members gm
    WHERE gm.group_id = target_group_id
      AND gm.profile_id = auth.uid()
      AND gm.member_role = 'teacher'
      AND gm.is_active = true
  );
$$;

-- ----------------------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evaluation_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 8.1 profiles
CREATE POLICY "profiles_select_self_or_staff"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_staff());

CREATE POLICY "profiles_insert_admin_only"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_above());

CREATE POLICY "profiles_update_self_limited_or_admin"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid() OR public.is_admin_or_above())
  WITH CHECK (
    public.is_admin_or_above()
    OR (
      id = auth.uid()
      AND role = public.current_user_role()
    )
  );

CREATE POLICY "profiles_delete_super_admin_only"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (public.current_user_role() = 'super_admin');

-- 8.2 academic_groups
CREATE POLICY "academic_groups_select_member_or_supervisor"
  ON public.academic_groups FOR SELECT
  TO authenticated
  USING (public.is_supervisor_or_above() OR public.is_group_member(id));

CREATE POLICY "academic_groups_write_admin"
  ON public.academic_groups FOR ALL
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 8.3 group_members
CREATE POLICY "group_members_select_own_or_group_or_supervisor"
  ON public.group_members FOR SELECT
  TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.is_supervisor_or_above()
    OR public.is_group_teacher(group_id)
  );

CREATE POLICY "group_members_write_admin"
  ON public.group_members FOR ALL
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

-- 8.4 attendance_sessions
CREATE POLICY "attendance_sessions_select_member_or_supervisor"
  ON public.attendance_sessions FOR SELECT
  TO authenticated
  USING (public.is_supervisor_or_above() OR public.is_group_member(group_id));

CREATE POLICY "attendance_sessions_insert_teacher_or_supervisor"
  ON public.attendance_sessions FOR INSERT
  TO authenticated
  WITH CHECK (public.is_supervisor_or_above() OR public.is_group_teacher(group_id));

CREATE POLICY "attendance_sessions_update_teacher_or_supervisor"
  ON public.attendance_sessions FOR UPDATE
  TO authenticated
  USING (public.is_supervisor_or_above() OR public.is_group_teacher(group_id))
  WITH CHECK (public.is_supervisor_or_above() OR public.is_group_teacher(group_id));

CREATE POLICY "attendance_sessions_delete_admin"
  ON public.attendance_sessions FOR DELETE
  TO authenticated
  USING (public.is_admin_or_above());

-- 8.5 attendance_records
CREATE POLICY "attendance_records_select_own_or_group_teacher_or_supervisor"
  ON public.attendance_records FOR SELECT
  TO authenticated
  USING (
    student_id = auth.uid()
    OR public.is_supervisor_or_above()
    OR EXISTS (
      SELECT 1
      FROM public.attendance_sessions s
      WHERE s.id = session_id AND public.is_group_teacher(s.group_id)
    )
  );

CREATE POLICY "attendance_records_insert_teacher_or_supervisor"
  ON public.attendance_records FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_supervisor_or_above()
    OR EXISTS (
      SELECT 1
      FROM public.attendance_sessions s
      WHERE s.id = session_id AND public.is_group_teacher(s.group_id)
    )
  );

CREATE POLICY "attendance_records_update_teacher_or_supervisor"
  ON public.attendance_records FOR UPDATE
  TO authenticated
  USING (
    public.is_supervisor_or_above()
    OR EXISTS (
      SELECT 1
      FROM public.attendance_sessions s
      WHERE s.id = session_id AND public.is_group_teacher(s.group_id)
    )
  )
  WITH CHECK (
    public.is_supervisor_or_above()
    OR EXISTS (
      SELECT 1
      FROM public.attendance_sessions s
      WHERE s.id = session_id AND public.is_group_teacher(s.group_id)
    )
  );

CREATE POLICY "attendance_records_delete_admin"
  ON public.attendance_records FOR DELETE
  TO authenticated
  USING (public.is_admin_or_above());

-- 8.6 evaluation_templates & evaluation_criteria
CREATE POLICY "evaluation_templates_select_authenticated"
  ON public.evaluation_templates FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "evaluation_templates_write_supervisor_or_admin"
  ON public.evaluation_templates FOR ALL
  TO authenticated
  USING (public.is_supervisor_or_above())
  WITH CHECK (public.is_supervisor_or_above());

CREATE POLICY "evaluation_criteria_select_authenticated"
  ON public.evaluation_criteria FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "evaluation_criteria_write_supervisor_or_admin"
  ON public.evaluation_criteria FOR ALL
  TO authenticated
  USING (public.is_supervisor_or_above())
  WITH CHECK (public.is_supervisor_or_above());

-- 8.7 evaluations
CREATE POLICY "evaluations_select_subject_published_or_evaluator_or_supervisor"
  ON public.evaluations FOR SELECT
  TO authenticated
  USING (
    public.is_supervisor_or_above()
    OR evaluator_id = auth.uid()
    OR (subject_id = auth.uid() AND is_published = true)
  );

CREATE POLICY "evaluations_insert_staff"
  ON public.evaluations FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff() AND evaluator_id = auth.uid());

CREATE POLICY "evaluations_update_evaluator_or_supervisor"
  ON public.evaluations FOR UPDATE
  TO authenticated
  USING (public.is_supervisor_or_above() OR evaluator_id = auth.uid())
  WITH CHECK (public.is_supervisor_or_above() OR evaluator_id = auth.uid());

CREATE POLICY "evaluations_delete_admin"
  ON public.evaluations FOR DELETE
  TO authenticated
  USING (public.is_admin_or_above());

-- 8.8 evaluation_scores
CREATE POLICY "evaluation_scores_select_via_evaluation"
  ON public.evaluation_scores FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.evaluations e
      WHERE e.id = evaluation_id
        AND (
          public.is_supervisor_or_above()
          OR e.evaluator_id = auth.uid()
          OR (e.subject_id = auth.uid() AND e.is_published = true)
        )
    )
  );

CREATE POLICY "evaluation_scores_write_evaluator_or_supervisor"
  ON public.evaluation_scores FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.evaluations e
      WHERE e.id = evaluation_id
        AND (public.is_supervisor_or_above() OR e.evaluator_id = auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.evaluations e
      WHERE e.id = evaluation_id
        AND (public.is_supervisor_or_above() OR e.evaluator_id = auth.uid())
    )
  );

-- 8.9 media_assets
CREATE POLICY "media_assets_select_authenticated"
  ON public.media_assets FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "media_assets_insert_staff"
  ON public.media_assets FOR INSERT
  TO authenticated
  WITH CHECK (public.is_staff());

CREATE POLICY "media_assets_update_owner_or_admin"
  ON public.media_assets FOR UPDATE
  TO authenticated
  USING (uploaded_by = auth.uid() OR public.is_admin_or_above())
  WITH CHECK (uploaded_by = auth.uid() OR public.is_admin_or_above());

CREATE POLICY "media_assets_delete_owner_or_admin"
  ON public.media_assets FOR DELETE
  TO authenticated
  USING (uploaded_by = auth.uid() OR public.is_admin_or_above());

-- 8.10 lesson_attachments
CREATE POLICY "lesson_attachments_select_member_or_supervisor"
  ON public.lesson_attachments FOR SELECT
  TO authenticated
  USING (public.is_supervisor_or_above() OR public.is_group_member(group_id));

CREATE POLICY "lesson_attachments_write_teacher_or_supervisor"
  ON public.lesson_attachments FOR ALL
  TO authenticated
  USING (public.is_supervisor_or_above() OR public.is_group_teacher(group_id))
  WITH CHECK (public.is_supervisor_or_above() OR public.is_group_teacher(group_id));

-- 8.11 audit_logs (Read: admin+, Insert: authenticated via app/service, Update/Delete: blocked)
CREATE POLICY "audit_logs_select_admin_only"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin_or_above());

CREATE POLICY "audit_logs_insert_authenticated"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (actor_id = auth.uid() OR public.is_admin_or_above());

-- ----------------------------------------------------------------------------
-- 9. Supabase Realtime Publications
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_records;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.evaluations;
  END IF;
END
$$;
