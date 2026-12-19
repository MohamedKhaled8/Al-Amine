import { env } from '../config/env';
import * as mock from '../mock/mockStore';
import { getSupabaseClient } from '../supabase/supabaseClient';
import type { QueryOptions, Row } from '../mock/mockStore';

/**
 * Live data store used by every dashboard screen.
 *
 * With the local backend (the default) the shared collections — students,
 * teachers, attendance, payments, library, reciters — are loaded from and
 * written to the server database (`/api/data`), and polled so changes made on
 * another device show up within seconds. Monthly reports are computed from the
 * real attendance and payment rows instead of fixed demo numbers.
 *
 * With Supabase (`VITE_AUTH_PROVIDER=supabase`, or URL + anon key set) the
 * same collections live in `public.app_records` and files in the public
 * `library` Storage bucket (migration 0004), guarded by the same role rules.
 *
 * Only the explicit demo provider (`VITE_AUTH_PROVIDER=demo`) keeps the old
 * browser-only demo dataset.
 */

export type { QueryOptions, Row };

export const SERVER_COLLECTIONS = [
  'students',
  'teachers',
  'attendance',
  'teacherSessions',
  'payments',
  'library',
  'reciters',
] as const;
type ServerCollection = (typeof SERVER_COLLECTIONS)[number];

const DERIVED = ['attendanceSummary', 'monthlyStats'] as const;
type DerivedCollection = (typeof DERIVED)[number];

export type CollectionName = ServerCollection | DerivedCollection | 'users' | 'loginActivity';

const POLL_MS = 8000;

type Backend = 'local' | 'supabase' | 'off';

function pickBackend(): Backend {
  const explicit = env.authProvider;
  const hasSupabase = Boolean(env.supabaseUrl && env.supabaseAnonKey);
  if (explicit === 'demo') return 'off';
  if (explicit === 'local') return 'local';
  if (explicit === 'supabase') return hasSupabase ? 'supabase' : 'off';
  return hasSupabase ? 'supabase' : 'local';
}

export const BACKEND: Backend = pickBackend();
export const LIVE_MODE = BACKEND !== 'off';
const SUPABASE = BACKEND === 'supabase';
const BUCKET = 'library';
const RECORDS = 'app_records';

const isServer = (name: string): name is ServerCollection =>
  LIVE_MODE && (SERVER_COLLECTIONS as readonly string[]).includes(name);
const isDerived = (name: string): name is DerivedCollection =>
  LIVE_MODE && (DERIVED as readonly string[]).includes(name);

/* ------------------------------------------------------------------ state */

const data: Record<ServerCollection, Row[]> = {
  students: [],
  teachers: [],
  attendance: [],
  teacherSessions: [],
  payments: [],
  library: [],
  reciters: [],
};
const versions = new Map<string, number>();
const listeners = new Set<() => void>();
let serverVersion = -1;
let ready = !LIVE_MODE;
let lastError: string | null = null;

function touch(names: readonly string[]): void {
  names.forEach((n) => versions.set(n, (versions.get(n) ?? 0) + 1));
  listeners.forEach((l) => l());
}

mock.subscribeStore(() => listeners.forEach((l) => l()));

export function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isReady(): boolean {
  return ready;
}

export function storeError(): string | null {
  return lastError;
}

export function collectionVersion(name: CollectionName): number {
  if (isDerived(name)) {
    return (versions.get('attendance') ?? 0) * 1e6 + (versions.get('payments') ?? 0) * 1e3 + (versions.get('students') ?? 0);
  }
  if (isServer(name)) return (versions.get(name) ?? 0) + (ready ? 0.5 : 0);
  return mock.collectionVersion(name as mock.CollectionName);
}

/* --------------------------------------------------------------- network */

class StoreError extends Error {
  say: string;
  constructor(message: string) {
    super(message);
    this.say = message;
  }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = env.authApiUrl || '/api';
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new StoreError('تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new StoreError(payload?.error?.message || 'تعذّر تنفيذ العملية.');
  }
  return payload as T;
}

/* -------------------------------------------------------------- supabase */

// app_records is newer than the generated Database types, so it is queried untyped.
const sb = (): any => getSupabaseClient();

