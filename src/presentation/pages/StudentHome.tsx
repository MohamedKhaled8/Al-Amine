import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Check,
  Globe,
  LayoutDashboard,
} from 'lucide-react/icons';
import { BrandLockup } from '@presentation/components/Brand';
import { useAuthStore } from '@application/state/useAuthStore';
import { authService } from '@infrastructure/auth/provider';
import '../styles/zad-home.css';
import '../styles/home-redesign.css';

const CaretIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="am-nav-caret" aria-hidden="true">
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const LoginIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <polyline points="10 17 15 12 10 7" />
    <line x1="15" y1="12" x2="3" y2="12" />
  </svg>
);

const MenuIcon = ({ open }: { open: boolean }) =>
  open ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );

const SUBJECTS = [
  {
    cls: 'cat-aqeedah',
    title: 'العقيدة',
    desc: 'ستتعرف على مبادئ علم العقيدة وفق منهج أهل السنة والجماعة بطريقة ميسرة وسهلة خالية من الحشو والمخالفات.',
  },
  {
    cls: 'cat-seerah',
    title: 'السيرة',
    desc: 'ستتعرف بشكل مختصر على السيرة النبوية كاملة من الولادة إلى الوفاة، ثم تنتقل إلى دوحة الشمائل والمعاملات فتعرف كيف تعامل صلى الله عليه وسلم مع أنواع مخصوصة من الناس.',
  },
  {
    cls: 'cat-fiqh',
    title: 'الفقه',
    desc: 'ستتعرف على أبواب العبادات كلها، بدءًا بالطهارة، وانتهاء بالحج، ثم المعاملات المالية، والنوازل الطبية، وأهم مسائل فقه الأسرة، والأَيْمان والنذور، وغيرها بطريقة إبداعية وبسيطة',
  },
  {
    cls: 'cat-tafsir',
    title: 'التفسير',
    desc: 'بعد مدخل لعلم التفسير، ستعرف تفسير سورة الفاتحة، وآية الكرسي، وخواتيم سورة البقرة، وجزء عم كاملا، استناداً إلى أهم كتب تفسير المتقدمين والمعاصرين.',
  },
  {
    cls: 'cat-hadith',
    title: 'الحديث',
    desc: 'بعد مدخل مختصر لعلم الحديث ستبحر مع مجموعة من الأحاديث النبوية التي تمثل أصول الشريعة والأخلاق والآداب، وتعرف شروحها، وأهم فوائدها ولطائفها.',
  },
  {
    cls: 'cat-tarbiyah',
    title: 'التربية',
    desc: 'منهج متكامل تتعرف من خلاله على الحقوق والواجبات، ثم تنتقل في رحلة إيمانية مع أعمال القلوب وأمراضه وسبل السلامة، بالإضافة إلى جملة من الآداب الشرعية.',
  },
  {
    cls: 'cat-arabic',
    title: 'اللغة العربية',
    desc: 'بعد مدخل مختصر عن اللغة العربية، ستتعرف على أبواب النحو كاملة بشكل إبداعي، مع الأمثلة وتلوين الحروف والكلمات.',
  },
];

const HADITHS = [
  {
    text: 'مَن سلَكَ طريقًا يلتَمِسُ فيهِ علمًا ؛ سَهَّلَ اللَّهُ لَهُ بهِ طريقًا إلى الجنَّةِ',
    source: 'صحيح مسلم',
  },
  {
    text: 'مَن يُرِدِ اللَّهُ بهِ خَيرًا يُفَقِّهْهُ في الدِّينِ',
    source: 'متفق عليه (البخاري ومسلم)',
  },
  {
    text: 'خيرُكُم مَن تعلَّمَ القرآنَ وعلَّمَهُ',
    source: 'صحيح البخاري',
  },
  {
    text: 'إنَّ اللَّهَ وملائكتَهُ وأَهْلَ السَّمواتِ والأرضِ حتَّى النَّملةَ في جُحْرِها وحتَّى الحوتَ ليصلُّونَ على مُعلِّمِ النَّاسِ الخيرَ',
    source: 'سنن الترمذي',
  },
  {
    text: 'إذا ماتَ الإنسانُ انقطعَ عنهُ عملُهُ إلَّا من ثلاثةٍ: إلَّا من صدقةٍ جاريةٍ، أو علمٍ يُنتفَعُ بِهِ، أو ولدٍ صالحٍ يدعو لَهُ',
    source: 'صحيح مسلم',
  },
];

