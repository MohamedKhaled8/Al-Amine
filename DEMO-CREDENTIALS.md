# بيانات الدخول — مجمع الأمين

> **تنبيه:** الحسابات التجريبية القديمة (كلمات مرور مكتوبة داخل الواجهة) **لم تعد
> تعمل افتراضيًا**. المصادقة الافتراضية الآن خادم حقيقي (Supabase عند ضبطه، وإلا
> خادم المصادقة المحلي المبني على SQLite). لا يتم تفعيل وضع العرض التجريبي إلا
> صراحةً عبر `VITE_AUTH_PROVIDER=demo`.

## الوضع الافتراضي: مصادقة حقيقية

### 1) بدون Supabase (تطوير محلي)

يعمل النظام تلقائيًا على خادم مصادقة محلي:

- قاعدة البيانات: `.data/auth.sqlite` (تُنشأ تلقائيًا، ومستثناة من Git).
- كلمات المرور: مخزنة كـ `scrypt` مع salt عشوائي، ولا تُسجَّل أبدًا.
- الجلسات: كوكي `alamin_session` بخصائص `HttpOnly` و`SameSite=Lax`، وتُلغى عند
  تسجيل الخروج أو تغيير/إعادة تعيين كلمة المرور أو إيقاف الحساب.
- البريد: لا يوجد SMTP، لذلك تُكتب رسائل التأكيد وإعادة التعيين في
  `.secrets/mail-outbox/` وتظهر روابط التطوير في الواجهة.

لإنشاء أول مدير (idempotent — لا يستبدل مديرًا أو بيانات موجودة):

```bash
npm run auth:provision-admin
```

- البريد الافتراضي: `admin@alamin.edu` (قابل للتغيير عبر `AUTH_ADMIN_EMAIL`).
- كلمة المرور: عشوائية آمنة بطول 32 حرفًا، تُحفظ مرة واحدة في
  `.secrets/initial-admin-credentials.txt` (مستثنى من Git، بصلاحيات 0600).
- لا تُطبع كلمة المرور في الطرفية. افتح الملف ثم غيّر كلمة المرور من صفحة
  «الملف الشخصي» بعد أول دخول.

### 2) مع Supabase (الإنتاج)

1. أنشئ مشروع Supabase وطبّق الملفات بالترتيب:
   `supabase/migrations/0001_initial_schema.sql` ثم
   `supabase/migrations/0003_auth_hardening.sql`.
2. اضبط متغيّرات البيئة (انظر `.env.example`):
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
3. فعّل **Confirm email** في إعدادات المصادقة.
4. شغّل `npm run auth:provision-admin` لإنشاء المدير الأول عبر Admin API
   (service role، على الخادم فقط). تُحفظ بياناته في نفس ملف الأسرار.

> إن لم يكن Supabase مضبوطًا فلا يمكن اختبار مساره في هذه البيئة. المصادقة
> المحلية تغطي كل السلوكيات المطلوبة، وواجهة `IAuthService` واحدة للاثنين.

## الأدوار والصلاحيات

- كل تسجيل جديد يحصل تلقائيًا على دور `student` فقط. لا يمكن للعميل منح دور
  إداري، والأدوار/الحالات تُقرأ من قاعدة البيانات لا من `user_metadata`.
- تغيير الأدوار والحالات متاح من `/admin/users` للمدير فقط، ويُنفَّذ على الخادم:
  - لا يمكن تعديل دور/حالة النفس.
  - لا يمكن تعديل حساب `super_admin` إلا بواسطة `super_admin`.
  - لا يُسمح بمنح دور إداري إلا من `super_admin`.
  - لا يمكن إزالة أو تعطيل آخر مدير نشط.
  - إيقاف أي حساب يلغي جلساته النشطة فورًا.

## وضع العرض التجريبي (اختياري للعرض فقط)

اضبط `VITE_AUTH_PROVIDER=demo` في `.env`، ثم:

| الدور | البريد الإلكتروني | كلمة المرور |
|---|---|---|
| المدير الأعلى | `super@alamin.edu` | `SuperAdmin@2026` |
| مدير المجمع | `admin@alamin.edu` | `Admin@2026` |
| مشرف تعليمي | `supervisor@alamin.edu` | `Super@2026` |
| معلم / مقرئ | `teacher@alamin.edu` | `Teacher@2026` |
| طالب | `student@alamin.edu` | `Student@2026` |

هذه الحسابات للعرض داخل المتصفح فقط، ولا تُستخدم إلا عند اختيار `demo` صراحةً.
عندها تُخزَّن بيانات العرض في `localStorage` ويمكن إعادة ضبطها من وحدة التحكم:

```js
window.__alaminMock.reset()
window.__alaminMock.snapshot()
```

## بيانات العرض (Seed)

| المجموعة | العدد | الملف |
|---|---|---|
| الطلاب | 16 | `src/infrastructure/seed/students.json` |
| المعلمون | 8 | `src/infrastructure/seed/teachers.json` |
| الحضور | 32 (منها 16 لليوم) | `src/infrastructure/seed/attendance.json` |
| ملخص الحضور الشهري | 16 | `src/infrastructure/seed/attendanceSummary.json` |
| جلسات المعلمين | 8 | `src/infrastructure/seed/teacherSessions.json` |
| المدفوعات | 16 | `src/infrastructure/seed/payments.json` |
| الإحصاءات الشهرية | 6 | `src/infrastructure/seed/monthlyStats.json` |
| المكتبة الصوتية | 10 | `src/infrastructure/seed/library.json` |

## أوامر مفيدة

```bash
npm run dev                 # واجهة + خادم المصادقة المحلي على 5173
npm test                    # اختبارات المصادقة (node:test)
npm run typecheck           # TypeScript
npm run build               # بناء الإنتاج
npm run auth:serve          # خدمة dist + API على 8787
npm run auth:provision-admin
```
