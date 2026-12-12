import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import { ErrorCode } from '@domain/common/AppError';
import { UserStatus } from '@domain/enums';
import { authService } from '@infrastructure/auth/provider';
import { ROLE_LABEL } from '@infrastructure/mock/mockRoles';
import { Avatar, Badge, Btn, Card, Field, Input, PageHeader, SectionTitle } from '@presentation/components/UI';

const STATUS_LABEL: Record<string, string> = {
  [UserStatus.ACTIVE]: 'نشط',
  [UserStatus.INACTIVE]: 'غير مفعّل',
  [UserStatus.PENDING]: 'قيد المراجعة',
  [UserStatus.SUSPENDED]: 'موقوف',
};

const STATUS_TONE: Record<string, 'green' | 'gold' | 'red' | 'muted'> = {
  [UserStatus.ACTIVE]: 'green',
  [UserStatus.INACTIVE]: 'muted',
  [UserStatus.PENDING]: 'gold',
  [UserStatus.SUSPENDED]: 'red',
};

const PASSWORD_MIN_LENGTH = 10;

export default function ProfilePage() {
  const navigate = useNavigate();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const reset = useAuthStore((s) => s.reset);

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [profileMsg, setProfileMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailMsg, setEmailMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [emailDevUrl, setEmailDevUrl] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(profile?.pendingEmail ?? null);
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    setFullName(profile?.fullName ?? '');
    setPhone(profile?.phone ?? '');
    setPendingEmail(profile?.pendingEmail ?? null);
  }, [profile?.id, profile?.fullName, profile?.phone, profile?.pendingEmail]);

  if (!profile) return null;

  const handleProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (fullName.trim().length < 3) {
      setProfileMsg({ tone: 'error', text: 'يرجى إدخال الاسم الكامل (3 أحرف على الأقل).' });
      return;
    }
    setSavingProfile(true);
    const result = await authService.updateProfile({
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
    });
    setSavingProfile(false);
    if (!result.ok) {
      setProfileMsg({ tone: 'error', text: result.error.message });
      return;
    }
    setProfile(result.value);
    setProfileMsg({ tone: 'ok', text: 'تم تحديث بيانات الملف الشخصي.' });
  };

  const handlePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      setPasswordMsg({
        tone: 'error',
        text: `كلمة المرور الجديدة يجب أن لا تقل عن ${PASSWORD_MIN_LENGTH} أحرف.`,
      });
      return;
    }
    if (!/[A-Za-z\u0600-\u06FF]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordMsg({ tone: 'error', text: 'كلمة المرور يجب أن تحتوي على حرف ورقم على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ tone: 'error', text: 'كلمتا المرور الجديدتان غير متطابقتين.' });
      return;
    }

    setSavingPassword(true);
    const result = await authService.changePassword({ currentPassword, newPassword });
    setSavingPassword(false);

    if (!result.ok) {
      setPasswordMsg({ tone: 'error', text: result.error.message });
      if (result.error.code === ErrorCode.UNAUTHORIZED) {
        reset();
        navigate('/login', { replace: true });
      }
      return;
    }

    setPasswordChanged(true);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordMsg({ tone: 'ok', text: 'تم تغيير كلمة المرور. يرجى تسجيل الدخول من جديد.' });
  };

  const handleSignOutAfterPassword = async () => {
    await authService.signOut();
    reset();
    navigate('/login', { replace: true });
  };

  const handleEmail = async (e: FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    setEmailDevUrl(null);

    if (!newEmail.trim()) {
      setEmailMsg({ tone: 'error', text: 'يرجى إدخال البريد الإلكتروني الجديد.' });
      return;
    }

    setSavingEmail(true);
    const result = await authService.requestEmailChange({
      currentPassword: emailPassword,
      newEmail: newEmail.trim().toLowerCase(),
    });
    setSavingEmail(false);

    if (!result.ok) {
      setEmailMsg({ tone: 'error', text: result.error.message });
      return;
    }

    setPendingEmail(result.value.pendingEmail);
    setEmailDevUrl(result.value.devVerificationUrl ?? null);
    setEmailPassword('');
    setEmailMsg({
      tone: 'ok',
      text: 'أرسلنا رابط تأكيد إلى البريد الجديد. لن يتم التغيير قبل التأكيد.',
    });
  };

  return (
    <>
      <PageHeader
        eyebrow="الحساب الشخصي"
        title="الملف الشخصي والأمان"
        subtitle="راجع بياناتك، وحدّث كلمة المرور أو البريد الإلكتروني. لا يمكن تعديل الصلاحيات من هذه الصفحة."
        actions={
          <Btn variant="ghost" size="sm" onClick={handleSignOutAfterPassword}>
            تسجيل الخروج
          </Btn>
        }
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <div className="relative z-10 flex flex-col items-center gap-3 py-2 text-center">
            <Avatar name={profile.fullName} size={72} />
            <div>
              <h2 className="font-display text-lg font-bold text-[#0B4F3A]">{profile.fullName}</h2>
              <p dir="ltr" className="mt-0.5 text-[12px] text-[#6E6453]">
                {profile.email}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <Badge tone={profile.role === 'admin' || profile.role === 'super_admin' ? 'gold' : 'green'}>
                <ShieldCheck className="h-3 w-3" />
                {ROLE_LABEL[profile.role] ?? profile.role}
              </Badge>
              <Badge tone={STATUS_TONE[profile.status] ?? 'muted'}>
                {STATUS_LABEL[profile.status] ?? profile.status}
              </Badge>
              <Badge tone={profile.emailVerified === false ? 'red' : 'green'}>
                {profile.emailVerified === false ? 'البريد غير مؤكد' : 'البريد مؤكد'}
              </Badge>
            </div>
            {pendingEmail && (
              <p className="mt-1 rounded-lg border border-[#C6A35D]/40 bg-[#F8F3E6] px-2.5 py-1.5 text-[10.5px] leading-relaxed text-[#8A6C2C]">
                بانتظار تأكيد البريد الجديد:{' '}
                <span dir="ltr" className="font-semibold">
                  {pendingEmail}
                </span>
              </p>
            )}
            <dl className="mt-2 w-full space-y-1.5 border-t border-[#C6A35D]/25 pt-3 text-right text-[11.5px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#6E6453]">
                  <Phone className="h-3.5 w-3.5" /> الجوال
                </dt>
                <dd dir="ltr" className="text-[#332D24]">
                  {profile.phone || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#6E6453]">
                  <User className="h-3.5 w-3.5" /> معرّف الحساب
                </dt>
                <dd dir="ltr" className="max-w-[55%] truncate text-[10px] text-[#332D24]">
                  {profile.id}
                </dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <div className="relative z-10">
            <SectionTitle title="بيانات الملف الشخصي" subtitle="الاسم ورقم الجوال الظاهر في النظام." />

            {profileMsg && <Alert tone={profileMsg.tone} text={profileMsg.text} />}

            <form onSubmit={handleProfile} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="الاسم الكامل">
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    autoComplete="name"
                  />
                </Field>
                <Field label="رقم الجوال">
                  <Input
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="05xxxxxxxx"
                    autoComplete="tel"
                  />
                </Field>
              </div>
              <Field label="البريد الإلكتروني الحالي">
                <Input dir="ltr" value={profile.email ?? ''} readOnly disabled />
              </Field>
              <div className="flex justify-end">
                <Btn type="submit" size="sm" disabled={savingProfile}>
                  <Save className="h-4 w-4" />
                  <span>{savingProfile ? 'جاري الحفظ…' : 'حفظ البيانات'}</span>
                </Btn>
              </div>
            </form>

            <div className="my-5 h-px bg-[#C6A35D]/25" />

            <SectionTitle
              title="تغيير كلمة المرور"
              subtitle="سيتم إنهاء الجلسات الأخرى بعد التغيير."
            />

            {passwordMsg && <Alert tone={passwordMsg.tone} text={passwordMsg.text} />}

            {passwordChanged ? (
              <div className="mt-3 flex flex-col gap-2.5 rounded-xl border border-[#187C60]/25 bg-[#187C60]/10 px-3.5 py-3 text-[12px] text-[#14654E] sm:flex-row sm:items-center sm:justify-between">
                <span>تم تحديث كلمة المرور. سجّل الدخول من جديد للمتابعة.</span>
                <Btn size="sm" onClick={handleSignOutAfterPassword}>
                  تسجيل الدخول
                </Btn>
              </div>
            ) : (
              <form onSubmit={handlePassword} className="mt-3 space-y-3">
                <Field label="كلمة المرور الحالية">
                  <Input
                    type="password"
                    dir="ltr"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="كلمة المرور الجديدة" hint={`${PASSWORD_MIN_LENGTH} أحرف على الأقل`}>
                    <Input
                      type="password"
                      dir="ltr"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                    />
                  </Field>
                  <Field label="تأكيد كلمة المرور">
                    <Input
                      type="password"
                      dir="ltr"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                    />
                  </Field>
                </div>
                <div className="flex justify-end">
                  <Btn type="submit" size="sm" disabled={savingPassword}>
                    <KeyRound className="h-4 w-4" />
                    <span>{savingPassword ? 'جاري التغيير…' : 'تغيير كلمة المرور'}</span>
                  </Btn>
                </div>
              </form>
            )}

            <div className="my-5 h-px bg-[#C6A35D]/25" />

            <SectionTitle
              title="تغيير البريد الإلكتروني"
              subtitle="يتطلب تأكيد البريد الجديد قبل اعتماده."
            />

            {emailMsg && <Alert tone={emailMsg.tone} text={emailMsg.text} />}
            {emailDevUrl && (
              <p className="mt-2 rounded-xl border border-[#C6A35D]/40 bg-[#F8F3E6] px-3 py-2 text-[11px] text-[#6E6453]">
                بيئة تطوير:{' '}
                <a href={emailDevUrl} className="break-all font-semibold text-[#0B4F3A] underline">
                  فتح رابط تأكيد البريد الجديد
                </a>
              </p>
            )}

            <form onSubmit={handleEmail} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="البريد الإلكتروني الجديد">
                  <Input
                    type="email"
                    dir="ltr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="new@alamin.edu"
                    required
                    autoComplete="email"
                  />
                </Field>
                <Field label="كلمة المرور الحالية">
                  <Input
                    type="password"
                    dir="ltr"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </Field>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[10.5px] text-[#9A8F7C]">
                  <Mail className="h-3.5 w-3.5" />
                  يُرسل رابط التأكيد إلى البريد الجديد فقط.
                </p>
                <Btn type="submit" size="sm" variant="ghost" disabled={savingEmail}>
                  <Lock className="h-4 w-4" />
                  <span>{savingEmail ? 'جاري الإرسال…' : 'طلب التغيير'}</span>
                </Btn>
              </div>
            </form>
          </div>
        </Card>
      </div>
    </>
  );
}

function Alert({ tone, text }: { readonly tone: 'ok' | 'error'; readonly text: string }) {
  const ok = tone === 'ok';
  return (
    <div
      className={`mt-2 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] leading-relaxed ${
        ok
          ? 'border-[#187C60]/25 bg-[#187C60]/10 text-[#14654E]'
          : 'border-[#A8442F]/30 bg-[#A8442F]/10 text-[#A8442F]'
      }`}
      role="status"
    >
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      ) : (
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      )}
      <span>{text}</span>
    </div>
  );
}
