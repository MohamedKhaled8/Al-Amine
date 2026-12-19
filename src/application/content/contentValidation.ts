import type { MediaKind } from '@domain/entities/Faculty';
import type { FaqInput, MediaInput, TeacherInput } from '@application/services/IContentRepository';

/**
 * Form-level checks with friendly Arabic messages. The same limits are
 * enforced again by the server (server/content.mjs) and by database CHECK
 * constraints (migration 0008) — this layer only spares a round trip.
 */

export const LIMITS = {
  question: { min: 3, max: 300 },
  answer: { min: 1, max: 4000 },
  teacherName: { min: 2, max: 120 },
  teacherTitle: { max: 160 },
  bio: { max: 3000 },
  mediaTitle: { min: 2, max: 200 },
  description: { max: 2000 },
  collection: { max: 120 },
} as const;

/** Upload ceilings; mirror server MEDIA_LIMITS and the Storage bucket limit. */
export const FILE_LIMITS: Record<MediaKind | 'image', { mime: string; maxBytes: number; label: string }> = {
  audio: { mime: 'audio/', maxBytes: 500 * 1024 * 1024, label: 'ملف صوتي' },
  video: { mime: 'video/', maxBytes: 1024 * 1024 * 1024, label: 'ملف فيديو' },
  image: { mime: 'image/', maxBytes: 15 * 1024 * 1024, label: 'صورة' },
};

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** `feminine` makes the adjective agree with the label (الإجابة مطلوبة، السؤال مطلوب). */
function length(value: string, label: string, min: number, max: number, feminine = false): string | undefined {
  const v = value.trim();
  if (v.length < min) {
    if (min > 1) return feminine ? `${label} قصيرة جدًا.` : `${label} قصير جدًا.`;
    return feminine ? `${label} مطلوبة.` : `${label} مطلوب.`;
  }
  if (v.length > max) return `${label} أطول من المسموح (${max} حرفًا).`;
  return undefined;
}

export function checkFile(file: File, kind: MediaKind | 'image'): string | undefined {
  const rule = FILE_LIMITS[kind];
  if (!file.type.startsWith(rule.mime)) return `اختر ${rule.label}.`;
  if (file.size > rule.maxBytes) return `حجم الملف أكبر من المسموح (${Math.round(rule.maxBytes / 1024 / 1024)} ميجابايت).`;
  if (file.size === 0) return 'الملف فارغ.';
  return undefined;
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateFaq(input: FaqInput): FieldErrors<'question' | 'answer'> {
  const errors: FieldErrors<'question' | 'answer'> = {};
  errors.question = length(input.question, 'السؤال', LIMITS.question.min, LIMITS.question.max);
  errors.answer = length(input.answer, 'الإجابة', LIMITS.answer.min, LIMITS.answer.max, true);
  return errors;
}

export function validateTeacher(input: TeacherInput, photo: File | null): FieldErrors<'name' | 'title' | 'bio' | 'photo'> {
  return {
    name: length(input.name, 'اسم المعلم', LIMITS.teacherName.min, LIMITS.teacherName.max),
    title: length(input.title, 'الصفة', 0, LIMITS.teacherTitle.max, true),
    bio: length(input.bio, 'النبذة', 0, LIMITS.bio.max, true),
    photo: photo ? checkFile(photo, 'image') : undefined,
  };
}

/** `requireSource`: a new item must carry a file or link; an edit may keep the current one. */
export function validateMedia(
  input: MediaInput,
  requireSource: boolean,
): FieldErrors<'title' | 'description' | 'collection' | 'source'> {
  const errors: FieldErrors<'title' | 'description' | 'collection' | 'source'> = {
    title: length(input.title, 'العنوان', LIMITS.mediaTitle.min, LIMITS.mediaTitle.max),
    description: length(input.description, 'الوصف', 0, LIMITS.description.max),
    collection: length(input.collection, 'المجموعة', 0, LIMITS.collection.max, true),
  };
  if (input.file) errors.source = checkFile(input.file, input.kind);
  else if (input.link !== undefined && input.link.trim()) {
    if (input.kind !== 'video') errors.source = 'التسجيلات الصوتية تُرفع كملفات فقط.';
    else if (!isHttpUrl(input.link)) errors.source = 'رابط الفيديو غير صالح.';
  } else if (requireSource) {
    errors.source = input.kind === 'audio' ? 'اختر الملف الصوتي.' : 'اختر ملف الفيديو أو أدخل رابطه.';
  }
  return errors;
}

export const hasErrors = (errors: Record<string, string | undefined>): boolean =>
  Object.values(errors).some(Boolean);
