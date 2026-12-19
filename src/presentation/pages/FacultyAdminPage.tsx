import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderOpen, Landmark, Pencil, Plus, Trash2 } from 'lucide-react';

import type { FacultyMember } from '@domain/entities/Faculty';
import { useTeacherMutations, useTeachers } from '@application/hooks/useContent';
import { AUDIO_COUNT, VIDEO_COUNT, countLabel, moveId } from '@application/utils/media';
import { ArchPortrait } from '@presentation/components/faculty/ArchPortrait';
import { TeacherForm } from '@presentation/components/faculty/TeacherForm';
import { ConfirmDialog, Notice, useNotice } from '@presentation/components/Feedback';
import { Badge, Btn, Card, EmptyState, IconButton, PageHeader } from '@presentation/components/UI';
import '../styles/faculty.css';

/** Admin: the teaching staff, their order and visibility; each row opens that teacher's library. */
export default function FacultyAdminPage() {
  const teachers = useTeachers(true);
  const { create, update, remove, reorder } = useTeacherMutations();
  const notice = useNotice();
  const [editing, setEditing] = useState<FacultyMember | 'new' | null>(null);
  const [deleting, setDeleting] = useState<FacultyMember | null>(null);

  const items = teachers.data ?? [];
  const busy = reorder.isPending || update.isPending;

  async function run(work: () => Promise<unknown>, done: string) {
    try {
      await work();
      notice.success(done);
      return true;
    } catch (e) {
      notice.error((e as Error).message);
      return false;
    }
  }

  return (
    <div>
      <PageHeader
        title="هيئة التدريس"
        subtitle="المعلمون الظاهرون للطلاب، ولكل معلم مكتبة صوتية ومرئية خاصة به."
        actions={
          <>
            <Btn as={Link} to="/faculty" variant="ghost">
              <Eye className="h-4 w-4" /> معاينة صفحة الطالب
            </Btn>
            <Btn onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> إضافة معلم
            </Btn>
          </>
        }
      />
      <Notice notice={notice.notice} onClose={notice.clear} />

      {teachers.isPending && (
        <Card className="space-y-3 p-5" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-[#C6A35D]/10" />
          ))}
        </Card>
      )}

      {teachers.isError && (
        <EmptyState
          icon={Landmark}
          title="تعذّر تحميل هيئة التدريس"
          note={(teachers.error as Error).message}
          action={
            <Btn variant="ghost" size="sm" onClick={() => teachers.refetch()}>
              إعادة المحاولة
            </Btn>
          }
        />
      )}

      {teachers.isSuccess && items.length === 0 && (
        <EmptyState
          icon={Landmark}
          title="لم تُضف أي معلم بعد"
          note="أضف المعلم بصورته واسمه، ثم ارفع تسجيلاته ودروسه المرئية من مكتبته."
          action={
            <Btn size="sm" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> إضافة معلم
            </Btn>
          }
        />
      )}

      {items.length > 0 && (
        <Card className="divide-y divide-[#C6A35D]/25 p-0">
          {items.map((t, index) => (
            <div key={t.id} className="flex flex-wrap items-center gap-4 px-4 py-4 md:px-6">
              <ArchPortrait name={t.name} photoUrl={t.photoUrl} className="w-14 shrink-0 !p-1" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-[15px] font-bold text-[#0B4F3A]">{t.name}</p>
                  {!t.isPublished && <Badge tone="muted">مخفي عن الطلاب</Badge>}
                </div>
                {t.title && <p className="mt-0.5 text-[12.5px] text-[#8A6C2C]">{t.title}</p>}
                <p className="mt-1 text-[12px] text-[#6E6453]">
                  {t.audioCount || t.videoCount
                    ? [t.audioCount && countLabel(t.audioCount, AUDIO_COUNT), t.videoCount && countLabel(t.videoCount, VIDEO_COUNT)]
                        .filter(Boolean)
                        .join('، ')
                    : 'المكتبة فارغة'}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Btn as={Link} to={`/admin/faculty/${t.id}`} variant="ghost" size="sm" className="ml-1">
                  <FolderOpen className="h-4 w-4" /> المكتبة
                </Btn>
                <IconButton
                  label="تحريك للأعلى"
                  disabled={index === 0 || busy}
                  onClick={() => run(() => reorder.mutateAsync(moveId(items.map((i) => i.id), index, -1)), 'حُفظ الترتيب.')}
                >
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="تحريك للأسفل"
                  disabled={index === items.length - 1 || busy}
                  onClick={() => run(() => reorder.mutateAsync(moveId(items.map((i) => i.id), index, 1)), 'حُفظ الترتيب.')}
                >
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={t.isPublished ? 'إخفاء عن الطلاب' : 'نشر للطلاب'}
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => update.mutateAsync({ id: t.id, change: { isPublished: !t.isPublished } }),
                      t.isPublished ? `أُخفي ${t.name} عن الطلاب.` : `نُشر ${t.name} للطلاب.`,
                    )
                  }
                >
                  {t.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </IconButton>
                <IconButton label="تعديل البيانات" onClick={() => setEditing(t)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton label="حذف المعلم" danger onClick={() => setDeleting(t)}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          ))}
        </Card>
      )}

      {editing && (
        <TeacherForm
          teacher={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onCreate={async (input, photo) => {
            await create.mutateAsync({ input, photo });
            notice.success(`أُضيف ${input.name.trim()}. افتح مكتبته لرفع التسجيلات.`);
            setEditing(null);
          }}
          onUpdate={async (change) => {
            if (editing !== 'new') await update.mutateAsync({ id: editing.id, change });
            notice.success('حُفظت التعديلات.');
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="حذف المعلم"
        message={
          deleting
            ? `سيُحذف ${deleting.name} نهائيًا مع صورته وكل ما في مكتبته (${countLabel(deleting.audioCount, AUDIO_COUNT)} و${countLabel(
                deleting.videoCount,
                VIDEO_COUNT,
              )} منشورة، إضافة إلى المخفي منها) وملفاتها من التخزين. لا يمكن التراجع عن ذلك. لإخفائه مؤقتًا استخدم زر الإخفاء.`
            : ''
        }
        confirmLabel="حذف المعلم ومكتبته"
        busy={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return;
          const name = deleting.name;
          await run(() => remove.mutateAsync(deleting.id), `حُذف ${name} ومكتبته.`);
          setDeleting(null);
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
