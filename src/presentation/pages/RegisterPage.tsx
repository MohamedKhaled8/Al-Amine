import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CheckCircle2, Eye, EyeOff, GraduationCap, HeartHandshake, MailCheck, UserPlus } from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import { normalizePhone } from '@application/utils/phone';
import { Email } from '@domain/value-objects/Email';
import { authService, homePathForRole } from '@infrastructure/auth/provider';
import { AuthLayout } from '@presentation/components/AuthLayout';
import { Btn, Field, Input } from '@presentation/components/UI';

const PASSWORD_MIN_LENGTH = 10;

type AccountType = 'student' | 'guardian';

const ACCOUNT_TYPES: ReadonlyArray<{
  value: AccountType;
  title: string;
  hint: string;
  icon: typeof GraduationCap;
}> = [
  { value: 'student', title: 'طالب', hint: 'أتابع حلقاتي وحضوري ودروسي', icon: GraduationCap },
  { value: 'guardian', title: 'ولي أمر', hint: 'أتابع حضور أبنائي ومستواهم', icon: HeartHandshake },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('student');
  const isGuardian = accountType === 'guardian';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pending, setPending] = useState<{ email: string; devUrl: string | null } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (fullName.trim().length < 3) {
      setErrorMsg('يرجى إدخال الاسم الكامل (3 أحرف على الأقل)');
      return;
    }

    const emailCheck = Email.create(email);
    if (!emailCheck.ok) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }

    const ownPhone = normalizePhone(phone, 'رقم الجوال');
    if ('error' in ownPhone) {
      setErrorMsg(ownPhone.error);
      return;
    }

    // a guardian's own number is the guardian contact
    const parentPhone = isGuardian ? ownPhone : normalizePhone(guardianPhone, 'رقم ولي الأمر');
    if ('error' in parentPhone) {
      setErrorMsg(parentPhone.error);
      return;
    }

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
    const normalizedEmail = emailCheck.value.toString();
    const result = await authService.signUp({
      fullName: fullName.trim(),
      email: normalizedEmail,
      password,
      phone: ownPhone.value,
      guardianPhone: parentPhone.value,
      accountType,
    });
    setSubmitting(false);

    if (!result.ok) {
      setErrorMsg(result.error.message);
      return;
    }

    if (result.value.session && result.value.session.profile) {
      setSession(result.value.session.userId, result.value.session.profile);
      navigate(homePathForRole(result.value.session.profile.role), { replace: true });
      return;
    }

    setPending({
      email: normalizedEmail,
      devUrl: result.value.devVerificationUrl ?? null,
    });
  };

  if (pending) {
    return (
      <AuthLayout
        eyebrow="تأكيد الحساب"
        title="تم إنشاء الحساب بنجاح"
        subtitle="أرسلنا رابط تأكيد إلى بريدك الإلكتروني. يرجى تأكيد البريد قبل تسجيل الدخول."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3.5 py-3 text-[12.5px] text-[#14654E]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              الحساب مخصص لـ <span className="font-semibold">{pending.email}</span>. تحقق من صندوق
              الوارد (ومجلد الرسائل غير المرغوب فيها).
            </p>
          </div>

          {pending.devUrl && (
            <div className="rounded-xl border border-[#C6A35D]/40 bg-[#F8F3E6] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#6E6453]">
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#8A6C2C]">
                <MailCheck className="h-3.5 w-3.5" />
                بيئة تطوير: لم يتم إعداد بريد فعلي
              </p>
              <a
                href={pending.devUrl}
                className="break-all font-medium text-[#0B4F3A] underline"
              >
                فتح رابط التأكيد
              </a>
            </div>
          )}

          <Btn as={Link} to="/login" className="w-full">
            <UserPlus className="h-4 w-4" />
            <span>الانتقال لتسجيل الدخول</span>
          </Btn>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="حساب جديد"
      title="إنشاء حساب في المجمع"
      subtitle="سجّل بياناتك للانضمام إلى منظومة مجمع الأمين الإدارية والتعليمية."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errorMsg && (
          <div className="rounded-xl border border-[#A8442F]/30 bg-[#A8442F]/10 px-3.5 py-2.5 text-xs font-medium text-[#A8442F]">
            {errorMsg}
          </div>
        )}

        <fieldset className="acct-picker">
          <legend className="mb-2 text-[13px] font-semibold text-[#0B4F3A]">نوع الحساب</legend>
          <div role="radiogroup" aria-label="نوع الحساب" className="grid grid-cols-2 gap-3">
            {ACCOUNT_TYPES.map((type) => {
              const Icon = type.icon;
              const selected = accountType === type.value;
              return (
                <button
                  key={type.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setAccountType(type.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                      e.preventDefault();
                      setAccountType(type.value === 'student' ? 'guardian' : 'student');
                      const sibling = (e.currentTarget.parentElement?.querySelectorAll('button') ?? [])[
                        type.value === 'student' ? 1 : 0
                      ] as HTMLButtonElement | undefined;
                      sibling?.focus();
                    }
                  }}
                  tabIndex={selected ? 0 : -1}
                  className={`acct-card ${selected ? 'is-selected' : ''}`}
                >
                  <span className="acct-check" aria-hidden="true">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                  <span className="acct-icon" aria-hidden="true">
                    <Icon className="h-7 w-7" strokeWidth={1.7} />
                  </span>
                  <span className="font-display text-[16px] font-bold">{type.title}</span>
                  <span className="text-[11.5px] leading-snug text-[#6E6453]">{type.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <Field label={isGuardian ? 'اسم ولي الأمر' : 'الاسم الكامل'}>
          <Input
            type="text"
            placeholder={isGuardian ? 'مثال: خالد بن عبد الرحمن' : 'مثال: عبد الرحمن بن خالد'}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            autoComplete="name"
          />
        </Field>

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

        <div className={`grid grid-cols-1 gap-x-3 transition-[row-gap] duration-300 ${isGuardian ? 'gap-y-0' : 'gap-y-3 sm:grid-cols-2'}`}>
          <Field label={isGuardian ? 'رقم جوال ولي الأمر' : 'رقم الجوال'}>
            <Input
              type="tel"
              inputMode="tel"
              dir="ltr"
              placeholder="01xxxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              autoComplete="tel"
            />
          </Field>

          <div className={`acct-reveal ${isGuardian ? '' : 'is-open'}`} aria-hidden={isGuardian}>
            <div className="min-h-0 overflow-hidden">
          <Field label="رقم ولي الأمر" hint="للتواصل بشأن الحضور والمتابعة">
            <Input
              tabIndex={isGuardian ? -1 : 0}
              type="tel"
              inputMode="tel"
              dir="ltr"
              placeholder="01xxxxxxxxx"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              required={!isGuardian}
              autoComplete="off"
            />
          </Field>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="كلمة المرور" hint={`${PASSWORD_MIN_LENGTH} أحرف على الأقل، حرف ورقم`}>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                className="pl-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute inset-y-0 left-0 flex items-center px-2.5 text-[#6E6453] hover:text-[#0B4F3A]"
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
        </div>

        <p className="rounded-xl border border-[#C6A35D]/35 bg-[#F8F3E6]/70 px-3 py-2 text-[10.5px] leading-relaxed text-[#6E6453]">
          تُنشأ جميع الحسابات الجديدة بصفة «مستخدم» افتراضيًا. تُمنح الصلاحيات الإدارية من قِبل
          إدارة المجمع فقط.
        </p>

        <Btn type="submit" variant="gold" disabled={submitting} className="w-full mt-2">
          <UserPlus className="h-4 w-4" />
          <span>
            {submitting ? 'جاري إنشاء الحساب...' : isGuardian ? 'إنشاء حساب ولي الأمر' : 'إنشاء حساب الطالب'}
          </span>
        </Btn>

        <p className="pt-2 text-center text-xs text-[#6E6453]">
          لديك حساب بالفعل؟{' '}
          <Link to="/login" className="font-semibold text-[#0B4F3A] hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
