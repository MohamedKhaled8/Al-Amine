import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import { AuthError } from './service.mjs';

/**
 * Shared application data (students, attendance, payments, library, …).
 *
 * Every record is stored as a JSON document in the same SQLite file as the
 * auth tables, so the dashboard reads real, persisted rows instead of the old
 * browser-only demo data. Uploaded media live on disk under `.data/uploads`.
 */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS records (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  rel_path TEXT NOT NULL,
  folder TEXT,
  uploaded_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS site_content (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

const STAFF = ['super_admin', 'admin', 'supervisor', 'teacher'];
const MANAGERS = ['super_admin', 'admin', 'supervisor'];
const ADMINS = ['super_admin', 'admin'];

/** collection → roles allowed to write it */
export const WRITE_ROLES = {
  students: STAFF,
  teachers: MANAGERS,
  attendance: STAFF,
  teacherSessions: MANAGERS,
  payments: ADMINS,
  library: STAFF,
  reciters: STAFF,
};

/** collections every signed-in account may read (students see only these) */
const PUBLIC_READ = new Set(['library', 'reciters']);

export const COLLECTIONS = Object.keys(WRITE_ROLES);

/** editable public pages */
export const SITE_CONTENT_IDS = ['student-home'];

const MAX_ROWS_PER_WRITE = 2000;

const MEDIA_LIMITS = [
  { prefix: 'audio/', max: 500 * 1024 * 1024 },
  { prefix: 'video/', max: 1024 * 1024 * 1024 },
  { prefix: 'image/', max: 15 * 1024 * 1024 },
];

const EXT_BY_MIME = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/webm': '.weba',
  'audio/flac': '.flac',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

const nowIso = () => new Date().toISOString();
const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;
const fail = (status, code, message) => {
  throw new AuthError(status, code, message);
};

function parseRow(row) {
  let data = {};
  try {
    data = JSON.parse(row.data);
  } catch {
    data = {};
  }
  return { ...data, id: row.id, createdAt: row.created_at, updatedAt: row.updated_at };
}

function cleanValues(values) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) {
    fail(400, 'VALIDATION_ERROR', 'بيانات السجل غير صالحة.');
  }
  const out = {};
  for (const [key, value] of Object.entries(values)) {
    if (key === 'id' || key === 'createdAt' || key === 'updatedAt') continue;
    if (key.startsWith('__')) continue;
    out[key] = value;
  }
  return out;
}

export class DataService {
  constructor({ db, config }) {
    this.db = db;
    this.config = config;
    const dataDir =
      config.databasePath && config.databasePath !== ':memory:'
        ? path.dirname(config.databasePath)
        : path.join(config.root, '.data');
    this.uploadsDir = path.join(dataDir, 'uploads');
    db.exec(SCHEMA);
  }

  // ------------------------------------------------------------ site content
  // Editable copy of the public pages (e.g. the student home). Anyone may read
  // it; only admins may change it.

  getSiteContent(id) {
    const key = String(id || '');
    if (!SITE_CONTENT_IDS.includes(key)) fail(404, 'NOT_FOUND', 'المحتوى المطلوب غير موجود.');
    const row = this.db.prepare('SELECT data, updated_at FROM site_content WHERE id = ?').get(key);
    if (!row) return { id: key, data: {}, updatedAt: null };
    let parsed = {};
    try {
      parsed = JSON.parse(row.data);
    } catch {
      parsed = {};
    }
    return { id: key, data: parsed, updatedAt: row.updated_at };
  }

  saveSiteContent(profile, id, value) {
    const key = String(id || '');
    if (!SITE_CONTENT_IDS.includes(key)) fail(404, 'NOT_FOUND', 'المحتوى المطلوب غير موجود.');
    if (!profile || profile.status !== 'active' || !ADMINS.includes(profile.role)) {
      fail(403, 'FORBIDDEN', 'ليست لديك صلاحية تعديل محتوى الموقع.');
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      fail(400, 'VALIDATION_ERROR', 'بيانات المحتوى غير صالحة.');
    }
    const json = JSON.stringify(value);
    if (json.length > 200_000) fail(413, 'PAYLOAD_TOO_LARGE', 'المحتوى كبير جدًا.');
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO site_content (id, data, updated_by, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      )
      .run(key, json, profile.id, now);
    return { id: key, data: value, updatedAt: now };
  }

