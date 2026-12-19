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

import { getSupabaseClient } from '../supabase/supabaseClient';
import { safeSegment, uploadFile } from '../data/liveStore';
import { ContentError, friendlyContentError } from './contentErrors';

/**
 * Supabase tables from migration 0008. RLS decides who may read or write; this
 * class keeps Storage in step with the rows: files live under
 *   faculty/<teacher_id>/profile/…            (photo)
 *   faculty/<teacher_id>/<kind>/<media_id>/…  (one folder per recording/video)
 * and every row stores its object path so removal is exact.
 */

const BUCKET = 'library';

// The 0008 tables are newer than the generated Database types, so the client
// is used untyped here; rows are mapped through the typed shapes below.
const sb = (): any => getSupabaseClient();

interface FaqRow {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_published: boolean;
  updated_at: string;
}

interface TeacherRow {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo_url: string | null;
  photo_path: string | null;
  sort_order: number;
  is_published: boolean;
  audio_count: number;
  video_count: number;
  updated_at: string;
}

interface MediaRow {
  id: string;
  teacher_id: string;
  kind: MediaKind;
  title: string;
  description: string;
  collection: string;
  source: 'upload' | 'link';
  media_url: string;
  storage_path: string | null;
  mime: string | null;
  size_bytes: number | null;
  duration_seconds: number | null;
  sort_order: number;
  is_published: boolean;
  updated_at: string;
}

const toFaq = (r: FaqRow): FaqItem => ({
  id: r.id,
  question: r.question,
  answer: r.answer,
  sortOrder: r.sort_order,
  isPublished: r.is_published,
  updatedAt: r.updated_at,
});

const toTeacher = (r: TeacherRow): FacultyMember => ({
  id: r.id,
  name: r.name,
  title: r.title,
  bio: r.bio,
  photoUrl: r.photo_url,
  photoPath: r.photo_path,
  sortOrder: r.sort_order,
  isPublished: r.is_published,
  audioCount: r.audio_count,
  videoCount: r.video_count,
  updatedAt: r.updated_at,
});

const toMedia = (r: MediaRow): FacultyMedia => ({
  id: r.id,
  teacherId: r.teacher_id,
  kind: r.kind,
  title: r.title,
  description: r.description,
  collection: r.collection,
  source: r.source,
  mediaUrl: r.media_url,
  storagePath: r.storage_path,
  mime: r.mime,
  sizeBytes: r.size_bytes,
  durationSeconds: r.duration_seconds,
  sortOrder: r.sort_order,
  isPublished: r.is_published,
  updatedAt: r.updated_at,
});

/** Runs a Supabase call and turns `{ error }` into a friendly thrown error. */
async function run<T>(call: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  let result: { data: T; error: { message: string } | null };
  try {
    result = await call;
  } catch (cause) {
    throw friendlyContentError(cause);
  }
  if (result.error) throw friendlyContentError(result.error);
  return result.data;
}

const newId = (): string => crypto.randomUUID();
const extOf = (file: File): string => (file.name.match(/\.[A-Za-z0-9]{1,8}$/)?.[0] ?? '').toLowerCase();
const objectName = (file: File): string => `${newId()}${extOf(file)}`;

/** Removes Storage objects; failures are reported, never silently dropped. */
async function removeObjects(paths: readonly (string | null | undefined)[]): Promise<void> {
  const list = paths.filter((p): p is string => !!p);
  for (let i = 0; i < list.length; i += 100) {
    const { error } = await sb().storage.from(BUCKET).remove(list.slice(i, i + 100));
    if (error) {
      throw new ContentError(`تم حذف السجل، لكن تعذّر حذف بعض الملفات من التخزين: ${error.message}`);
    }
  }
}

/** Cleanup after a failed write: log instead of masking the original error. */
async function discardObjects(paths: readonly (string | null | undefined)[]): Promise<void> {
  try {
    await removeObjects(paths);
  } catch (error) {
    console.warn('[content] could not remove an unused upload', paths, error);
  }
}

export class SupabaseContentRepository implements IContentRepository {
  // ------------------------------------------------------------------ FAQ
  async listFaq(all: boolean): Promise<readonly FaqItem[]> {
    let q = sb().from('faq_items').select('id, question, answer, sort_order, is_published, updated_at');
    if (!all) q = q.eq('is_published', true);
    const rows = await run<FaqRow[]>(q.order('sort_order').order('created_at'));
    return rows.map(toFaq);
  }

  async createFaq(input: FaqInput): Promise<FaqItem> {
    const last = await run<{ sort_order: number }[]>(
      sb().from('faq_items').select('sort_order').order('sort_order', { ascending: false }).limit(1),
    );
    const row = await run<FaqRow>(
      sb()
        .from('faq_items')
        .insert({
          question: input.question.trim(),
          answer: input.answer.trim(),
          is_published: input.isPublished,
          sort_order: (last[0]?.sort_order ?? 0) + 1,
        })
        .select()
        .single(),
    );
    return toFaq(row);
  }

