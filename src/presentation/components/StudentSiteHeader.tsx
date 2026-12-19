import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard } from 'lucide-react/icons';
import { BrandLockup } from '@presentation/components/Brand';
import { useAuthStore } from '@application/state/useAuthStore';
import { authService } from '@infrastructure/auth/provider';
import { useStudentHomeContent } from '@infrastructure/data/siteContent';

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

export interface StudentSiteHeaderProps {
  /** '' on the student home itself (in-page anchors); '/student-home' on other pages */
  readonly base?: string;
}

/** The student site's top bar, shared by the student home and the student's own pages. */
export function StudentSiteHeader({ base = '' }: StudentSiteHeaderProps) {
  const { pathname } = useLocation();
  const { content: c } = useStudentHomeContent();
  const profile = useAuthStore((s) => s.profile);
  const resetSession = useAuthStore((s) => s.reset);
  // the admin dashboard is for staff only: students and visitors never see a link to it
  const isStaff = !!profile && profile.role !== 'student';
  const [navOpen, setNavOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const handleSignOut = async () => {
    setUserMenu(false);
    await authService.signOut();
    resetSession();
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setNavOpen(false);
    setUserMenu(false);
  }, [pathname]);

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

  return (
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
                    className={`am-nav-link ${base ? '' : 'is-active'}`}
                    onClick={() => setNavOpen(false)}
                  >
                    {c.nav.home}
                  </Link>
                </li>
                <li className="am-nav-item has-dropdown">
                  <a href={`${base}#about`} className="am-nav-link" onClick={() => setNavOpen(false)}>
                    <span>{c.nav.about}</span>
                    <CaretIcon />
                  </a>
                  <ul className="am-dropdown">
                    <li>
                      <a href={`${base}#about`} className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                        {c.nav.aboutProgram}
                      </a>
                    </li>
                    <li>
                      <a href={`${base}#about`} className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                        {c.nav.aboutProject}
                      </a>
                    </li>
                  </ul>
                </li>
                <li className="am-nav-item has-dropdown">
                  <a href={`${base}#program`} className="am-nav-link" onClick={() => setNavOpen(false)}>
                    <span>{c.nav.plan}</span>
                    <CaretIcon />
                  </a>
                  <ul className="am-dropdown">
                    <li>
                      <a href={`${base}#program`} className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                        {c.nav.curriculum}
                      </a>
                    </li>
                    <li>
                      <a href={`${base}#journey`} className="am-dropdown-link" onClick={() => setNavOpen(false)}>
                        {c.nav.schedule}
                      </a>
                    </li>
                  </ul>
                </li>
                <li className="am-nav-item">
                  <Link
                    to="/faculty"
                    className={`am-nav-link ${pathname.startsWith('/faculty') ? 'is-active' : ''}`}
                    onClick={() => setNavOpen(false)}
                  >
                    {c.nav.faculty}
                  </Link>
                </li>
                <li className="am-nav-item">
                  <Link to="/library" className={`am-nav-link ${pathname.startsWith('/library') ? 'is-active' : ''}`} onClick={() => setNavOpen(false)}>
                    {c.nav.library}
                  </Link>
                </li>
                {!profile && (
                  <li className="am-nav-item">
                    <Link to="/register" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      {c.nav.admissions}
                    </Link>
                  </li>
                )}
                {isStaff && (
                  <li className="am-nav-item am-nav-mobile-only">
                    <Link to="/" className="am-nav-link" onClick={() => setNavOpen(false)}>
                      {c.nav.admin}
                    </Link>
                  </li>
                )}
              </ul>
            </nav>
  
            <div className="am-nav-actions">
              {isStaff && (
                <Link to="/" className="am-admin-link">
                  <LayoutDashboard size={15} strokeWidth={1.8} aria-hidden="true" />
                  <span>{c.nav.admin}</span>
                </Link>
              )}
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
                  <span>{c.nav.login}</span>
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
  );
}
