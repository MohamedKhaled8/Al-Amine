import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';

import { openDatabase } from './db.mjs';
import { AuthService } from './service.mjs';

const tempDirs = [];

function createConfig(root) {
  return {
    root,
    appName: 'مجمع الأمين',
    secretsDir: path.join(root, '.secrets'),
    outboxDir: path.join(root, '.secrets', 'mail-outbox'),
    databasePath: ':memory:',
    sessionMinutes: 60,
    exposeDevLinks: true,
    cookieName: 'alamin_session',
    cookieSecure: false,
    isProduction: false,
    adminEmail: 'admin@test.local',
    appOrigin: 'http://localhost:5173',
    supabaseUrl: '',
    supabaseAnonKey: '',
    supabaseServiceRoleKey: '',
  };
}

function createMailer() {
  const messages = [];
  const record = (kind) => (payload) => {
    messages.push({ kind, ...payload });
    return payload;
  };
  return {
    messages,
    sendVerificationEmail: record('verify-email'),
    sendEmailChangeVerification: record('change-email'),
    sendPasswordResetEmail: record('password-reset'),
    sendAccountExistsNotice: record('account-exists'),
  };
}

async function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alamin-auth-test-'));
  tempDirs.push(root);
  const config = createConfig(root);
  const db = openDatabase(':memory:');
  const mailer = createMailer();
  const service = new AuthService({ db, config, mailer });
  const admin = await service.ensureInitialAdmin();
  return { root, config, db, mailer, service, admin };
}

function tokenFrom(url) {
  return new URL(url).searchParams.get('token');
}

async function registerUser(service, overrides = {}) {
  const email = overrides.email ?? `user-${Math.random().toString(36).slice(2, 8)}@test.local`;
  const password = overrides.password ?? 'Password12345';
  const registration = await service.register({
    fullName: overrides.fullName ?? 'مستخدم اختبار',
    email,
    password,
    phone: '0500000000',
    guardianPhone: '0500000001',
  });
  return { email, password, registration };
}

