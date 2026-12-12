import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, KeyRound, Mail, Send } from 'lucide-react';
import { Email } from '@domain/value-objects/Email';
import { authService } from '@infrastructure/auth/provider';
import { AuthLayout } from '@presentation/components/AuthLayout';
import { Btn, Field, Input } from '@presentation/components/UI';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState<{ email: string; devUrl: string | null } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const emailCheck = Email.create(email);
    if (!emailCheck.ok) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }

    const normalized = emailCheck.value.toString();
    setSubmitting(true);
    const result = await authService.requestPasswordReset(normalized);
    setSubmitting(false);

    if (!result.ok) {
      setErrorMsg(result.error.message);
      return;
    }

    setSent({ email: normalized, devUrl: result.value.devResetUrl ?? null });
  };

  if (sent) {
    return (
      <AuthLayout
        eyebrow="استعادة الحساب"
        title="تحقق من بريدك الإلكتروني"
        subtitle="إن كان البريد مسجلًا لدى المجمع فسيصلك رابط لإعادة تعيين كلمة المرور."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3.5 py-3 text-[12.5px] text-[#14654E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              أرسلنا التعليمات إلى <span className="font-semibold">{sent.email}</span> إن كان الحساب
              موجودًا. الرابط صالح لمدة ساعة واحدة.
            </p>
          </div>

          {sent.devUrl && (
            <div className="rounded-xl border border-[#C6A35D]/40 bg-[#F8F3E6] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#6E6453]">
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#8A6C2C]">
                <Mail className="h-3.5 w-3.5" />
                بيئة تطوير: لم يتم إعداد بريد فعلي
              </p>
              <a href={sent.devUrl} className="break-all font-medium text-[#0B4F3A] underline">
                فتح رابط إعادة التعيين
              </a>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <Btn type="button" variant="ghost" onClick={() => setSent(null)}>
              <Send className="h-4 w-4" />
              <span>إرسال إلى بريد آخر</span>
            </Btn>
            <Link
              to="/login"
              className="text-center text-[12px] font-semibold text-[#0B4F3A] hover:underline"
            >
              العودة إلى تسجيل الدخول
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="استعادة الحساب"
      title="نسيت كلمة المرور"
      subtitle="أدخل بريدك الإلكتروني وسنرسل لك رابطًا آمنًا لإعادة تعيين كلمة المرور."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-2.5 text-xs font-medium text-[#A8442F]">
            {errorMsg}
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

        <Btn type="submit" disabled={submitting} className="w-full mt-2">
          <KeyRound className="h-4 w-4" />
          <span>{submitting ? 'جاري الإرسال...' : 'إرسال رابط الاستعادة'}</span>
        </Btn>

        <p className="pt-2 text-center text-xs text-[#6E6453]">
          تذكرت كلمة المرور؟{' '}
          <Link to="/login" className="font-semibold text-[#0B4F3A] hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
