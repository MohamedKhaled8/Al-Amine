import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarCheck2,
  GraduationCap,
  BookOpenCheck,
  Wallet,
  PieChart,
  AudioLines,
  Activity,
  HeartHandshake,
  ShieldCheck,
  UserCog,
  FilePenLine,
  HelpCircle,
  Landmark,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '@application/state/useAuthStore';
import { BrandLockup, LogoMark } from './Brand';
import { GoldDivider, Frieze, OrnamentCorner } from './Ornament';

export interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly end?: boolean;
  readonly permission?: string;
}

export interface NavGroup {
  readonly group: string;
  readonly items: readonly NavItem[];
}

export const NAV: readonly NavGroup[] = [
  {
    group: 'الرئيسية',
    items: [
      { to: '/', label: 'لوحة التحكم', icon: LayoutDashboard, end: true, permission: 'dashboard' },
      { to: '/student-home', label: 'الرئيسية للطلاب', icon: GraduationCap },
    ],
  },
  {
    group: 'الطلاب والأولياء',
    items: [
      { to: '/students', label: 'إدارة الطلاب', icon: Users, permission: 'students' },
      { to: '/portal', label: 'بوابة الأولياء', icon: HeartHandshake, permission: 'portal' },
    ],
  },
  {
    group: 'الحضور والمتابعة',
    items: [
      { to: '/attendance', label: 'حضور الطلاب', icon: CalendarCheck2, permission: 'attendance' },
      {
        to: '/teacher-attendance',
        label: 'حضور المعلمين',
        icon: BookOpenCheck,
        permission: 'attendance',
      },
      {
        to: '/attendance-reports',
        label: 'تقارير الحضور',
        icon: Activity,
        permission: 'reports',
      },
    ],
  },
  {
    group: 'التعليم',
    items: [
      { to: '/teachers', label: 'المعلمون والمعلمات', icon: GraduationCap, permission: 'teachers' },
      { to: '/library', label: 'المكتبة الصوتية', icon: AudioLines, permission: 'library' },
    ],
  },
  {
    group: 'المالية',
    items: [
      { to: '/finance', label: 'الاشتراكات والمدفوعات', icon: Wallet, permission: 'finance' },
      { to: '/finance-reports', label: 'التقارير المالية', icon: PieChart, permission: 'reports' },
    ],
  },
  {
    group: 'الإدارة',
    items: [
      { to: '/admin/users', label: 'المستخدمون والصلاحيات', icon: UserCog, permission: 'users' },
      { to: '/admin/site-content', label: 'نصوص صفحة الطالب', icon: FilePenLine, permission: 'users' },
      { to: '/admin/faculty', label: 'هيئة التدريس', icon: Landmark, permission: 'users' },
      { to: '/admin/faq', label: 'الأسئلة الشائعة', icon: HelpCircle, permission: 'users' },
    ],
  },
  {
    group: 'الحساب',
    items: [{ to: '/profile', label: 'الملف الشخصي', icon: ShieldCheck, permission: 'profile' }],
  },
];

export const FLAT_NAV: readonly NavItem[] = NAV.flatMap((g) => g.items);

export function labelForPath(pathname: string): string {
  const hit = FLAT_NAV.find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)));
  return hit?.label ?? 'لوحة التحكم';
}

export interface SidebarContentProps {
  readonly onNavigate?: () => void;
  /** icon-only rail (desktop) */
  readonly collapsed?: boolean;
}

const OPEN_KEY = 'alamin.nav.open';

