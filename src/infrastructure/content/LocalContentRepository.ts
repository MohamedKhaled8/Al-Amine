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

import { env } from '../config/env';
import { uploadFile } from '../data/liveStore';
import { ContentError, friendlyContentError } from './contentErrors';

/** Talks to server/contentRoutes.mjs; the server enforces roles and file cleanup. */

const base = () => env.authApiUrl || '/api';

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (cause) {
    throw friendlyContentError(cause);
  }
  const payload = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (!res.ok) throw new ContentError(payload?.error?.message || 'تعذّر تنفيذ العملية.', res.status);
  return payload as T;
}

const id = (value: string) => encodeURIComponent(value);

export class LocalContentRepository implements IContentRepository {
  // ------------------------------------------------------------------ FAQ
  async listFaq(all: boolean): Promise<readonly FaqItem[]> {
    return (await request<{ items: FaqItem[] }>(`/faq${all ? '?all=1' : ''}`)).items;
  }

  async createFaq(input: FaqInput): Promise<FaqItem> {
    return (await request<{ item: FaqItem }>('/faq', 'POST', input)).item;
  }

  async updateFaq(faqId: string, change: Partial<FaqInput>): Promise<FaqItem> {
    return (await request<{ item: FaqItem }>(`/faq/${id(faqId)}`, 'PATCH', change)).item;
  }

  async deleteFaq(faqId: string): Promise<void> {
    await request(`/faq/${id(faqId)}`, 'DELETE');
  }

  async reorderFaq(ids: readonly string[]): Promise<void> {
    await request('/faq/order', 'PUT', { ids });
  }

  // ------------------------------------------------------------- teachers
  async listTeachers(all: boolean): Promise<readonly FacultyMember[]> {
    return (await request<{ items: FacultyMember[] }>(`/faculty${all ? '?all=1' : ''}`)).items;
  }

  async getTeacher(teacherId: string): Promise<FacultyMember> {
    return (await request<{ item: FacultyMember }>(`/faculty/${id(teacherId)}`)).item;
  }

  async createTeacher(input: TeacherInput, photo: File | null): Promise<FacultyMember> {
    const created = (await request<{ item: FacultyMember }>('/faculty', 'POST', input)).item;
    // the photo is filed under the new teacher's id, so it is attached second
    if (!photo) return created;
    try {
      return await this.updateTeacher(created.id, { photo });
    } catch (error) {
      throw new ContentError(`تمت إضافة المعلم، لكن تعذّر حفظ الصورة: ${(error as Error).message}`);
    }
  }

  async updateTeacher(teacherId: string, change: TeacherChange): Promise<FacultyMember> {
    const { photo, ...fields } = change;
    if (photo === undefined) {
      return (await request<{ item: FacultyMember }>(`/faculty/${id(teacherId)}`, 'PATCH', fields)).item;
    }
    if (photo === null) {
      return (await request<{ item: FacultyMember }>(`/faculty/${id(teacherId)}`, 'PATCH', { ...fields, photoPath: null })).item;
    }
    const uploaded = await uploadFile(photo, { folder: `faculty/${teacherId}/profile` });
    try {
      // the server removes the previous photo once the new one is attached
      return (
        await request<{ item: FacultyMember }>(`/faculty/${id(teacherId)}`, 'PATCH', {
          ...fields,
          photoPath: uploaded.storagePath,
        })
      ).item;
    } catch (error) {
      await this.discard(uploaded.storagePath);
      throw error;
    }
  }

  async deleteTeacher(teacherId: string): Promise<void> {
    await request(`/faculty/${id(teacherId)}`, 'DELETE');
  }

  async reorderTeachers(ids: readonly string[]): Promise<void> {
    await request('/faculty/order', 'PUT', { ids });
  }

  // ----------------------------------------------------------------- media
  async listMedia(teacherId: string, q: MediaQuery): Promise<MediaPage> {
    const params = new URLSearchParams({ kind: q.kind, offset: String(q.offset), limit: String(q.limit) });
    if (q.collection) params.set('collection', q.collection);
    if (q.all) params.set('all', '1');
    return request<MediaPage>(`/faculty/${id(teacherId)}/media?${params}`);
  }

  async createMedia(teacherId: string, input: MediaInput, onProgress?: ProgressHandler): Promise<FacultyMedia> {
    const { file, link, ...fields } = input;
    const source = await this.prepareSource(teacherId, input.kind, file, link, onProgress);
    try {
      return (
        await request<{ item: FacultyMedia }>(`/faculty/${id(teacherId)}/media`, 'POST', { ...fields, ...source.body })
      ).item;
    } catch (error) {
      if (source.uploaded) await this.discard(source.uploaded);
      throw error;
    }
  }

  async updateMedia(current: FacultyMedia, change: MediaChange, onProgress?: ProgressHandler): Promise<FacultyMedia> {
    const { file, link, ...fields } = change;
    const replacing = !!file || !!link?.trim();
    const source = replacing
      ? await this.prepareSource(current.teacherId, current.kind, file, link, onProgress)
      : { body: {}, uploaded: null };
    try {
      return (
        await request<{ item: FacultyMedia }>(`/faculty/${id(current.teacherId)}/media/${id(current.id)}`, 'PATCH', {
          ...fields,
          ...source.body,
        })
      ).item;
    } catch (error) {
      if (source.uploaded) await this.discard(source.uploaded);
      throw error;
    }
  }

  async deleteMedia(teacherId: string, mediaId: string): Promise<void> {
    await request(`/faculty/${id(teacherId)}/media/${id(mediaId)}`, 'DELETE');
  }

  async reorderMedia(teacherId: string, kind: MediaKind, ids: readonly string[]): Promise<void> {
    await request(`/faculty/${id(teacherId)}/media/order`, 'PUT', { kind, ids });
  }

  // --------------------------------------------------------------- helpers
  private async prepareSource(
    teacherId: string,
    kind: MediaKind,
    file: File | undefined,
    link: string | undefined,
    onProgress?: ProgressHandler,
  ): Promise<{ body: Record<string, unknown>; uploaded: string | null }> {
    if (file) {
      const up = await uploadFile(file, { folder: `faculty/${teacherId}/${kind}`, onProgress });
      return { body: { source: 'upload', storagePath: up.storagePath }, uploaded: up.storagePath };
    }
    return { body: { source: 'link', mediaUrl: (link ?? '').trim() }, uploaded: null };
  }

  /** Best effort: an upload whose record failed is removed so it does not linger. */
  private async discard(fileId: string): Promise<void> {
    try {
      await request(`/faculty/uploads/${id(fileId)}`, 'DELETE');
    } catch (error) {
      console.warn('[content] could not discard an unused upload', fileId, error);
    }
  }
}
