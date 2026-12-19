import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

import type { FacultyMedia } from '@domain/entities/Faculty';
import { fmt } from '@application/utils/formatters';
import { formatDuration } from '@application/utils/media';

export interface AudioLibraryProps {
  readonly items: readonly FacultyMedia[];
  readonly teacherName: string;
}

/**
 * A teacher's recordings in their set order, sharing one audio element and a
 * player pinned to the bottom of the screen.
 */
export function AudioLibrary({ items, teacherName }: AudioLibraryProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  const current = items.find((m) => m.id === currentId) ?? null;

  // a track that disappears from the list (filter change) stops playing
  useEffect(() => {
    if (currentId && !current) {
      audioRef.current?.pause();
      setCurrentId(null);
    }
  }, [current, currentId]);

  function choose(item: FacultyMedia) {
    const el = audioRef.current;
    if (!el) return;
    if (item.id === currentId) {
      if (el.paused) void el.play().catch(() => setFailed(true));
      else el.pause();
      return;
    }
    setFailed(false);
    setTime(0);
    setDuration(item.durationSeconds ?? 0);
    setCurrentId(item.id);
    el.src = item.mediaUrl;
    void el.play().catch(() => setFailed(true));
  }

  function next() {
    const index = items.findIndex((m) => m.id === currentId);
    const following = items[index + 1];
    if (following) choose(following);
    else setPlaying(false);
  }

  return (
    <div>
      <ol className="fac-tracks">
        {items.map((item, index) => {
          const isCurrent = item.id === currentId;
          const label = isCurrent && playing ? `إيقاف ${item.title}` : `تشغيل ${item.title}`;
          return (
            <li key={item.id} className={`fac-track ${isCurrent ? 'is-current' : ''}`}>
              <button type="button" className="fac-track-play" onClick={() => choose(item)} aria-label={label}>
                {isCurrent && playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <div className="min-w-0">
                <p className="fac-track-title">
                  <span className="ml-2 text-[#B39A63]">{fmt(index + 1)}.</span>
                  {item.title}
                </p>
                {(item.collection || item.description) && (
                  <p className="fac-track-sub line-clamp-2">
                    {[item.collection, item.description].filter(Boolean).join(' — ')}
                  </p>
                )}
              </div>
              <span className="fac-track-time">{formatDuration(item.durationSeconds)}</span>
            </li>
          );
        })}
      </ol>

      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onEnded={next}
        onError={() => currentId && setFailed(true)}
      />

      {current && (
        <div className="fac-player" role="region" aria-label="مشغّل التسجيلات">
          <button
            type="button"
            onClick={() => choose(current)}
            aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
          >
            {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>
          <div className="min-w-0">
            <p className="fac-player-title">{current.title}</p>
            {failed ? (
              <p className="mt-1 text-[12px] text-[#F3C9BE]" role="alert">
                تعذّر تشغيل هذا التسجيل. تحقق من الاتصال ثم أعد المحاولة.
              </p>
            ) : (
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={1}
                value={Math.min(time, duration || 0)}
                onChange={(e) => {
                  if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
                }}
                aria-label={`موضع التشغيل في ${current.title} — ${teacherName}`}
              />
            )}
          </div>
          <span className="fac-player-time">
            {formatDuration(time)} / {formatDuration(duration) || '—'}
          </span>
        </div>
      )}
    </div>
  );
}
