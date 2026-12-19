import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BrandLockup } from './Brand';
import { Diamond, GoldDivider } from './Ornament';

export interface AuthLayoutProps {
  readonly title: string;
  readonly subtitle: string;
  readonly eyebrow: string;
  readonly children: ReactNode;
}

export function AuthLayout({ title, subtitle, eyebrow, children }: AuthLayoutProps) {
  const formRef = useRef<HTMLDivElement>(null);

  // a short glow pulse on every keystroke (restarts the CSS animation)
  useEffect(() => {
    const root = formRef.current;
    if (!root) return;
    const onInput = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement)) return;
      el.classList.remove('auth-typed');
      void el.offsetWidth;
      el.classList.add('auth-typed');
    };
    root.addEventListener('input', onInput);
    return () => root.removeEventListener('input', onInput);
  }, []);

  return (
    <div dir="rtl" className="auth-scope surface-ivory flex min-h-dvh flex-col lg:flex-row text-[#332D24]">
      {/* Right (RTL start): Educational Brand Panel */}
      <aside className="relative hidden w-full flex-col lg:sticky lg:top-0 lg:h-dvh justify-between overflow-hidden border-e border-[#C6A35D]/25 bg-[#073D2D] p-10 lg:flex lg:w-[44%] xl:w-[42%]">
        {/* edge-to-edge photo over the upper part of the panel, melting into the green below;
            positioned on the stand so the mushaf stays whole and is never zoomed in */}
        <img
          src="/images/login-academy.jpg"
          alt="أكاديمية الأمين للقرآن والعلوم الشرعية"
          className="auth-hero-img absolute inset-x-0 top-0 h-[60%] w-full object-cover"
          style={{ objectPosition: '80% 58%' }}
        />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#04241B]/85 to-transparent" />
        <div className="pointer-events-none absolute inset-5 rounded-[22px] border border-[#C6A35D]/35" />

        <div className="relative z-10">
          <BrandLockup size={54} tone="light" />
          <GoldDivider className="mt-6 opacity-70" />
        </div>

        <div className="relative z-10 mt-auto max-w-md pb-6 pt-8">
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.2em] text-[#C6A35D]">
            <Diamond />
            <span>أكاديمية الأمين للقرآن والعلوم الشرعية</span>
          </div>
          <h2 className="font-display mt-3 text-3xl font-bold leading-snug text-[#F8F5EC]">
            حفظُ كتابِ الله، وتدبّرُ معانيه، وتأصيلُ العلمِ الشرعي
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#E8D6A8]/85">
            منظومةٌ متكاملة لمتابعة حلقات تحفيظ القرآن الكريم، مجالس التفسير،
            ودروس الفقه والشريعة — برعايةٍ دقيقة للحضور والتقييم الدوري.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-[#C6A35D]/25 pt-5 text-xs text-[#C6A35D]/85">
          <span>مجمع الأمين — القرآن والتفسير والشريعة</span>
          <span>1447 هـ</span>
        </div>
      </aside>

      {/* Left (RTL end): Form Surface */}
      <main className="relative flex flex-1 flex-col justify-center px-4 py-8 sm:px-8 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <BrandLockup size={40} tone="dark" />
          </div>

          <div ref={formRef} className="card-ornate auth-card relative overflow-hidden p-6 sm:p-8 rise">
            <div className="relative z-10">
              <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.18em] text-[#9A8452]">
                <Diamond />
                <span>{eyebrow}</span>
              </div>
              <h1 className="font-display mt-2 text-2xl font-bold text-[#0B4F3A]">{title}</h1>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#6E6453]">{subtitle}</p>

              <GoldDivider className="my-5 opacity-90" />

              {children}
            </div>
          </div>

          <div className="mt-5 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E6453] transition-colors hover:text-[#0B4F3A]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>العودة إلى لوحة التحكم</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