  async updateFaq(id: string, change: Partial<FaqInput>): Promise<FaqItem> {
    const patch: Partial<FaqRow> = {};
    if (change.question !== undefined) patch.question = change.question.trim();
    if (change.answer !== undefined) patch.answer = change.answer.trim();
    if (change.isPublished !== undefined) patch.is_published = change.isPublished;
    return toFaq(await run<FaqRow>(sb().from('faq_items').update(patch).eq('id', id).select().single()));
  }

  async deleteFaq(id: string): Promise<void> {
    await run(sb().from('faq_items').delete().eq('id', id));
  }

  async reorderFaq(ids: readonly string[]): Promise<void> {
    await run(sb().rpc('reorder_faq_items', { ids }));
  }

  // ------------------------------------------------------------- teachers
  async listTeachers(all: boolean): Promise<readonly FacultyMember[]> {
    let q = sb().from('faculty_members').select('*');
    if (!all) q = q.eq('is_published', true);
    const rows = await run<TeacherRow[]>(q.order('sort_order').order('created_at'));
    return rows.map(toTeacher);
  }

  async getTeacher(id: string): Promise<FacultyMember> {
    const row = await run<TeacherRow | null>(sb().from('faculty_members').select('*').eq('id', id).maybeSingle());
    if (!row) throw new ContentError('المعلم غير موجود.', 404);
    return toTeacher(row);
  }

  async createTeacher(input: TeacherInput, photo: File | null): Promise<FacultyMember> {
    const id = newId();
    const last = await run<{ sort_order: number }[]>(
      sb().from('faculty_members').select('sort_order').order('sort_order', { ascending: false }).limit(1),
    );
    const uploaded = photo
      ? await uploadFile(photo, { path: `faculty/${id}/profile/${objectName(photo)}` })
      : null;
    try {
      const row = await run<TeacherRow>(
        sb()
          .from('faculty_members')
          .insert({
            id,
            name: input.name.trim(),
            title: input.title.trim(),
            bio: input.bio.trim(),
            is_published: input.isPublished,
            photo_url: uploaded?.url ?? null,
            photo_path: uploaded?.storagePath ?? null,
            sort_order: (last[0]?.sort_order ?? 0) + 1,
          })
          .select()
          .single(),
      );
      return toTeacher(row);
    } catch (error) {
      await discardObjects([uploaded?.storagePath]);
      throw error;
    }
  }

  async updateTeacher(id: string, change: TeacherChange): Promise<FacultyMember> {
    const current = await this.getTeacher(id);
    const patch: Partial<TeacherRow> = {};
    if (change.name !== undefined) patch.name = change.name.trim();
    if (change.title !== undefined) patch.title = change.title.trim();
    if (change.bio !== undefined) patch.bio = change.bio.trim();
    if (change.isPublished !== undefined) patch.is_published = change.isPublished;

    let uploadedPath: string | null = null;
    if (change.photo) {
      const up = await uploadFile(change.photo, { path: `faculty/${id}/profile/${objectName(change.photo)}` });
      uploadedPath = up.storagePath;
      patch.photo_url = up.url;
      patch.photo_path = up.storagePath;
    } else if (change.photo === null) {
      patch.photo_url = null;
      patch.photo_path = null;
    }

    let row: TeacherRow;
    try {
      row = await run<TeacherRow>(sb().from('faculty_members').update(patch).eq('id', id).select().single());
    } catch (error) {
      await discardObjects([uploadedPath]);
      throw error;
    }
    if (change.photo !== undefined && current.photoPath && current.photoPath !== row.photo_path) {
      await removeObjects([current.photoPath]);
    }
    return toTeacher(row);
  }

  async deleteTeacher(id: string): Promise<void> {
    const current = await this.getTeacher(id);
    const files = await run<{ storage_path: string | null }[]>(
      sb().from('faculty_media').select('storage_path').eq('teacher_id', id).not('storage_path', 'is', null),
    );
    // rows first (media cascade with the teacher), then the files they pointed to
    await run(sb().from('faculty_members').delete().eq('id', id));
    await removeObjects([current.photoPath, ...files.map((f) => f.storage_path)]);
  }

  async reorderTeachers(ids: readonly string[]): Promise<void> {
    await run(sb().rpc('reorder_faculty_members', { ids }));
  }

