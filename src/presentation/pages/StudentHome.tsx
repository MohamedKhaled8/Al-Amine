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
} from 'lucide-react/icons';
import { BrandLockup } from '@presentation/components/Brand';
import { StudentSiteHeader } from '@presentation/components/StudentSiteHeader';
import { useAuthStore } from '@application/state/useAuthStore';
import { useStudentHomeContent } from '@infrastructure/data/siteContent';
import { useFaqList } from '@application/hooks/useContent';
import '../styles/zad-home.css';
import '../styles/home-redesign.css';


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

export default function StudentHome() {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [hadithIndex, setHadithIndex] = useState(0);
  const [hadithPaused, setHadithPaused] = useState(false);
  const coursesRef = useRef<HTMLDivElement>(null);
  const profile = useAuthStore((s) => s.profile);
  const isStaff = !!profile && profile.role !== 'student';
  const { content: c } = useStudentHomeContent();
  const HADITHS = c.hadith.items;
  const faq = useFaqList();
  const STAT_ICONS = [Check, Award, Globe, CalendarRange, CalendarDays];
  useEffect(() => {
    if (hadithPaused) return;
    const timer = window.setInterval(() => {
      setHadithIndex((prev) => (prev + 1) % Math.max(1, HADITHS.length));
    }, 5500);
    return () => window.clearInterval(timer);
  }, [hadithPaused, HADITHS.length]);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    if (!window.location.hash) {
      window.scrollTo(0, 0);
    }

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) return;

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

  const activeHadith = HADITHS[hadithIndex] ?? HADITHS[0];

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
      <StudentSiteHeader />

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
                {c.hero.title} <span className="am-hero-harakat">{c.hero.titleAccent}</span>
              </h1>

              <p className="am-hero-sub">{c.hero.subtitle}</p>

              <p className="am-hero-lede">
                {c.hero.lede.split('\n').map((line, i) => (
                  <span key={i}>
                    {i > 0 && <br />}
                    {line}
                  </span>
                ))}
              </p>

              <div className="am-hero-actions">
                <Link to={profile ? '/library' : '/register'} className="am-hero-btn am-hero-btn-primary">
                  <span>{profile ? c.hero.primaryMember : c.hero.primaryGuest}</span>
                  <ArrowLeft size={17} strokeWidth={2.2} aria-hidden="true" />
                </Link>
                <a href="#program" className="am-hero-btn am-hero-btn-ghost">
                  <BookOpen size={17} strokeWidth={1.9} aria-hidden="true" />
                  <span>{c.hero.secondary}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="am-hero-bar-wrap" aria-label="معلومات البرنامج">
            <div className="am-hero-bar">
              {c.stats.map((stat, i) => {
                const Icon = STAT_ICONS[i] ?? Check;
                return (
                  <div key={i} className="am-hero-bar-item">
                    <span className="am-hero-bar-icon">
                      <Icon size={18} strokeWidth={i === 0 ? 2.3 : 1.9} aria-hidden="true" />
                    </span>
                    <div className="am-hero-bar-copy">
                      <p className="am-hero-bar-value">
                        {stat.value}
                        {stat.unit && (
                          <>
                            {' '}
                            <span>{stat.unit}</span>
                          </>
                        )}
                      </p>
                      <p className="am-hero-bar-label">{stat.label}</p>
                    </div>
                  </div>
                );
              })}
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
                        <h2 className="title-home">{c.about.title}</h2>
                      </div>
                      <p className="paragraph-zad">{c.about.text}</p>
                      <a href="#program" className="btn btn-zad-link">
                        {c.about.button}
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
                    <h2 className="title-home">{c.program.title}</h2>
                  </div>
                  <p className="paragraph-zad">{c.program.text}</p>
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
                  <p className="paragraph-zad">{c.hadith.label}</p>
                  {activeHadith && (
                    <div key={hadithIndex} className="am-hadith-slide" aria-live="polite">
                      <h2 className="hadith-text">{activeHadith.text}</h2>
                      <p className="paragraph-zad am-hadith-source">{activeHadith.source}</p>
                    </div>
                  )}
                  <div className="am-hadith-dots" role="tablist" aria-label="الأحاديث النبوية">
                    {HADITHS.map((_item, idx) => (
                      <button
                        key={idx}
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
                <h2 className="title-home">{c.journey.title}</h2>
              </div>
              <p className="paragraph-zad">{c.journey.text}</p>
              <Link className="btn btn-zad-link" to={profile ? '/library' : '/register'}>
                {c.journey.button}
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
                        <h5>{c.journey.steps[0]?.title}</h5>
                        <span>{c.journey.steps[0]?.text}</span>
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
                        <h5>{c.journey.steps[1]?.title}</h5>
                        <span>{c.journey.steps[1]?.text}</span>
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
                        <h5>{c.journey.steps[2]?.title}</h5>
                        <span>{c.journey.steps[2]?.text}</span>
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
                        <h5>{c.journey.steps[3]?.title}</h5>
                        <span>{c.journey.steps[3]?.text}</span>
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
                        <h5>{c.journey.steps[4]?.title}</h5>
                        <span>{c.journey.steps[4]?.text}</span>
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
              <h2 className="title-home">{c.faq.title}</h2>
            </div>
            <div className="zad-accordion" data-reveal>
              <div className="accordion accordion-flush" id="accordionFlushExample">
                {faq.isPending &&
                  [0, 1, 2].map((i) => (
                    <div key={i} className="accordion-item faq-skeleton" aria-hidden="true">
                      <span />
                    </div>
                  ))}
                {faq.isError && (
                  <p className="faq-note" role="alert">
                    تعذّر تحميل الأسئلة الآن.{' '}
                    <button type="button" onClick={() => faq.refetch()}>
                      إعادة المحاولة
                    </button>
                  </p>
                )}
                {faq.isSuccess && faq.data.length === 0 && (
                  <p className="faq-note">لا توجد أسئلة منشورة حاليًا.</p>
                )}
                {faq.data?.map((item) => {
                  const isOpen = openFaq === item.id;
                  return (
                    <div key={item.id} className="accordion-item">
                      <h2 className="accordion-header">
                        <button
                          className={`accordion-button ${isOpen ? '' : 'collapsed'}`}
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaq(isOpen ? null : item.id)}
                        >
                          <img
                            alt=""
                            width={38}
                            height={38}
                            className="accordion-icon"
                            src="/zad/faq.23l9vu5i86924.svg"
                          />
                          {item.question}
                        </button>
                      </h2>
                      {isOpen && (
                        <div className="accordion-collapse">
                          <div className="accordion-body">{item.answer}</div>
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
                {c.footer.text}
              </p>
            </div>

            <div className="col-12 col-lg-4">
              <div className="box-footer">
                <h4 className="title-footer">{c.footer.aboutTitle}</h4>
                <div className="row">
                  <div className="col-6 col-lg-6">
                    <ul className="nav nav-zad flex-column">
                      <li className="nav-item">
                        <Link to="/student-home" className="nav-link">
                          {c.nav.home}
                        </Link>
                      </li>
                      <li className="nav-item">
                        <a href="#about" className="nav-link">
                          {c.footer.vision}
                        </a>
                      </li>
                      <li className="nav-item">
                        <a href="#about" className="nav-link">
                          {c.nav.aboutProject}
                        </a>
                      </li>
                      <li className="nav-item">
                        <a href="#program" className="nav-link">
                          {c.nav.curriculum}
                        </a>
                      </li>
                    </ul>
                  </div>
                  <div className="col-6 col-lg-6">
                    <ul className="nav nav-zad flex-column">
                      <li className="nav-item">
                        <a href="#journey" className="nav-link">
                          {c.nav.schedule}
                        </a>
                      </li>
                      <li className="nav-item">
                        <Link to="/faculty" className="nav-link">
                          {c.nav.faculty}
                        </Link>
                      </li>
                      <li className="nav-item">
                        <Link to="/library" className="nav-link">
                          {c.nav.library}
                        </Link>
                      </li>
                      <li className="nav-item">
                        <Link to="/register" className="nav-link">
                          {c.nav.admissions}
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-3">
              <div className="box-footer last">
                <h4 className="title-footer">{c.footer.moreTitle}</h4>
                <ul className="nav nav-zad flex-column">
                  {isStaff && (
                    <li className="nav-item">
                      <Link to="/" className="nav-link">
                        {c.nav.admin}
                      </Link>
                    </li>
                  )}
                  <li className="nav-item">
                    <Link to={profile ? '/profile' : '/login'} className="nav-link">
                      {profile ? 'ملفي الشخصي' : c.nav.login}
                    </Link>
                  </li>
                  <li className="nav-item">
                    <Link to="/register" className="nav-link">
                      {c.footer.register}
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="copy">
            <div className="info">
              <span>{c.footer.copyright}</span>
            </div>
            <div className="satellite">
              <span>{c.footer.tagline}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