function sbFail(error: { message?: string; code?: string } | null, fallback: string): never {
  const raw = error?.message ?? '';
  if (/row-level security|permission denied|not authorized|Unauthorized/i.test(raw) || error?.code === '42501') {
    throw new StoreError('ليست لديك صلاحية لتنفيذ هذه العملية.');
  }
  if (/app_records|app_data_version|does not exist|schema cache/i.test(raw)) {
    throw new StoreError('جداول البيانات غير موجودة على Supabase بعد — شغّل ملف الترحيل 0004.');
  }
  if (/Failed to fetch|NetworkError|network/i.test(raw)) {
    throw new StoreError('تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مرة أخرى.');
  }
  throw new StoreError(fallback);
}

async function sbVersion(): Promise<number> {
  const { data: v, error } = await sb().rpc('app_data_version');
  if (error) sbFail(error, 'تعذّر قراءة حالة البيانات.');
  return Number(v) || 0;
}

async function sbSnapshot(): Promise<{ version: number; collections: Record<string, Row[]> }> {
  const version = await sbVersion();
  const collections: Record<string, Row[]> = {};
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data: rows, error } = await sb()
      .from(RECORDS)
      .select('collection,id,data,created_at')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) sbFail(error, 'تعذّر تحميل البيانات.');
    (rows ?? []).forEach((r: { collection: string; id: string; data: Row }) => {
      (collections[r.collection] ??= []).push({ ...(r.data ?? {}), id: r.id });
    });
    if (!rows || rows.length < PAGE) break;
  }
  return { version, collections };
}

async function sbAccessToken(): Promise<string> {
  const { data: s } = await sb().auth.getSession();
  const token = s?.session?.access_token;
  if (!token) throw new StoreError('انتهت الجلسة. سجّل الدخول مرة أخرى.');
  return token;
}

/* ---------------------------------------------------------- shared loads */

async function fetchSnapshot(): Promise<{ version: number; collections: Record<string, Row[]> }> {
  return SUPABASE ? sbSnapshot() : api('/data');
}

async function fetchVersion(): Promise<number> {
  return SUPABASE ? sbVersion() : (await api<{ version: number }>('/data/version')).version;
}

async function loadSnapshot(): Promise<void> {
  const snap = await fetchSnapshot();
  SERVER_COLLECTIONS.forEach((name) => {
    data[name] = Array.isArray(snap.collections?.[name]) ? snap.collections[name] : [];
  });
  serverVersion = snap.version;
  ready = true;
  lastError = null;
  touch(SERVER_COLLECTIONS);
}

let pollTimer: number | null = null;
let syncUsers = 0;

async function poll(): Promise<void> {
  try {
    const version = await fetchVersion();
    if (version !== serverVersion) await loadSnapshot();
  } catch (error) {
    lastError = (error as StoreError).say ?? null;
  }
}

/** Starts loading + polling; returns a stop function. Safe to call many times. */
export function startLiveSync(): () => void {
  if (!LIVE_MODE) return () => undefined;
  syncUsers += 1;
  if (syncUsers === 1) {
    loadSnapshot().catch((error) => {
      lastError = (error as StoreError).say ?? 'تعذّر تحميل البيانات.';
      ready = true;
      touch(SERVER_COLLECTIONS);
    });
    pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void poll();
    }, POLL_MS);
    window.addEventListener('focus', onFocus);
  }
  return () => {
    syncUsers -= 1;
    if (syncUsers === 0) {
      if (pollTimer) window.clearInterval(pollTimer);
      pollTimer = null;
      window.removeEventListener('focus', onFocus);
    }
  };
}

function onFocus(): void {
  void poll();
}

/** Clears cached rows after sign-out so the next account never sees them. */
export function clearLiveData(): void {
  if (!LIVE_MODE) return;
  SERVER_COLLECTIONS.forEach((name) => {
    data[name] = [];
  });
  serverVersion = -1;
  ready = false;
  touch(SERVER_COLLECTIONS);
}

/* ------------------------------------------------------- derived reports */

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

let derivedCache: { key: string; summary: Row[]; monthly: Row[] } | null = null;

