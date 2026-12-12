import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, KeyRound } from 'lucide-react';
import { authService } from '@infrastructure/auth/provider';
import { AuthLayout } from '@presentation/components/AuthLayout';
import { Btn, Field, Input } from '@presentation/components/UI';

const PASSWORD_MIN_LENGTH = 10;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < PASSWORD_MIN_LENGTH) {
      setErrorMsg(`كلمة المرور يجب أن لا تقل عن ${PASSWORD_MIN_LENGTH} أحرف`);
      return;
    }
    if (!/[A-Za-z\u0600-\u06FF]/.test(password) || !/[0-9]/.test(password)) {
      setErrorMsg('كلمة المرور يجب أن تحتوي على حرف ورقم على الأقل');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين');
      return;
    }

    setSubmitting(true);
    const result = await authService.resetPassword({ token, password });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMsg(result.error.message);
      return;
    }
    setDone(true);
  };

  if (!token) {
    return (
      <AuthLayout
        eyebrow="استعادة الحساب"
        title="رابط غير صالح"
        subtitle="رابط إعادة التعيين ناقص أو منتهي الصلاحية."
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#A8442F]">
            لا يمكن إعادة تعيين كلمة المرور بدون رابط صالح. اطلب رابطًا جديدًا من صفحة استعادة
            الحساب.
          </div>
          <Btn as={Link} to="/forgot-password" className="w-full">
            <KeyRound className="h-4 w-4" />
            <span>طلب رابط جديد</span>
          </Btn>
        </div>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout
        eyebrow="استعادة الحساب"
        title="تم تحديث كلمة المرور"
        subtitle="يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3.5 py-3 text-[12.5px] leading-relaxed text-[#14654E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p>تم إنهاء جميع الجلسات السابقة لأسباب أمنية. يرجى تسجيل الدخول من جديد.</p>
          </div>
          <Btn as={Link} to="/login" className="w-full">تسجيل الدخول</Btn>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="استعادة الحساب"
      title="تعيين كلمة مرور جديدة"
      subtitle="اختر كلمة مرور قوية لم يسبق استخدامها في هذا الحساب."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-2.5 text-xs font-medium text-[#A8442F]">
            {errorMsg}
          </div>
        )}

        <Field label="كلمة المرور الجديدة" hint={`${PASSWORD_MIN_LENGTH} أحرف على الأقل، حرف ورقم`}>
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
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

        <Field label="تأكيد كلمة المرور">
          <Input
            type={showPassword ? 'text' : 'password'}
            dir="ltr"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            autoComplete="new-password"
          />
        </Field>

        <Btn type="submit" disabled={submitting} className="w-full mt-2">
          <KeyRound className="h-4 w-4" />
          <span>{submitting ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}</span>
        </Btn>

        <p className="pt-2 text-center text-xs text-[#6E6453]">
          <Link to="/login" className="font-semibold text-[#0B4F3A] hover:underline">
            العودة إلى تسجيل الدخول
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
