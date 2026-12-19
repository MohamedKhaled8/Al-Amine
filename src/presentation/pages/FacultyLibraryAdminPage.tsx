import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  AudioLines,
  Clapperboard,
  Eye,
  EyeOff,
  Link2,
  Pencil,
  Plus,
  Trash2,
  UserX,
} from 'lucide-react';

import type { FacultyMedia, MediaKind } from '@domain/entities/Faculty';
import { useMediaMutations, useTeacher, useTeacherMedia } from '@application/hooks/useContent';
import { fmt } from '@application/utils/formatters';
import { formatBytes, formatDuration, moveId } from '@application/utils/media';
import { ArchPortrait } from '@presentation/components/faculty/ArchPortrait';
import { MediaForm } from '@presentation/components/faculty/MediaForm';
import { ConfirmDialog, Notice, useNotice } from '@presentation/components/Feedback';
import { Badge, Btn, Card, EmptyState, IconButton } from '@presentation/components/UI';
import '../styles/faculty.css';

const KIND_LABEL: Record<MediaKind, string> = { audio: 'التسجيلات الصوتية', video: 'الدروس المرئية' };

/** Admin: one teacher's own audio and video library. Nothing here touches another teacher. */
export default function FacultyLibraryAdminPage() {
  const { teacherId = '' } = useParams();
  const teacher = useTeacher(teacherId);
  const [kind, setKind] = useState<MediaKind>('audio');
  const media = useTeacherMedia(teacherId, kind, { all: true, enabled: teacher.isSuccess });
  const { create, update, remove, reorder } = useMediaMutations(teacherId);
  const notice = useNotice();
  const [editing, setEditing] = useState<FacultyMedia | 'new' | null>(null);
  const [deleting, setDeleting] = useState<FacultyMedia | null>(null);

  if (teacher.isPending) {
    return <div className="fac-skel h-40 rounded-2xl" aria-busy="true" />;
  }
  if (teacher.isError || !teacher.data) {
    return (
      <EmptyState
        icon={UserX}
        title="المعلم غير موجود"
        note={(teacher.error as Error | null)?.message}
        action={
          <Btn as={Link} to="/admin/faculty" variant="ghost" size="sm">
            العودة إلى هيئة التدريس
          </Btn>
        }
      />
    );
  }

  const t = teacher.data;
  const items = media.items;
  // ordering rewrites positions for the whole list, so it needs every item loaded
  const canReorder = !media.hasNextPage && !reorder.isPending && !update.isPending;

  async function run(work: () => Promise<unknown>, done: string) {
    try {
      await work();
      notice.success(done);
    } catch (e) {
      notice.error((e as Error).message);
    }
  }

  return (
    <div>
      <Link
        to="/admin/faculty"
        className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6453] hover:text-[#0B4F3A]"
      >
        <ArrowRight className="h-4 w-4" /> هيئة التدريس
      </Link>

      <Card className="mb-6 flex flex-wrap items-center gap-5 p-5 md:p-6">
        <ArchPortrait name={t.name} photoUrl={t.photoUrl} className="w-20 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-bold text-[#0B4F3A] md:text-2xl">مكتبة {t.name}</h1>
          <p className="mt-1 text-[13px] text-[#6E6453]">
            ما تضيفه هنا يظهر في صفحة {t.name} فقط.
            {!t.isPublished && ' المعلم مخفي حاليًا عن الطلاب.'}
          </p>
        </div>
        <Btn as={Link} to={`/faculty/${t.id}`} variant="ghost">
          <Eye className="h-4 w-4" /> معاينة صفحته
        </Btn>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="fac-tabs" role="tablist" aria-label="نوع المحتوى">
          {(['audio', 'video'] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className="fac-tab" onClick={() => setKind(k)}>
              {k === 'audio' ? <AudioLines className="h-4 w-4" /> : <Clapperboard className="h-4 w-4" />}
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <Btn onClick={() => setEditing('new')}>
          <Plus className="h-4 w-4" /> {kind === 'audio' ? 'رفع تسجيل' : 'إضافة درس مرئي'}
        </Btn>
      </div>

      <Notice notice={notice.notice} onClose={notice.clear} />

      {media.isPending && (
        <Card className="space-y-2 p-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-[#C6A35D]/10" />
          ))}
        </Card>
      )}

      {media.isError && (
        <EmptyState
          icon={kind === 'audio' ? AudioLines : Clapperboard}
          title="تعذّر تحميل المكتبة"
          note={(media.error as Error).message}
          action={
            <Btn variant="ghost" size="sm" onClick={() => media.refetch()}>
              إعادة المحاولة
            </Btn>
          }
        />
      )}

      {media.isSuccess && items.length === 0 && (
        <EmptyState
          icon={kind === 'audio' ? AudioLines : Clapperboard}
          title={kind === 'audio' ? 'لا توجد تسجيلات بعد' : 'لا توجد دروس مرئية بعد'}
          note={kind === 'audio' ? `ارفع أول تسجيل لـ${t.name}.` : `ارفع فيديو أو أضف رابط يوتيوب لدرس من دروس ${t.name}.`}
          action={
            <Btn size="sm" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" /> {kind === 'audio' ? 'رفع تسجيل' : 'إضافة درس مرئي'}
            </Btn>
          }
        />
      )}

      {items.length > 0 && (
        <Card className="divide-y divide-[#C6A35D]/25 p-0">
          {items.map((m, index) => (
            <div key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 md:px-6">
              <span className="font-display w-7 shrink-0 text-[14px] font-bold text-[#B39A63]">{fmt(index + 1)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[#332D24]">{m.title}</p>
                  {m.collection && <Badge tone="gold">{m.collection}</Badge>}
                  {!m.isPublished && <Badge tone="muted">مخفي</Badge>}
                </div>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[12px] text-[#8A7F6C]">
                  {m.source === 'link' ? (
                    <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[#0B4F3A]">
                      <Link2 className="h-3.5 w-3.5" /> رابط خارجي
                    </a>
                  ) : (
                    <span>{formatBytes(m.sizeBytes) || 'ملف مرفوع'}</span>
                  )}
                  {m.durationSeconds ? <span>{formatDuration(m.durationSeconds)}</span> : null}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <IconButton
                  label="تحريك للأعلى"
                  disabled={index === 0 || !canReorder}
                  onClick={() => run(() => reorder.mutateAsync({ kind, ids: moveId(items.map((i) => i.id), index, -1) }), 'حُفظ الترتيب.')}
                >
                  <ArrowUp className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="تحريك للأسفل"
                  disabled={index === items.length - 1 || !canReorder}
                  onClick={() => run(() => reorder.mutateAsync({ kind, ids: moveId(items.map((i) => i.id), index, 1) }), 'حُفظ الترتيب.')}
                >
                  <ArrowDown className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={m.isPublished ? 'إخفاء عن الطلاب' : 'نشر للطلاب'}
                  disabled={update.isPending}
                  onClick={() =>
                    run(
                      () => update.mutateAsync({ current: m, change: { isPublished: !m.isPublished } }),
                      m.isPublished ? 'أُخفي عن الطلاب.' : 'نُشر للطلاب.',
                    )
                  }
                >
                  {m.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </IconButton>
                <IconButton label="تعديل أو استبدال الملف" onClick={() => setEditing(m)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton label="حذف" danger onClick={() => setDeleting(m)}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          ))}
        </Card>
      )}

      {media.hasNextPage && (
        <div className="mt-4 text-center">
          <Btn variant="ghost" onClick={() => media.fetchNextPage()} disabled={media.isFetchingNextPage}>
            {media.isFetchingNextPage ? 'جارٍ التحميل…' : `عرض المزيد (${fmt(media.total - items.length)})`}
          </Btn>
          <p className="mt-1 text-[11.5px] text-[#8A7F6C]">اعرض كل المواد لتتمكن من تغيير ترتيبها.</p>
        </div>
      )}

      {editing && (
        <MediaForm
          kind={kind}
          teacherName={t.name}
          item={editing === 'new' ? null : editing}
          collections={media.collections}
          onClose={() => setEditing(null)}
          onCreate={async (input, onProgress) => {
            await create.mutateAsync({ input, onProgress });
            notice.success(kind === 'audio' ? 'أُضيف التسجيل.' : 'أُضيف الدرس المرئي.');
            setEditing(null);
          }}
          onUpdate={async (change, onProgress) => {
            if (editing !== 'new') await update.mutateAsync({ current: editing, change, onProgress });
            notice.success('حُفظت التعديلات.');
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title={kind === 'audio' ? 'حذف التسجيل' : 'حذف الدرس المرئي'}
        message={`سيُحذف «${deleting?.title ?? ''}» من مكتبة ${t.name}${
          deleting?.source === 'upload' ? ' مع ملفه من التخزين' : ''
        }. لا يمكن التراجع عن ذلك.`}
        confirmLabel="حذف نهائي"
        busy={remove.isPending}
        onConfirm={async () => {
          if (!deleting) return;
          await run(() => remove.mutateAsync(deleting.id), 'حُذف.');
          setDeleting(null);
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