function derived(): { summary: Row[]; monthly: Row[] } {
  const key = String(collectionVersion('attendanceSummary'));
  if (derivedCache?.key === key) return derivedCache;

  const students = new Map(data.students.map((s) => [s.id, s]));
  const summary = new Map<string, Row>();
  const months = new Map<string, Row & { _dates: Set<string>; _students: Set<string> }>();

  const monthRow = (month: string) => {
    let row = months.get(month);
    if (!row) {
      const m = Number(month.slice(5, 7));
      row = {
        id: `ms-${month}`,
        month,
        label: AR_MONTHS[m - 1] ?? month,
        present: 0,
        absent: 0,
        late: 0,
        revenue: 0,
        sessions: 0,
        students: 0,
        _dates: new Set<string>(),
        _students: new Set<string>(),
      };
      months.set(month, row);
    }
    return row;
  };

  data.attendance.forEach((a) => {
    const date = String(a.date || '');
    if (date.length < 7 || !a.studentId) return;
    const month = date.slice(0, 7);
    const sid = String(a.studentId);
    const id = `sum-${sid}-${month}`;
    const student = students.get(sid);
    const row =
      summary.get(id) ??
      ({
        id,
        studentId: sid,
        studentName: a.studentName || student?.name || '',
        level: a.level || student?.level || '',
        month,
        present: 0,
        absent: 0,
        late: 0,
      } as Row);
    const status = String(a.status || '');
    const bucket = status === 'غائب' ? 'absent' : status === 'متأخر' ? 'late' : status === 'حاضر' ? 'present' : null;
    if (bucket) row[bucket] += 1;
    summary.set(id, row);

    const m = monthRow(month);
    if (bucket === 'absent') m.absent += 1;
    else if (bucket) m.present += 1;
    if (bucket === 'late') m.late += 1;
    m._dates.add(date);
    m._students.add(sid);
  });

  data.payments.forEach((p) => {
    const month = String(p.month || p.date || '').slice(0, 7);
    if (month.length < 7 || p.status !== 'مدفوع') return;
    monthRow(month).revenue += Number(p.amount) || 0;
  });

  const monthly = [...months.values()]
    .sort((a, b) => String(a.month).localeCompare(String(b.month)))
    .slice(-6)
    .map(({ _dates, _students, ...row }) => ({ ...row, sessions: _dates.size, students: _students.size }));

  derivedCache = { key, summary: [...summary.values()], monthly };
  return derivedCache;
}

/* ------------------------------------------------------------------ reads */

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a ?? '').localeCompare(String(b ?? ''));
}

function matches(row: Row, filters?: Row): boolean {
  if (!filters) return true;
  return Object.entries(filters).every(([field, expected]) => {
    if (expected === undefined || expected === null) return true;
    const value = row[field];
    if (Array.isArray(expected)) return expected.includes(value);
    if (typeof expected === 'object') {
      const spec = expected as Record<string, unknown>;
      if (Array.isArray(spec.in)) return (spec.in as unknown[]).includes(value);
      if ('ne' in spec) return value !== spec.ne;
      if ('gte' in spec) return compare(value, spec.gte) >= 0;
      if ('lte' in spec) return compare(value, spec.lte) <= 0;
      if ('like' in spec) return String(value ?? '').includes(String(spec.like));
      return true;
    }
    return value === expected;
  });
}

function baseRows(name: CollectionName): Row[] {
  if (isServer(name)) return data[name];
  if (isDerived(name)) return name === 'monthlyStats' ? derived().monthly : derived().summary;
  return mock.getRows(name as mock.CollectionName);
}

export function queryRows(name: CollectionName, options: QueryOptions = {}): Row[] {
  let rows = [...baseRows(name)];
  if (options.filters) rows = rows.filter((row) => matches(row, options.filters));
  if (options.order) {
    const desc = options.order.startsWith('-');
    const field = desc ? options.order.slice(1) : options.order;
    rows.sort((a, b) => (desc ? compare(b[field], a[field]) : compare(a[field], b[field])));
  }
  if (typeof options.limit === 'number') rows = rows.slice(0, options.limit);
  return rows;
}

export const countRows = (name: CollectionName, filters?: Row): number =>
  queryRows(name, { filters }).length;

export const sumRows = (name: CollectionName, field: string, filters?: Row): number =>
  queryRows(name, { filters }).reduce((t, r) => t + (Number(r[field]) || 0), 0);

