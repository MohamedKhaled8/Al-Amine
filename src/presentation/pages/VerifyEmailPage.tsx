import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail, MailCheck, Send } from 'lucide-react';
import { authService } from '@infrastructure/auth/provider';
import { AuthLayout } from '@presentation/components/AuthLayout';
import { Btn, Field, Input } from '@presentation/components/UI';

type State =
  | { kind: 'idle' }
  | { kind: 'verifying' }
  | { kind: 'verified'; email: string }
  | { kind: 'error'; message: string };

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const emailParam = params.get('email') ?? '';

  const [state, setState] = useState<State>(
    token ? { kind: 'verifying' } : { kind: 'idle' },
  );
  const [email, setEmail] = useState(emailParam);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState<{ devUrl: string | null } | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    let alive = true;

    void authService.verifyEmail(token).then((result) => {
      if (!alive) return;
      if (result.ok) {
        setState({ kind: 'verified', email: result.value.email });
      } else {
        setState({ kind: 'error', message: result.error.message });
      }
    });

    return () => {
      alive = false;
    };
  }, [token]);

  const handleResend = async (e: FormEvent) => {
    e.preventDefault();
    setResendError(null);
    setResent(null);
    setResending(true);
    const result = await authService.resendVerificationEmail(email.trim() || undefined);
    setResending(false);
    if (!result.ok) {
      setResendError(result.error.message);
      return;
    }
    setResent({ devUrl: result.value.devVerificationUrl ?? null });
  };

  const resendBlock = (
    <form onSubmit={handleResend} className="space-y-3">
      {resendError && (
        <div className="rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-2.5 text-xs font-medium text-[#A8442F]">
          {resendError}
        </div>
      )}
      {resent && (
        <div className="rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#14654E]">
          <p className="font-medium">
            إن كان الحساب بحاجة إلى تأكيد فقد أُرسل رابط جديد إلى بريدك.
          </p>
          {resent.devUrl && (
            <a href={resent.devUrl} className="mt-1.5 block break-all font-semibold underline">
              بيئة تطوير: فتح رابط التأكيد
            </a>
          )}
        </div>
      )}
      <Field label="البريد الإلكتروني">
        <Input
          type="email"
          dir="ltr"
          placeholder="name@alamin.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </Field>
      <Btn type="submit" variant="ghost" disabled={resending} className="w-full">
        <Send className="h-4 w-4" />
        <span>{resending ? 'جاري الإرسال...' : 'إعادة إرسال رابط التأكيد'}</span>
      </Btn>
    </form>
  );

  if (state.kind === 'verifying') {
    return (
      <AuthLayout
        eyebrow="تأكيد الحساب"
        title="جارٍ تأكيد بريدك الإلكتروني"
        subtitle="يرجى الانتظار لحين التحقق من الرابط."
      >
        <div className="flex flex-col items-center gap-3 py-4" role="status" aria-live="polite">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#C6A35D]/35 border-t-[#0B4F3A]" />
          <p className="text-[12.5px] text-[#6E6453]">جارٍ التحقق من الرابط…</p>
        </div>
      </AuthLayout>
    );
  }

  if (state.kind === 'verified') {
    return (
      <AuthLayout
        eyebrow="تأكيد الحساب"
        title="تم تأكيد الحساب"
        subtitle="يمكنك الآن تسجيل الدخول والاستفادة من خدمات المجمع."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#14654E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              تم تأكيد البريد
              {state.email ? (
                <>
                  {' '}
                  <span className="font-semibold" dir="ltr">
                    {state.email}
                  </span>{' '}
                </>
              ) : (
                ' '
              )}
              بنجاح.
            </p>
          </div>
          <Btn as={Link} to="/login" className="w-full">تسجيل الدخول</Btn>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="تأكيد الحساب"
      title={state.kind === 'error' ? 'تعذر تأكيد البريد' : 'تأكيد البريد الإلكتروني'}
      subtitle={
        state.kind === 'error'
          ? 'قد يكون الرابط منتهي الصلاحية أو مستخدمًا مسبقًا. اطلب رابطًا جديدًا.'
          : 'أدخل بريدك الإلكتروني لإرسال رابط التأكيد من جديد.'
      }
    >
      <div className="space-y-4">
        {state.kind === 'error' && (
          <div className="flex items-start gap-3 rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#A8442F]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{state.message}</p>
          </div>
        )}

        <div className="flex items-start gap-2.5 rounded-xl border border-[#C6A35D]/35 bg-[#F8F3E6]/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#6E6453]">
          <MailCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A6C2C]" />
          <p>
            يجب تأكيد البريد قبل تسجيل الدخول. إن لم تجد الرسالة، تحقق من مجلد الرسائل غير المرغوب
            فيها.
          </p>
        </div>

        {resendBlock}

        <p className="pt-1 text-center text-xs text-[#6E6453]">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-[#0B4F3A] hover:underline">
            <Mail className="h-3.5 w-3.5" />
            العودة إلى تسجيل الدخول
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
