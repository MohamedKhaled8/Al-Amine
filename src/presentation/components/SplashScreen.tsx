import { useEffect, useState } from 'react';
import { LogoMark } from './Brand';
import '../styles/splash.css';

export function SplashScreen() {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setProgress(100);
      const t1 = window.setTimeout(() => setExiting(true), 250);
      const t2 = window.setTimeout(() => setDone(true), 550);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const durationMs = 1350;
    const curtainMs = 850;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / durationMs);
      // easeOutCubic for natural counter feel
      const eased = 1 - Math.pow(1 - ratio, 3);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const exitTimer = window.setTimeout(() => setExiting(true), durationMs + 150);
    const doneTimer = window.setTimeout(() => setDone(true), durationMs + 150 + curtainMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExiting(true);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (done) return null;

  return (
    <div
      className={`am-splash ${exiting ? 'is-exiting' : ''}`}
      role="status"
      aria-label="جارٍ تحميل مجمع الأمين التعليمي"
      onClick={() => setExiting(true)}
    >
      <div className="am-splash-curtain am-splash-curtain-right" aria-hidden="true" />
      <div className="am-splash-curtain am-splash-curtain-left" aria-hidden="true" />
      <div className="am-splash-glow" aria-hidden="true" />

      <div className="am-splash-stage">
        <div className="am-splash-mark-mask">
          <div className="am-splash-mark">
            <LogoMark size={84} tone="emerald" />
          </div>
        </div>

        <div className="am-splash-title-mask">
          <h2 className="am-splash-title">مجمع الأمين التعليمي</h2>
        </div>

        <p className="am-splash-motto">ما لا يسع المسلم جَهْلَهُ</p>

        <div className="am-splash-seam" aria-hidden="true" />
        <div className="am-splash-counter" aria-hidden="true">
          {String(progress).padStart(2, '0')}%
        </div>
      </div>
    </div>
  );
}
