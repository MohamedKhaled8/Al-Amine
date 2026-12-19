import crypto from 'node:crypto';

import { AuthError } from './service.mjs';

/**
 * Managed public content for the local backend: FAQ items and the faculty
 * (هيئة التدريس) with one independent audio/video library per teacher.
 *
 * Mirrors supabase/migrations/0008_faculty_and_faq.sql: real tables, a stable
 * UUID per teacher, every media row bound to its teacher by foreign key, and
 * an index shaped for "one teacher, one kind, in order". Uploaded files are
 * rows of DataService's `files` table; a media row keeps the file id in
 * `storage_path` so deleting or replacing it removes exactly that file.
 */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS faq_items (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_faq_items_listing ON faq_items(is_published, sort_order);

CREATE TABLE IF NOT EXISTS faculty_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  photo_url TEXT,
  photo_path TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_faculty_members_listing ON faculty_members(is_published, sort_order, created_at);

CREATE TABLE IF NOT EXISTS faculty_media (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES faculty_members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('audio', 'video')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  collection TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL CHECK (source IN ('upload', 'link')),
  media_url TEXT NOT NULL,
  storage_path TEXT,
  mime TEXT,
  size_bytes INTEGER,
  duration_seconds INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_faculty_media_library
  ON faculty_media(teacher_id, kind, is_published, sort_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_faculty_media_collection ON faculty_media(teacher_id, kind, collection);
`;

const ADMINS = ['super_admin', 'admin'];
const KINDS = ['audio', 'video'];
const MAX_PAGE = 50;

/** The questions the student home used to hard-code, seeded once. */
export const FAQ_SEED = [
  ['هل برنامج مجمع الأمين التعليمي مجاني بالكامل؟', 'نعم، البرنامج الأساسي في مجمع الأمين التعليمي مجاني بالكامل، دون أي رسوم أو تكاليف، ويشمل المحاضرات والمقررات والاختبارات.'],
  ['ما هي مدة البرنامج؟', 'تم تصميم البرنامج لاستكماله على مدى عامين. يتألف كل عام من مستويين، حيث يستمر كل مستوى لمدة 12 أسبوعًا.'],
  ['هل يمكنني التسجيل في البرنامج إذا لم أتحدث اللغة العربية؟', 'نعم، يوفر مجمع الأمين التعليمي مسارات ومواد مساعدة تناسب مختلف المستويات. يمكنك اختيار المسار المناسب لك خلال عملية التسجيل.'],
  ['هل يمكنني التسجيل في البرنامج في أي وقت أم يجب أن أنتظر بداية دورة تسجيل جديدة؟', 'يمكن التسجيل في البرنامج خلال فترات التسجيل المعلنة في البوابة، كما يتم فتح باب التسجيل لفترة محددة قبل بداية كل مستوى دراسي.'],
  ['متى تبدأ الدورة الجديدة من البرنامج؟', 'تبدأ دورة جديدة من البرنامج كل 6 أشهر تقريباً، ويمكنك التسجيل الآن لحجز مقعدك في الدورة القادمة.'],
  ['هل هناك شهادة تُمنح للمشارك عند إكمال البرنامج بنجاح؟', 'نعم، عند اجتياز جميع المستويات الدراسية الأربعة بنجاح، ستتلقى شهادة إتمام وتخرج معتمدة من مجمع الأمين التعليمي.'],
];

const nowIso = () => new Date().toISOString();
const fail = (status, code, message) => {
  throw new AuthError(status, code, message);
};

const isAdmin = (profile) => !!profile && profile.status === 'active' && ADMINS.includes(profile.role);

function assertAdmin(profile) {
  if (!isAdmin(profile)) fail(403, 'FORBIDDEN', 'ليست لديك صلاحية إدارة هذا المحتوى.');
}

function assertSignedIn(profile) {
  if (!profile || profile.status !== 'active') fail(401, 'UNAUTHORIZED', 'سجّل الدخول لعرض المكتبة.');
}

/** Trimmed text within bounds; `undefined` when absent and not required.
 *  `feminine` makes the adjective agree with the label (الإجابة مطلوبة). */
function text(value, { label, min = 0, max, required = false, feminine = false }) {
  const missing = feminine ? `${label} مطلوبة.` : `${label} مطلوب.`;
  if (value === undefined || value === null) {
    if (required) fail(400, 'VALIDATION_ERROR', missing);
    return undefined;
  }
  if (typeof value !== 'string') fail(400, 'VALIDATION_ERROR', `${label} غير صالح.`);
  const out = value.trim();
  if (out.length < min) fail(400, 'VALIDATION_ERROR', min > 1 ? `${label} ${feminine ? 'قصيرة' : 'قصير'} جدًا.` : missing);
  if (out.length > max) fail(400, 'VALIDATION_ERROR', `${label} أطول من المسموح (${max} حرفًا).`);
  return out;
}

function flag(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'boolean') fail(400, 'VALIDATION_ERROR', 'قيمة النشر غير صالحة.');
  return value ? 1 : 0;
}

function idList(value) {
  if (!Array.isArray(value) || value.length > 2000 || value.some((v) => typeof v !== 'string')) {
    fail(400, 'VALIDATION_ERROR', 'قائمة الترتيب غير صالحة.');
  }
  return value;
}

function httpUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.toString();
  } catch {
    /* fall through */
  }
  return fail(400, 'VALIDATION_ERROR', 'رابط الفيديو غير صالح.');
}

const toFaq = (r) => ({
  id: r.id,
  question: r.question,
  answer: r.answer,
  sortOrder: r.sort_order,
  isPublished: !!r.is_published,
  updatedAt: r.updated_at,
});

const toTeacher = (r) => ({
  id: r.id,
  name: r.name,
  title: r.title,
  bio: r.bio,
  photoUrl: r.photo_url || null,
  photoPath: r.photo_path || null,
  sortOrder: r.sort_order,
  isPublished: !!r.is_published,
  audioCount: r.audio_count ?? 0,
  videoCount: r.video_count ?? 0,
  updatedAt: r.updated_at,
});

const toMedia = (r) => ({
  id: r.id,
  teacherId: r.teacher_id,
  kind: r.kind,
  title: r.title,
  description: r.description,
  collection: r.collection,
  source: r.source,
  mediaUrl: r.media_url,
  storagePath: r.storage_path || null,
  mime: r.mime || null,
  sizeBytes: r.size_bytes ?? null,
  durationSeconds: r.duration_seconds ?? null,
  sortOrder: r.sort_order,
  isPublished: !!r.is_published,
  updatedAt: r.updated_at,
});

export class ContentService {
  /**
   * @param {{ db: import('node:sqlite').DatabaseSync, files: import('./data.mjs').DataService }} deps
   */
  constructor({ db, files }) {
    this.db = db;
    this.files = files;
    db.exec(SCHEMA);
    this.#seedFaq();
  }

  #seedFaq() {
    const key = 'seed:faq-v1';
    if (this.db.prepare('SELECT 1 FROM app_meta WHERE key = ?').get(key)) return;
    const now = nowIso();
    const insert = this.db.prepare(
      `INSERT INTO faq_items (id, question, answer, sort_order, is_published, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
    );
    this.#transaction(() => {
      if (!this.db.prepare('SELECT 1 FROM faq_items LIMIT 1').get()) {
        FAQ_SEED.forEach(([q, a], i) => insert.run(crypto.randomUUID(), q, a, i + 1, now, now));
      }
      this.db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run(key, now);
    });
  }

  #transaction(work) {
    this.db.exec('BEGIN');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  #nextOrder(table, where = '', ...params) {
    const row = this.db
      .prepare(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM ${table} ${where}`)
      .get(...params);
    return row.next;
  }

  /** Rewrites sort_order from an ordered id list; ids outside `scope` are ignored. */
  #reorder(table, ids, scopeSql = '', ...scopeParams) {
    const update = this.db.prepare(
      `UPDATE ${table} SET sort_order = ?, updated_at = ? WHERE id = ? ${scopeSql}`,
    );
    const now = nowIso();
    this.#transaction(() => ids.forEach((id, i) => update.run(i + 1, now, id, ...scopeParams)));
  }

  /**
   * An uploaded file referenced by a row must exist and be addressed by its own
   * id, so a client can never point a record at someone else's path.
   */
  #uploadedFile(storagePath, label) {
    const file = this.files.findFile(storagePath);
    if (!file) fail(400, 'VALIDATION_ERROR', `${label} غير موجود — أعد رفعه.`);
    return file;
  }

  // ===================================================================== FAQ

  listFaq(profile, { all = false } = {}) {
    const rows = all && isAdmin(profile)
      ? this.db.prepare('SELECT * FROM faq_items ORDER BY sort_order, created_at').all()
      : this.db.prepare('SELECT * FROM faq_items WHERE is_published = 1 ORDER BY sort_order, created_at').all();
    return rows.map(toFaq);
  }

  #faqValues(input, { partial }) {
    return {
      question: text(input.question, { label: 'السؤال', min: 3, max: 300, required: !partial }),
      answer: text(input.answer, { label: 'الإجابة', feminine: true, min: 1, max: 4000, required: !partial }),
      is_published: flag(input.isPublished),
    };
  }

  createFaq(profile, input = {}) {
    assertAdmin(profile);
    const v = this.#faqValues(input, { partial: false });
    const id = crypto.randomUUID();
    const now = nowIso();
    this.db
      .prepare(
        `INSERT INTO faq_items (id, question, answer, sort_order, is_published, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, v.question, v.answer, this.#nextOrder('faq_items'), v.is_published ?? 1, profile.id, now, now);
    return toFaq(this.db.prepare('SELECT * FROM faq_items WHERE id = ?').get(id));
  }

  updateFaq(profile, id, input = {}) {
    assertAdmin(profile);
    const current = this.db.prepare('SELECT * FROM faq_items WHERE id = ?').get(String(id));
    if (!current) fail(404, 'NOT_FOUND', 'السؤال غير موجود.');
    const v = this.#faqValues(input, { partial: true });
    this.db
      .prepare('UPDATE faq_items SET question = ?, answer = ?, is_published = ?, updated_at = ? WHERE id = ?')
      .run(v.question ?? current.question, v.answer ?? current.answer, v.is_published ?? current.is_published, nowIso(), current.id);
    return toFaq(this.db.prepare('SELECT * FROM faq_items WHERE id = ?').get(current.id));
  }

  deleteFaq(profile, id) {
    assertAdmin(profile);
    const result = this.db.prepare('DELETE FROM faq_items WHERE id = ?').run(String(id));
    if (!result.changes) fail(404, 'NOT_FOUND', 'السؤال غير موجود.');
    return { ok: true };
  }

  reorderFaq(profile, ids) {
    assertAdmin(profile);
    this.#reorder('faq_items', idList(ids));
    return this.listFaq(profile, { all: true });
  }

  // ================================================================ teachers

  #teacherQuery(where) {
    return `SELECT m.*,
              (SELECT COUNT(*) FROM faculty_media x WHERE x.teacher_id = m.id AND x.kind = 'audio' AND x.is_published = 1) AS audio_count,
              (SELECT COUNT(*) FROM faculty_media x WHERE x.teacher_id = m.id AND x.kind = 'video' AND x.is_published = 1) AS video_count
            FROM faculty_members m ${where}`;
  }

  listTeachers(profile, { all = false } = {}) {
    const where = all && isAdmin(profile) ? '' : 'WHERE m.is_published = 1';
    return this.db
      .prepare(`${this.#teacherQuery(where)} ORDER BY m.sort_order, m.created_at`)
      .all()
      .map(toTeacher);
  }

  getTeacher(profile, id) {
    const row = this.db.prepare(this.#teacherQuery('WHERE m.id = ?')).get(String(id));
    if (!row || (!row.is_published && !isAdmin(profile))) fail(404, 'NOT_FOUND', 'المعلم غير موجود.');
    return toTeacher(row);
  }

  #teacherValues(input, { partial }) {
    const v = {
      name: text(input.name, { label: 'اسم المعلم', min: 2, max: 120, required: !partial }),
      title: text(input.title, { label: 'الصفة', max: 160 }),
      bio: text(input.bio, { label: 'النبذة', max: 3000 }),
      is_published: flag(input.isPublished),
      photo_path: undefined,
      photo_url: undefined,
    };
    if (input.photoPath !== undefined) {
      if (input.photoPath === null) {
        v.photo_path = null;
        v.photo_url = null;
      } else {
        const file = this.#uploadedFile(String(input.photoPath), 'ملف الصورة');
        if (!String(file.mime).startsWith('image/')) fail(400, 'VALIDATION_ERROR', 'صورة المعلم يجب أن تكون صورة.');
        v.photo_path = file.id;
        v.photo_url = `/api/files/${file.id}`;
      }
    }
    return v;
  }

  createTeacher(profile, input = {}) {
    assertAdmin(profile);
    const v = this.#teacherValues(input, { partial: false });
    const id = crypto.randomUUID();
    const now = nowIso();
    this.db
      .prepare(
        `INSERT INTO faculty_members
           (id, name, title, bio, photo_url, photo_path, sort_order, is_published, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id, v.name, v.title ?? '', v.bio ?? '', v.photo_url ?? null, v.photo_path ?? null,
        this.#nextOrder('faculty_members'), v.is_published ?? 1, profile.id, now, now,
      );
    return this.getTeacher(profile, id);
  }

  updateTeacher(profile, id, input = {}) {
    assertAdmin(profile);
    const current = this.db.prepare('SELECT * FROM faculty_members WHERE id = ?').get(String(id));
    if (!current) fail(404, 'NOT_FOUND', 'المعلم غير موجود.');
    const v = this.#teacherValues(input, { partial: true });
    const photoChanged = v.photo_path !== undefined && v.photo_path !== current.photo_path;
    this.db
      .prepare(
        `UPDATE faculty_members
            SET name = ?, title = ?, bio = ?, is_published = ?, photo_url = ?, photo_path = ?, updated_at = ?
          WHERE id = ?`,
      )
      .run(
        v.name ?? current.name,
        v.title ?? current.title,
        v.bio ?? current.bio,
        v.is_published ?? current.is_published,
        photoChanged ? v.photo_url : current.photo_url,
        photoChanged ? v.photo_path : current.photo_path,
        nowIso(),
        current.id,
      );
    // the replaced photo is no longer referenced by anything
    if (photoChanged && current.photo_path) this.files.deleteFile(current.photo_path);
    return this.getTeacher(profile, current.id);
  }

  /** Deletes the teacher, every media row it owns, and all of their files. */
  deleteTeacher(profile, id) {
    assertAdmin(profile);
    const current = this.db.prepare('SELECT * FROM faculty_members WHERE id = ?').get(String(id));
    if (!current) fail(404, 'NOT_FOUND', 'المعلم غير موجود.');
    const paths = this.db
      .prepare(`SELECT storage_path FROM faculty_media WHERE teacher_id = ? AND storage_path IS NOT NULL`)
      .all(current.id)
      .map((r) => r.storage_path);
    if (current.photo_path) paths.push(current.photo_path);
    const removedMedia = this.#transaction(() => {
      const media = this.db.prepare('DELETE FROM faculty_media WHERE teacher_id = ?').run(current.id);
      this.db.prepare('DELETE FROM faculty_members WHERE id = ?').run(current.id);
      return media.changes;
    });
    paths.forEach((p) => this.files.deleteFile(p));
    return { ok: true, removedMedia, removedFiles: paths.length };
  }

  reorderTeachers(profile, ids) {
    assertAdmin(profile);
    this.#reorder('faculty_members', idList(ids));
    return this.listTeachers(profile, { all: true });
  }

  // =================================================================== media

  #teacherFor(profile, teacherId) {
    const teacher = this.db.prepare('SELECT id, is_published FROM faculty_members WHERE id = ?').get(String(teacherId));
    if (!teacher || (!teacher.is_published && !isAdmin(profile))) fail(404, 'NOT_FOUND', 'المعلم غير موجود.');
    return teacher;
  }

  /** One teacher's library of one kind, a page at a time. */
  listMedia(profile, teacherId, { kind, limit = 20, offset = 0, collection = null, all = false } = {}) {
    assertSignedIn(profile);
    if (!KINDS.includes(kind)) fail(400, 'VALIDATION_ERROR', 'نوع المحتوى غير صالح.');
    const teacher = this.#teacherFor(profile, teacherId);
    const size = Math.min(Math.max(Number(limit) || 20, 1), MAX_PAGE);
    const skip = Math.max(Number(offset) || 0, 0);
    const showHidden = all && isAdmin(profile);

    const filters = ['teacher_id = ?', 'kind = ?'];
    const params = [teacher.id, kind];
    if (!showHidden) filters.push('is_published = 1');
    const scope = `WHERE ${filters.join(' AND ')}`;
    const collections = this.db
      .prepare(`SELECT DISTINCT collection FROM faculty_media ${scope} AND collection <> '' ORDER BY collection`)
      .all(...params)
      .map((r) => r.collection);

    if (collection) {
      filters.push('collection = ?');
      params.push(String(collection));
    }
    const where = `WHERE ${filters.join(' AND ')}`;
    const total = this.db.prepare(`SELECT COUNT(*) AS n FROM faculty_media ${where}`).get(...params).n;
    const items = this.db
      .prepare(`SELECT * FROM faculty_media ${where} ORDER BY sort_order, created_at DESC LIMIT ? OFFSET ?`)
      .all(...params, size, skip)
      .map(toMedia);
    return { items, total, collections, offset: skip, limit: size };
  }

  #mediaValues(input, { partial, kind }) {
    const v = {
      title: text(input.title, { label: 'العنوان', min: 2, max: 200, required: !partial }),
      description: text(input.description, { label: 'الوصف', max: 2000 }),
      collection: text(input.collection, { label: 'المجموعة', max: 120 }),
      is_published: flag(input.isPublished),
      duration_seconds: undefined,
      file: undefined,
    };
    if (input.durationSeconds !== undefined && input.durationSeconds !== null) {
      const d = Number(input.durationSeconds);
      if (!Number.isFinite(d) || d < 0) fail(400, 'VALIDATION_ERROR', 'المدة غير صالحة.');
      v.duration_seconds = Math.round(d);
    }
    if (input.source !== undefined) {
      if (input.source === 'upload') {
        const file = this.#uploadedFile(String(input.storagePath || ''), 'الملف');
        if (!String(file.mime).startsWith(`${kind}/`)) {
          fail(400, 'VALIDATION_ERROR', kind === 'audio' ? 'الملف ليس ملفًا صوتيًا.' : 'الملف ليس ملف فيديو.');
        }
        v.file = { source: 'upload', media_url: `/api/files/${file.id}`, storage_path: file.id, mime: file.mime, size_bytes: file.size };
      } else if (input.source === 'link') {
        if (kind !== 'video') fail(400, 'VALIDATION_ERROR', 'التسجيلات الصوتية تُرفع كملفات فقط.');
        v.file = { source: 'link', media_url: httpUrl(input.mediaUrl), storage_path: null, mime: null, size_bytes: null };
      } else {
        fail(400, 'VALIDATION_ERROR', 'مصدر المحتوى غير صالح.');
      }
    } else if (!partial) {
      fail(400, 'VALIDATION_ERROR', 'أرفق الملف أو الرابط.');
    }
    return v;
  }

  createMedia(profile, teacherId, input = {}) {
    assertAdmin(profile);
    const teacher = this.#teacherFor(profile, teacherId);
    const kind = input.kind;
    if (!KINDS.includes(kind)) fail(400, 'VALIDATION_ERROR', 'نوع المحتوى غير صالح.');
    const v = this.#mediaValues(input, { partial: false, kind });
    const id = crypto.randomUUID();
    const now = nowIso();
    this.db
      .prepare(
        `INSERT INTO faculty_media
           (id, teacher_id, kind, title, description, collection, source, media_url, storage_path, mime,
            size_bytes, duration_seconds, sort_order, is_published, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id, teacher.id, kind, v.title, v.description ?? '', v.collection ?? '',
        v.file.source, v.file.media_url, v.file.storage_path, v.file.mime, v.file.size_bytes,
        v.duration_seconds ?? null,
        this.#nextOrder('faculty_media', 'WHERE teacher_id = ? AND kind = ?', teacher.id, kind),
        v.is_published ?? 1, profile.id, now, now,
      );
    return toMedia(this.db.prepare('SELECT * FROM faculty_media WHERE id = ?').get(id));
  }

  #mediaOf(teacherId, mediaId) {
    // scoped by teacher: an id from another teacher's library is "not found"
    const row = this.db
      .prepare('SELECT * FROM faculty_media WHERE id = ? AND teacher_id = ?')
      .get(String(mediaId), String(teacherId));
    if (!row) fail(404, 'NOT_FOUND', 'المادة غير موجودة.');
    return row;
  }

  updateMedia(profile, teacherId, mediaId, input = {}) {
    assertAdmin(profile);
    const current = this.#mediaOf(teacherId, mediaId);
    const v = this.#mediaValues(input, { partial: true, kind: current.kind });
    const file = v.file ?? current;
    this.db
      .prepare(
        `UPDATE faculty_media
            SET title = ?, description = ?, collection = ?, is_published = ?, duration_seconds = ?,
                source = ?, media_url = ?, storage_path = ?, mime = ?, size_bytes = ?, updated_at = ?
          WHERE id = ?`,
      )
      .run(
        v.title ?? current.title,
        v.description ?? current.description,
        v.collection ?? current.collection,
        v.is_published ?? current.is_published,
        v.duration_seconds ?? (v.file ? null : current.duration_seconds),
        file.source, file.media_url, file.storage_path, file.mime, file.size_bytes,
        nowIso(),
        current.id,
      );
    if (v.file && current.storage_path && current.storage_path !== v.file.storage_path) {
      this.files.deleteFile(current.storage_path);
    }
    return toMedia(this.db.prepare('SELECT * FROM faculty_media WHERE id = ?').get(current.id));
  }

  deleteMedia(profile, teacherId, mediaId) {
    assertAdmin(profile);
    const current = this.#mediaOf(teacherId, mediaId);
    this.db.prepare('DELETE FROM faculty_media WHERE id = ?').run(current.id);
    if (current.storage_path) this.files.deleteFile(current.storage_path);
    return { ok: true };
  }

  reorderMedia(profile, teacherId, kind, ids) {
    assertAdmin(profile);
    if (!KINDS.includes(kind)) fail(400, 'VALIDATION_ERROR', 'نوع المحتوى غير صالح.');
    const teacher = this.#teacherFor(profile, teacherId);
    this.#reorder('faculty_media', idList(ids), 'AND teacher_id = ? AND kind = ?', teacher.id, kind);
    return { ok: true };
  }

  /** True while any faculty row still points at this uploaded file. */
  isFileReferenced(fileId) {
    return !!this.db
      .prepare(
        `SELECT 1 FROM faculty_media WHERE storage_path = ?
         UNION ALL SELECT 1 FROM faculty_members WHERE photo_path = ? LIMIT 1`,
      )
      .get(String(fileId), String(fileId));
  }

  /**
   * Discards an upload that never became part of a record (e.g. the form
   * failed after the file was sent). Only unreferenced faculty files qualify.
   */
  discardUpload(profile, fileId) {
    assertAdmin(profile);
    const file = this.files.findFile(fileId);
    if (!file) return { ok: true };
    if (!String(file.folder || '').startsWith('faculty/')) fail(403, 'FORBIDDEN', 'لا يمكن حذف هذا الملف من هنا.');
    if (this.isFileReferenced(file.id)) fail(409, 'CONFLICT', 'الملف مستخدم في سجل قائم.');
    this.files.deleteFile(file.id);
    return { ok: true };
  }
}
