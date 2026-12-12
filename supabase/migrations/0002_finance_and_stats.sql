-- ============================================================================
-- Al-Amin System (نظام مجمع الأمين الإداري والتعليمي)
-- Migration: 0002_finance_and_stats.sql
-- Description: Financial payments, monthly statistics, and RLS policies.
-- ============================================================================

CREATE TYPE public.payment_status AS ENUM (
  'paid',
  'pending',
  'overdue',
  'cancelled'
);

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'SAR',
  month TEXT NOT NULL CHECK (char_length(trim(month)) >= 7),
  status public.payment_status NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  payment_method TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.monthly_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  month TEXT NOT NULL UNIQUE CHECK (char_length(trim(month)) >= 7),
  revenue NUMERIC(12,2) NOT NULL DEFAULT 0,
  expenses NUMERIC(12,2) NOT NULL DEFAULT 0,
  attendance_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  active_students INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_student_month ON public.payments(student_id, month DESC);
CREATE INDEX idx_payments_status ON public.payments(status);
CREATE INDEX idx_monthly_stats_month ON public.monthly_stats(month DESC);

CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_monthly_stats_updated_at
  BEFORE UPDATE ON public.monthly_stats
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payments_select_own_or_admin"
  ON public.payments FOR SELECT
  TO authenticated
  USING (student_id = auth.uid() OR public.is_supervisor_or_above());

CREATE POLICY "payments_write_admin"
  ON public.payments FOR ALL
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());

CREATE POLICY "monthly_stats_select_staff"
  ON public.monthly_stats FOR SELECT
  TO authenticated
  USING (public.is_staff());

CREATE POLICY "monthly_stats_write_admin"
  ON public.monthly_stats FOR ALL
  TO authenticated
  USING (public.is_admin_or_above())
  WITH CHECK (public.is_admin_or_above());