export function groupRows(
  name: CollectionName,
  field: string,
  options: { agg?: 'count' | 'sum'; field?: string; filters?: Row } = {},
): { key: string; count: number; value: number }[] {
  const buckets = new Map<string, { count: number; value: number }>();
  queryRows(name, { filters: options.filters }).forEach((row) => {
    const key = String(row[field] ?? '');
    const b = buckets.get(key) ?? { count: 0, value: 0 };
    b.count += 1;
    b.value += options.agg === 'sum' && options.field ? Number(row[options.field]) || 0 : 1;
    buckets.set(key, b);
  });
  return [...buckets.entries()]
    .map(([key, b]) => ({ key, count: b.count, value: b.value }))
    .sort((a, b) => b.count - a.count);
}

/* ----------------------------------------------------------------- writes */

function readOnly(name: string): never {
  throw new StoreError(`«${name}» تُحسب تلقائيًا من سجلات الحضور والمدفوعات ولا تُعدَّل يدويًا.`);
}

function tempId(name: string): string {
  const r = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  return `${name.slice(0, 3)}-${r}`;
}

function applyLocal(name: ServerCollection, rows: Row[]): void {
  const list = [...data[name]];
  rows.forEach((row) => {
    const i = list.findIndex((r) => r.id === row.id);
    if (i >= 0) list[i] = { ...list[i], ...row };
    else list.unshift(row);
  });
  data[name] = list;
  touch([name]);
}

async function afterWrite(version: number | undefined): Promise<void> {
  // another client may have written in between — refetch when we skipped a version
  if (typeof version === 'number' && version !== serverVersion + 1) await loadSnapshot();
  else if (typeof version === 'number') serverVersion = version;
}

export async function saveRows(name: CollectionName, values: readonly Row[], idField = 'id'): Promise<Row[]> {
  if (isDerived(name)) readOnly(name);
  if (!isServer(name)) return mock.insertRows(name as mock.CollectionName, values, { idField });
  const prepared = values.map((v) => {
    const existing = idField !== 'id' && v[idField] ? data[name].find((r) => r[idField] === v[idField]) : null;
    return { ...v, id: v.id ?? existing?.id ?? tempId(name) };
  });
  const snapshot = data[name];
  applyLocal(name, prepared);
  try {
    if (SUPABASE) {
      // a patch carries only changed fields: store the merged record
      const before = new Map(snapshot.map((r) => [r.id, r]));
      const full = prepared.map((row) => ({ ...(before.get(row.id) ?? {}), ...row }));
      const { error } = await sb()
        .from(RECORDS)
        .upsert(full.map(({ id, ...rest }) => ({ collection: name, id: String(id), data: { ...rest, id } })), {
          onConflict: 'collection,id',
        });
      if (error) sbFail(error, 'تعذّر حفظ البيانات.');
      await afterWrite(await sbVersion());
      return full;
    }
    const res = await api<{ rows: Row[]; version: number }>(`/data/${name}`, {
      method: 'POST',
      body: JSON.stringify(prepared),
    });
    applyLocal(name, res.rows);
    await afterWrite(res.version);
    return res.rows;
  } catch (error) {
    data[name] = snapshot;
    touch([name]);
    throw error;
  }
}

export async function saveRow(name: CollectionName, values: Row): Promise<Row> {
  if (!isServer(name) && !isDerived(name)) return mock.insertRow(name as mock.CollectionName, values);
  const [row] = await saveRows(name, [values]);
  return row as Row;
}

export async function patchRow(name: CollectionName, id: string, patch: Row): Promise<Row | null> {
  if (isDerived(name)) readOnly(name);
  if (!isServer(name)) return mock.updateRow(name as mock.CollectionName, id, patch);
  const [row] = await saveRows(name, [{ ...patch, id }]);
  return row ?? null;
}

