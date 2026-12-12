import attendanceSeed from '../seed/attendance.json';
import attendanceSummarySeed from '../seed/attendanceSummary.json';
import librarySeed from '../seed/library.json';
import monthlyStatsSeed from '../seed/monthlyStats.json';
import paymentsSeed from '../seed/payments.json';
import studentsSeed from '../seed/students.json';
import teacherSessionsSeed from '../seed/teacherSessions.json';
import teachersSeed from '../seed/teachers.json';
import { MOCK_LOGIN_ACTIVITY } from './mockLoginActivity';
import { MOCK_USERS } from './mockUsers';
import { ROLE_LABEL } from './mockRoles';

/**
 * In-memory (localStorage backed) mock database.
 *
 * Everything the dashboard reads goes through this module, so replacing it with
 * real Supabase repositories later is a matter of swapping the implementation
 * behind `mockQuery` / `insertRow` / `countRows` / `sumRows` / `groupRows`.
 */

export type Row = Record<string, any>;

export const COLLECTION_NAMES = [
  'students',
  'teachers',
  'attendance',
  'attendanceSummary',
  'teacherSessions',
  'payments',
  'monthlyStats',
  'library',
  'users',
  'loginActivity',
] as const;

export type CollectionName = (typeof COLLECTION_NAMES)[number];

export interface QueryOptions {
  readonly order?: string;
  readonly filters?: Row;
  readonly limit?: number;
}

const STORAGE_KEY = 'alamin-mock-db';
const DATA_VERSION = 1;

/* ------------------------------------------------------------------ utils */

function localDateISO(date = new Date()): string {
  const p = (x: number) => String(x).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function nowISO(): string {
  return new Date().toISOString();
}

function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  return `${prefix}-${random}`;
}

/** seed rows are `{ id, createdAt, updatedAt, data: {...} }` — flatten them */
function flatten(record: any): Row {
  const data = record && typeof record === 'object' && record.data ? record.data : {};
  return {
    ...data,
    id: record?.id ?? data.id,
    createdAt: record?.createdAt ?? null,
    updatedAt: record?.updatedAt ?? null,
  };
}

function flattenSeed(seed: unknown): Row[] {
  const list = Array.isArray(seed) ? seed : [];
  return list.map(flatten);
}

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

/* ------------------------------------------------------------------ seed */

function buildSeed(): Record<CollectionName, Row[]> {
  const today = localDateISO();
  const students = flattenSeed(studentsSeed);

  // today's attendance so "حضور اليوم" is always populated for demos
  const statuses = ['حاضر', 'حاضر', 'حاضر', 'متأخر', 'حاضر', 'غائب'];
  const todayAttendance: Row[] = students.map((student, index) => ({
    id: `att-${today}-${student.id}`,
    date: today,
    studentId: student.id,
    studentName: student.name,
    level: student.level,
    teacherName: student.teacherName,
    status: statuses[index % statuses.length] ?? 'حاضر',
    createdAt: nowISO(),
    updatedAt: nowISO(),
  }));

  const seededAttendance = flattenSeed(attendanceSeed).filter((row) => row.date !== today);

  const users: Row[] = MOCK_USERS.map((user) => ({
    id: user.id,
    fullName: user.fullName,
    name: user.fullName,
    email: user.email,
    password: user.password,
    role: user.role,
    roleLabel: ROLE_LABEL[user.role] ?? user.role,
    status: user.status,
    phone: user.phone,
    halaqa: user.halaqa,
    accountType: user.accountType,
    joined: user.joined,
    lastLogin: user.lastLogin,
    loginCount: user.loginCount,
    twoFactor: user.twoFactor,
    demo: user.demo,
    permissions: user.permissions,
    createdAt: `${user.joined}T08:00:00`,
    updatedAt: nowISO(),
  }));

  return {
    students,
    teachers: flattenSeed(teachersSeed),
    attendance: [...todayAttendance, ...seededAttendance],
    attendanceSummary: flattenSeed(attendanceSummarySeed),
    teacherSessions: flattenSeed(teacherSessionsSeed),
    payments: flattenSeed(paymentsSeed),
    monthlyStats: flattenSeed(monthlyStatsSeed),
    library: flattenSeed(librarySeed),
    users,
    loginActivity: MOCK_LOGIN_ACTIVITY.map((entry) => ({ ...entry })),
  };
}

/* ------------------------------------------------------------------ state */

let data: Record<CollectionName, Row[]> = buildSeed();
let seedDay = localDateISO();

const versions = new Map<CollectionName, number>();
const listeners = new Set<() => void>();

function notify(name: CollectionName): void {
  versions.set(name, (versions.get(name) ?? 0) + 1);
  listeners.forEach((listener) => listener());
}

function persist(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: DATA_VERSION, day: seedDay, data }),
    );
  } catch {
    /* storage may be unavailable (private mode) — the mock keeps working in memory */
  }
}

