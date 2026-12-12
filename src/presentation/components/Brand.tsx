import { useId } from 'react';

export interface LogoMarkProps {
  readonly size?: number;
  readonly tone?: 'gold' | 'emerald';
  readonly className?: string;
}

/**
 * Al-Amin Educational Center Emblem:
 * An 8-pointed Islamic geometric star (Rub el Hizb) housing a pointed mihrab
 * arch and an illuminated open manuscript on a rahle, representing grounded
 * Islamic scholarship and accessible learning.
 */
export function LogoMark({ size = 46, tone = 'gold', className = '' }: LogoMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `am-logo-bg-${uid}`;
  const goldId = `am-logo-gold-${uid}`;

  const isGold = tone === 'gold';
  const strokeMain = isGold ? `url(#${goldId})` : '#C6A35D';
  const bookFill = isGold ? '#073928' : '#FBF8F1';
  const bookAccent = isGold ? '#E8D6A8' : '#C6A35D';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="12" y1="8" x2="68" y2="72" gradientUnits="userSpaceOnUse">
          {isGold ? (
            <>
              <stop offset="0%" stopColor="#E6CC8C" />
              <stop offset="55%" stopColor="#C6A35D" />
              <stop offset="100%" stopColor="#9B752D" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#126347" />
              <stop offset="55%" stopColor="#0B4F3A" />
              <stop offset="100%" stopColor="#063325" />
            </>
          )}
        </linearGradient>
        <linearGradient id={goldId} x1="16" y1="12" x2="64" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3E5BE" />
          <stop offset="100%" stopColor="#C6A35D" />
        </linearGradient>
      </defs>

      {/* 8-pointed Rub el Hizb star emblem */}
      <rect
        x="16"
        y="16"
        width="48"
        height="48"
        rx="6"
        fill={`url(#${bgId})`}
        stroke={strokeMain}
        strokeWidth="1.4"
      />
      <rect
        x="16"
        y="16"
        width="48"
        height="48"
        rx="6"
        transform="rotate(45 40 40)"
        fill={`url(#${bgId})`}
        stroke={strokeMain}
        strokeWidth="1.4"
      />

      {/* Inner circular medallion ring */}
      <circle
        cx="40"
        cy="40"
        r="22.5"
        fill={isGold ? '#073928' : '#083D2D'}
        stroke={strokeMain}
        strokeWidth="1.2"
        strokeOpacity="0.9"
      />

      {/* Pointed mihrab arch */}
      <path
        d="M26 52V37.5C26 30 32.5 23.5 40 20C47.5 23.5 54 30 54 37.5V52"
        stroke={bookAccent}
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />

      {/* Top diamond star above the arch */}
      <path
        d="M40 13.5L42.2 16L40 18.5L37.8 16L40 13.5Z"
        fill={bookAccent}
      />

      {/* Open manuscript / book */}
      <path
        d="M27.5 47.5V35.5C27.5 34.4 28.4 33.5 29.5 33.5H35.5C37.8 33.5 39.4 34.6 40 36.2C40.6 34.6 42.2 33.5 44.5 33.5H50.5C51.6 33.5 52.5 34.4 52.5 35.5V47.5C49.5 46.1 44.5 46.1 40 48.2C35.5 46.1 30.5 46.1 27.5 47.5Z"
        fill={bookFill}
        stroke={bookAccent}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      {/* Book spine */}
      <path d="M40 36.2V48.2" stroke={bookAccent} strokeWidth="1.25" strokeLinecap="round" />

      {/* Subtle rahle stand cross */}
      <path
        d="M32 53.5L40 49.5L48 53.5"
        stroke={bookAccent}
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface WordmarkProps {
  readonly tone?: 'light' | 'dark';
  readonly align?: 'start' | 'center';
  readonly showTag?: boolean;
}

export function Wordmark({ tone = 'light', align = 'start', showTag = true }: WordmarkProps) {
  const title = tone === 'light' ? 'text-[#F6EEDC]' : 'text-[#0B4F3A]';
  const tag = tone === 'light' ? 'text-[#C6A35D]' : 'text-[#8A7B5E]';

  return (
    <div className={align === 'center' ? 'text-center' : 'text-start'}>
      <div className={`font-display ${title} text-[1.35rem] leading-tight font-bold`}>
        مجمع الأمين التعليمي
      </div>
      {showTag && (
        <div className={`${tag} text-[10px] mt-1 tracking-[0.22em]`}>
          مركز تعليمي خيري متكامل
        </div>
      )}
    </div>
  );
}

export interface BrandLockupProps {
  readonly size?: number;
  readonly tone?: 'light' | 'dark';
  readonly showTag?: boolean;
}

export function BrandLockup({ size = 44, tone = 'light', showTag = true }: BrandLockupProps) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark size={size} tone={tone === 'light' ? 'gold' : 'emerald'} />
      <Wordmark tone={tone} showTag={showTag} />
    </div>
  );
}