  // -------------------------------------------------------------- versioning

  version() {
    const row = this.db.prepare(`SELECT value FROM app_meta WHERE key = 'data_version'`).get();
    return Number(row?.value ?? 0);
  }

  #bump() {
    this.db
      .prepare(
        `INSERT INTO app_meta (key, value) VALUES ('data_version', '1')
         ON CONFLICT(key) DO UPDATE SET value = CAST(value AS INTEGER) + 1`,
      )
      .run();
  }

  // ------------------------------------------------------------------ access

  #assertCollection(name) {
    if (!COLLECTIONS.includes(name)) fail(404, 'NOT_FOUND', 'المجموعة المطلوبة غير موجودة.');
  }

  canRead(profile, name) {
    if (PUBLIC_READ.has(name)) return true;
    return STAFF.includes(profile.role);
  }

  #assertWrite(profile, name) {
    this.#assertCollection(name);
    if (profile.status !== 'active' || !WRITE_ROLES[name].includes(profile.role)) {
      fail(403, 'FORBIDDEN', 'ليست لديك صلاحية تعديل هذه البيانات.');
    }
  }

  // ------------------------------------------------------------------- reads

  snapshot(profile) {
    const collections = {};
    for (const name of COLLECTIONS) {
      collections[name] = this.canRead(profile, name)
        ? this.db
            .prepare('SELECT * FROM records WHERE collection = ? ORDER BY created_at DESC')
            .all(name)
            .map(parseRow)
        : [];
    }
    return { version: this.version(), collections };
  }

  // ------------------------------------------------------------------ writes

  upsert(profile, name, values) {
    this.#assertWrite(profile, name);
    const [row] = this.#upsertMany(profile, name, [values]);
    this.#bump();
    return row;
  }

  upsertMany(profile, name, rows) {
    this.#assertWrite(profile, name);
    if (!Array.isArray(rows)) fail(400, 'VALIDATION_ERROR', 'قائمة السجلات غير صالحة.');
    if (rows.length > MAX_ROWS_PER_WRITE) fail(413, 'PAYLOAD_TOO_LARGE', 'عدد السجلات كبير جدًا.');
    this.db.exec('BEGIN');
    try {
      const written = this.#upsertMany(profile, name, rows);
      this.db.exec('COMMIT');
      this.#bump();
      return written;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  #upsertMany(profile, name, rows) {
    const select = this.db.prepare('SELECT * FROM records WHERE collection = ? AND id = ?');
    const insert = this.db.prepare(
      `INSERT INTO records (collection, id, data, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    );
    return rows.map((values) => {
      const id = String(values?.id || newId(name.slice(0, 3))).slice(0, 120);
      const existing = select.get(name, id);
      const previous = existing ? parseRow(existing) : {};
      const merged = { ...cleanValues(previous), ...cleanValues(values) };
      const now = nowIso();
      const createdAt = existing?.created_at ?? (typeof values.createdAt === 'string' ? values.createdAt : now);
      insert.run(name, id, JSON.stringify(merged), profile.id, createdAt, now);
      return { ...merged, id, createdAt, updatedAt: now };
    });
  }

  remove(profile, name, id) {
    this.#assertWrite(profile, name);
    const result = this.db
      .prepare('DELETE FROM records WHERE collection = ? AND id = ?')
      .run(name, String(id));
    if (result.changes) this.#bump();
    return result.changes > 0;
  }

  /** Seeds content collections once (never touches students/attendance/payments). */
  seedOnce(key, name, rows) {
    const flag = `seed:${key}`;
    if (this.db.prepare('SELECT 1 FROM app_meta WHERE key = ?').get(flag)) return;
    const insert = this.db.prepare(
      `INSERT OR IGNORE INTO records (collection, id, data, created_by, created_at, updated_at)
       VALUES (?, ?, ?, NULL, ?, ?)`,
    );
    const now = nowIso();
    for (const row of rows) {
      insert.run(name, row.id, JSON.stringify(cleanValues(row)), now, now);
    }
    this.db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(flag, now);
    this.#bump();
  }

  /** One-off data fix: `patch(row)` returns the new row or null to skip it. */
  migrateOnce(key, name, patch) {
    const flag = `migrate:${key}`;
    if (this.db.prepare('SELECT 1 FROM app_meta WHERE key = ?').get(flag)) return;
    const update = this.db.prepare(
      'UPDATE records SET data = ?, updated_at = ? WHERE collection = ? AND id = ?',
    );
    const now = nowIso();
    let changed = 0;
    for (const raw of this.db.prepare('SELECT * FROM records WHERE collection = ?').all(name)) {
      const next = patch(parseRow(raw));
      if (next) {
        update.run(JSON.stringify(cleanValues(next)), now, name, raw.id);
        changed += 1;
      }
    }
    this.db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(flag, now);
    if (changed) this.#bump();
  }

  // ----------------------------------------------------------------- uploads

  async saveUpload(profile, req, { fileName, mime, folder }) {
    if (profile.status !== 'active' || !STAFF.includes(profile.role)) {
      fail(403, 'FORBIDDEN', 'ليست لديك صلاحية رفع الملفات.');
    }
    const type = String(mime || '').split(';')[0].trim().toLowerCase();
    const limit = MEDIA_LIMITS.find((entry) => type.startsWith(entry.prefix));
    if (!limit) fail(415, 'UNSUPPORTED_MEDIA', 'نوع الملف غير مدعوم. المسموح: صوت، فيديو، صور.');

    const declared = Number(req.headers['content-length'] || 0);
    if (declared > limit.max) fail(413, 'PAYLOAD_TOO_LARGE', 'حجم الملف أكبر من المسموح.');

    const id = crypto.randomUUID();
    const month = nowIso().slice(0, 7);
    const ext = EXT_BY_MIME[type] || path.extname(String(fileName || '')).slice(0, 8).toLowerCase() || '';
    const relPath = path.join(month, `${id}${ext}`);
    const absPath = path.join(this.uploadsDir, relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });

    const size = await new Promise((resolve, reject) => {
      const out = fs.createWriteStream(absPath, { flags: 'wx' });
      let total = 0;
      let failed = false;
      const abort = (error) => {
        if (failed) return;
        failed = true;
        out.destroy();
        fs.rm(absPath, { force: true }, () => reject(error));
      };
      req.on('data', (chunk) => {
        total += chunk.length;
        if (total > limit.max) {
          abort(new AuthError(413, 'PAYLOAD_TOO_LARGE', 'حجم الملف أكبر من المسموح.'));
          req.destroy();
        }
      });
      req.on('error', abort);
      out.on('error', abort);
      out.on('finish', () => !failed && resolve(total));
      req.pipe(out);
    });

    if (!size) {
      fs.rmSync(absPath, { force: true });
      fail(400, 'EMPTY_FILE', 'الملف فارغ.');
    }

    const safeName = String(fileName || 'file').replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 200);
    this.db
      .prepare(
        `INSERT INTO files (id, original_name, mime, size, rel_path, folder, uploaded_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, safeName, type, size, relPath, folder ? String(folder).slice(0, 120) : null, profile.id, nowIso());

    return { id, url: `/api/files/${id}`, name: safeName, mime: type, size };
  }

  findFile(id) {
    return this.db.prepare('SELECT * FROM files WHERE id = ?').get(String(id)) ?? null;
  }

  /** Removes an uploaded file's row and its bytes on disk (missing files are fine). */
  deleteFile(id) {
    const row = this.findFile(id);
    if (!row) return false;
    const absPath = path.join(this.uploadsDir, row.rel_path);
    this.db.prepare('DELETE FROM files WHERE id = ?').run(row.id);
    if (absPath.startsWith(this.uploadsDir)) fs.rmSync(absPath, { force: true });
    return true;
  }

  sendFile(req, res, id) {
    const row = this.db.prepare('SELECT * FROM files WHERE id = ?').get(String(id));
    if (!row) fail(404, 'NOT_FOUND', 'الملف غير موجود.');
    const absPath = path.join(this.uploadsDir, row.rel_path);
    if (!absPath.startsWith(this.uploadsDir) || !fs.existsSync(absPath)) {
      fail(404, 'NOT_FOUND', 'الملف غير موجود.');
    }
    const { size } = fs.statSync(absPath);
    res.setHeader('Content-Type', row.mime);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Range support lets the audio/video players seek without downloading everything.
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : size - Number(range[2]);
      let end = range[1] && range[2] ? Number(range[2]) : size - 1;
      start = Math.max(0, start);
      end = Math.min(size - 1, end);
      if (start > end) {
        res.statusCode = 416;
        res.setHeader('Content-Range', `bytes */${size}`);
        return res.end();
      }
      res.statusCode = 206;
      res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
      res.setHeader('Content-Length', end - start + 1);
      return fs.createReadStream(absPath, { start, end }).pipe(res);
    }
    res.statusCode = 200;
    res.setHeader('Content-Length', size);
    fs.createReadStream(absPath).pipe(res);
  }
}

