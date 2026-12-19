import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, HelpCircle, Pencil, Plus, Trash2 } from 'lucide-react';

import type { FaqItem } from '@domain/entities/Faculty';
import type { FaqInput } from '@application/services/IContentRepository';
import { useFaqList, useFaqMutations } from '@application/hooks/useContent';
import { hasErrors, LIMITS, validateFaq, type FieldErrors } from '@application/content/contentValidation';
import { fmt } from '@application/utils/formatters';
import { moveId } from '@application/utils/media';
import { ConfirmDialog, Notice, useNotice } from '@presentation/components/Feedback';
import {
  Badge,
  Btn,
  Card,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  TextArea,
} from '@presentation/components/UI';

const EMPTY: FaqInput = { question: '', answer: '', isPublished: true };

/** Admin: the questions shown in "أسئلة شائعة" on the student home. */
export default function FaqAdminPage() {
  const faq = useFaqList(true);
  const { create, update, remove, reorder } = useFaqMutations();
  const notice = useNotice();
  const [editing, setEditing] = useState<FaqItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<FaqItem | null>(null);

  const items = faq.data ?? [];
  const busy = reorder.isPending || update.isPending;

  async function move(index: number, dir: -1 | 1) {
    try {
      await reorder.mutateAsync(moveId(items.map((i) => i.id), index, dir));
    } catch (e) {
      notice.error((e as Error).message);
    }
  }

  async function togglePublished(item: FaqItem) {
    try {
      await update.mutateAsync({ id: item.id, change: { isPublished: !item.isPublished } });
      notice.success(item.isPublished ? 'أُخفي السؤال عن الطلاب.' : 'نُشر السؤال للطلاب.');
    } catch (e) {
      notice.error((e as Error).message);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      notice.success('حُذف السؤال.');
      setDeleting(null);
    } catch (e) {
      notice.error((e as Error).message);
      setDeleting(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="الأسئلة الشائعة"
        subtitle="الأسئلة التي تظهر في صفحة الطالب. رتّبها، وأخفِ ما لا تريد عرضه دون حذفه."
        actions={
          <Btn onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> إضافة سؤال
          </Btn>
        }
      />
      <Notice notice={notice.notice} onClose={notice.clear} />

      {faq.isPending && (
        <Card className="space-y-3 p-5" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-[#C6A35D]/10" />
          ))}
        </Card>
      )}

      {faq.isError && (
        <EmptyState
          icon={HelpCircle}
          title="تعذّر تحميل الأسئلة"
          note={(faq.error as Error).message}
          action={
            <Btn variant="ghost" size="sm" onClick={() => faq.refetch()}>
              إعادة المحاولة
            </Btn>
          }
        />
      )}

      {faq.isSuccess && items.length === 0 && (
        <EmptyState
          icon={HelpCircle}
          title="لا توجد أسئلة بعد"
          note="أضف أول سؤال وإجابته ليظهر في صفحة الطالب."
          action={
            <Btn size="sm" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> إضافة سؤال
            </Btn>
          }
        />
      )}

      {items.length > 0 && (
        <Card className="divide-y divide-[#C6A35D]/25 p-0">
          {items.map((item, index) => (
            <div key={item.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-start md:px-6">
              <span className="font-display w-7 shrink-0 pt-0.5 text-[15px] font-bold text-[#B39A63]">
                {fmt(index + 1)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold leading-relaxed text-[#0B4F3A]">{item.question}</p>
                  {!item.isPublished && <Badge tone="muted">مخفي</Badge>}
                </div>
                <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-[#6E6453]">{item.answer}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton label="تحريك للأعلى" disabled={index === 0 || busy} onClick={() => move(index, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton label="تحريك للأسفل" disabled={index === items.length - 1 || busy} onClick={() => move(index, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={item.isPublished ? 'إخفاء عن الطلاب' : 'نشر للطلاب'}
                  disabled={busy}
                  onClick={() => togglePublished(item)}
                >
                  {item.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </IconButton>
                <IconButton label="تعديل" onClick={() => setEditing(item)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton label="حذف" danger onClick={() => setDeleting(item)}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          ))}
        </Card>
      )}

      {editing && (
        <FaqForm
          item={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSave={async (input) => {
            if (editing === 'new') await create.mutateAsync(input);
            else await update.mutateAsync({ id: editing.id, change: input });
            notice.success(editing === 'new' ? 'أُضيف السؤال.' : 'حُفظت التعديلات.');
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="حذف السؤال"
        message={`سيُحذف السؤال «${deleting?.question ?? ''}» نهائيًا من صفحة الطالب. لإخفائه مؤقتًا استخدم زر الإخفاء بدلًا من الحذف.`}
        confirmLabel="حذف السؤال"
        busy={remove.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}


interface FaqFormProps {
  readonly item: FaqItem | null;
  readonly onClose: () => void;
  readonly onSave: (input: FaqInput) => Promise<void>;
}

function FaqForm({ item, onClose, onSave }: FaqFormProps) {
  const [values, setValues] = useState<FaqInput>(
    item ? { question: item.question, answer: item.answer, isPublished: item.isPublished } : EMPTY,
  );
  const [errors, setErrors] = useState<FieldErrors<'question' | 'answer'>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const found = validateFaq(values);
    setErrors(found);
    if (hasErrors(found)) return;
    setSaving(true);
    setFailure(null);
    try {
      await onSave(values);
    } catch (err) {
      setFailure((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={saving ? () => undefined : onClose}
      title={item ? 'تعديل السؤال' : 'سؤال جديد'}
      wide
      footer={
        <div className="flex justify-end gap-2">
          <Btn variant="quiet" onClick={onClose} disabled={saving}>
            إلغاء
          </Btn>
          <Btn type="submit" form="faq-form" disabled={saving}>
            {saving ? 'جارٍ الحفظ…' : item ? 'حفظ التعديلات' : 'إضافة السؤال'}
          </Btn>
        </div>
      }
    >
      <form id="faq-form" onSubmit={submit} className="space-y-4" noValidate>
        {failure && (
          <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[13px] text-[#8E3826]" role="alert">
            {failure}
          </p>
        )}
        <Field label="السؤال" error={errors.question}>
          <Input
            value={values.question}
            maxLength={LIMITS.question.max}
            autoFocus
            aria-invalid={!!errors.question}
            onChange={(e) => setValues({ ...values, question: e.target.value })}
          />
        </Field>
        <Field label="الإجابة" error={errors.answer}>
          <TextArea
            rows={5}
            value={values.answer}
            maxLength={LIMITS.answer.max}
            aria-invalid={!!errors.answer}
            onChange={(e) => setValues({ ...values, answer: e.target.value })}
          />
        </Field>
        <label className="flex items-center gap-2.5 text-[13px] text-[#332D24]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#0B4F3A]"
            checked={values.isPublished}
            onChange={(e) => setValues({ ...values, isPublished: e.target.checked })}
          />
          يظهر للطلاب في صفحة الطالب
        </label>
      </form>
    </Modal>
  );
}
