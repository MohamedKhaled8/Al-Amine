import { useEffect, useState, type FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';

import type { FacultyMember } from '@domain/entities/Faculty';
import type { TeacherChange, TeacherInput } from '@application/services/IContentRepository';
import { checkFile, hasErrors, LIMITS, validateTeacher, type FieldErrors } from '@application/content/contentValidation';
import { Btn, Field, Input, Modal, TextArea } from '@presentation/components/UI';
import { ArchPortrait } from './ArchPortrait';

export interface TeacherFormProps {
  readonly teacher: FacultyMember | null;
  readonly onClose: () => void;
  /** new teacher: input + photo; edit: only what changed */
  readonly onCreate: (input: TeacherInput, photo: File | null) => Promise<void>;
  readonly onUpdate: (change: TeacherChange) => Promise<void>;
}

/** Add or edit a teacher, including their photo (shown in the arch as students will see it). */
export function TeacherForm({ teacher, onClose, onCreate, onUpdate }: TeacherFormProps) {
  const [values, setValues] = useState<TeacherInput>({
    name: teacher?.name ?? '',
    title: teacher?.title ?? '',
    bio: teacher?.bio ?? '',
    isPublished: teacher?.isPublished ?? true,
  });
  // undefined: keep the current photo; null: remove it; File: replace it
  const [photo, setPhoto] = useState<File | null | undefined>(undefined);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors<'name' | 'title' | 'bio' | 'photo'>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!(photo instanceof File)) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const shownPhoto = photo === undefined ? (teacher?.photoUrl ?? null) : preview;

  function pick(file: File | undefined) {
    if (!file) return;
    const problem = checkFile(file, 'image');
    setErrors((e) => ({ ...e, photo: problem }));
    if (!problem) setPhoto(file);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const found = validateTeacher(values, photo instanceof File ? photo : null);
    setErrors(found);
    if (hasErrors(found)) return;
    setSaving(true);
    setFailure(null);
    try {
      if (teacher) {
        const change: TeacherChange = {
          ...(values.name !== teacher.name ? { name: values.name } : {}),
          ...(values.title !== teacher.title ? { title: values.title } : {}),
          ...(values.bio !== teacher.bio ? { bio: values.bio } : {}),
          ...(values.isPublished !== teacher.isPublished ? { isPublished: values.isPublished } : {}),
          ...(photo !== undefined ? { photo } : {}),
        };
        await onUpdate(change);
      } else {
        await onCreate(values, photo instanceof File ? photo : null);
      }
    } catch (err) {
      setFailure((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      wide
      onClose={saving ? () => undefined : onClose}
      title={teacher ? `تعديل بيانات ${teacher.name}` : 'إضافة معلم'}
      subtitle="تظهر الصورة والاسم والصفة في صفحة هيئة التدريس."
      footer={
        <div className="flex justify-end gap-2">
          <Btn variant="quiet" onClick={onClose} disabled={saving}>
            إلغاء
          </Btn>
          <Btn type="submit" form="teacher-form" disabled={saving}>
            {saving ? 'جارٍ الحفظ…' : teacher ? 'حفظ التعديلات' : 'إضافة المعلم'}
          </Btn>
        </div>
      }
    >
      <form id="teacher-form" onSubmit={submit} noValidate className="grid gap-5 md:grid-cols-[150px_minmax(0,1fr)]">
        {failure && (
          <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[13px] text-[#8E3826] md:col-span-2" role="alert">
            {failure}
          </p>
        )}
        <div>
          <ArchPortrait name={values.name || 'معلم'} photoUrl={shownPhoto} className="mx-auto w-[130px] md:w-full" />
          <div className="mt-3 flex flex-col items-center gap-1.5">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#C6A35D]/45 px-3 py-1.5 text-[12.5px] font-medium text-[#0B4F3A] hover:bg-[#F8F3E6] focus-within:outline focus-within:outline-2 focus-within:outline-[#C6A35D]">
              <ImagePlus className="h-4 w-4" />
              {shownPhoto ? 'تغيير الصورة' : 'إضافة صورة'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  pick(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {shownPhoto && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-[12px] text-[#8E3826] hover:underline"
                onClick={() => setPhoto(teacher?.photoUrl ? null : undefined)}
              >
                <X className="h-3.5 w-3.5" /> إزالة الصورة
              </button>
            )}
            {errors.photo && (
              <p className="text-center text-[11.5px] text-[#A8442F]" role="alert">
                {errors.photo}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <Field label="الاسم" error={errors.name}>
            <Input
              value={values.name}
              maxLength={LIMITS.teacherName.max}
              autoFocus
              placeholder="مثال: الشيخ عبد الله بن محمد"
              aria-invalid={!!errors.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
            />
          </Field>
          <Field label="الصفة أو التخصص" hint="سطر قصير يظهر تحت الاسم، مثل: مدرّس الفقه وأصوله" error={errors.title}>
            <Input
              value={values.title}
              maxLength={LIMITS.teacherTitle.max}
              onChange={(e) => setValues({ ...values, title: e.target.value })}
            />
          </Field>
          <Field label="نبذة" hint="تظهر في صفحة المعلم" error={errors.bio}>
            <TextArea
              rows={4}
              value={values.bio}
              maxLength={LIMITS.bio.max}
              onChange={(e) => setValues({ ...values, bio: e.target.value })}
            />
          </Field>
          <label className="flex items-center gap-2.5 text-[13px] text-[#332D24]">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#0B4F3A]"
              checked={values.isPublished}
              onChange={(e) => setValues({ ...values, isPublished: e.target.checked })}
            />
            يظهر للطلاب في هيئة التدريس
          </label>
        </div>
      </form>
    </Modal>
  );
}
