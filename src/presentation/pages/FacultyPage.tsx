import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AudioLines, Clapperboard, Landmark } from 'lucide-react';

import { useTeachers } from '@application/hooks/useContent';
import { AUDIO_COUNT, VIDEO_COUNT, countLabel } from '@application/utils/media';
import { ArchPortrait } from '@presentation/components/faculty/ArchPortrait';
import { GoldDivider } from '@presentation/components/Ornament';
import { Btn, EmptyState } from '@presentation/components/UI';
import '../styles/faculty.css';

/** Student-facing: the teaching staff as arch portraits; each opens that teacher's library. */
export default function FacultyPage() {
  const { data: teachers, isPending, isError, refetch } = useTeachers();

  return (
    <div>
      <header className="mx-auto max-w-2xl pb-8 pt-2 text-center">
        <h1 className="font-display text-[1.9rem] font-bold leading-snug text-[#0B4F3A] md:text-[2.3rem]">
          هيئة التدريس
        </h1>
        <p className="mt-3 text-[14.5px] leading-loose text-[#6E6453]">
          المشايخ والمعلمون الذين يقدّمون دروس المجمع. اختر معلمًا لتستمع إلى تسجيلاته وتشاهد دروسه المرئية.
        </p>
        <GoldDivider className="mx-auto mt-6 max-w-[220px]" />
      </header>

      {isPending && (
        <div className="fac-grid" aria-busy="true" aria-label="جارٍ تحميل المعلمين">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}>
              <div className="fac-skel" style={{ aspectRatio: '4 / 5', borderRadius: '50% 50% 14px 14px / 38% 38% 14px 14px' }} />
              <div className="fac-skel mx-auto mt-4 h-4 w-2/3" />
              <div className="fac-skel mx-auto mt-2 h-3 w-1/2" />
            </div>
          ))}
        </div>
      )}

      {isError && (
        <EmptyState
          icon={Landmark}
          title="تعذّر تحميل هيئة التدريس"
          note="تحقق من الاتصال بالإنترنت ثم أعد المحاولة."
          action={
            <Btn variant="ghost" size="sm" onClick={() => refetch()}>
              إعادة المحاولة
            </Btn>
          }
        />
      )}

      {teachers && teachers.length === 0 && (
        <EmptyState icon={Landmark} title="لم يُضف أي معلم بعد" note="ستظهر هنا هيئة التدريس فور إضافتها." />
      )}

      {teachers && teachers.length > 0 && (
        <ul className="fac-grid">
          {teachers.map((t, i) => (
            <li key={t.id}>
              <Link to={`/faculty/${t.id}`} className="fac-card" style={{ '--i': Math.min(i, 12) } as CSSProperties}>
                <ArchPortrait name={t.name} photoUrl={t.photoUrl} eager={i < 4} />
                <h2 className="fac-card-name">{t.name}</h2>
                {t.title && <p className="fac-card-title">{t.title}</p>}
                {(t.audioCount > 0 || t.videoCount > 0) && (
                  <p className="fac-card-meta">
                    {t.audioCount > 0 && (
                      <span>
                        <AudioLines className="h-3.5 w-3.5" aria-hidden="true" />
                        {countLabel(t.audioCount, AUDIO_COUNT)}
                      </span>
                    )}
                    {t.videoCount > 0 && (
                      <span>
                        <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
                        {countLabel(t.videoCount, VIDEO_COUNT)}
                      </span>
                    )}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
