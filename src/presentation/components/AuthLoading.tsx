import { BrandLockup } from './Brand';

export function AuthLoading({ message = 'جارٍ التحقق من الجلسة…' }: { readonly message?: string }) {
  return (
    <div
      dir="rtl"
      className="surface-ivory flex min-h-dvh items-center justify-center px-6 text-[#332D24]"
      role="status"
      aria-live="polite"
    >
      <div className="card-ornate flex w-full max-w-sm flex-col items-center gap-4 px-8 py-10 text-center rise">
        <div className="relative z-10 flex flex-col items-center gap-4">
          <BrandLockup size={46} tone="dark" />
          <span
            className="h-7 w-7 animate-spin rounded-full border-2 border-[#C6A35D]/35 border-t-[#0B4F3A]"
            aria-hidden="true"
          />
          <p className="text-[12.5px] font-medium text-[#6E6453]">{message}</p>
        </div>
      </div>
    </div>
  );
}
