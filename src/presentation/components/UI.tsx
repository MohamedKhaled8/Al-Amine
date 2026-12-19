import type {
  ButtonHTMLAttributes,
  CSSProperties,
  ElementType,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { X, type LucideIcon } from 'lucide-react';
import { Diamond, ArchWatermark, OrnamentCorner } from './Ornament';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  readonly soft?: boolean;
  readonly children: ReactNode;
}

export function Card({ className = '', children, soft = false, ...rest }: CardProps) {
  return (
    <div className={`${soft ? 'card-soft' : 'card-ornate'} min-w-0 max-w-full ${className}`} {...rest}>
      {children}
    </div>
  );
}

export interface PageHeaderProps {
  readonly eyebrow?: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly actions?: ReactNode;
}

export function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl border border-[#C6A35D]/35 bg-gradient-to-l from-[#FFFDF7] via-[#FBF6EA] to-[#F5EFE0] px-5 py-5 md:px-8 md:py-6 rise">
      <ArchWatermark className="pointer-events-none absolute -left-10 -top-14 h-56 w-44 text-[#0B4F3A]/10" />
      <OrnamentCorner
        className="pointer-events-none absolute left-0 top-0 h-12 w-12 text-[#C6A35D]/55"
        flipX
      />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.18em] text-[#9A8452]">
              <Diamond />
              <span>{eyebrow}</span>
            </div>
          )}
          <h1 className="font-display mt-2 text-xl font-bold text-[#0B4F3A] md:text-2xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-[#6E6453]">
              {subtitle}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export interface SectionTitleProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly action?: ReactNode;
  readonly className?: string;
}

export function SectionTitle({ title, subtitle, action, className = '' }: SectionTitleProps) {
  return (
    <div className={`mb-3 flex flex-wrap items-end justify-between gap-2.5 sm:flex-nowrap sm:gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#0B4F3A] md:text-lg">
          <Diamond />
          <span>{title}</span>
        </h2>
        {subtitle && <p className="mt-1 text-xs leading-relaxed text-[#6E6453]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const BTN = {
  primary:
    'bg-[#0B4F3A] text-[#F8F5EC] border border-[#0B4F3A] hover:bg-[#073D2D] hover:border-[#073D2D] shadow-[0_10px_22px_-18px_rgba(11,79,58,0.9)]',
  gold:
    'bg-gradient-to-b from-[#D6B674] to-[#C6A35D] text-[#2A2418] border border-[#B4914C] hover:from-[#DDC083] hover:to-[#CBA963]',
  ghost:
    'bg-[#FFFDF7]/70 text-[#0B4F3A] border border-[#C6A35D]/45 hover:bg-[#FFFDF7] hover:border-[#C6A35D]/80',
  quiet:
    'bg-transparent text-[#6E6453] border border-transparent hover:bg-[#0B4F3A]/5 hover:text-[#0B4F3A]',
} as const;

export type BtnVariant = keyof typeof BTN;

export interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: BtnVariant;
  readonly size?: 'sm' | 'md';
  readonly as?: ElementType;
  readonly to?: string;
}

export function Btn({
  variant = 'primary',
  size = 'md',
  className = '',
  as: Tag = 'button',
  children,
  ...rest
}: BtnProps) {
  const sizing =
    size === 'sm' ? 'px-3 py-1.5 text-[12.5px] rounded-lg' : 'px-4 py-2.5 text-[13.5px] rounded-xl';
  return (
    <Tag
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors duration-200 ${sizing} ${BTN[variant]} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const TONE = {
  green: 'bg-[#0B4F3A]/[0.08] text-[#0B4F3A] border-[#0B4F3A]/20',
  gold: 'bg-[#C6A35D]/15 text-[#8A6C2C] border-[#C6A35D]/40',
  red: 'bg-[#A8442F]/10 text-[#A8442F] border-[#A8442F]/25',
  blue: 'bg-[#187C60]/10 text-[#14654E] border-[#187C60]/25',
  muted: 'bg-[#332D24]/5 text-[#6E6453] border-[#332D24]/10',
} as const;

export type BadgeTone = keyof typeof TONE;

export interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Badge({ tone = 'green', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export interface FieldProps {
  readonly label: string;
  readonly hint?: string;
  /** validation message; replaces the hint while present */
  readonly error?: string;
  readonly children: ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-[#6E6453]">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-[11.5px] text-[#A8442F]" role="alert">
          {error}
        </span>
      ) : (
        hint && <span className="mt-1 block text-[11px] text-[#9A8F7C]">{hint}</span>
      )}
    </label>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** spoken and shown as tooltip; the button has no visible text */
  readonly label: string;
  readonly danger?: boolean;
}

export function IconButton({ label, danger = false, children, className = '', ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid h-9 w-9 place-items-center rounded-lg border border-transparent text-[#6E6453] transition-colors hover:border-[#C6A35D]/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C6A35D] disabled:pointer-events-none disabled:opacity-35 ${
        danger ? 'hover:bg-[#A8442F]/10 hover:text-[#A8442F]' : 'hover:bg-[#0B4F3A]/[0.06] hover:text-[#0B4F3A]'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

const INPUT =
  'w-full rounded-xl border border-[#C6A35D]/40 bg-[#FFFDF7] px-3 py-2.5 text-[13.5px] text-[#332D24] placeholder:text-[#A99E8A] focus:border-[#0B4F3A]/50 focus:outline-none';

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${INPUT} ${className}`} />;
}

const TEXTAREA =
  'w-full rounded-xl border border-[#C6A35D]/40 bg-[#FFFDF7] px-3 py-2.5 text-[13.5px] leading-relaxed text-[#332D24] placeholder:text-[#A99E8A] focus:border-[#0B4F3A]/50 focus:outline-none';

export function TextArea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`${TEXTAREA} resize-y ${className}`} />;
}

