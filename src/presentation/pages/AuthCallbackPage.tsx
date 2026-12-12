import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import { authProvider, authService, homePathForRole } from '@infrastructure/auth/provider';
import { AuthLayout } from '@presentation/components/AuthLayout';
import { Btn } from '@presentation/components/UI';

/**
 * Landing page for email links (Supabase confirmation / recovery redirects).
 * Supabase places the tokens in the URL hash; the SDK consumes them during
 * `getSession()`. The local provider completes verification via /verify-email.
 */
export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const profile = useAuthStore((s) => s.profile);
  const [state, setState] = useState<{ kind: 'loading' } | { kind: 'error'; message: string }>({
    kind: 'loading',
  });

  const errorDescription =
    params.get('error_description') ??
    params.get('error') ??
    (typeof window !== 'undefined' && window.location.hash.includes('error_description')
      ? new URLSearchParams(window.location.hash.slice(1)).get('error_description')
      : null);

  useEffect(() => {
    let alive = true;

    if (errorDescription) {
      setState({ kind: 'error', message: errorDescription });
      return;
    }

    const next = params.get('next');

    void authService.getSession().then((result) => {
      if (!alive) return;
      if (result.ok && result.value?.profile) {
        const target = next && next.startsWith('/') ? next : homePathForRole(result.value.profile.role);
        navigate(target, { replace: true });
        return;
      }
      if (authProvider.id === 'supabase') {
        setState({
          kind: 'error',
          message: 'تعذر إكمال عملية التأكيد. قد يكون الرابط منتهي الصلاحية.',
        });
      } else {
        navigate('/login', { replace: true });
      }
    });

    return () => {
      alive = false;
    };
  }, [errorDescription, navigate, params]);

  if (state.kind === 'loading') {
    return (
      <AuthLayout
        eyebrow="تأكيد الحساب"
        title="جارٍ إكمال العملية"
        subtitle="يرجى الانتظار لحين التحقق من بيانات الدخول."
      >
        <div className="flex flex-col items-center gap-3 py-4" role="status" aria-live="polite">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#C6A35D]/35 border-t-[#0B4F3A]" />
          <p className="text-[12.5px] text-[#6E6453]">جارٍ التحقق…</p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="تأكيد الحساب"
      title="تعذر إكمال العملية"
      subtitle="لم نتمكن من التحقق من رابط البريد الإلكتروني."
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#A8442F]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{state.message}</p>
        </div>
        <Btn as={Link} to={profile ? '/' : '/login'} className="w-full">
          <CheckCircle2 className="h-4 w-4" />
          <span>{profile ? 'العودة إلى لوحة التحكم' : 'العودة إلى تسجيل الدخول'}</span>
        </Btn>
      </div>
    </AuthLayout>
  );
}
