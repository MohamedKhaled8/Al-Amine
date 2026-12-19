import fs from 'node:fs';
import path from 'node:path';

import { createMailer } from './mail.mjs';
import { readConfig } from './config.mjs';
import { many, one, openDatabase, run } from './db.mjs';
import { normalizePhone,
  addMinutesIso,
  createToken,
  generatePassword,
  hashPassword,
  hashToken,
  isExpired,
  isValidEmail,
  normalizeEmail,
  nowIso,
  safeEqual,
  uuid,
  validateFullName,
  validatePassword,
  verifyPassword,
} from './security.mjs';

export const ROLES = ['super_admin', 'admin', 'supervisor', 'teacher', 'student'];
export const STATUSES = ['active', 'inactive', 'suspended', 'pending'];
const ADMIN_ROLES = new Set(['super_admin', 'admin']);
const PRIVILEGED_ROLES = new Set(['super_admin', 'admin']);
const SESSION_FAILURE_WINDOW_MINUTES = 15;
const MAX_FAILURES_PER_EMAIL_IP = 5;
const MAX_FAILURES_PER_IP = 30;

export class AuthError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const fail = (status, code, message, details) => {
  throw new AuthError(status, code, message, details);
};

const profileFromRow = (row) =>
  row
    ? {
        id: row.id,
        fullName: row.full_name,
        email: row.email,
        role: row.role,
        status: row.status,
        phone: row.phone ?? null,
        guardianPhone: row.guardian_phone ?? null,
        accountType: row.account_type === 'guardian' ? 'guardian' : 'student',
        avatarUrl: row.avatar_url ?? null,
        emailVerified: Boolean(row.email_verified),
        pendingEmail: row.pending_email ?? null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    : null;

export class AuthService {
  constructor({ db, config, mailer = createMailer(config) }) {
    this.db = db;
    this.config = config;
    this.mailer = mailer;
    this.provisioningPromise = null;
  }

  // ---------------------------------------------------------------------------
  // Provisioning
  // ---------------------------------------------------------------------------

  /**
   * Idempotently creates the first administrator. If an administrator already
   * exists nothing is created and existing credentials are never modified.
   */
  ensureInitialAdmin() {
    if (!this.provisioningPromise) {
      this.provisioningPromise = this.#ensureInitialAdmin();
      return this.provisioningPromise;
    }
    return this.provisioningPromise.then((result) => ({ ...result, created: false }));
  }

  async #ensureInitialAdmin() {
    const existing = one(
      this.db,
      `SELECT id, email, role FROM users WHERE role IN ('super_admin', 'admin') ORDER BY created_at ASC LIMIT 1`,
    );
    if (existing) {
      return { created: false, email: existing.email, role: existing.role };
    }

    const credentialsPath = path.join(this.config.secretsDir, 'initial-admin-credentials.txt');
    const stored = readCredentialsFile(credentialsPath);
    let email = stored?.email || this.config.adminEmail;
    let password = stored?.password || generatePassword(32);

    if (!isValidEmail(email)) email = this.config.adminEmail;
    if (validatePassword(password)) password = generatePassword(32);

    // Do not hijack an existing regular account. Pick a clearly local variant.
    if (one(this.db, 'SELECT id FROM users WHERE email = ? COLLATE NOCASE', email)) {
      const domain = email.split('@')[1] || 'alamin.edu';
      email = `admin.${createToken(4).replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase()}@${domain}`;
    }

    const now = nowIso();
    const id = uuid();
    run(
      this.db,
      `INSERT INTO users
        (id, email, password_hash, full_name, role, status, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'admin', 'active', 1, ?, ?)`,
      id,
      normalizeEmail(email),
      await hashPassword(password),
      'مدير النظام',
      now,
      now,
    );
    this.#audit(null, 'admin.provisioned', 'users', id, { email: normalizeEmail(email) });

    const filePath = writeCredentialsFile(this.config, {
      email: normalizeEmail(email),
      password,
      created: now,
    });

    console.info(
      `[alamin-auth] Initial administrator provisioned: ${normalizeEmail(email)} (credentials file: ${filePath})`,
    );

    return {
      created: true,
      email: normalizeEmail(email),
      password,
      credentialsPath: filePath,
    };
  }

  // ---------------------------------------------------------------------------
  // Registration / login / sessions
  // ---------------------------------------------------------------------------

  async register({ fullName, email, password, phone, guardianPhone, accountType }, meta = {}) {
    const kind = accountType === 'guardian' ? 'guardian' : 'student';
    const nameError = validateFullName(fullName);
    if (nameError) fail(400, 'VALIDATION_ERROR', nameError);
    if (!isValidEmail(email)) fail(400, 'VALIDATION_ERROR', 'يرجى إدخال بريد إلكتروني صحيح');
    const ownPhone = normalizePhone(phone, 'رقم الجوال');
    if (ownPhone.error) fail(400, 'VALIDATION_ERROR', ownPhone.error);
    const parentPhone = normalizePhone(guardianPhone, 'رقم ولي الأمر');
    if (parentPhone.error) fail(400, 'VALIDATION_ERROR', parentPhone.error);
    const passwordError = validatePassword(password);
    if (passwordError) fail(400, 'VALIDATION_ERROR', passwordError);

    const normalized = normalizeEmail(email);
    const existing = one(this.db, 'SELECT id, full_name FROM users WHERE email = ? COLLATE NOCASE', normalized);
    if (existing) {
      // Sign-up opens a session, so a taken address has to be reported.
      this.#audit(null, 'auth.register.existing', 'users', existing.id, { email: normalized }, meta);
      fail(409, 'EMAIL_IN_USE', 'هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.');
    }

    const now = nowIso();
    const id = uuid();
    run(
      this.db,
      `INSERT INTO users
        (id, email, password_hash, full_name, role, status, phone, guardian_phone, account_type, email_verified, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'student', 'active', ?, ?, ?, 1, ?, ?)`,
      id,
      normalized,
      await hashPassword(password),
      String(fullName).trim(),
      ownPhone.value,
      parentPhone.value,
      kind,
      now,
      now,
    );

    const user = one(this.db, 'SELECT * FROM users WHERE id = ?', id);
    const session = this.#createSession(user, meta);
    this.#audit(id, 'auth.register', 'users', id, { email: normalized }, meta);
    return session;
  }

  async login({ email, password }, meta = {}) {
    if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0) {
      fail(401, 'INVALID_CREDENTIALS', 'بيانات الدخول غير صحيحة');
    }
    const normalized = normalizeEmail(email);
    const ip = meta.ip ?? null;
    this.#assertRateLimit(normalized, ip);

    const row = one(this.db, 'SELECT * FROM users WHERE email = ? COLLATE NOCASE', normalized);
    const passwordOk = row ? await verifyPassword(password, row.password_hash) : false;
    if (!row || !passwordOk) {
      this.#recordAttempt(normalized, ip, 'failed');
      this.#audit(null, 'auth.login.failed', 'users', row?.id ?? null, { email: normalized }, meta);
      fail(401, 'INVALID_CREDENTIALS', 'بيانات الدخول غير صحيحة');
    }

    if (row.status === 'pending') {
      this.#recordAttempt(normalized, ip, 'failed');
      fail(403, 'ACCOUNT_PENDING', 'هذا الحساب ما زال قيد المراجعة من إدارة المجمع.');
    }
    if (row.status === 'suspended') {
      this.#recordAttempt(normalized, ip, 'failed');
      fail(403, 'ACCOUNT_SUSPENDED', 'هذا الحساب موقوف حاليًا. يرجى مراجعة إدارة المجمع.');
    }
    if (row.status === 'inactive') {
      this.#recordAttempt(normalized, ip, 'failed');
      fail(403, 'ACCOUNT_INACTIVE', 'هذا الحساب غير مفعّل. يرجى التواصل مع إدارة المجمع.');
    }

    this.#recordAttempt(normalized, ip, 'success');
    run(
      this.db,
      `DELETE FROM login_attempts WHERE result = 'failed' AND (email = ? COLLATE NOCASE OR ip = ?)`,
      normalized,
      ip,
    );

    const session = this.#createSession(row, meta);
    this.#audit(row.id, 'auth.login', 'users', row.id, { email: normalized }, meta);
    return session;
  }

  async logout(token, meta = {}) {
    if (!token) return;
    const session = one(this.db, 'SELECT * FROM sessions WHERE token_hash = ?', hashToken(token));
    if (session) {
      run(this.db, 'DELETE FROM sessions WHERE id = ?', session.id);
      this.#audit(session.user_id, 'auth.logout', 'users', session.user_id, null, meta);
    }
  }

  async resolveSession(token, meta = {}) {
    if (!token) return null;
    const session = one(
      this.db,
      `SELECT s.id AS session_id, s.expires_at AS session_expires_at, u.*
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
       LIMIT 1`,
      hashToken(token),
    );
    if (!session) return null;
    if (isExpired(session.session_expires_at)) {
      run(this.db, 'DELETE FROM sessions WHERE id = ?', session.session_id);
      return null;
    }
    if (session.status !== 'active') {
      run(this.db, 'DELETE FROM sessions WHERE id = ?', session.session_id);
      return null;
    }
    run(this.db, 'UPDATE sessions SET last_seen_at = ? WHERE id = ?', nowIso(), session.session_id);
    void meta;
    return {
      profile: profileFromRow(session),
      sessionId: session.session_id,
      expiresAt: session.session_expires_at,
    };
  }

  // ---------------------------------------------------------------------------
  // Password recovery / email verification
  // ---------------------------------------------------------------------------

  async requestPasswordReset(email, meta = {}) {
    const normalized = normalizeEmail(email);
    if (!isValidEmail(normalized)) return;
    const ip = meta.ip ?? null;
    const user = one(this.db, 'SELECT * FROM users WHERE email = ? COLLATE NOCASE', normalized);
    this.#assertResetRateLimit(normalized, ip, user?.id ?? null);
    this.#audit(user?.id ?? null, 'auth.password.reset_requested', 'users', user?.id ?? null, {
      email: normalized,
    }, meta);
    if (!user) return;

    this.#purgeExpiredTokens();
    const token = createToken(32);
    const now = nowIso();
    run(
      this.db,
      `INSERT INTO password_resets (id, user_id, token_hash, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      uuid(),
      user.id,
      hashToken(token),
      now,
      addMinutesIso(60),
    );
    const url = `${this.config.appOrigin}/reset-password?token=${encodeURIComponent(token)}`;
    this.mailer.sendPasswordResetEmail({
      to: user.email,
      fullName: user.full_name,
      url,
    });
    return { devResetUrl: this.config.exposeDevLinks ? url : null };
  }

  async resetPassword({ token, password }, meta = {}) {
    const passwordError = validatePassword(password);
    if (passwordError) fail(400, 'VALIDATION_ERROR', passwordError);
    if (!token) fail(400, 'INVALID_TOKEN', 'رابط إعادة التعيين غير صالح أو منتهي.');
    const row = one(this.db, 'SELECT * FROM password_resets WHERE token_hash = ?', hashToken(token));
    if (!row || row.used_at || isExpired(row.expires_at)) {
      fail(400, 'INVALID_TOKEN', 'رابط إعادة التعيين غير صالح أو منتهي.');
    }

    const now = nowIso();
    run(
      this.db,
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
      await hashPassword(password),
      now,
      row.user_id,
    );
    run(this.db, 'UPDATE password_resets SET used_at = ? WHERE id = ?', now, row.id);
    run(this.db, 'DELETE FROM sessions WHERE user_id = ?', row.user_id);
    this.#audit(row.user_id, 'auth.password.reset', 'users', row.user_id, null, meta);
  }

  async verifyEmail({ token }, meta = {}) {
    if (!token) fail(400, 'INVALID_TOKEN', 'رابط التأكيد غير صالح أو منتهي.');
    const row = one(this.db, 'SELECT * FROM email_verifications WHERE token_hash = ?', hashToken(token));
    if (!row || row.used_at || isExpired(row.expires_at)) {
      fail(400, 'INVALID_TOKEN', 'رابط التأكيد غير صالح أو منتهي.');
    }
    const user = one(this.db, 'SELECT * FROM users WHERE id = ?', row.user_id);
    if (!user) fail(400, 'INVALID_TOKEN', 'رابط التأكيد غير صالح أو منتهي.');

    const now = nowIso();
    if (row.purpose === 'change_email') {
      if (!row.new_email) fail(400, 'INVALID_TOKEN', 'رابط التأكيد غير صالح أو منتهي.');
      const conflict = one(
        this.db,
        'SELECT id FROM users WHERE email = ? COLLATE NOCASE AND id <> ?',
        row.new_email,
        user.id,
      );
      if (conflict) fail(409, 'EMAIL_IN_USE', 'هذا البريد الإلكتروني مستخدم بالفعل.');
      run(
        this.db,
        'UPDATE users SET email = ?, pending_email = NULL, email_verified = 1, updated_at = ? WHERE id = ?',
        row.new_email,
        now,
        user.id,
      );
    } else {
      run(
        this.db,
        'UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?',
        now,
        user.id,
      );
    }
    run(this.db, 'UPDATE email_verifications SET used_at = ? WHERE id = ?', now, row.id);
    this.#audit(user.id, 'auth.email.verified', 'users', user.id, { purpose: row.purpose }, meta);
    return { verified: true, emailChanged: row.purpose === 'change_email', email: row.new_email || user.email };
  }

  async resendVerification({ email, userId }, meta = {}) {
    let user = null;
    if (userId) {
      user = one(this.db, 'SELECT * FROM users WHERE id = ?', userId);
    } else if (isValidEmail(email)) {
      user = one(this.db, 'SELECT * FROM users WHERE email = ? COLLATE NOCASE', normalizeEmail(email));
    }
    if (!user || user.email_verified) {
      return { devVerificationUrl: null };
    }
    const url = this.#issueEmailVerification({
      user,
      purpose: 'verify_email',
      meta,
      subject: 'verify',
    });
    return { devVerificationUrl: this.config.exposeDevLinks ? url : null };
  }

  async changePassword({ userId, currentToken, currentPassword, newPassword }, meta = {}) {
    const passwordError = validatePassword(newPassword);
    if (passwordError) fail(400, 'VALIDATION_ERROR', passwordError);
    const user = one(this.db, 'SELECT * FROM users WHERE id = ?', userId);
    if (!user) fail(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولًا.');
    if (!(await verifyPassword(String(currentPassword ?? ''), user.password_hash))) {
      this.#recordAttempt(user.email, meta.ip ?? null, 'failed');
      fail(400, 'INVALID_CURRENT_PASSWORD', 'كلمة المرور الحالية غير صحيحة.');
    }
    if (safeEqual(currentPassword, newPassword)) {
      fail(400, 'VALIDATION_ERROR', 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.');
    }

    run(
      this.db,
      'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
      await hashPassword(newPassword),
      nowIso(),
      user.id,
    );
    // A password change revokes every session, including the caller's.
    run(this.db, 'DELETE FROM sessions WHERE user_id = ?', user.id);
    this.#audit(user.id, 'auth.password.changed', 'users', user.id, null, meta);
    return { ok: true };
  }

  async requestEmailChange({ userId, currentPassword, newEmail }, meta = {}) {
    const normalized = normalizeEmail(newEmail);
    if (!isValidEmail(normalized)) fail(400, 'VALIDATION_ERROR', 'يرجى إدخال بريد إلكتروني صحيح.');
    const user = one(this.db, 'SELECT * FROM users WHERE id = ?', userId);
    if (!user) fail(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولًا.');
    if (!(await verifyPassword(String(currentPassword ?? ''), user.password_hash))) {
      this.#recordAttempt(user.email, meta.ip ?? null, 'failed');
      fail(400, 'INVALID_CURRENT_PASSWORD', 'كلمة المرور الحالية غير صحيحة.');
    }
    if (normalized === user.email.toLowerCase()) {
      fail(400, 'VALIDATION_ERROR', 'البريد الجديد مطابق للبريد الحالي.');
    }
    const conflict = one(
      this.db,
      'SELECT id FROM users WHERE email = ? COLLATE NOCASE AND id <> ?',
      normalized,
      user.id,
    );
    if (conflict) fail(409, 'EMAIL_IN_USE', 'هذا البريد الإلكتروني مستخدم بالفعل.');

    run(this.db, 'UPDATE users SET pending_email = ?, updated_at = ? WHERE id = ?', normalized, nowIso(), user.id);
    const url = this.#issueEmailVerification({
      user,
      purpose: 'change_email',
      newEmail: normalized,
      meta,
      subject: 'change',
    });
    return {
      pendingEmail: normalized,
      devVerificationUrl: this.config.exposeDevLinks ? url : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Profile
  // ---------------------------------------------------------------------------

  async updateProfile({ userId, fullName, phone }, meta = {}) {
    const nameError = validateFullName(fullName);
    if (nameError) fail(400, 'VALIDATION_ERROR', nameError);
    const now = nowIso();
    run(
      this.db,
      'UPDATE users SET full_name = ?, phone = ?, updated_at = ? WHERE id = ?',
      String(fullName).trim(),
      phone ? String(phone).trim().slice(0, 32) : null,
      now,
      userId,
    );
    const row = one(this.db, 'SELECT * FROM users WHERE id = ?', userId);
    this.#audit(userId, 'profile.updated', 'users', userId, null, meta);
    return profileFromRow(row);
  }

  getProfile(userId) {
    return profileFromRow(one(this.db, 'SELECT * FROM users WHERE id = ?', userId));
  }

  // ---------------------------------------------------------------------------
  // Administration
  // ---------------------------------------------------------------------------

  async listUsers(actorId) {
    this.#requireAdmin(actorId);
    const rows = many(
      this.db,
      `SELECT u.*,
        (SELECT MAX(a.created_at) FROM audit_logs a
          WHERE a.actor_id = u.id AND a.action = 'auth.login') AS last_login_at
       FROM users u
       ORDER BY u.created_at DESC`,
    );
    return rows.map((row) => ({
      ...profileFromRow(row),
      lastLoginAt: row.last_login_at ?? null,
    }));
  }

  async setUserRole({ actorId, targetId, role }, meta = {}) {
    const actor = this.#requireAdmin(actorId);
    if (!ROLES.includes(role)) fail(400, 'VALIDATION_ERROR', 'الدور المطلوب غير صالح.');
    if (targetId === actorId) {
      fail(403, 'CANNOT_MODIFY_SELF', 'لا يمكنك تعديل دورك أو صلاحياتك بنفسك.');
    }
    const target = one(this.db, 'SELECT * FROM users WHERE id = ?', targetId);
    if (!target) fail(404, 'NOT_FOUND', 'المستخدم المطلوب غير موجود.');
    if (target.role === 'super_admin' && actor.role !== 'super_admin') {
      fail(403, 'FORBIDDEN', 'لا تملك صلاحية تعديل حساب المدير الأعلى.');
    }
    if (role === 'super_admin' && actor.role !== 'super_admin') {
      fail(403, 'FORBIDDEN', 'منح دور المدير الأعلى يتطلب حساب المدير الأعلى.');
    }
    if (PRIVILEGED_ROLES.has(target.role) && !PRIVILEGED_ROLES.has(role)) {
      this.#assertNotLastAdmin(target.id);
    }
    run(this.db, 'UPDATE users SET role = ?, updated_at = ? WHERE id = ?', role, nowIso(), target.id);
    this.#audit(actorId, 'admin.user.role_changed', 'users', target.id, {
      from: target.role,
      to: role,
    }, meta);
    return this.getProfile(target.id);
  }

  async setUserStatus({ actorId, targetId, status }, meta = {}) {
    const actor = this.#requireAdmin(actorId);
    if (!STATUSES.includes(status)) fail(400, 'VALIDATION_ERROR', 'حالة الحساب غير صالحة.');
    if (targetId === actorId) {
      fail(403, 'CANNOT_MODIFY_SELF', 'لا يمكنك تعديل حالة حسابك بنفسك.');
    }
    const target = one(this.db, 'SELECT * FROM users WHERE id = ?', targetId);
    if (!target) fail(404, 'NOT_FOUND', 'المستخدم المطلوب غير موجود.');
    if (target.role === 'super_admin' && actor.role !== 'super_admin') {
      fail(403, 'FORBIDDEN', 'لا تملك صلاحية تعديل حساب المدير الأعلى.');
    }
    if (PRIVILEGED_ROLES.has(target.role) && status !== 'active') {
      this.#assertNotLastAdmin(target.id);
    }
    run(this.db, 'UPDATE users SET status = ?, updated_at = ? WHERE id = ?', status, nowIso(), target.id);
    if (status !== 'active') {
      run(this.db, 'DELETE FROM sessions WHERE user_id = ?', target.id);
    }
    this.#audit(actorId, 'admin.user.status_changed', 'users', target.id, {
      from: target.status,
      to: status,
    }, meta);
    return this.getProfile(target.id);
  }

  async listAudit(actorId, limit = 50) {
    this.#requireAdmin(actorId);
    return many(
      this.db,
      `SELECT a.*, u.full_name AS actor_name, u.email AS actor_email
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC LIMIT ?`,
      Math.max(1, Math.min(200, Number(limit) || 50)),
    );
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  #requireAdmin(userId) {
    const user = one(this.db, 'SELECT * FROM users WHERE id = ?', userId);
    if (!user) fail(401, 'UNAUTHORIZED', 'يرجى تسجيل الدخول أولًا.');
    if (!ADMIN_ROLES.has(user.role) || user.status !== 'active') {
      fail(403, 'FORBIDDEN', 'هذه العملية تتطلب صلاحيات إدارية.');
    }
    return user;
  }

  #assertNotLastAdmin(targetId) {
    const target = one(this.db, 'SELECT role FROM users WHERE id = ?', targetId);
    if (!target || !PRIVILEGED_ROLES.has(target.role)) return;
    const count = one(
      this.db,
      `SELECT COUNT(*) AS count FROM users
       WHERE role IN ('super_admin', 'admin') AND status = 'active'`,
    );
    if ((count?.count ?? 0) <= 1) {
      fail(409, 'LAST_ADMIN', 'لا يمكن إزالة آخر حساب إداري من النظام.');
    }
  }

  #createSession(user, meta = {}) {
    const token = createToken(32);
    const now = nowIso();
    const expiresAt = addMinutesIso(this.config.sessionMinutes);
    run(
      this.db,
      `INSERT INTO sessions (id, user_id, token_hash, created_at, last_seen_at, expires_at, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      uuid(),
      user.id,
      hashToken(token),
      now,
      now,
      expiresAt,
      meta.ip ?? null,
      meta.userAgent ? String(meta.userAgent).slice(0, 500) : null,
    );
    // Keep a bounded number of active sessions per account.
    run(
      this.db,
      `DELETE FROM sessions WHERE user_id = ? AND id NOT IN (
         SELECT id FROM sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 10
       )`,
      user.id,
      user.id,
    );
    return { token, expiresAt, profile: profileFromRow(user) };
  }

  #issueEmailVerification({ user, purpose, newEmail, meta, subject }) {
    this.#purgeExpiredTokens();
    const token = createToken(32);
    const now = nowIso();
    run(
      this.db,
      `INSERT INTO email_verifications
        (id, user_id, token_hash, purpose, new_email, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      uuid(),
      user.id,
      hashToken(token),
      purpose,
      newEmail ?? null,
      now,
      addMinutesIso(60 * 24),
    );
    const url = `${this.config.appOrigin}/verify-email?token=${encodeURIComponent(token)}${
      purpose === 'change_email' ? '&purpose=change' : ''
    }`;
    if (subject === 'change') {
      this.mailer.sendEmailChangeVerification({ to: newEmail || user.email, fullName: user.full_name, url });
      this.#audit(user.id, 'auth.email.change_requested', 'users', user.id, { newEmail }, meta);
    } else {
      this.mailer.sendVerificationEmail({ to: user.email, fullName: user.full_name, url });
      this.#audit(user.id, 'auth.email.verification_sent', 'users', user.id, null, meta);
    }
    return url;
  }

  #assertRateLimit(email, ip) {
    const cutoff = addMinutesIso(-SESSION_FAILURE_WINDOW_MINUTES);
    const emailIp = one(
      this.db,
      `SELECT COUNT(*) AS count FROM login_attempts
       WHERE result = 'failed' AND email = ? COLLATE NOCASE AND ip = ? AND created_at > ?`,
      email,
      ip,
      cutoff,
    );
    const ipCount = one(
      this.db,
      `SELECT COUNT(*) AS count FROM login_attempts
       WHERE result = 'failed' AND ip = ? AND created_at > ?`,
      ip,
      cutoff,
    );
    if ((emailIp?.count ?? 0) >= MAX_FAILURES_PER_EMAIL_IP || (ipCount?.count ?? 0) >= MAX_FAILURES_PER_IP) {
      fail(429, 'RATE_LIMITED', 'محاولات كثيرة جدًا. يرجى المحاولة لاحقًا.');
    }
  }

  #assertResetRateLimit(email, ip, userId) {
    const cutoff = addMinutesIso(-SESSION_FAILURE_WINDOW_MINUTES);
    const row = one(
      this.db,
      `SELECT COUNT(*) AS count FROM audit_logs
       WHERE action = 'auth.password.reset_requested'
         AND created_at > ?
         AND (ip = ? OR (? IS NOT NULL AND entity_id = ?))`,
      cutoff,
      ip,
      userId,
      userId,
    );
    if ((row?.count ?? 0) >= 3) {
      fail(429, 'RATE_LIMITED', 'تم طلب روابط كثيرة. يرجى المحاولة بعد 15 دقيقة.');
    }
    void email;
  }

  #recordAttempt(email, ip, result) {
    const now = nowIso();
    run(
      this.db,
      'INSERT INTO login_attempts (id, email, ip, result, created_at) VALUES (?, ?, ?, ?, ?)',
      uuid(),
      email,
      ip,
      result,
      now,
    );
    run(this.db, 'DELETE FROM login_attempts WHERE created_at < ?', addMinutesIso(-60 * 24));
  }

  #purgeExpiredTokens() {
    const cutoff = nowIso();
    run(this.db, 'DELETE FROM password_resets WHERE expires_at < ? OR used_at IS NOT NULL', cutoff);
    run(
      this.db,
      'DELETE FROM email_verifications WHERE expires_at < ? OR used_at IS NOT NULL',
      cutoff,
    );
    run(this.db, 'DELETE FROM sessions WHERE expires_at < ?', cutoff);
  }

  #audit(actorId, action, entityType, entityId, details, meta = {}) {
    run(
      this.db,
      `INSERT INTO audit_logs
        (id, actor_id, action, entity_type, entity_id, metadata_json, ip, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      uuid(),
      actorId ?? null,
      action,
      entityType,
      entityId ?? null,
      details ? JSON.stringify(details) : null,
      meta.ip ?? null,
      meta.userAgent ? String(meta.userAgent).slice(0, 500) : null,
      nowIso(),
    );
  }
}