export async function deleteRow(name: CollectionName, id: string): Promise<boolean> {
  if (isDerived(name)) readOnly(name);
  if (!isServer(name)) return mock.removeRow(name as mock.CollectionName, id);
  const snapshot = data[name];
  data[name] = snapshot.filter((r) => r.id !== id);
  touch([name]);
  try {
    if (SUPABASE) {
      const { error } = await sb().from(RECORDS).delete().eq('collection', name).eq('id', id);
      if (error) sbFail(error, 'تعذّر حذف السجل.');
      await afterWrite(await sbVersion());
      return true;
    }
    const res = await api<{ ok: boolean; version: number }>(`/data/${name}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await afterWrite(res.version);
    return res.ok;
  } catch (error) {
    data[name] = snapshot;
    touch([name]);
    throw error;
  }
}

/* ---------------------------------------------------------------- uploads */

export interface UploadedFile {
  readonly id: string;
  readonly url: string;
  readonly name: string;
  readonly mime: string;
  readonly size: number;
  /** what deletes this exact file later: the Storage object path, or the local file id */
  readonly storagePath: string;
}

export interface UploadOptions {
  /** logical folder (local server metadata, Supabase path prefix) */
  readonly folder?: string;
  /** exact Supabase object path; overrides `folder` there */
  readonly path?: string;
  readonly onProgress?: (ratio: number) => void;
}

/** Uploads one file with progress (0–1). Falls back to a local object URL in demo mode. */
export function uploadFile(
  file: File,
  options: UploadOptions = {},
): Promise<UploadedFile> {
  if (!LIVE_MODE) {
    const id = tempId('file');
    return Promise.resolve({
      id,
      url: URL.createObjectURL(file),
      name: file.name,
      mime: file.type,
      size: file.size,
      storagePath: id,
    });
  }
  if (SUPABASE) return uploadToStorage(file, options);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${env.authApiUrl || '/api'}/files`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
    if (options.folder) xhr.setRequestHeader('X-Folder', encodeURIComponent(options.folder));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) options.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let payload: any = {};
      try {
        payload = JSON.parse(xhr.responseText);
      } catch {
        /* ignore */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve({ ...payload, storagePath: payload.id } as UploadedFile);
      else reject(new StoreError(payload?.error?.message || 'تعذّر رفع الملف.'));
    };
    xhr.onerror = () => reject(new StoreError('انقطع الاتصال أثناء رفع الملف.'));
    xhr.send(file);
  });
}

export function safeSegment(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'file';
}

/**
 * Uploads straight to the Supabase "library" bucket over its REST endpoint
 * (XHR, so the progress bar still works) and returns the public URL.
 */
async function uploadToStorage(
  file: File,
  options: UploadOptions,
): Promise<UploadedFile> {
  const token = await sbAccessToken();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  const ext = (file.name.match(/\.[A-Za-z0-9]{1,8}$/)?.[0] ?? '').toLowerCase();
  const month = new Date().toISOString().slice(0, 7);
  const objectPath = options.path ?? `${safeSegment(options.folder || 'misc')}/${month}/${id}${ext}`;
  const base = env.supabaseUrl.replace(/\/$/, '');
  const encoded = objectPath.split('/').map(encodeURIComponent).join('/');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base}/storage/v1/object/${BUCKET}/${encoded}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', env.supabaseAnonKey);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', 'max-age=31536000');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) options.onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          id,
          url: `${base}/storage/v1/object/public/${BUCKET}/${encoded}`,
          name: file.name,
          mime: file.type,
          size: file.size,
          storagePath: objectPath,
        });
        return;
      }
      let message = '';
      try {
        message = JSON.parse(xhr.responseText)?.message ?? '';
      } catch {
        /* ignore */
      }
      if (xhr.status === 413 || /maximum allowed size|too large/i.test(message)) {
        reject(new StoreError('حجم الملف أكبر من الحد المسموح في مساحة التخزين على Supabase.'));
      } else if (/mime type/i.test(message)) {
        reject(new StoreError('نوع الملف غير مسموح — ارفع صوتاً أو فيديو أو صورة.'));
      } else if (xhr.status === 403 || /row-level security|Unauthorized/i.test(message)) {
        reject(new StoreError('ليست لديك صلاحية رفع الملفات.'));
      } else if (/Bucket not found/i.test(message)) {
        reject(new StoreError('مساحة التخزين «library» غير موجودة على Supabase — شغّل ملف الترحيل 0004.'));
      } else {
        reject(new StoreError('تعذّر رفع الملف.'));
      }
    };
    xhr.onerror = () => reject(new StoreError('انقطع الاتصال أثناء رفع الملف.'));
    xhr.send(file);
  });
}
