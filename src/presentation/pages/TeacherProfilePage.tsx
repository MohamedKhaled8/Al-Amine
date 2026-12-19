import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, AudioLines, Clapperboard, Lock, UserX } from 'lucide-react';

import type { MediaKind } from '@domain/entities/Faculty';
import { useTeacher, useTeacherMedia } from '@application/hooks/useContent';
import { useAuthStore } from '@application/state/useAuthStore';
import { fmt } from '@application/utils/formatters';
import { ArchPortrait } from '@presentation/components/faculty/ArchPortrait';
import { AudioLibrary } from '@presentation/components/faculty/AudioLibrary';
import { VideoLibrary } from '@presentation/components/faculty/VideoLibrary';
import { ArchWatermark } from '@presentation/components/Ornament';
import { Btn, EmptyState } from '@presentation/components/UI';
import '../styles/faculty.css';

const KIND_LABEL: Record<MediaKind, string> = { audio: 'التسجيلات الصوتية', video: 'الدروس المرئية' };

/** One teacher's page: who they are, then only their own audio and video. */
export default function TeacherProfilePage() {
  const { teacherId } = useParams();
  const signedIn = !!useAuthStore((s) => s.profile);
  const teacher = useTeacher(teacherId);

  if (teacher.isPending) {
    return (
      <div aria-busy="true" aria-label="جارٍ تحميل صفحة المعلم">
        <div className="fac-skel h-[260px] rounded-[24px]" />
        <div className="fac-skel mt-8 h-10 w-72 rounded-full" />
        <div className="fac-skel mt-6 h-14" />
        <div className="fac-skel mt-2 h-14" />
      </div>
    );
  }

  if (teacher.isError || !teacher.data) {
    const missing = (teacher.error as { status?: number } | null)?.status === 404;
    return (
      <EmptyState
        icon={UserX}
        title={missing ? 'هذا المعلم غير موجود' : 'تعذّر تحميل صفحة المعلم'}
        note={missing ? 'ربما حُذف أو أُخفي. اختر معلمًا آخر من هيئة التدريس.' : 'تحقق من الاتصال ثم أعد المحاولة.'}
        action={
          missing ? (
            <Btn as={Link} to="/faculty" variant="ghost" size="sm">
              كل المعلمين
            </Btn>
          ) : (
            <Btn variant="ghost" size="sm" onClick={() => teacher.refetch()}>
              إعادة المحاولة
            </Btn>
          )
        }
      />
    );
  }

  const t = teacher.data;
  return (
    <div>
      <Link
        to="/faculty"
        className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E6453] hover:text-[#0B4F3A]"
      >
        <ArrowRight className="h-4 w-4" /> كل المعلمين
      </Link>

      <section className="fac-hero">
        <ArchWatermark className="pointer-events-none absolute -left-12 -top-10 h-72 w-56 text-[#E8D6A8]/10" />
        <div className="fac-hero-grid">
          <ArchPortrait name={t.name} photoUrl={t.photoUrl} eager className="mx-auto w-[170px] md:mx-0 md:w-auto" />
          <div className="text-center md:text-start">
            <h1 className="fac-hero-name">{t.name}</h1>
            {t.title && <p className="fac-hero-title">{t.title}</p>}
            {t.bio && <p className="fac-hero-bio">{t.bio}</p>}
          </div>
        </div>
      </section>

      {signedIn ? (
        <TeacherLibrary teacherId={t.id} teacherName={t.name} audioCount={t.audioCount} videoCount={t.videoCount} />
      ) : (
        <div className="mt-8">
          <EmptyState
            icon={Lock}
            title="سجّل الدخول للاستماع والمشاهدة"
            note="مكتبة المعلم الصوتية والمرئية متاحة لطلاب المجمع."
            action={
              <Btn as={Link} to="/login" size="sm">
                تسجيل الدخول
              </Btn>
            }
          />
        </div>
      )}
    </div>
  );
}

interface TeacherLibraryProps {
  readonly teacherId: string;
  readonly teacherName: string;
  readonly audioCount: number;
  readonly videoCount: number;
}

function TeacherLibrary({ teacherId, teacherName, audioCount, videoCount }: TeacherLibraryProps) {
  // open on whichever library has content
  const [kind, setKind] = useState<MediaKind>(audioCount === 0 && videoCount > 0 ? 'video' : 'audio');
  const [collection, setCollection] = useState<string | null>(null);
  const media = useTeacherMedia(teacherId, kind, { collection });

  const switchKind = (next: MediaKind) => {
    setKind(next);
    setCollection(null);
  };

  return (
    <section className="mt-8" aria-labelledby="library-title">
      <h2 id="library-title" className="sr-only">
        مكتبة {teacherName}
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="fac-tabs" role="tablist" aria-label="نوع المحتوى">
          {(['audio', 'video'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={kind === k}
              className="fac-tab"
              onClick={() => switchKind(k)}
            >
              {k === 'audio' ? <AudioLines className="h-4 w-4" /> : <Clapperboard className="h-4 w-4" />}
              {KIND_LABEL[k]}
              <small>{fmt(k === 'audio' ? audioCount : videoCount)}</small>
            </button>
          ))}
        </div>
        {media.collections.length > 0 && (
          <div className="fac-chips" role="group" aria-label="تصفية حسب المجموعة">
            <button type="button" className="fac-chip" aria-pressed={collection === null} onClick={() => setCollection(null)}>
              الكل
            </button>
            {media.collections.map((c) => (
              <button key={c} type="button" className="fac-chip" aria-pressed={collection === c} onClick={() => setCollection(c)}>
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6" role="tabpanel" aria-label={KIND_LABEL[kind]}>
        {media.isPending && (
          <div aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="fac-skel mb-2 h-14" />
            ))}
          </div>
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

        {media.isSuccess && media.items.length === 0 && (
          <EmptyState
            icon={kind === 'audio' ? AudioLines : Clapperboard}
            title={kind === 'audio' ? 'لا توجد تسجيلات صوتية بعد' : 'لا توجد دروس مرئية بعد'}
            note="ستظهر هنا فور نشرها."
          />
        )}

        {media.items.length > 0 &&
          (kind === 'audio' ? (
            <AudioLibrary items={media.items} teacherName={teacherName} />
          ) : (
            <VideoLibrary items={media.items} />
          ))}

        {media.hasNextPage && (
          <div className="mt-6 text-center">
            <Btn variant="ghost" onClick={() => media.fetchNextPage()} disabled={media.isFetchingNextPage}>
              {media.isFetchingNextPage ? 'جارٍ التحميل…' : `عرض المزيد (${fmt(media.total - media.items.length)})`}
            </Btn>
          </div>
        )}
      </div>
    </section>
  );
}