  // ----------------------------------------------------------------- media
  async listMedia(teacherId: string, q: MediaQuery): Promise<MediaPage> {
    let query = sb()
      .from('faculty_media')
      .select('*', { count: 'exact' })
      .eq('teacher_id', teacherId)
      .eq('kind', q.kind);
    if (!q.all) query = query.eq('is_published', true);
    if (q.collection) query = query.eq('collection', q.collection);
    query = query
      .order('sort_order')
      .order('created_at', { ascending: false })
      .range(q.offset, q.offset + q.limit - 1);

    let page: { data: MediaRow[] | null; count: number | null; error: { message: string } | null };
    let collections: string[];
    try {
      [page, collections] = await Promise.all([
        query,
        run<string[]>(sb().rpc('faculty_media_collections', { teacher: teacherId, media_kind: q.kind })),
      ]);
    } catch (cause) {
      throw friendlyContentError(cause);
    }
    if (page.error) throw friendlyContentError(page.error);
    return {
      items: (page.data ?? []).map(toMedia),
      total: page.count ?? 0,
      collections,
      offset: q.offset,
      limit: q.limit,
    };
  }

  async createMedia(teacherId: string, input: MediaInput, onProgress?: ProgressHandler): Promise<FacultyMedia> {
    const id = newId();
    const last = await run<{ sort_order: number }[]>(
      sb()
        .from('faculty_media')
        .select('sort_order')
        .eq('teacher_id', teacherId)
        .eq('kind', input.kind)
        .order('sort_order', { ascending: false })
        .limit(1),
    );
    const source = await this.prepareSource(teacherId, input.kind, id, input.file, input.link, onProgress);
    try {
      const row = await run<MediaRow>(
        sb()
          .from('faculty_media')
          .insert({
            id,
            teacher_id: teacherId,
            kind: input.kind,
            title: input.title.trim(),
            description: input.description.trim(),
            collection: input.collection.trim(),
            is_published: input.isPublished,
            duration_seconds: input.durationSeconds,
            sort_order: (last[0]?.sort_order ?? 0) + 1,
            ...source,
          })
          .select()
          .single(),
      );
      return toMedia(row);
    } catch (error) {
      await discardObjects([source.storage_path]);
      throw error;
    }
  }

  async updateMedia(current: FacultyMedia, change: MediaChange, onProgress?: ProgressHandler): Promise<FacultyMedia> {
    const patch: Partial<MediaRow> = {};
    if (change.title !== undefined) patch.title = change.title.trim();
    if (change.description !== undefined) patch.description = change.description.trim();
    if (change.collection !== undefined) patch.collection = change.collection.trim();
    if (change.isPublished !== undefined) patch.is_published = change.isPublished;
    if (change.durationSeconds !== undefined) patch.duration_seconds = change.durationSeconds;

    const replacing = !!change.file || !!change.link?.trim();
    const source = replacing
      ? await this.prepareSource(current.teacherId, current.kind, current.id, change.file, change.link, onProgress)
      : null;

    let row: MediaRow;
    try {
      row = await run<MediaRow>(
        sb()
          .from('faculty_media')
          .update({ ...patch, ...(source ?? {}) })
          .eq('id', current.id)
          .eq('teacher_id', current.teacherId)
          .select()
          .single(),
      );
    } catch (error) {
      await discardObjects([source?.storage_path]);
      throw error;
    }
    if (source && current.storagePath && current.storagePath !== row.storage_path) {
      await removeObjects([current.storagePath]);
    }
    return toMedia(row);
  }

  async deleteMedia(teacherId: string, mediaId: string): Promise<void> {
    const rows = await run<{ storage_path: string | null }[]>(
      sb().from('faculty_media').delete().eq('id', mediaId).eq('teacher_id', teacherId).select('storage_path'),
    );
    if (!rows.length) throw new ContentError('المادة غير موجودة.', 404);
    await removeObjects(rows.map((r) => r.storage_path));
  }

  async reorderMedia(teacherId: string, _kind: MediaKind, ids: readonly string[]): Promise<void> {
    // the RPC scopes by teacher; ids are already one kind's list
    await run(sb().rpc('reorder_faculty_media', { teacher: teacherId, ids }));
  }

  // --------------------------------------------------------------- helpers
  private async prepareSource(
    teacherId: string,
    kind: MediaKind,
    mediaId: string,
    file: File | undefined,
    link: string | undefined,
    onProgress?: ProgressHandler,
  ): Promise<Pick<MediaRow, 'source' | 'media_url' | 'storage_path' | 'mime' | 'size_bytes'>> {
    if (file) {
      const path = `faculty/${teacherId}/${kind}/${mediaId}/${safeSegment(objectName(file))}`;
      const up = await uploadFile(file, { path, onProgress });
      return { source: 'upload', media_url: up.url, storage_path: up.storagePath, mime: file.type, size_bytes: file.size };
    }
    return { source: 'link', media_url: (link ?? '').trim(), storage_path: null, mime: null, size_bytes: null };
  }
}
