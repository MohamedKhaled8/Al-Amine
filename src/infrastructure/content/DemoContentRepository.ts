import type { FacultyMedia, FacultyMember, FaqItem, MediaKind, MediaPage } from '@domain/entities/Faculty';
import type {
  FaqInput,
  IContentRepository,
  MediaChange,
  MediaInput,
  MediaQuery,
  ProgressHandler,
  TeacherChange,
  TeacherInput,
} from '@application/services/IContentRepository';

import { uploadFile } from '../data/liveStore';
import { ContentError } from './contentErrors';

/**
 * Demo provider (no server): keeps the same contract in this browser's
 * localStorage so the screens can be tried end to end. Uploaded files are
 * object URLs and therefore last only for the current page session.
 */

const KEY = 'alamin.content.v1';

interface DemoState {
  faq: FaqItem[];
  teachers: Omit<FacultyMember, 'audioCount' | 'videoCount'>[];
  media: FacultyMedia[];
}

const DEMO_FAQ: readonly [string, string][] = [
  ['هل برنامج مجمع الأمين التعليمي مجاني بالكامل؟', 'نعم، البرنامج الأساسي في مجمع الأمين التعليمي مجاني بالكامل، دون أي رسوم أو تكاليف، ويشمل المحاضرات والمقررات والاختبارات.'],
  ['ما هي مدة البرنامج؟', 'تم تصميم البرنامج لاستكماله على مدى عامين. يتألف كل عام من مستويين، حيث يستمر كل مستوى لمدة 12 أسبوعًا.'],
  ['متى تبدأ الدورة الجديدة من البرنامج؟', 'تبدأ دورة جديدة من البرنامج كل 6 أشهر تقريباً، ويمكنك التسجيل الآن لحجز مقعدك في الدورة القادمة.'],
];

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

function load(): DemoState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as DemoState | null;
    if (raw && Array.isArray(raw.faq) && Array.isArray(raw.teachers) && Array.isArray(raw.media)) return raw;
  } catch {
    /* corrupt demo state: start over */
  }
  return {
    faq: DEMO_FAQ.map(([question, answer], i) => ({
      id: newId(),
      question,
      answer,
      sortOrder: i + 1,
      isPublished: true,
      updatedAt: now(),
    })),
    teachers: [],
    media: [],
  };
}

