import {
  createHash,
  randomBytes,
  randomInt,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

/**
 * Password hashing parameters. The format is self-describing so the cost can
 * be raised later without invalidating existing hashes:
 *   scrypt$<N>$<r>$<p>$<salt-base64>$<hash-base64>
 */
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;

export const PASSWORD_MIN_LENGTH = 10;

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(email) {
  const normalized = normalizeEmail(email);
  return normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

export function validatePassword(password) {
  const value = String(password ?? '');
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `كلمة المرور يجب أن لا تقل عن ${PASSWORD_MIN_LENGTH} أحرف`;
  }
  if (value.length > 128) {
    return 'كلمة المرور طويلة جدًا';
  }
  if (!/[A-Za-z\u0600-\u06FF]/.test(value) || !/[0-9]/.test(value)) {
    return 'كلمة المرور يجب أن تحتوي على حرف ورقم على الأقل';
  }
  return null;
}

export function validateFullName(name) {
  const value = String(name ?? '').trim();
  if (value.length < 3 || value.length > 120) {
    return 'يرجى إدخال الاسم الكامل (3 أحرف على الأقل)';
  }
  return null;
}

/**
 * Normalises a phone number (Arabic-Indic digits, spaces, dashes) and checks it
 * holds 8–15 digits with an optional leading +. Returns { value } or { error }.
 */
export function normalizePhone(raw, label = 'رقم الجوال') {
  const value = String(raw ?? '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-().]/g, '');
  if (!value) return { error: `يرجى إدخال ${label}` };
  if (!/^\+?\d{8,15}$/.test(value)) return { error: `${label} غير صحيح — أدخل من 8 إلى 15 رقمًا` };
  return { value };
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(String(password), salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return [
    'scrypt',
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString('base64'),
    derived.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password, stored) {
  try {
    const parts = String(stored ?? '').split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, nRaw, rRaw, pRaw, saltRaw, hashRaw] = parts;
    const n = Number(nRaw);
    const r = Number(rRaw);
    const p = Number(pRaw);
    if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
    const salt = Buffer.from(saltRaw, 'base64');
    const expected = Buffer.from(hashRaw, 'base64');
    const actual = await scrypt(String(password), salt, expected.length, {
      N: n,
      r,
      p,
      maxmem: SCRYPT_MAXMEM,
    });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createToken(byteLength = 32) {
  return randomBytes(byteLength).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function uuid() {
  return cryptoRandomUuid();
}

function cryptoRandomUuid() {
  // `crypto.randomUUID` exists on Node 19+, but this keeps the helper explicit.
  const bytes = randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}:,.?';

function pick(alphabet) {
  return alphabet[randomInt(0, alphabet.length)];
}

/**
 * Cryptographically secure password generator (at least 24 characters).
 * Guarantees at least one upper-case, lower-case, digit and symbol.
 */
export function generatePassword(length = 32) {
  const size = Math.max(24, length);
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  const pool = UPPER + LOWER + DIGITS + SYMBOLS;
  while (chars.length < size) chars.push(pick(pool));
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

export function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function nowIso() {
  return new Date().toISOString();
}

export function addMinutesIso(minutes) {
  return new Date(Date.now() + minutes * 60_000).toISOString();
}

export function isExpired(iso) {
  if (!iso) return true;
  const time = Date.parse(iso);
  return !Number.isFinite(time) || time <= Date.now();
}