/**
 * Creates (and closes) a service backed by a SQLite database. The initial
 * administrator is provisioned automatically, idempotently.
 */
export async function createAuthService({
  root = process.cwd(),
  config,
  databasePath,
  autoProvision = true,
} = {}) {
  const resolvedConfig = config || readConfig(root);
  const db = openDatabase(databasePath || resolvedConfig.databasePath);
  const service = new AuthService({ db, config: resolvedConfig });
  if (autoProvision) await service.ensureInitialAdmin();
  return { service, db, config: resolvedConfig };
}

export function readCredentialsFile(file) {
  try {
    if (!fs.existsSync(file)) return null;
    const raw = fs.readFileSync(file, 'utf8');
    const email = /^\s*(?:Login Email|Email|البريد)\s*:\s*(\S+)\s*$/im.exec(raw)?.[1];
    const password = /^\s*(?:Password|كلمة المرور)\s*:\s*(\S+)\s*$/im.exec(raw)?.[1];
    if (!email || !password) return null;
    return { email: normalizeEmail(email), password };
  } catch {
    return null;
  }
}

export function writeCredentialsFile(config, { email, password, created }) {
  fs.mkdirSync(config.secretsDir, { recursive: true, mode: 0o700 });
  const file = path.join(config.secretsDir, 'initial-admin-credentials.txt');
  if (fs.existsSync(file)) return file;
  const contents = `# Generated initial administrator credentials — KEEP PRIVATE
# This file is git-ignored and must never be committed.
# This login identity is backed by the configured auth provider; it does NOT
# prove that a deliverable mailbox exists for it.

Application: ${config.appName}
Provider: ${config.supabaseServiceRoleKey ? 'supabase' : 'local'}
Created: ${created}
Login Email: ${email}
Password: ${password}

# Sign in at: ${config.appOrigin}/login
# Change this password immediately after the first login (Profile → Password).
`;
  fs.writeFileSync(file, contents, { mode: 0o600 });
  return file;
}