after(() => {
  for (const dir of tempDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('provisions the initial administrator idempotently and stores credentials privately', async () => {
  const { service, admin, root } = await setup();

  assert.equal(admin.created, true);
  assert.match(admin.email, /@test\.local$/);
  assert.ok(admin.password.length >= 24);

  const credentialsFile = path.join(root, '.secrets', 'initial-admin-credentials.txt');
  assert.equal(fs.existsSync(credentialsFile), true);
  const contents = fs.readFileSync(credentialsFile, 'utf8');
  assert.match(contents, /KEEP PRIVATE/);
  assert.match(contents, new RegExp(`Login Email:\\s*${admin.email}`));
  assert.ok(contents.includes(admin.password));

  const second = await service.ensureInitialAdmin();
  assert.equal(second.created, false);
  assert.equal(second.email, admin.email);

  const users = await service.listUsers((await loginAdmin(service, admin)).profile.id);
  assert.equal(users.filter((u) => u.role === 'admin').length, 1);
});

test('public registration creates a regular user and signs them in immediately', async () => {
  const { service, mailer } = await setup();

  const email = 'new.student@test.local';
  const session = await service.register({
    fullName: 'طالب جديد',
    email,
    password: 'Password12345',
    phone: '٠١٠ ١٢٣٤ ٥٦٧٨',
    guardianPhone: '+20 100-555-0199',
  });
  assert.equal(session.profile.role, 'student');
  assert.equal(session.profile.phone, '01012345678');
  assert.equal(session.profile.guardianPhone, '+201005550199');
  assert.equal(session.profile.accountType, 'student');
  assert.equal((await service.resolveSession(session.token)).profile.email, email);
  assert.equal(mailer.messages.length, 0);

  const login = await service.login({ email, password: 'Password12345' }, { ip: '10.0.0.1' });
  assert.equal(login.profile.role, 'student');
});

test('accounts left unverified by the old flow can still sign in', async () => {
  const { service, db } = await setup();
  const { email, password } = await registerUser(service);
  db.prepare('UPDATE users SET email_verified = 0 WHERE email = ?').run(email);

  const login = await service.login({ email, password }, { ip: '10.0.0.3' });
  assert.equal(login.profile.email, email);
});

test('a guardian account keeps its type but never gains privileges', async () => {
  const { service } = await setup();
  const session = await service.register({
    fullName: 'ولي أمر تجريبي', email: 'parent@test.local', password: 'Password12345',
    phone: '01011112222', guardianPhone: '01011112222', accountType: 'guardian',
  });
  assert.equal(session.profile.accountType, 'guardian');
  assert.equal(session.profile.role, 'student');
  const odd = await service.register({
    fullName: 'نوع غير معروف', email: 'odd@test.local', password: 'Password12345',
    phone: '01011113333', guardianPhone: '01011114444', accountType: 'admin',
  });
  assert.equal(odd.profile.accountType, 'student');
});

test('sign-up requires the student and guardian phone numbers', async () => {
  const { service } = await setup();
  const base = { fullName: 'طالب بلا هاتف', email: 'nophone@test.local', password: 'Password12345' };
  await assert.rejects(service.register({ ...base, guardianPhone: '0500000001' }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(service.register({ ...base, phone: '0500000000' }), { code: 'VALIDATION_ERROR' });
  await assert.rejects(service.register({ ...base, phone: '12ab', guardianPhone: '0500000001' }), { code: 'VALIDATION_ERROR' });
});

test('duplicate registration is rejected and never opens a session', async () => {
  const { service } = await setup();
  const email = 'duplicate@test.local';

  await service.register({ fullName: 'أول حساب', email, password: 'Password12345', phone: '0500000000', guardianPhone: '0500000001' });
  await assert.rejects(
    service.register({ fullName: 'حساب ثانٍ', email, password: 'Password12345', phone: '0500000000', guardianPhone: '0500000001' }),
    (error) => error.code === 'EMAIL_IN_USE' && error.status === 409,
  );
});

test('sessions are restorable, expire on logout and are revocable', async () => {
  const { service, mailer } = await setup();
  const { email, password } = await registerUser(service);

  const login = await service.login({ email, password }, { ip: '10.0.0.2' });
  const restored = await service.resolveSession(login.token);
  assert.equal(restored.profile.email, email);

  await service.logout(login.token);
  assert.equal(await service.resolveSession(login.token), null);
});

test('password recovery uses single-use tokens and revokes existing sessions', async () => {
  const { service, mailer } = await setup();
  const { email, password } = await registerUser(service);
  const login = await service.login({ email, password }, { ip: '10.0.0.3' });

  await service.requestPasswordReset(email, { ip: '10.0.0.3' });
  const message = mailer.messages.find((m) => m.kind === 'password-reset' && m.to === email);
  const resetToken = tokenFrom(message.url);

  await service.resetPassword({ token: resetToken, password: 'NewPassword12345' }, { ip: '10.0.0.3' });

  assert.equal(await service.resolveSession(login.token), null);
  await assert.rejects(
    service.login({ email, password }, { ip: '10.0.0.3' }),
    (error) => error.code === 'INVALID_CREDENTIALS',
  );
  const relogin = await service.login(
    { email, password: 'NewPassword12345' },
    { ip: '10.0.0.3' },
  );
  assert.equal(relogin.profile.email, email);

  await assert.rejects(
    service.resetPassword({ token: resetToken, password: 'AnotherPassword12345' }),
    (error) => error.code === 'INVALID_TOKEN',
  );
});

test('brute-force protection rate-limits repeated failures per email and IP', async () => {
  const { service } = await setup();
  const email = 'bruteforce@test.local';
  const ip = '10.0.0.99';

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await assert.rejects(
      service.login({ email, password: 'WrongPassword1' }, { ip }),
      (error) => error.code === 'INVALID_CREDENTIALS',
    );
  }
  await assert.rejects(
    service.login({ email, password: 'WrongPassword1' }, { ip }),
    (error) => error.code === 'RATE_LIMITED' && error.status === 429,
  );
});

test('password reset requests are rate-limited without leaking account existence', async () => {
  const { service, mailer } = await setup();
  const ip = '10.0.0.77';

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const result = await service.requestPasswordReset(`unknown-${attempt}@test.local`, { ip });
    assert.equal(result, undefined);
  }
  await assert.rejects(
    service.requestPasswordReset('unknown-final@test.local', { ip }),
    (error) => error.code === 'RATE_LIMITED' && error.status === 429,
  );
  assert.equal(mailer.messages.filter((m) => m.kind === 'password-reset').length, 0);
});

test('RBAC: only admins list users and nobody can edit their own role or status', async () => {
  const { service, mailer, admin } = await setup();
  const student = await registerUser(service);
  const studentLogin = await service.login(
    { email: student.email, password: student.password },
    { ip: '10.0.0.4' },
  );

  await assert.rejects(
    service.listUsers(studentLogin.profile.id),
    (error) => error.code === 'FORBIDDEN',
  );

  const adminSession = await loginAdmin(service, admin);

  await assert.rejects(
    service.setUserRole(
      { actorId: adminSession.profile.id, targetId: adminSession.profile.id, role: 'super_admin' },
      {},
    ),
    (error) => error.code === 'CANNOT_MODIFY_SELF',
  );
  await assert.rejects(
    service.setUserStatus(
      { actorId: adminSession.profile.id, targetId: adminSession.profile.id, status: 'suspended' },
      {},
    ),
    (error) => error.code === 'CANNOT_MODIFY_SELF',
  );

  await assert.rejects(
    service.setUserRole(
      { actorId: adminSession.profile.id, targetId: studentLogin.profile.id, role: 'super_admin' },
      {},
    ),
    (error) => error.code === 'FORBIDDEN',
  );

  const promoted = await service.setUserRole(
    { actorId: adminSession.profile.id, targetId: studentLogin.profile.id, role: 'admin' },
    {},
  );
  assert.equal(promoted.role, 'admin');

  const updated = await service.setUserRole(
    { actorId: adminSession.profile.id, targetId: studentLogin.profile.id, role: 'teacher' },
    {},
  );
  assert.equal(updated.role, 'teacher');

  const suspended = await service.setUserStatus(
    { actorId: adminSession.profile.id, targetId: studentLogin.profile.id, status: 'suspended' },
    {},
  );
  assert.equal(suspended.status, 'suspended');
  assert.equal(await service.resolveSession(studentLogin.token), null);
});

test('authenticated password and email changes require the current password', async () => {
  const { service, mailer } = await setup();
  const { email, password } = await registerUser(service);
  const login = await service.login({ email, password }, { ip: '10.0.0.5' });

  await assert.rejects(
    service.changePassword(
      {
        userId: login.profile.id,
        currentToken: login.token,
        currentPassword: 'WrongPassword1',
        newPassword: 'ChangedPassword12345',
      },
      { ip: '10.0.0.5' },
    ),
    (error) => error.code === 'INVALID_CURRENT_PASSWORD',
  );

  await service.changePassword(
    {
      userId: login.profile.id,
      currentToken: login.token,
      currentPassword: password,
      newPassword: 'ChangedPassword12345',
    },
    { ip: '10.0.0.5' },
  );
  assert.equal(await service.resolveSession(login.token), null);

  const relogin = await service.login(
    { email, password: 'ChangedPassword12345' },
    { ip: '10.0.0.5' },
  );

  const newEmail = 'changed.email@test.local';
  await assert.rejects(
    service.requestEmailChange(
      { userId: relogin.profile.id, currentPassword: 'WrongPassword1', newEmail },
      { ip: '10.0.0.5' },
    ),
    (error) => error.code === 'INVALID_CURRENT_PASSWORD',
  );

  const change = await service.requestEmailChange(
    {
      userId: relogin.profile.id,
      currentPassword: 'ChangedPassword12345',
      newEmail,
    },
    { ip: '10.0.0.5' },
  );
  assert.equal(change.pendingEmail, newEmail);

  const message = mailer.messages.find((m) => m.kind === 'change-email' && m.to === newEmail);
  const result = await service.verifyEmail({ token: tokenFrom(message.url) });
  assert.equal(result.emailChanged, true);
  assert.equal(result.email, newEmail);

  const loginNewEmail = await service.login(
    { email: newEmail, password: 'ChangedPassword12345' },
    { ip: '10.0.0.5' },
  );
  assert.equal(loginNewEmail.profile.email, newEmail);
});

async function loginAdmin(service, admin) {
  return service.login({ email: admin.email, password: admin.password }, { ip: '10.0.0.250' });
}