function hydrate(): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { version?: number; day?: string; data?: unknown };
    if (parsed.version !== DATA_VERSION) return;
    if (parsed.day !== localDateISO()) return; // regenerate today's attendance
    const stored = parsed.data as Record<string, Row[]> | undefined;
    if (!stored || !Array.isArray(stored.students) || stored.students.length === 0) return;
    const merged = { ...data };
    (Object.keys(merged) as CollectionName[]).forEach((name) => {
      const rows = stored[name];
      if (Array.isArray(rows)) merged[name] = rows;
    });
    data = merged;
    seedDay = parsed.day;
  } catch {
    /* ignore malformed storage */
  }
}

hydrate();

/* ------------------------------------------------------------------ reads */

export function subscribeStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function collectionVersion(name: CollectionName): number {
  return versions.get(name) ?? 0;
}

export function getRows(name: CollectionName): Row[] {
  const rows = data[name];
  if (!rows) {
    data[name] = [];
    return data[name];
  }
  return rows;
}

export function queryRows(name: CollectionName, options: QueryOptions = {}): Row[] {
  let rows = [...getRows(name)];

  if (options.filters) rows = rows.filter((row) => matches(row, options.filters));

  if (options.order) {
    const descending = options.order.startsWith('-');
    const field = descending ? options.order.slice(1) : options.order;
    rows.sort((a, b) => (descending ? compare(b[field], a[field]) : compare(a[field], b[field])));
  }

  if (typeof options.limit === 'number') rows = rows.slice(0, options.limit);
  return rows;
}

export function countRows(name: CollectionName, filters?: Row): number {
  return queryRows(name, { filters }).length;
}

export function sumRows(name: CollectionName, field: string, filters?: Row): number {
  return queryRows(name, { filters }).reduce((total, row) => total + (Number(row[field]) || 0), 0);
}

export function groupRows(
  name: CollectionName,
  field: string,
  options: { agg?: 'count' | 'sum'; field?: string; filters?: Row } = {},
): { key: string; count: number; value: number }[] {
  const buckets = new Map<string, { count: number; value: number }>();
  queryRows(name, { filters: options.filters }).forEach((row) => {
    const key = String(row[field] ?? '');
    const bucket = buckets.get(key) ?? { count: 0, value: 0 };
    bucket.count += 1;
    bucket.value += options.agg === 'sum' && options.field ? Number(row[options.field]) || 0 : 1;
    buckets.set(key, bucket);
  });
  return [...buckets.entries()]
    .map(([key, bucket]) => ({ key, count: bucket.count, value: bucket.value }))
    .sort((a, b) => b.count - a.count);
}

/* ----------------------------------------------------------------- writes */

export function insertRow(name: CollectionName, values: Row): Row {
  const now = nowISO();
  const row: Row = {
    ...values,
    id: values.id ?? newId(name.slice(0, 3)),
    createdAt: values.createdAt ?? now,
    updatedAt: now,
  };
  const rows = getRows(name);
  const index = rows.findIndex((existing) => existing.id === row.id);
  if (index >= 0) rows[index] = { ...(rows[index] ?? {}), ...row };
  else rows.unshift(row);
  notify(name);
  persist();
  return row;
}

export function insertRows(
  name: CollectionName,
  values: readonly Row[],
  options: { idField?: string } = {},
): Row[] {
  const idField = options.idField ?? 'id';
  const now = nowISO();
  const rows = getRows(name);
  const written = values.map((value) => {
    const row: Row = {
      ...value,
      id: value[idField] ?? value.id ?? newId(name.slice(0, 3)),
      createdAt: value.createdAt ?? now,
      updatedAt: now,
    };
    const index = rows.findIndex(
      (existing) => existing.id === row.id || (value[idField] && existing[idField] === value[idField]),
    );
    if (index >= 0) rows[index] = { ...(rows[index] ?? {}), ...row };
    else rows.unshift(row);
    return row;
  });
  notify(name);
  persist();
  return written;
}

export function updateRow(name: CollectionName, id: string, patch: Row): Row | null {
  const rows = getRows(name);
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return null;
  const current = rows[index] ?? {};
  const next: Row = { ...current, ...patch, id, updatedAt: nowISO() };
  rows[index] = next;
  notify(name);
  persist();
  return next;
}

export function removeRow(name: CollectionName, id: string): boolean {
  const rows = getRows(name);
  const next = rows.filter((row) => row.id !== id);
  if (next.length === rows.length) return false;
  data[name] = next;
  notify(name);
  persist();
  return true;
}

export function resetMockDb(): void {
  data = buildSeed();
  seedDay = localDateISO();
  versions.clear();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((listener) => listener());
}

/* ------------------------------------------------------- tester shortcuts */

if (typeof window !== 'undefined') {
  (window as any).__alaminMock = {
    reset: resetMockDb,
    snapshot: () => JSON.parse(JSON.stringify(data)) as Record<CollectionName, Row[]>,
  };
}
