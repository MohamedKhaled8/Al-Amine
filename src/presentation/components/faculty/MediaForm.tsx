import { useState, type FormEvent } from 'react';
import { FileAudio, FileVideo, Link2, Upload } from 'lucide-react';

import type { FacultyMedia, MediaKind } from '@domain/entities/Faculty';
import type { MediaChange, MediaInput, ProgressHandler } from '@application/services/IContentRepository';
import { hasErrors, LIMITS, validateMedia, type FieldErrors } from '@application/content/contentValidation';
import { formatBytes, formatDuration, probeDuration } from '@application/utils/media';
import { Btn, Field, Input, Modal, Progress, TextArea } from '@presentation/components/UI';

export interface MediaFormProps {
  readonly kind: MediaKind;
  readonly teacherName: string;
  readonly item: FacultyMedia | null;
  /** existing collection names of this library, offered as suggestions */
  readonly collections: readonly string[];
  readonly onClose: () => void;
  readonly onCreate: (input: MediaInput, onProgress: ProgressHandler) => Promise<void>;
  readonly onUpdate: (change: MediaChange, onProgress: ProgressHandler) => Promise<void>;
}

type SourceMode = 'upload' | 'link';

/** Add or edit one recording / video of one teacher; a new file or link replaces the stored one. */
export function MediaForm({ kind, teacherName, item, collections, onClose, onCreate, onUpdate }: MediaFormProps) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [collection, setCollection] = useState(item?.collection ?? '');
  const [isPublished, setPublished] = useState(item?.isPublished ?? true);
  const [mode, setMode] = useState<SourceMode>(item?.source ?? 'upload');
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(item?.durationSeconds ?? null);
  const [link, setLink] = useState('');
  const [errors, setErrors] = useState<FieldErrors<'title' | 'description' | 'collection' | 'source'>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const noun = kind === 'audio' ? 'التسجيل' : 'المقطع';
  const listId = `collections-${kind}`;

  async function choose(next: File | undefined) {
    if (!next) return;
    setFile(next);
    setErrors((e) => ({ ...e, source: undefined }));
    if (!title.trim()) setTitle(next.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, LIMITS.mediaTitle.max));
    setDuration(await probeDuration(next));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const source = mode === 'upload' ? { file: file ?? undefined } : { link: link.trim() || undefined };
    const input: MediaInput = { kind, title, description, collection, isPublished, durationSeconds: duration, ...source };
    const found = validateMedia(input, !item);
    setErrors(found);
    if (hasErrors(found)) return;

    setSaving(true);
    setFailure(null);
    setProgress(source.file ? 0 : null);
    const onProgress: ProgressHandler = (ratio) => setProgress(ratio);
    try {
      if (item) {
        const change: MediaChange = {
          ...(title !== item.title ? { title } : {}),
          ...(description !== item.description ? { description } : {}),
          ...(collection !== item.collection ? { collection } : {}),
          ...(isPublished !== item.isPublished ? { isPublished } : {}),
          ...(duration !== item.durationSeconds ? { durationSeconds: duration } : {}),
          ...source,
        };
        await onUpdate(change, onProgress);
      } else {
        await onCreate(input, onProgress);
      }
    } catch (err) {
      setFailure((err as Error).message);
      setSaving(false);
      setProgress(null);
    }
  }

  const FileIcon = kind === 'audio' ? FileAudio : FileVideo;

  return (
    <Modal
      open
      wide
      onClose={saving ? () => undefined : onClose}
      title={item ? `تعديل ${noun}` : kind === 'audio' ? 'رفع تسجيل صوتي' : 'إضافة درس مرئي'}
      subtitle={`في مكتبة ${teacherName}`}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Btn variant="quiet" onClick={onClose} disabled={saving}>
            إلغاء
          </Btn>
          <Btn type="submit" form="media-form" disabled={saving}>
            {saving ? (progress !== null && progress < 1 ? 'جارٍ الرفع…' : 'جارٍ الحفظ…') : item ? 'حفظ التعديلات' : `إضافة ${noun}`}
          </Btn>
        </div>
      }
    >
      <form id="media-form" onSubmit={submit} noValidate className="space-y-4">
        {failure && (
          <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[13px] text-[#8E3826]" role="alert">
            {failure}
          </p>
        )}

        {/* source */}
        <fieldset className="rounded-xl border border-[#C6A35D]/40 bg-[#F8F3E6]/50 p-4">
          <legend className="px-1 text-[12px] font-medium text-[#6E6453]">
            {item ? 'الملف الحالي' : kind === 'audio' ? 'الملف الصوتي' : 'الفيديو'}
          </legend>

          {item && (
            <p className="mb-3 text-[12.5px] text-[#332D24]">
              {item.source === 'link' ? 'رابط خارجي' : 'ملف مرفوع'}
              {item.sizeBytes ? ` — ${formatBytes(item.sizeBytes)}` : ''}
              {item.durationSeconds ? ` — ${formatDuration(item.durationSeconds)}` : ''}
              <span className="block text-[11.5px] text-[#8A7F6C]">اختر ملفًا أو رابطًا جديدًا فقط إذا أردت استبداله.</span>
            </p>
          )}

          {kind === 'video' && (
            <div className="mb-3 inline-flex rounded-lg border border-[#C6A35D]/45 bg-[#FFFDF7] p-0.5 text-[12.5px]" role="radiogroup" aria-label="مصدر الفيديو">
              {(['upload', 'link'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => {
                    setMode(m);
                    setErrors((e) => ({ ...e, source: undefined }));
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${mode === m ? 'bg-[#0B4F3A] text-[#FFFDF7]' : 'text-[#6E6453]'}`}
                >
                  {m === 'upload' ? <Upload className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  {m === 'upload' ? 'رفع ملف' : 'رابط يوتيوب أو غيره'}
                </button>
              ))}
            </div>
          )}

          {mode === 'upload' ? (
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-[#C6A35D]/60 bg-[#FFFDF7] px-4 py-3 hover:border-[#0B4F3A]/50 focus-within:outline focus-within:outline-2 focus-within:outline-[#C6A35D]">
              <FileIcon className="h-6 w-6 shrink-0 text-[#0B4F3A]" />
              <span className="min-w-0 flex-1 text-[13px]">
                {file ? (
                  <>
                    <span className="block truncate font-medium text-[#332D24]">{file.name}</span>
                    <span className="text-[11.5px] text-[#8A7F6C]">
                      {[formatBytes(file.size), formatDuration(duration)].filter(Boolean).join(' — ')}
                    </span>
                  </>
                ) : (
                  <span className="text-[#6E6453]">{item ? 'اختر ملفًا بديلًا' : 'اختر الملف من جهازك'}</span>
                )}
              </span>
              <input
                type="file"
                accept={kind === 'audio' ? 'audio/*' : 'video/*'}
                className="sr-only"
                disabled={saving}
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          ) : (
            <Input
              type="url"
              dir="ltr"
              placeholder="https://www.youtube.com/watch?v=…"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          )}
          {errors.source && (
            <p className="mt-2 text-[11.5px] text-[#A8442F]" role="alert">
              {errors.source}
            </p>
          )}
          {progress !== null && (
            <div className="mt-3" aria-live="polite">
              <Progress value={progress * 100} />
              <p className="mt-1 text-[11.5px] text-[#6E6453]">
                {progress < 1 ? `تم رفع ${Math.round(progress * 100)}٪` : 'اكتمل الرفع، جارٍ الحفظ…'}
              </p>
            </div>
          )}
        </fieldset>

        <Field label="العنوان" error={errors.title}>
          <Input value={title} maxLength={LIMITS.mediaTitle.max} onChange={(e) => setTitle(e.target.value)} aria-invalid={!!errors.title} />
        </Field>
        <Field
          label="المجموعة (اختياري)"
          hint="لتجميع الدروس داخل المكتبة، مثل: شرح الأربعين النووية"
          error={errors.collection}
        >
          <Input value={collection} list={listId} maxLength={LIMITS.collection.max} onChange={(e) => setCollection(e.target.value)} />
          <datalist id={listId}>
            {collections.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="وصف (اختياري)" error={errors.description}>
          <TextArea rows={3} value={description} maxLength={LIMITS.description.max} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <label className="flex items-center gap-2.5 text-[13px] text-[#332D24]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#0B4F3A]"
            checked={isPublished}
            onChange={(e) => setPublished(e.target.checked)}
          />
          يظهر للطلاب في صفحة المعلم
        </label>
      </form>
    </Modal>
  );
}