/* ----------------------------------------------------------- library seed */

export const RECITER_SEED = [
  { id: 'alafasy', name: 'مشاري العفاسي', cdn: 'https://server8.mp3quran.net/afs/', style: 'مرتل' },
  { id: 'sudais', name: 'عبد الرحمن السديس', cdn: 'https://server11.mp3quran.net/sds/', style: 'مرتل' },
  { id: 'shuraim', name: 'سعود الشريم', cdn: 'https://server7.mp3quran.net/shur/', style: 'مرتل' },
  { id: 'husary', name: 'محمود خليل الحصري', cdn: 'https://server13.mp3quran.net/husr/', style: 'مرتل' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', cdn: 'https://server10.mp3quran.net/minsh/', style: 'مرتل' },
  { id: 'maher', name: 'ماهر المعيقلي', cdn: 'https://server12.mp3quran.net/maher/', style: 'مرتل' },
  { id: 'hudhaify', name: 'علي الحذيفي', cdn: 'https://server9.mp3quran.net/hthfi/', style: 'مرتل' },
  { id: 'shaatree', name: 'أبو بكر الشاطري', cdn: 'https://server11.mp3quran.net/shatri/', style: 'مرتل' },
  { id: 'ajamy', name: 'أحمد العجمي', cdn: 'https://server10.mp3quran.net/ajm/', style: 'مرتل' },
  { id: 'husary_mujawwad', name: 'الحصري (مجوّد)', cdn: 'https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad/', style: 'مجود' },
].map((r, index) => ({ ...r, order: index + 1, photo: '', bio: '' }));

export function seedContent(service, root) {
  service.seedOnce('reciters-v1', 'reciters', RECITER_SEED);
  // v2: recitation sources moved to mp3quran.net (cdn.islamic.network only serves 2 reciters)
  service.migrateOnce('reciters-cdn-v2', 'reciters', (row) => {
    const seed = RECITER_SEED.find((r) => r.id === row.id);
    return seed && !/^https?:/.test(String(row.cdn || '')) ? { ...row, cdn: seed.cdn } : null;
  });
  try {
    const file = path.join(root, 'src', 'infrastructure', 'seed', 'library.json');
    const rows = JSON.parse(fs.readFileSync(file, 'utf8')).map((r) => ({ ...r.data, id: r.id }));
    service.seedOnce('library-v1', 'library', rows);
  } catch {
    /* library seed is optional */
  }
}
