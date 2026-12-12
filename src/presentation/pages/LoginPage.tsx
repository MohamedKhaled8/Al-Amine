import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, ShieldCheck } from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import { ErrorCode } from '@domain/common/AppError';
import { Email } from '@domain/value-objects/Email';
import { authProvider, authService, homePathForRole } from '@infrastructure/auth/provider';
import { ROLE_LABEL } from '@infrastructure/mock/mockRoles';
import { DEMO_ACCOUNTS } from '@infrastructure/mock/mockUsers';
import { AuthLayout } from '@presentation/components/AuthLayout';
import { Btn, Field, Input } from '@presentation/components/UI';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsVerification(false);

    const emailCheck = Email.create(email);
    if (!emailCheck.ok) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }

    if (!password) {
      setErrorMsg('يرجى إدخال كلمة المرور');
      return;
    }

    setSubmitting(true);
    const result = await authService.signIn({
      email: emailCheck.value.toString(),
      password,
    });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMsg(result.error.message);
      setNeedsVerification(result.error.code === ErrorCode.EMAIL_NOT_VERIFIED);
      return;
    }

    const session = result.value;
    if (!session.profile) {
      setErrorMsg('تعذر تحميل بيانات الحساب. يرجى المحاولة لاحقًا.');
      return;
    }

    setSession(session.userId, session.profile);
    navigate(from && from !== '/login' ? from : homePathForRole(session.profile.role), {
      replace: true,
    });
  };

  return (
    <AuthLayout
      eyebrow="بوابة الدخول"
      title="تسجيل الدخول"
      subtitle="أدخل بيانات حسابك للوصول إلى لوحة إدارة مجمع الأمين."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-2.5 text-xs font-medium text-[#A8442F]">
            <p>{errorMsg}</p>
            {needsVerification && (
              <Link
                to={`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`}
                className="mt-1.5 inline-block font-semibold underline"
              >
                إعادة إرسال رابط التأكيد
              </Link>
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

        <Field label="كلمة المرور">
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="pl-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              className="absolute inset-y-0 left-0 flex items-center px-3 text-[#6E6453] hover:text-[#0B4F3A]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-[11.5px] font-medium text-[#8A6C2C] hover:text-[#0B4F3A] hover:underline"
          >
            نسيت كلمة المرور؟
          </Link>
        </div>

        <Btn type="submit" disabled={submitting} className="w-full mt-1">
          <LogIn className="h-4 w-4" />
          <span>{submitting ? 'جاري التحقق...' : 'دخول إلى النظام'}</span>
        </Btn>

        <p className="pt-2 text-center text-xs text-[#6E6453]">
          ليس لديك حساب؟{' '}
          <Link to="/register" className="font-semibold text-[#0B4F3A] hover:underline">
            إنشاء حساب جديد
          </Link>
        </p>
      </form>

      {authProvider.isDemo && (
        <div className="mt-5 rounded-2xl border border-[#C6A35D]/45 bg-[#FFFDF7]/80 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0B4F3A]">
              <ShieldCheck className="h-3.5 w-3.5" />
              حسابات العرض التجريبي
            </p>
            <span className="rounded-full border border-[#C6A35D]/40 bg-[#C6A35D]/10 px-2 py-0.5 text-[10px] text-[#8A6C2C]">
              وضع العرض فقط
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#6E6453]">
            اضغط على أي دور لتعبئة بياناته تلقائيًا، ثم اضغط «دخول إلى النظام».
          </p>

          <ul className="mt-2.5 space-y-1.5">
            {DEMO_ACCOUNTS.map((account) => (
              <li key={account.email}>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setErrorMsg(null);
                  }}
                  className="group w-full rounded-xl border border-[#C6A35D]/35 bg-[#FFFDF7] px-2.5 py-2 text-right transition-colors hover:border-[#0B4F3A]/40 hover:bg-[#F8F3E6]"
                  title={account.note}
                >
                  <span className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11.5px] font-semibold text-[#0B4F3A]">
                      {ROLE_LABEL[account.role]}
                    </span>
                    <span dir="ltr" className="text-[10.5px] text-[#6E6453] tabular-nums">
                      {account.email} · {account.password}
                    </span>
                  </span>
                  {account.note && (
                    <span className="mt-0.5 block text-[10px] leading-relaxed text-[#9A8F7C]">
                      {account.note}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AuthLayout>
  );
}
