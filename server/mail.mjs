import fs from 'node:fs';
import path from 'node:path';

/**
 * Development mail transport.
 *
 * No SMTP provider is configured for this project, therefore messages are
 * written to `.secrets/mail-outbox` (git-ignored) so the flows can be completed
 * locally. This is deliberately obvious in the logs: an actual mailbox is NOT
 * created and no message leaves the machine.
 */
export function createMailer(config) {
  const ensureOutbox = () => {
    fs.mkdirSync(config.outboxDir, { recursive: true, mode: 0o700 });
  };

  const deliver = ({ to, subject, text, url, purpose }) => {
    ensureOutbox();
    const at = new Date().toISOString();
    const safe = at.replace(/[:.]/g, '-');
    const id = `${safe}_${purpose}_${Math.random().toString(36).slice(2, 8)}`;
    const message = { at, to, subject, text, url, purpose };
    fs.writeFileSync(path.join(config.outboxDir, `${id}.json`), JSON.stringify(message, null, 2), {
      mode: 0o600,
    });
    console.info(`[alamin-auth] ${purpose} message for ${to} written to the local outbox (no SMTP configured).`);
    return message;
  };

  return {
    sendVerificationEmail({ to, fullName, url }) {
      return deliver({
        to,
        subject: 'تأكيد البريد الإلكتروني — مجمع الأمين',
        purpose: 'verify-email',
        url,
        text: `مرحبًا ${fullName || ''}،\n\nلتأكيد بريدك الإلكتروني في ${config.appName} افتح الرابط التالي:\n${url}\n\nالرابط صالح لمدة 24 ساعة.`,
      });
    },
    sendEmailChangeVerification({ to, fullName, url }) {
      return deliver({
        to,
        subject: 'تأكيد تغيير البريد الإلكتروني — مجمع الأمين',
        purpose: 'change-email',
        url,
        text: `مرحبًا ${fullName || ''}،\n\nلتأكيد بريدك الإلكتروني الجديد في ${config.appName} افتح الرابط التالي:\n${url}\n\nالرابط صالح لمدة 24 ساعة.`,
      });
    },
    sendPasswordResetEmail({ to, fullName, url }) {
      return deliver({
        to,
        subject: 'إعادة تعيين كلمة المرور — مجمع الأمين',
        purpose: 'password-reset',
        url,
        text: `مرحبًا ${fullName || ''}،\n\nلإعادة تعيين كلمة المرور في ${config.appName} افتح الرابط التالي:\n${url}\n\nإن لم تطلب ذلك فتجاهل هذه الرسالة. الرابط صالح لمدة ساعة واحدة.`,
      });
    },
    sendAccountExistsNotice({ to, url }) {
      return deliver({
        to,
        subject: 'محاولة إنشاء حساب — مجمع الأمين',
        purpose: 'account-exists',
        url,
        text: `يوجد حساب مسجل بهذا البريد في ${config.appName}. يمكنك تسجيل الدخول أو إعادة تعيين كلمة المرور من:\n${url}`,
      });
    },
  };
}