export function Select({ children, className = '', ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={`${INPUT} ${className}`}>
      {children}
    </select>
  );
}

export interface ProgressProps {
  readonly value?: number;
  readonly className?: string;
  readonly tone?: 'emerald' | 'gold';
}

export function Progress({ value = 0, className = '', tone = 'emerald' }: ProgressProps) {
  const pct = Math.max(0, Math.min(100, value));
  const fill = tone === 'gold' ? 'from-[#D8B875] to-[#C6A35D]' : 'from-[#187C60] to-[#0B4F3A]';
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-[#332D24]/10 ${className}`}>
      <div className={`h-full rounded-full bg-gradient-to-l ${fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export interface AvatarProps {
  readonly name?: string;
  readonly size?: number;
  readonly tone?: 'green' | 'gold';
}

export function Avatar({ name = '', size = 44, tone = 'green' }: AvatarProps) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  const bg =
    tone === 'gold'
      ? 'from-[#E8D6A8] to-[#CDA95F] text-[#4A3A16]'
      : 'from-[#187C60] to-[#073D2D] text-[#F3EFE4]';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className={`flex h-full w-full items-center justify-center rounded-full bg-gradient-to-bl ${bg} font-display text-[13px] font-bold`}
      >
        {initials || '؟'}
      </div>
      <span className="pointer-events-none absolute inset-0 rounded-full border border-[#C6A35D]/60" />
    </div>
  );
}

export interface EmptyStateProps {
  readonly icon?: LucideIcon;
  readonly title: string;
  readonly note?: string;
  readonly action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, note, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C6A35D]/45 bg-[#FFFDF7]/60 px-6 py-10 text-center">
      {Icon && <Icon className="mb-3 h-7 w-7 text-[#C6A35D]" strokeWidth={1.4} />}
      <p className="font-display text-sm font-semibold text-[#0B4F3A]">{title}</p>
      {note && <p className="mt-1 max-w-xs text-xs text-[#6E6453]">{note}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export interface ModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly subtitle?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly wide?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: ModalProps) {
  if (!open) return null;
  const host = document.getElementById('app-shell') || document.body;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
      style={{ height: 'var(--visual-height, 100dvh)' } as CSSProperties}
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-[#06170F]/55" onClick={onClose} />
      <div
        className={`relative flex max-h-full w-full flex-col overflow-hidden rounded-t-3xl border border-[#C6A35D]/45 bg-[#FFFDF7] shadow-2xl md:rounded-2xl ${
          wide ? 'md:max-w-2xl' : 'md:max-w-lg'
        }`}
      >
        <div className="shrink-0 border-b border-[#C6A35D]/30 bg-gradient-to-l from-[#F8F3E6] to-[#FFFDF7] px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#0B4F3A]">{title}</h3>
              {subtitle && <p className="mt-1 text-[12px] text-[#6E6453]">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              aria-label="إغلاق"
              className="rounded-lg p-1.5 text-[#6E6453] transition-colors hover:bg-[#0B4F3A]/[0.08] hover:text-[#0B4F3A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-[#C6A35D]/30 bg-[#F8F3E6]/70 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    host,
  );
}

export interface StatProps {
  readonly icon?: LucideIcon;
  readonly label: string;
  readonly value: string | number;
  readonly hint?: string;
  readonly tone?: 'emerald' | 'gold' | 'clay';
  readonly delay?: number;
}

export function Stat({ icon: Icon, label, value, hint, tone = 'emerald', delay = 0 }: StatProps) {
  const ring =
    tone === 'gold'
      ? 'from-[#E8D6A8]/70 to-[#C6A35D]/25 text-[#8A6C2C]'
      : tone === 'clay'
        ? 'from-[#E7C9B4]/70 to-[#C08662]/25 text-[#9C5A36]'
        : 'from-[#B9D5C7]/70 to-[#187C60]/20 text-[#0B4F3A]';

  return (
    <Card className="rise overflow-hidden p-4 md:p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium leading-snug text-[#6E6453]">{label}</p>
          <p className="font-display num mt-1.5 text-[1.45rem] font-bold text-[#0B4F3A] sm:text-2xl md:text-[1.7rem]">
            {value}
          </p>
          {hint && <p className="mt-1 text-[11px] leading-snug text-[#8A7B5E]">{hint}</p>}
        </div>
        {Icon && (
          <span
            className={`shrink-0 rounded-xl border border-[#C6A35D]/30 bg-gradient-to-bl p-2.5 ${ring}`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.7} />
          </span>
        )}
      </div>
    </Card>
  );
}