function readOpenGroups(): Record<string, boolean> {
  try {
    return JSON.parse(window.localStorage.getItem(OPEN_KEY) || '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

const isActivePath = (pathname: string, item: NavItem) =>
  item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);

export function SidebarContent({ onNavigate, collapsed = false }: SidebarContentProps) {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const { pathname } = useLocation();
  const groups = NAV.map((group) => ({
    group: group.group,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const [open, setOpen] = useState<Record<string, boolean>>(readOpenGroups);

  const activeGroup = groups.find((g) => g.items.some((i) => isActivePath(pathname, i)))?.group;
  // a group the user never toggled starts open when it holds the current page
  const openByDefault = (group: string) => group === activeGroup || group === 'الرئيسية';
  const isOpen = (group: string) => open[group] ?? openByDefault(group);

  const save = (next: Record<string, boolean>) => {
    try {
      window.localStorage.setItem(OPEN_KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable */
    }
    return next;
  };

  // reveal the current page's group after navigating; the user can still fold it
  useEffect(() => {
    if (!activeGroup) return;
    setOpen((prev) => (prev[activeGroup] === false ? save({ ...prev, [activeGroup]: true }) : prev));
  }, [activeGroup]);

  const toggle = (group: string) => {
    setOpen((prev) => save({ ...prev, [group]: !(prev[group] ?? openByDefault(group)) }));
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <OrnamentCorner
        className="pointer-events-none absolute left-0 top-0 h-14 w-14 text-[#C6A35D]/35"
        flipX
      />

      <div
        className={`relative shrink-0 pt-[calc(1rem+env(safe-area-inset-top,0px))] ${
          collapsed ? 'flex justify-center px-2 pb-3' : onNavigate ? 'pb-3 pl-14 pr-5' : 'px-5 pb-3'
        }`}
      >
        {collapsed ? <LogoMark size={38} tone="gold" /> : <BrandLockup size={44} tone="light" />}
        <GoldDivider className="mt-4 opacity-70" />
      </div>

      <nav className="side-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3" aria-label="القائمة الرئيسية">
        {groups.map((group, gi) => {
          const expanded = collapsed || isOpen(group.group);
          return (
            <div key={group.group} className={collapsed ? 'mb-2 border-b border-[#C6A35D]/15 pb-2 last:border-0' : 'mb-1.5'}>
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggle(group.group)}
                  aria-expanded={expanded}
                  className="side-group-btn"
                >
                  <span className="h-px w-3 bg-[#C6A35D]/50" />
                  <span className="flex-1 text-start">{group.group}</span>
                  <ChevronDown className={`side-chevron h-4 w-4 shrink-0 ${expanded ? 'is-open' : ''}`} />
                </button>
              )}
              <div className={`side-collapse ${expanded ? 'is-open' : ''}`}>
                <div className="min-h-0 overflow-hidden">
                  <div className="space-y-1 pb-1 pt-0.5">
                    {group.items.map((item, i) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={onNavigate}
                          title={collapsed ? item.label : undefined}
                          aria-label={collapsed ? item.label : undefined}
                          style={{ animationDelay: `${(gi * 2 + i) * 35}ms` }}
                          className={({ isActive }) =>
                            `nav-item side-enter ${collapsed ? 'justify-center px-0' : ''} ${
                              isActive ? 'nav-item-active' : ''
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <Icon
                                className={`nav-icon shrink-0 ${collapsed ? 'h-[22px] w-[22px]' : 'h-5 w-5'} ${
                                  isActive ? 'text-[#E8D6A8]' : 'text-[#C6A35D]/80'
                                }`}
                                strokeWidth={1.8}
                              />
                              {!collapsed && <span className="truncate">{item.label}</span>}
                            </>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="shrink-0 px-4 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))]">
          <Frieze className="mb-2.5 h-2.5 w-full text-[#C6A35D]/60" />
          <div className="rounded-xl border border-[#C6A35D]/30 bg-[#04241B]/45 px-3 py-2">
            <p className="text-[11.5px] tracking-[0.12em] text-[#C6A35D]">العام الدراسي</p>
            <p className="font-display mt-0.5 text-[14px] font-semibold text-[#F3EFE4]">
              1447 هـ — الفصل الثاني
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

const RAIL_KEY = 'alamin.nav.rail';

/** Desktop sidebar: pinned to the viewport height, collapsible to an icon rail. */
export function Sidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(RAIL_KEY) === '1';
    } catch {
      return false;
    }
  });

  // lets fixed bars (e.g. the audio player) sit beside the sidebar
  useEffect(() => {
    document.documentElement.style.setProperty('--side-w', collapsed ? '88px' : '288px');
    return () => {
      document.documentElement.style.removeProperty('--side-w');
    };
  }, [collapsed]);

  const toggle = () =>
    setCollapsed((v) => {
      try {
        window.localStorage.setItem(RAIL_KEY, v ? '0' : '1');
      } catch {
        /* storage unavailable */
      }
      return !v;
    });

  return (
    <aside
      className={`side-shell panel-emerald sticky top-0 z-30 hidden h-dvh shrink-0 border-e border-[#C6A35D]/25 lg:block ${
        collapsed ? 'w-[88px]' : 'w-[272px] xl:w-[292px]'
      }`}
    >
      <SidebarContent collapsed={collapsed} />
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? 'توسيع القائمة' : 'طي القائمة'}
        title={collapsed ? 'توسيع القائمة' : 'طي القائمة'}
        className="side-rail-btn"
      >
        {collapsed ? <PanelRightOpen className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}
      </button>
    </aside>
  );
}

/** Mobile/tablet: top bar with a slide-in drawer (the desktop sidebar is hidden). */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <header className="panel-emerald sticky top-0 z-40 flex !h-auto min-h-[60px] w-full items-center justify-between border-b border-[#C6A35D]/30 px-4 py-2.5 pt-[calc(0.6rem+env(safe-area-inset-top,0px))] lg:hidden">
        <BrandLockup size={34} tone="light" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="فتح القائمة"
          aria-expanded={open}
          className="rounded-lg border border-[#C6A35D]/40 p-2 text-[#E8D6A8] transition-colors hover:bg-[#E8D6A8]/10"
        >
          <Menu className="h-6 w-6" />
        </button>
      </header>

      <div className={`side-drawer lg:hidden ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <button type="button" className="side-drawer-backdrop" aria-label="إغلاق القائمة" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} />
        <aside
          className="side-drawer-panel panel-emerald"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة"
          hidden={!open}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="إغلاق القائمة"
            className="absolute left-3 top-[calc(0.9rem+env(safe-area-inset-top,0px))] z-10 rounded-lg border border-[#C6A35D]/40 p-1.5 text-[#E8D6A8]"
          >
            <X className="h-5 w-5" />
          </button>
          {open && <SidebarContent onNavigate={() => setOpen(false)} />}
        </aside>
      </div>
    </>
  );
}