let state = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const nextOrder = (rows: readonly { sortOrder: number }[]) => rows.reduce((m, r) => Math.max(m, r.sortOrder), 0) + 1;
const bySort = <T extends { sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder;

function withCounts(t: DemoState['teachers'][number]): FacultyMember {
  const mine = state.media.filter((m) => m.teacherId === t.id && m.isPublished);
  return {
    ...t,
    audioCount: mine.filter((m) => m.kind === 'audio').length,
    videoCount: mine.filter((m) => m.kind === 'video').length,
  };
}

function reorder<T extends { id: string; sortOrder: number }>(rows: T[], ids: readonly string[]): T[] {
  const pos = new Map(ids.map((id, i) => [id, i + 1]));
  return rows.map((r) => (pos.has(r.id) ? { ...r, sortOrder: pos.get(r.id)!, updatedAt: now() } : r));
}

function teacherRow(id: string) {
  const t = state.teachers.find((x) => x.id === id);
  if (!t) throw new ContentError('المعلم غير موجود.', 404);
  return t;
}

async function sourceOf(teacherId: string, kind: MediaKind, file?: File, link?: string, onProgress?: ProgressHandler) {
  if (file) {
    const up = await uploadFile(file, { folder: `faculty/${teacherId}/${kind}`, onProgress });
    return { source: 'upload' as const, mediaUrl: up.url, storagePath: up.storagePath, mime: file.type, sizeBytes: file.size };
  }
  return { source: 'link' as const, mediaUrl: (link ?? '').trim(), storagePath: null, mime: null, sizeBytes: null };
}

export class DemoContentRepository implements IContentRepository {
  async listFaq(all: boolean): Promise<readonly FaqItem[]> {
    return state.faq.filter((f) => all || f.isPublished).sort(bySort);
  }

  async createFaq(input: FaqInput): Promise<FaqItem> {
    const item: FaqItem = {
      id: newId(),
      question: input.question.trim(),
      answer: input.answer.trim(),
      isPublished: input.isPublished,
      sortOrder: nextOrder(state.faq),
      updatedAt: now(),
    };
    state = { ...state, faq: [...state.faq, item] };
    save();
    return item;
  }

  async updateFaq(id: string, change: Partial<FaqInput>): Promise<FaqItem> {
    const current = state.faq.find((f) => f.id === id);
    if (!current) throw new ContentError('السؤال غير موجود.', 404);
    const next: FaqItem = {
      ...current,
      ...(change.question !== undefined ? { question: change.question.trim() } : {}),
      ...(change.answer !== undefined ? { answer: change.answer.trim() } : {}),
      ...(change.isPublished !== undefined ? { isPublished: change.isPublished } : {}),
      updatedAt: now(),
    };
    state = { ...state, faq: state.faq.map((f) => (f.id === id ? next : f)) };
    save();
    return next;
  }

  async deleteFaq(id: string): Promise<void> {
    state = { ...state, faq: state.faq.filter((f) => f.id !== id) };
    save();
  }

  async reorderFaq(ids: readonly string[]): Promise<void> {
    state = { ...state, faq: reorder(state.faq, ids) };
    save();
  }

  async listTeachers(all: boolean): Promise<readonly FacultyMember[]> {
    return state.teachers.filter((t) => all || t.isPublished).sort(bySort).map(withCounts);
  }

  async getTeacher(id: string): Promise<FacultyMember> {
    return withCounts(teacherRow(id));
  }

  async createTeacher(input: TeacherInput, photo: File | null): Promise<FacultyMember> {
    const id = newId();
    const up = photo ? await uploadFile(photo, { folder: `faculty/${id}/profile` }) : null;
    const row = {
      id,
      name: input.name.trim(),
      title: input.title.trim(),
      bio: input.bio.trim(),
      isPublished: input.isPublished,
      photoUrl: up?.url ?? null,
      photoPath: up?.storagePath ?? null,
      sortOrder: nextOrder(state.teachers),
      updatedAt: now(),
    };
    state = { ...state, teachers: [...state.teachers, row] };
    save();
    return withCounts(row);
  }

  async updateTeacher(id: string, change: TeacherChange): Promise<FacultyMember> {
    const current = teacherRow(id);
    const { photo, ...fields } = change;
    const up = photo ? await uploadFile(photo, { folder: `faculty/${id}/profile` }) : null;
    const next = {
      ...current,
      ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])),
      ...(photo !== undefined ? { photoUrl: up?.url ?? null, photoPath: up?.storagePath ?? null } : {}),
      updatedAt: now(),
    };
    state = { ...state, teachers: state.teachers.map((t) => (t.id === id ? next : t)) };
    save();
    return withCounts(next);
  }

  async deleteTeacher(id: string): Promise<void> {
    teacherRow(id);
    state = {
      ...state,
      teachers: state.teachers.filter((t) => t.id !== id),
      media: state.media.filter((m) => m.teacherId !== id),
    };
    save();
  }

  async reorderTeachers(ids: readonly string[]): Promise<void> {
    state = { ...state, teachers: reorder(state.teachers, ids) };
    save();
  }

  async listMedia(teacherId: string, q: MediaQuery): Promise<MediaPage> {
    teacherRow(teacherId);
    const scope = state.media.filter((m) => m.teacherId === teacherId && m.kind === q.kind && (q.all || m.isPublished));
    const filtered = scope.filter((m) => !q.collection || m.collection === q.collection).sort(bySort);
    return {
      items: filtered.slice(q.offset, q.offset + q.limit),
      total: filtered.length,
      collections: [...new Set(scope.map((m) => m.collection).filter(Boolean))].sort(),
      offset: q.offset,
      limit: q.limit,
    };
  }

  async createMedia(teacherId: string, input: MediaInput, onProgress?: ProgressHandler): Promise<FacultyMedia> {
    teacherRow(teacherId);
    const src = await sourceOf(teacherId, input.kind, input.file, input.link, onProgress);
    const item: FacultyMedia = {
      id: newId(),
      teacherId,
      kind: input.kind,
      title: input.title.trim(),
      description: input.description.trim(),
      collection: input.collection.trim(),
      isPublished: input.isPublished,
      durationSeconds: input.durationSeconds,
      sortOrder: nextOrder(state.media.filter((m) => m.teacherId === teacherId && m.kind === input.kind)),
      updatedAt: now(),
      ...src,
    };
    state = { ...state, media: [...state.media, item] };
    save();
    return item;
  }

  async updateMedia(current: FacultyMedia, change: MediaChange, onProgress?: ProgressHandler): Promise<FacultyMedia> {
    const { file, link, ...fields } = change;
    const src = file || link?.trim() ? await sourceOf(current.teacherId, current.kind, file, link, onProgress) : {};
    const next: FacultyMedia = {
      ...current,
      ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])),
      ...src,
      updatedAt: now(),
    };
    state = { ...state, media: state.media.map((m) => (m.id === current.id ? next : m)) };
    save();
    return next;
  }

  async deleteMedia(teacherId: string, mediaId: string): Promise<void> {
    state = { ...state, media: state.media.filter((m) => !(m.id === mediaId && m.teacherId === teacherId)) };
    save();
  }

  async reorderMedia(teacherId: string, kind: MediaKind, ids: readonly string[]): Promise<void> {
    const mine = (m: FacultyMedia) => m.teacherId === teacherId && m.kind === kind;
    const updated = reorder(state.media.filter(mine), ids);
    state = { ...state, media: [...state.media.filter((m) => !mine(m)), ...updated] };
    save();
  }
}