const FAQS = [
  {
    q: 'هل برنامج مجمع الأمين التعليمي مجاني بالكامل؟',
    a: 'نعم، البرنامج الأساسي في مجمع الأمين التعليمي مجاني بالكامل، دون أي رسوم أو تكاليف، ويشمل المحاضرات والمقررات والاختبارات.',
  },
  {
    q: 'ما هي مدة البرنامج؟',
    a: 'تم تصميم البرنامج لاستكماله على مدى عامين. يتألف كل عام من مستويين، حيث يستمر كل مستوى لمدة 12 أسبوعًا.',
  },
  {
    q: 'هل يمكنني التسجيل في البرنامج إذا لم أتحدث اللغة العربية؟',
    a: 'نعم، يوفر مجمع الأمين التعليمي مسارات ومواد مساعدة تناسب مختلف المستويات. يمكنك اختيار المسار المناسب لك خلال عملية التسجيل.',
  },
  {
    q: 'هل يمكنني التسجيل في البرنامج في أي وقت أم يجب أن أنتظر بداية دورة تسجيل جديدة؟',
    a: 'يمكن التسجيل في البرنامج خلال فترات التسجيل المعلنة في البوابة، كما يتم فتح باب التسجيل لفترة محددة قبل بداية كل مستوى دراسي.',
  },
  {
    q: 'متى تبدأ الدورة الجديدة من البرنامج؟',
    a: 'تبدأ دورة جديدة من البرنامج كل 6 أشهر تقريباً، ويمكنك التسجيل الآن لحجز مقعدك في الدورة القادمة.',
  },
  {
    q: 'هل هناك شهادة تُمنح للمشارك عند إكمال البرنامج بنجاح؟',
    a: 'نعم، عند اجتياز جميع المستويات الدراسية الأربعة بنجاح، ستتلقى شهادة إتمام وتخرج معتمدة من مجمع الأمين التعليمي.',
  },
];

