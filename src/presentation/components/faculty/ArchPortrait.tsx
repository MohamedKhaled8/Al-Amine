import { useState } from 'react';

export interface ArchPortraitProps {
  readonly name: string;
  readonly photoUrl: string | null;
  /** above-the-fold portraits load eagerly */
  readonly eager?: boolean;
  readonly className?: string;
}

/** A teacher's photo inside the mihrab arch; initials when there is no usable photo. */
export function ArchPortrait({ name, photoUrl, eager = false, className = '' }: ArchPortraitProps) {
  const [broken, setBroken] = useState(false);
  const initials = name
    .replace(/^(الشيخ|الدكتور|د\.|أ\.)\s+/, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.replace(/^ال(?=\S{2,})/, '')[0])
    .join(' ');

  return (
    <div className={`fac-arch ${className}`}>
      <div className="fac-arch-window">
        {photoUrl && !broken ? (
          <img
            src={photoUrl}
            alt={`صورة ${name}`}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setBroken(true)}
          />
        ) : (
          <span className="fac-arch-initials" aria-hidden="true">
            {initials || '؟'}
          </span>
        )}
      </div>
    </div>
  );
}
