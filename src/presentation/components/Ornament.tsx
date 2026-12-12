export interface OrnamentProps {
  readonly className?: string;
}

export interface OrnamentCornerProps extends OrnamentProps {
  readonly flipX?: boolean;
  readonly flipY?: boolean;
}

export function OrnamentCorner({
  className = '',
  flipX = false,
  flipY = false,
}: OrnamentCornerProps) {
  const transform = `${flipX ? 'scaleX(-1)' : ''} ${flipY ? 'scaleY(-1)' : ''}`.trim();
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ transform: transform || undefined }}
    >
      <g stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M2 70V26C2 12.7 12.7 2 26 2h44" />
        <path d="M9 70V28C9 17.5 17.5 9 28 9h42" opacity="0.55" />
        <path d="M22 52c4-14 10-22 24-27" opacity="0.7" />
      </g>
      <g fill="currentColor" opacity="0.85">
        <rect x="31" y="16" width="7" height="7" transform="rotate(45 34.5 19.5)" />
      </g>
    </svg>
  );
}

export function ArchWatermark({ className = '' }: OrnamentProps) {
  return (
    <svg viewBox="0 0 240 300" fill="none" aria-hidden="true" className={className}>
      <g stroke="currentColor" strokeWidth="1.2">
        <path d="M120 6c52 34 92 80 92 138v150H28V144C28 86 68 40 120 6Z" />
        <path d="M120 34c42 28 74 66 74 112v122H46V146c0-46 32-84 74-112Z" opacity="0.6" />
        <path d="M120 72c30 20 52 46 52 78v100H68V150c0-32 22-58 52-78Z" opacity="0.35" />
      </g>
      <g stroke="currentColor" strokeWidth="1" opacity="0.45">
        <path d="M28 210h184M28 232h184M28 254h184M28 276h184" />
        <path d="M120 6v288" opacity="0.25" />
      </g>
    </svg>
  );
}

export function Diamond({ className = '' }: OrnamentProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block w-1.5 h-1.5 rotate-45 bg-[#C6A35D] ${className}`}
    />
  );
}

export function GoldDivider({ className = '' }: OrnamentProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C6A35D]/60" />
      <Diamond />
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C6A35D]/60" />
    </div>
  );
}

export function Frieze({ className = '' }: OrnamentProps) {
  return (
    <svg
      viewBox="0 0 120 12"
      fill="none"
      aria-hidden="true"
      className={className}
      preserveAspectRatio="none"
    >
      <g stroke="currentColor" strokeWidth="0.9">
        <path d="M0 9h120" opacity="0.35" />
        {[15, 45, 75, 105].map((x) => (
          <g key={x}>
            <rect x={x - 4} y="2" width="8" height="8" />
            <rect x={x - 4} y="2" width="8" height="8" transform={`rotate(45 ${x} 6)`} />
          </g>
        ))}
      </g>
    </svg>
  );
}