export default function StudentHome() {
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [hadithIndex, setHadithIndex] = useState(0);
  const [hadithPaused, setHadithPaused] = useState(false);
  const coursesRef = useRef<HTMLDivElement>(null);
  const profile = useAuthStore((s) => s.profile);
  const resetSession = useAuthStore((s) => s.reset);

  const [userMenu, setUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const handleSignOut = async () => {
    setUserMenu(false);
    await authService.signOut();
    resetSession();
  };

  useEffect(() => {
    if (!userMenu) return;
    const onDown = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setUserMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setUserMenu(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [userMenu]);

  useEffect(() => {
    if (hadithPaused) return;
    const timer = window.setInterval(() => {
      setHadithIndex((prev) => (prev + 1) % HADITHS.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [hadithPaused]);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onNativeScroll = () => setScrolled(window.scrollY > 16);

    if (prefersReduced) {
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      return () => window.removeEventListener('scroll', onNativeScroll);
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
    });

    if (!window.location.hash) {
      lenis.scrollTo(0, { immediate: true });
    }

    lenis.on('scroll', ({ scroll }) => {
      setScrolled(scroll > 16);
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    const onAnchorClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      const href = target?.getAttribute('href');
      if (!href || href === '#') return;
      const dest = document.querySelector<HTMLElement>(href);
      if (!dest) return;
      e.preventDefault();
      lenis.scrollTo(dest, { offset: -86, duration: 1.15 });
    };
    document.addEventListener('click', onAnchorClick);

    return () => {
      document.removeEventListener('click', onAnchorClick);
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  /* scroll-reveal: every [data-reveal] block fades up once it enters the viewport.
     A rAF-throttled sweep is used instead of IntersectionObserver so that elements
     jumped past (anchor links, restored scroll position, fast scrolling) can never
     stay invisible. */
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.zad-page [data-reveal]'));
    if (nodes.length === 0) return;

    let frame = 0;
    const sweep = () => {
      frame = 0;
      const limit = window.innerHeight * 0.92;
      nodes.forEach((node) => {
        if (node.classList.contains('is-revealed')) return;
        if (node.getBoundingClientRect().top < limit) node.classList.add('is-revealed');
      });
    };
    const request = () => {
      if (!frame) frame = window.requestAnimationFrame(sweep);
    };

    sweep();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const [courseIndex, setCourseIndex] = useState(0);
  const [coursesPaused, setCoursesPaused] = useState(false);

  const activeHadith = HADITHS[hadithIndex] ?? HADITHS[0]!;

  const scrollToCourseIndex = (nextIdx: number) => {
    const el = coursesRef.current;
    if (!el) return;
    const cards = Array.from(el.querySelectorAll<HTMLElement>('.swiper-slide'));
    if (cards.length === 0) return;
    const clamped = ((nextIdx % cards.length) + cards.length) % cards.length;
    setCourseIndex(clamped);

    const card = cards[clamped];
    if (!card) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetOffset = Math.min(maxScroll, clamped * (card.offsetWidth + 20));
    const isRtl = getComputedStyle(el).direction === 'rtl';
    el.scrollTo({
      left: isRtl ? -targetOffset : targetOffset,
      behavior: 'smooth',
    });
  };

  const scrollCourses = (dir: number) => {
    // In RTL: dir = 1 means السابق (towards start/right, lower index); dir = -1 means التالي (towards left, higher index)
    scrollToCourseIndex(courseIndex - dir);
  };

  useEffect(() => {
    if (coursesPaused) return;
    const timer = window.setInterval(() => {
      setCourseIndex((prev) => {
        const next = (prev + 1) % SUBJECTS.length;
        const el = coursesRef.current;
        const card = el?.querySelectorAll<HTMLElement>('.swiper-slide')[next];
        if (el && card) {
          const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
          const targetOffset = Math.min(maxScroll, next * (card.offsetWidth + 20));
          const isRtl = getComputedStyle(el).direction === 'rtl';
          el.scrollTo({ left: isRtl ? -targetOffset : targetOffset, behavior: 'smooth' });
        }
        return next;
      });
    }, 3400);
    return () => window.clearInterval(timer);
  }, [coursesPaused]);

  return (
    <div className="zad-page" dir="rtl" lang="ar">
      <header className={`am-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="am-nav-shell">
          <div className="container">
            <div className="am-nav-row">
              <Link to="/student-home" className="am-brand-link">
                <BrandLockup size={42} tone="dark" />
              </Link>

              <nav className={`am-nav ${navOpen ? 'is-open' : ''}`} aria-label="التنقل الرئيسي">
                <ul className="am-nav-list">
                  <li className="am-nav-item">
                    <Link
                      to="/student-home"
                      className="am-nav-link is-active"
                      onClick={() => setNavOpen(false)}
                    >
                      الرئيسية
                    </Link>
                  </li>
                  <li className="am-nav-item has-dropdown">
                    <a href="#about" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      <span>عن البرنامج</span>
                      <CaretIcon />
                    </a>
                    <ul className="am-dropdown">
                      <li>
                        <a href="#about" className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                          عن البرنامج
                        </a>
                      </li>
                      <li>
                        <a href="#about" className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                          تعريف بالمشروع
                        </a>
                      </li>
                    </ul>
                  </li>
                  <li className="am-nav-item has-dropdown">
                    <a href="#program" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      <span>الخطة الدراسية</span>
                      <CaretIcon />
                    </a>
                    <ul className="am-dropdown">
                      <li>
                        <a href="#program" className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                          المنهج الدراسي
                        </a>
                      </li>
                      <li>
                        <a href="#journey" className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                          الجدول الزمني
                        </a>
                      </li>
                    </ul>
                  </li>
                  <li className="am-nav-item">
                    <a href="#program" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      هيئة التدريس
                    </a>
                  </li>
                  <li className="am-nav-item">
                    <Link to="/library" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      سلسلة الأمين العلمية
                    </Link>
                  </li>
                  <li className="am-nav-item">
                    <Link to="/register" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      القبول والتسجيل
                    </Link>
                  </li>
                  <li className="am-nav-item am-nav-mobile-only">
                    <Link to="/" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      لوحة الإدارة
                    </Link>
                  </li>
                </ul>
              </nav>

              <div className="am-nav-actions">
                <Link to="/" className="am-admin-link">
                  <LayoutDashboard size={15} strokeWidth={1.8} aria-hidden="true" />
                  <span>لوحة الإدارة</span>
                </Link>
                {profile ? (
                  <div className="am-user" ref={userMenuRef}>
                    <button
                      type="button"
                      className="am-user-btn"
                      aria-haspopup="menu"
                      aria-expanded={userMenu}
                      onClick={() => setUserMenu((v) => !v)}
                      title={profile.fullName}
                    >
                      <span className="am-user-avatar" aria-hidden="true">
                        {profile.fullName.trim().charAt(0)}
                      </span>
                      <span className="am-user-name">{profile.fullName.split(' ')[0]}</span>
                      <CaretIcon />
                    </button>
                    <div className={`am-user-menu ${userMenu ? 'is-open' : ''}`} role="menu">
                      <div className="am-user-head">
                        <strong>{profile.fullName}</strong>
                        <span dir="ltr">{profile.email}</span>
                      </div>
                      <Link to="/profile" role="menuitem" className="am-user-item" onClick={() => setUserMenu(false)}>
                        ملفي الشخصي
                      </Link>
                      <Link to="/library" role="menuitem" className="am-user-item" onClick={() => setUserMenu(false)}>
                        المكتبة الصوتية
                      </Link>
                      <button type="button" role="menuitem" className="am-user-item is-danger" onClick={() => void handleSignOut()}>
                        تسجيل الخروج
                      </button>
                    </div>
                  </div>
                ) : (
                  <Link to="/login" className="am-login-btn">
                    <LoginIcon />
                    <span>دخول المشاركين</span>
                  </Link>
                )}
                <button
                  type="button"
                  className="am-menu-toggle"
                  aria-label={navOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
                  aria-expanded={navOpen}
                  onClick={() => setNavOpen((v) => !v)}
                >
                  <MenuIcon open={navOpen} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div>
        {/* Hero */}
        <section className="am-hero" aria-labelledby="am-hero-title">
          <div className="am-hero-backdrop" aria-hidden="true">
            <img
              src="/hero-emerald-arch.png"
              alt=""
              className="am-hero-art"
              loading="eager"
              decoding="async"
            />
          </div>

          <div className="am-hero-inner">
            <div className="am-hero-copy">
              <h1 id="am-hero-title" className="am-hero-headline">
                ما لا يسع المسلم <span className="am-hero-harakat">جَهْلَهُ</span>
              </h1>

              <p className="am-hero-sub">
                برنامج مجمع الأمين التعليمي للعلوم الشرعية واللغة العربية
              </p>

              <p className="am-hero-lede">
                نبدأ رحلتك مع علم نافع، كتابًا نافعًا ومنهجًا واضحًا للنهوض،
                <br />
                وتتعلّم مبادئ العلوم الإسلامية باللغة العربية وما لا يسع المسلم
                <br />
                أن يكون جاهلًا به، في بيئة تعليمية متكاملة وحديثة.
              </p>

              <div className="am-hero-actions">
                <Link to="/register" className="am-hero-btn am-hero-btn-primary">
                  <span>سجّل الآن</span>
                  <ArrowLeft size={17} strokeWidth={2.2} aria-hidden="true" />
                </Link>
                <a href="#program" className="am-hero-btn am-hero-btn-ghost">
                  <BookOpen size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span>استعرض الخطة الدراسية</span>
                </a>
              </div>
            </div>
          </div>

          <div className="am-hero-bar-wrap" aria-label="معلومات البرنامج">
            <div className="am-hero-bar">
              <div className="am-hero-bar-item">
                <span className="am-hero-bar-icon">
                  <Check size={18} strokeWidth={2.3} aria-hidden="true" />
                </span>
                <div className="am-hero-bar-copy">
                  <p className="am-hero-bar-value">مجاني بالكامل</p>
                  <p className="am-hero-bar-label">دون أي رسوم دراسية</p>
                </div>
              </div>

              <div className="am-hero-bar-item">
                <span className="am-hero-bar-icon">
                  <Award size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div className="am-hero-bar-copy">
                  <p className="am-hero-bar-value">شهادة إتمام معتمدة</p>
                  <p className="am-hero-bar-label">عند اجتياز المستويات</p>
                </div>
              </div>

              <div className="am-hero-bar-item">
                <span className="am-hero-bar-icon">
                  <Globe size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div className="am-hero-bar-copy">
                  <p className="am-hero-bar-value">عبر الإنترنت</p>
                  <p className="am-hero-bar-label">في أي مكان وزمان</p>
                </div>
              </div>

              <div className="am-hero-bar-item">
                <span className="am-hero-bar-icon">
                  <CalendarRange size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div className="am-hero-bar-copy">
                  <p className="am-hero-bar-value">
                    4 <span>مستويات</span>
                  </p>
                  <p className="am-hero-bar-label">عامان · 12 أسبوعاً للمستوى</p>
                </div>
              </div>

              <div className="am-hero-bar-item">
                <span className="am-hero-bar-icon">
                  <CalendarDays size={18} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <div className="am-hero-bar-copy">
                  <p className="am-hero-bar-value">17 يناير</p>
                  <p className="am-hero-bar-label">15 ساعة أسبوعياً · الدورة التالية</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Cover About */}
        <div className="cover-about" id="about">
          <div className="container">
            <div className="about" data-reveal>
              <div className="container">
                <div className="row justify-content-center">
                  <div className="col-lg-9 col-md-11">
                    <div className="info am-about-info">
                      <div>
                        <h2 className="title-home">عن برنامج مجمع الأمين التعليمي</h2>
                      </div>
                      <p className="paragraph-zad">
                        برنامجُ مجمعِ الأمينِ التعليميِّ برنامجٌ إلكترونيٌّ تفاعليٌّ، يهدفُ إلى
                        تقريبِ العلمِ الشرعيِّ للراغبين فيه، يوفّر لمتابعيه منصَّةً تفاعلية عن طريق
                        شبكة الإنترنت بإشراف نخبة من المعلمين والمتخصصين.
                      </p>
                      <a href="#program" className="btn btn-zad-link">
                        اكتشف المزيد
                      </a>
                    </div>
                  </div>
                  <div className="col-md-6" hidden style={{ display: 'none' }} aria-hidden="true">
                    <div>
                      <div className="image" style={{ cursor: 'pointer' }}>
                        <img
                          alt="Cover"
                          width={500}
                          height={300}
                          style={{ width: '100%', height: 'auto' }}
                          src="/zad/about-video-ar.1_c7ujryqojlj.png"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Our Program */}
        <div className="our-program" id="program">
          <div className="container">
            <div className="info" data-reveal>
              <div className="row">
                <div className="col-lg-10">
                  <div>
                    <h2 className="title-home">البرنامج</h2>
                  </div>
                  <p className="paragraph-zad">
                    يوفر برنامج مجمع الأمين التعليمي سبعة مجالات علميّة للمشاركين فيه لتعزيز فهمٍ
                    وسطيّ صحيح متدرجٌ للإسلام مقترنٌ بالدّليل وبأدوات عصريّة وأسلوب سهل وممتع.
                  </p>
                </div>
                <div className="col-lg-2">
                  <div className="slider-controler">
                    <button
                      type="button"
                      className="swiper-button-prev slider-arrow"
                      onClick={() => scrollCourses(1)}
                      aria-label="السابق"
                      style={{ position: 'static', margin: 0, border: 'none' }}
                    >
                      <svg viewBox="0 0 24 24">
                        <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="swiper-button-next slider-arrow"
                      onClick={() => scrollCourses(-1)}
                      aria-label="التالي"
                      style={{ position: 'static', margin: 0, border: 'none' }}
                    >
                      <svg viewBox="0 0 24 24">
                        <path d="M15 19l-7-7 7-7" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            className="courses-slider"
            data-reveal
            onMouseEnter={() => setCoursesPaused(true)}
            onMouseLeave={() => setCoursesPaused(false)}
          >
            <div className="swiper swiper-courses">
              <div ref={coursesRef} className="swiper-wrapper zad-courses-grid">
                {SUBJECTS.map((subj) => (
                  <div key={subj.cls} className="swiper-slide">
                    <div className={`box-slider ${subj.cls}`}>
                      <h5 className="title-cat">{subj.title}</h5>
                      <div className="info">
                        <span> مادة </span>
                        <p>{subj.desc}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="am-courses-dots" role="tablist" aria-label="المجالات العلمية">
              {SUBJECTS.map((subj, idx) => (
                <button
                  key={subj.cls}
                  type="button"
                  role="tab"
                  aria-selected={idx === courseIndex}
                  aria-label={subj.title}
                  className={`am-courses-dot ${idx === courseIndex ? 'is-active' : ''}`}
                  onClick={() => scrollToCourseIndex(idx)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Hadith */}
        <div
          className="hadith"
          onMouseEnter={() => setHadithPaused(true)}
          onMouseLeave={() => setHadithPaused(false)}
        >
          <div className="container">
            <div className="row justify-content-md-center">
              <div className="col-lg-8">
                <div className="box" data-reveal>
                  <p className="paragraph-zad">قال رسول الله ﷺ</p>
                  <div key={hadithIndex} className="am-hadith-slide" aria-live="polite">
                    <h2 className="hadith-text">{activeHadith.text}</h2>
                    <p className="paragraph-zad am-hadith-source">
                      {activeHadith.source}
                    </p>
                  </div>
                  <div className="am-hadith-dots" role="tablist" aria-label="الأحاديث النبوية">
                    {HADITHS.map((item, idx) => (
                      <button
                        key={item.text}
                        type="button"
                        role="tab"
                        aria-selected={idx === hadithIndex}
                        aria-label={`الحديث ${idx + 1}`}
                        className={`am-hadith-dot ${idx === hadithIndex ? 'is-active' : ''}`}
                        onClick={() => setHadithIndex(idx)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Program Plan */}
        <div className="program-plan" id="journey">
          <div className="container">
            <div className="info" data-reveal>
              <div>
                <h2 className="title-home">مسارك للمشاركة في البرنامج</h2>
              </div>
              <p className="paragraph-zad">
                اشترك في برنامج مجمع الأمين التعليمي عبر الإنترنت من أيّ مكان في العالم وابدأ رحلتك
                التفاعلية بشكل مجانيّ.
              </p>
              <Link className="btn btn-zad-link" to="/register">
                اكتشف المزيد
              </Link>
            </div>

            <div className="plan-step" data-reveal>
              <div className="box">
                <div className="content">
                  <div className="row">
                    <div className="col-sm-2">
                      <div className="icon">
                        <img alt="" width={57} height={57} src="/zad/languages.2nsk42-n6zibo.svg" />
                      </div>
                    </div>
                    <div className="col-sm-10">
                      <div className="text">
                        <h5>اختر المسار</h5>
                        <span>قم بالتسجيل واختر المسار التعليمي المناسب لك</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="number">01</div>
              </div>

              <div className="box">
                <div className="number">02</div>
                <div className="content">
                  <div className="row">
                    <div className="col-lg-2">
                      <div className="icon">
                        <img alt="" width={57} height={57} src="/zad/books.3-eqfx5ye9xc0.svg" />
                      </div>
                    </div>
                    <div className="col-lg-10">
                      <div className="text">
                        <h5> احصل على موارد علمية</h5>
                        <span> احصل على موارد علمية بينما تنتظر بداية الدورة</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="box">
                <div className="content">
                  <div className="row">
                    <div className="col-lg-2">
                      <div className="icon">
                        <img
                          alt=""
                          width={57}
                          height={57}
                          src="/zad/online learning.0_oa5hqa26uze.svg"
                        />
                      </div>
                    </div>
                    <div className="col-lg-10">
                      <div className="text">
                        <h5>شارك و تواصل</h5>
                        <span>شارك في المنصة والمحاضرات والكتب والمنتديات</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="number">03</div>
              </div>

              <div className="box">
                <div className="number">04</div>
                <div className="content">
                  <div className="row">
                    <div className="col-lg-2">
                      <div className="icon">
                        <img alt="" width={57} height={57} src="/zad/pass exam.28kw9_t6q47ok.svg" />
                      </div>
                    </div>
                    <div className="col-lg-10">
                      <div className="text">
                        <h5>قدم الاختبارات النهائية</h5>
                        <span>تقدم في البرنامج من خلال اجتياز الامتحانات التفاعلية</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="box">
                <div className="content">
                  <div className="row">
                    <div className="col-lg-2">
                      <div className="icon">
                        <img
                          alt=""
                          width={57}
                          height={57}
                          src="/zad/certificate.0ixb01_ktes1z.svg"
                        />
                      </div>
                    </div>
                    <div className="col-lg-10">
                      <div className="text">
                        <h5> احصل على شهادة الاتمام</h5>
                        <span>احصل على شهادة التخرّج عند إتمامك البرنامج بنجاح</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="number">05</div>
              </div>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="faq">
          <div className="container">
            <div data-reveal>
              <h2 className="title-home">أسئلة شائعة</h2>
            </div>
            <div className="zad-accordion" data-reveal>
              <div className="accordion accordion-flush" id="accordionFlushExample">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="accordion-item">
                      <h2 className="accordion-header">
                        <button
                          className={`accordion-button ${isOpen ? '' : 'collapsed'}`}
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                        >
                          <img
                            alt=""
                            width={38}
                            height={38}
                            className="accordion-icon"
                            src="/zad/faq.23l9vu5i86924.svg"
                          />
                          {item.q}
                        </button>
                      </h2>
                      {isOpen && (
                        <div className="accordion-collapse">
                          <div className="accordion-body">{item.a}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer>
        <div className="container" data-reveal>
          <div className="row">
            <div className="col-12 col-lg-5">
              <Link to="/student-home" style={{ display: 'inline-block' }}>
                <BrandLockup size={48} tone="light" />
              </Link>
              <p className="text-footer" style={{ marginTop: 20 }}>
                مجمعُ الأمينِ التعليميُّ - برنامجٌ إلكترونيٌّ تفاعليٌّ عن طريقِ الإنترنت يصلكَ أينما
                كنتَ، ويتيحُ لكَ اكتسابَ العلومِ الشرعيةِ وفقَ المبادئِ الأساسيةِ للإسلامِ الوسطيِّ
                المستندِ إلى القرآنِ والسُّنّةِ وبفهمِ السّلفِ الصالحِ.
              </p>
            </div>

            <div className="col-12 col-lg-4">
              <div className="box-footer">
                <h4 className="title-footer">عن مجمع الأمين التعليمي</h4>
                <div className="row">
                  <div className="col-6 col-lg-6">
                    <ul className="nav nav-zad flex-column">
                      <li className="nav-item">
                        <Link to="/student-home" className="nav-link">
                          الرئيسية
                        </Link>
                      </li>
                      <li className="nav-item">
                        <a href="#about" className="nav-link">
                          الرؤية والرسالة
                        </a>
                      </li>
                      <li className="nav-item">
                        <a href="#about" className="nav-link">
                          تعريف بالمشروع
                        </a>
                      </li>
                      <li className="nav-item">
                        <a href="#program" className="nav-link">
                          المنهج الدراسي
                        </a>
                      </li>
                    </ul>
                  </div>
                  <div className="col-6 col-lg-6">
                    <ul className="nav nav-zad flex-column">
                      <li className="nav-item">
                        <a href="#journey" className="nav-link">
                          الجدول الزمني
                        </a>
                      </li>
                      <li className="nav-item">
                        <a href="#program" className="nav-link">
                          هيئة التدريس
                        </a>
                      </li>
                      <li className="nav-item">
                        <Link to="/library" className="nav-link">
                          سلسلة الأمين العلمية
                        </Link>
                      </li>
                      <li className="nav-item">
                        <Link to="/register" className="nav-link">
                          القبول والتسجيل
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-3">
              <div className="box-footer last">
                <h4 className="title-footer">المزيد</h4>
                <ul className="nav nav-zad flex-column">
                  <li className="nav-item">
                    <Link to="/" className="nav-link">
                      لوحة الإدارة
                    </Link>
                  </li>
                  <li className="nav-item">
                    <Link to={profile ? '/profile' : '/login'} className="nav-link">
                      {profile ? 'ملفي الشخصي' : 'دخول المشاركين'}
                    </Link>
                  </li>
                  <li className="nav-item">
                    <Link to="/register" className="nav-link">
                      التسجيل في الأكاديمية
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="copy">
            <div className="info">
              <span>مجمع الأمين التعليمي © 2026</span>
            </div>
            <div className="satellite">
              <span>بوابة التعليم الإلكتروني المتكاملة</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
