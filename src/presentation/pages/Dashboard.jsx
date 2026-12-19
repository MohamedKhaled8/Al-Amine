import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Users,
  GraduationCap,
  CalendarCheck2,
  Wallet,
  AlertTriangle,
  ArrowUpLeft,
  FileText,
  AudioLines,
  HeartHandshake,
  UserPlus,
  CheckCircle2,
  Sparkles,
  KeyRound,
  LogIn,
  LogOut,
  ShieldCheck,
  Fingerprint,
} from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import { useAuthStore } from '@application/state/useAuthStore'
import { authService } from '@infrastructure/auth/provider'
import { ROLE_DEFINITIONS, ROLE_LABEL, permissionLabel } from '@infrastructure/mock/mockRoles'
import Chart from '@presentation/components/Chart'
import { Card, Stat, Badge, Btn, Avatar, Progress, SectionTitle } from '@presentation/components/UI'
import { ArchWatermark, OrnamentCorner, Diamond, GoldDivider, Frieze } from '@presentation/components/Ornament'
import { LogoMark } from '@presentation/components/Brand'
import {
  money,
  fmt,
  shortDate,
  arabicDate,
  todayISO,
  rate,
  monthLabel,
  paymentTone,
  attendanceTone,
} from '@application/utils/formatters'

const QUICK = [
  { to: '/attendance', label: 'تسجيل حضور اليوم', icon: CalendarCheck2 },
  { to: '/students', label: 'ملف طالب جديد', icon: UserPlus },
  { to: '/finance', label: 'تسجيل دفعة اشتراك', icon: Wallet },
  { to: '/teacher-attendance', label: 'حضور المعلمين', icon: GraduationCap },
  { to: '/library', label: 'المكتبة الصوتية', icon: AudioLines },
  { to: '/finance-reports', label: 'التقرير المالي', icon: FileText },
]

const USER_STATUS = {
  active: { label: 'نشط', tone: 'green' },
  inactive: { label: 'غير مفعّل', tone: 'muted' },
  pending: { label: 'قيد المراجعة', tone: 'gold' },
  suspended: { label: 'موقوف', tone: 'red' },
}

const ROLE_TONE = {
  super_admin: 'gold',
  admin: 'green',
  supervisor: 'blue',
  teacher: 'green',
  student: 'muted',
}

function momentLabel(iso) {
  if (!iso) return 'لم يدخل بعد'
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function Dashboard() {
  const { data: studentRows } = useLiveShared('students')
  const { data: teacherRows } = useLiveShared('teachers')
  const { data: paymentRows } = useLiveShared('payments', { order: '-createdAt' })
  const { data: statRows } = useLiveShared('monthlyStats', { order: 'month' })
  const { data: attendanceRows } = useLiveShared('attendance', { order: '-date' })
  const { data: summaryRows } = useLiveShared('attendanceSummary')

  const students = studentRows || []
  const teachers = teacherRows || []
  const payments = paymentRows || []
  const monthly = statRows || []
  const attendance = attendanceRows || []
  const summary = summaryRows || []

  const { data: userRows } = useLiveShared('users')
  const { data: loginRows } = useLiveShared('loginActivity', { order: '-at' })
  const users = userRows || []
  const logins = loginRows || []

  const profile = useAuthStore((s) => s.profile)
  const resetSession = useAuthStore((s) => s.reset)
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await authService.signOut()
    } finally {
      resetSession()
      navigate('/login', { replace: true })
    }
  }

  const activeUsers = users.filter((u) => u.status === 'active').length
  const successLogins = logins.filter((l) => l.result === 'success').length
  const failedLogins = logins.length - successLogins

  const today = todayISO()

  const [agg, setAgg] = useState(null)

  const sig = [students.length, teachers.length, payments.length, attendance.length].join(':')

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [nStudents, nTeachers, collected, due, presentToday, totalToday, byStatus] = await Promise.all([
          db.countShared('students'),
          db.countShared('teachers'),
          db.sumShared('payments', 'amount', { status: 'مدفوع' }),
          db.sumShared('payments', 'amount', { status: { in: ['معلق', 'متأخر'] } }),
          db.countShared('attendance', { date: today, status: 'حاضر' }),
          db.countShared('attendance', { date: today }),
          db.groupByShared('payments', 'status'),
        ])
        if (alive) {
          setAgg({
            nStudents,
            nTeachers,
            collected: collected || 0,
            due: due || 0,
            presentToday,
            totalToday,
            byStatus: byStatus || [],
          })
        }
      } catch {
        if (alive) setAgg({ byStatus: [] })
      }
    })()
    return () => {
      alive = false
    }
  }, [sig, today])

  const lastDay = useMemo(() => {
    const dates = attendance.map((r) => r.date).filter(Boolean).sort()
    return dates.length ? dates[dates.length - 1] : null
  }, [attendance])

  const lastDayRows = useMemo(
    () => attendance.filter((r) => r.date === lastDay),
    [attendance, lastDay],
  )

  const monthRate = useMemo(() => {
    const present = summary.reduce((a, r) => a + (r.present || 0), 0)
    const absent = summary.reduce((a, r) => a + (r.absent || 0), 0)
    const late = summary.reduce((a, r) => a + (r.late || 0), 0)
    return { present, absent, late, pct: rate(present, absent, late) }
  }, [summary])

  const latestStudents = useMemo(
    () => [...students].sort((a, b) => String(b.joined || '').localeCompare(String(a.joined || ''))).slice(0, 5),
    [students],
  )

  const activity = useMemo(() => {
    const items = []
    payments
      .filter((p) => p.status === 'مدفوع' && p.date)
      .slice(0, 6)
      .forEach((p) =>
        items.push({
          key: `pay-${p.id}`,
          icon: Wallet,
          title: `دفعة اشتراك — ${p.studentName}`,
          meta: `${money(p.amount)} · ${p.method || 'استلام'}`,
          date: p.date,
          tone: 'green',
        }),
      )
    students.slice(0, 4).forEach((s) =>
      items.push({
        key: `enr-${s.id}`,
        icon: UserPlus,
        title: `تسجيل الطالب ${s.name}`,
        meta: s.level,
        date: s.joined,
        tone: 'gold',
      }),
    )
    if (lastDay)
      items.push({
        key: 'att-last',
        icon: CalendarCheck2,
        title: 'تم تسجيل حضور الحلقات',
        meta: `${fmt(lastDayRows.filter((r) => r.status === 'حاضر').length)} حاضر من ${fmt(lastDayRows.length)}`,
        date: lastDay,
        tone: 'green',
      })
    return items
      .filter((i) => i.date)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 6)
  }, [payments, students, lastDay, lastDayRows])

  const revenueSpec = {
    kind: 'bar',
    labels: monthly.map((m) => m.label),
    series: [{ name: 'الإيرادات الشهرية', data: monthly.map((m) => m.revenue || 0), color: '#0B4F3A' }],
  }

  const attendanceSpec = {
    kind: 'line',
    labels: monthly.map((m) => m.label),
    series: [
      { name: 'حاضر', data: monthly.map((m) => m.present || 0), color: '#0B4F3A' },
      { name: 'غائب', data: monthly.map((m) => m.absent || 0), color: '#C6A35D' },
    ],
  }

  const statusSpec = {
    kind: 'donut',
    labels: (agg?.byStatus || []).map((g) => g.key),
    series: [{ name: 'الاشتراكات', data: (agg?.byStatus || []).map((g) => g.count) }],
  }

  const todayPresent = agg?.presentToday || 0
  const todayTotal = agg?.totalToday || 0
  const lastPresent = lastDayRows.filter((r) => r.status === 'حاضر').length
  const todayPct = todayTotal ? Math.round((todayPresent / todayTotal) * 100) : 0
  const activeHalaqat = new Set(students.map((s) => s.level).filter(Boolean)).size
  const greeting = new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير'
  const heroDates = useMemo(() => {
    const now = new Date()
    const fmtDate = (locale, opts) => {
      try {
        return new Intl.DateTimeFormat(locale, opts).format(now)
      } catch {
        return ''
      }
    }
    return {
      gregorian: fmtDate('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      hijri: fmtDate('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
    }
  }, [])

  return (
    <div>
      {/* ── welcome header ───────────────────────────────── */}
      <section className="rise dash-hero panel-emerald relative mb-6 overflow-hidden rounded-2xl border border-[#C6A35D]/45 shadow-[0_28px_60px_-48px_rgba(7,61,45,0.9)]">
        <div className="dash-hero-glow" aria-hidden="true" />
        <ArchWatermark className="pointer-events-none absolute -left-10 -top-6 h-[130%] w-auto text-[#E8D6A8]/[0.07]" />
        <OrnamentCorner className="pointer-events-none absolute -right-1 -top-1 h-14 w-14 text-[#C6A35D]/70" flipY />
        <OrnamentCorner className="pointer-events-none absolute -bottom-1 -left-1 h-14 w-14 text-[#C6A35D]/45" flipX />

        <div className="relative grid gap-6 px-5 py-6 md:px-8 md:py-7 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-[#E8D6A8]/85">
              <span className="inline-flex items-center gap-1.5">
                <LogoMark size={22} tone="gold" />
                <span className="tracking-[0.2em] text-[#C6A35D]">مجمع الأمين</span>
              </span>
              <span className="h-3 w-px bg-[#C6A35D]/40" aria-hidden="true" />
              <span>{heroDates.gregorian}</span>
              {heroDates.hijri && (
                <>
                  <Diamond className="h-1.5 w-1.5 text-[#C6A35D]/70" />
                  <span>{heroDates.hijri}</span>
                </>
              )}
            </div>

            <h1 className="font-display mt-3 text-[1.45rem] font-bold leading-snug text-[#F8F5EC] sm:text-[1.65rem] md:text-[2rem]">
              {greeting}، {profile ? profile.fullName.split(' ').slice(0, 2).join(' ') : 'بك في مجمع الأمين'}
            </h1>

            {profile && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C6A35D]/55 bg-[#04241B]/45 px-2.5 py-1 text-[11px] font-medium text-[#E8D6A8]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {ROLE_LABEL[profile.role] ?? profile.role}
                </span>
                <span
                  dir="ltr"
                  className="max-w-full break-all rounded-full border border-[#C6A35D]/30 bg-[#04241B]/35 px-2.5 py-1 text-[11px] text-[#E8DFC8]/85"
                >
                  {profile.email}
                </span>
              </div>
            )}

            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-[#E8DFC8]/80">
              {todayTotal
                ? `سُجّل حضور ${fmt(todayTotal)} طالباً اليوم، والبيانات تتحدّث تلقائياً من سجلات المجمع.`
                : 'لم يُسجَّل حضور اليوم بعد — ابدأ بتسجيله لتظهر الإحصاءات الحية هنا.'}
            </p>

            <div className="mt-5 flex flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <Btn as={Link} to="/attendance" variant="gold" className="font-semibold">
                <CalendarCheck2 className="h-4 w-4" /> تسجيل حضور اليوم
              </Btn>
              <Btn
                as={Link}
                to="/attendance-reports"
                variant="ghost"
                className="border-[#C6A35D]/55 bg-transparent text-[#F3EFE4] hover:bg-[#E8D6A8]/10"
              >
                <FileText className="h-4 w-4" /> التقارير الشهرية
              </Btn>
              {profile ? (
                <Btn
                  variant="ghost"
                  onClick={handleLogout}
                  className="border-[#C6A35D]/30 bg-transparent text-[#E8DFC8]/85 hover:bg-[#E8D6A8]/10"
                >
                  <LogOut className="h-4 w-4" /> تسجيل الخروج
                </Btn>
              ) : (
                <Btn
                  as={Link}
                  to="/login"
                  variant="ghost"
                  className="border-[#C6A35D]/55 bg-transparent text-[#F3EFE4] hover:bg-[#E8D6A8]/10"
                >
                  <LogIn className="h-4 w-4" /> تسجيل الدخول
                </Btn>
              )}
            </div>
          </div>

          {/* today at a glance */}
          <div className="w-full rounded-2xl border border-[#C6A35D]/35 bg-[#04241B]/50 p-4 backdrop-blur-[2px] lg:w-[340px]">
            <div className="flex items-center gap-4">
              <div
                className="dash-ring relative grid h-[88px] w-[88px] shrink-0 place-items-center rounded-full"
                style={{ '--pct': `${todayPct}%` }}
                role="img"
                aria-label={`نسبة حضور اليوم ${todayPct}%`}
              >
                <div className="grid h-[70px] w-[70px] place-items-center rounded-full bg-[#052A20]">
                  <span className="font-display num text-xl font-bold text-[#E8D6A8]">
                    {todayTotal ? `${fmt(todayPct)}٪` : '—'}
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-[10.5px] tracking-[0.16em] text-[#C6A35D]">حضور اليوم</p>
                <p className="font-display mt-1 text-[15px] font-semibold text-[#F8F5EC]">
                  {todayTotal ? `${fmt(todayPresent)} حاضر من ${fmt(todayTotal)}` : 'بانتظار التسجيل'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#E8DFC8]/65">
                  {lastDay && !todayTotal ? `آخر تسجيل: ${arabicDate(lastDay)}` : 'يتحدّث مباشرة'}
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#C6A35D]/25 bg-[#C6A35D]/20">
              {[
                { k: 'الطلاب', v: fmt(agg?.nStudents ?? students.length), to: '/students' },
                { k: 'الحلقات', v: fmt(activeHalaqat) },
                { k: 'المعلمون', v: fmt(agg?.nTeachers ?? teachers.length), to: '/teachers' },
              ].map((x) => {
                const inner = (
                  <>
                    <p className="font-display num text-lg font-bold text-[#E8D6A8]">{x.v}</p>
                    <p className="mt-0.5 text-[10px] text-[#E8DFC8]/70">{x.k}</p>
                  </>
                )
                return x.to ? (
                  <Link key={x.k} to={x.to} className="bg-[#04241B]/60 px-2 py-2.5 text-center transition-colors hover:bg-[#0B4F3A]/70">
                    {inner}
                  </Link>
                ) : (
                  <div key={x.k} className="bg-[#04241B]/60 px-2 py-2.5 text-center">
                    {inner}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── headline statistics ──────────────────────────── */}
      <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        <Stat
          icon={Users}
          label="إجمالي الطلاب"
          value={fmt(agg?.nStudents ?? students.length)}
          hint={`${fmt(students.filter((s) => s.status === 'منتظم').length)} منتظم في الحلقات`}
          delay={0}
        />
        <Stat
          icon={GraduationCap}
          label="المعلمون والمعلمات"
          value={fmt(agg?.nTeachers ?? teachers.length)}
          hint={`${fmt(teachers.filter((t) => String(t.role).includes('معلمة')).length)} معلمة · ${fmt(
            teachers.filter((t) => !String(t.role).includes('معلمة')).length,
          )} معلم`}
          tone="gold"
          delay={70}
        />
        <Stat
          icon={CalendarCheck2}
          label="حضور اليوم"
          value={todayTotal ? `${fmt(todayPresent)} / ${fmt(todayTotal)}` : '—'}
          hint={
            todayTotal
              ? 'تم تسجيل حضور اليوم'
              : lastDay
                ? `لم يُسجَّل اليوم · آخر تسجيل ${shortDate(lastDay)}: ${fmt(lastPresent)} حاضر`
                : 'لم يُسجَّل الحضور بعد'
          }
          delay={140}
        />
        <Stat
          icon={Wallet}
          label="إيرادات الشهر"
          value={money(agg?.collected ?? 0)}
          hint={`${fmt(payments.filter((p) => p.status === 'مدفوع').length)} دفعة محصّلة`}
          tone="gold"
          delay={210}
        />
        <Stat
          icon={AlertTriangle}
          label="اشتراكات معلقة"
          value={money(agg?.due ?? 0)}
          hint={`${fmt(payments.filter((p) => p.status !== 'مدفوع').length)} اشتراك بحاجة متابعة`}
          tone="clay"
          delay={280}
        />
      </div>

      {/* ── charts + quick actions ───────────────────────── */}
      <div className="mb-7 grid gap-4 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionTitle
            title="حركة الإيرادات الشهرية"
            subtitle="مجموع الاشتراكات المحصّلة في كل شهر دراسي"
            action={<Badge tone="gold">آخر 6 أشهر</Badge>}
          />
          <Chart spec={revenueSpec} />
        </Card>

        <Card className="p-4 md:p-5">
          <SectionTitle title="إجراءات سريعة" subtitle="أكثر المهام تكراراً في المجمع" />
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map((q) => {
              const Icon = q.icon
              return (
                <Link
                  key={q.to}
                  to={q.to}
                  className="group flex flex-col gap-2 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-3 transition-colors hover:border-[#0B4F3A]/40 hover:bg-[#F8F3E6]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C6A35D]/35 bg-gradient-to-bl from-[#E8D6A8]/60 to-[#C6A35D]/15 text-[#0B4F3A]">
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <span className="text-[11.5px] font-medium leading-tight text-[#332D24]">{q.label}</span>
                </Link>
              )
            })}
          </div>
        </Card>
      </div>

      <div className="mb-7 grid gap-4 lg:grid-cols-3">
        <Card className="p-4 md:p-5 lg:col-span-2">
          <SectionTitle
            title="منحنى الحضور والغياب"
            subtitle="عدد الحضور والغياب المسجّل في كل شهر"
            action={<Badge tone="green">حتى {monthLabel(monthly[monthly.length - 1]?.month)}</Badge>}
          />
          <Chart spec={attendanceSpec} />
          <div className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2">
            {[
              { k: 'حاضر', v: fmt(monthRate.present), tone: 'text-[#0B4F3A]' },
              { k: 'متأخر', v: fmt(monthRate.late), tone: 'text-[#9A8452]' },
              { k: 'غائب', v: fmt(monthRate.absent), tone: 'text-[#A8442F]' },
            ].map((x) => (
              <div key={x.k} className="rounded-xl border border-[#C6A35D]/25 bg-[#FFFDF7]/70 px-1.5 py-2 text-center sm:px-3">
                <p className={`font-display num text-base font-bold sm:text-lg ${x.tone}`}>{x.v}</p>
                <p className="text-[10px] leading-tight text-[#6E6453] sm:text-[10.5px]">{x.k}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4 md:p-5">
          <SectionTitle title="حالة الاشتراكات" subtitle="توزيع اشتراكات الشهر" />
          {(agg?.byStatus || []).length ? (
            <Chart spec={statusSpec} />
          ) : (
            <div className="py-10 text-center text-xs text-[#8A7B5E]">جارٍ تحميل بيانات الاشتراكات…</div>
          )}
          <div className="mt-4 space-y-2">
            {(agg?.byStatus || []).map((g) => (
              <div key={g.key} className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 text-[#332D24]">
                  <Diamond />
                  {g.key}
                </span>
                <span className="num font-semibold text-[#0B4F3A]">{fmt(g.count)} اشتراك</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* ── activity + latest students ───────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 md:p-5">
          <SectionTitle
            title="أحدث الأنشطة"
            subtitle="آخر ما جرى في المجمع من واقع السجلات"
            action={
              <Link to="/finance" className="flex items-center gap-1 text-[11.5px] font-medium text-[#0B4F3A]">
                عرض الكل <ArrowUpLeft className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <ul className="space-y-2.5">
            {activity.map((a) => {
              const Icon = a.icon
              return (
                <li key={a.key} className="flex items-start gap-3 rounded-xl border border-[#C6A35D]/20 bg-[#FFFDF7]/60 px-3 py-2.5">
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                      a.tone === 'gold'
                        ? 'border-[#C6A35D]/40 bg-[#C6A35D]/[0.12] text-[#8A6C2C]'
                        : 'border-[#0B4F3A]/20 bg-[#0B4F3A]/[0.08] text-[#0B4F3A]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium text-[#332D24]">{a.title}</p>
                    <p className="truncate text-[11px] text-[#8A7B5E]">{a.meta}</p>
                  </div>
                  <span className="shrink-0 text-[10.5px] text-[#A99E8A]">{shortDate(a.date)}</span>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card className="p-4 md:p-5">
          <SectionTitle
            title="أحدث الطلاب المسجلين"
            subtitle="انضموا إلى حلقات المجمع حديثاً"
            action={
              <Link to="/students" className="flex items-center gap-1 text-[11.5px] font-medium text-[#0B4F3A]">
                إدارة الطلاب <ArrowUpLeft className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <ul className="divide-y divide-[#C6A35D]/20">
            {latestStudents.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={s.name} size={38} tone={s.status === 'منتظم' ? 'green' : 'gold'} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[#332D24]">{s.name}</p>
                  <p className="truncate text-[11px] text-[#8A7B5E]">
                    {s.level} · {s.teacherName}
                  </p>
                </div>
                <div className="hidden w-24 shrink-0 sm:block">
                  <Progress value={((s.juz || 0) / 30) * 100} />
                  <p className="mt-1 text-[10px] text-[#8A7B5E]">{fmt(s.juz)} جزء</p>
                </div>
                <Badge tone={s.status === 'منتظم' ? 'green' : 'red'} className="shrink-0">
                  {s.status}
                </Badge>
              </li>
            ))}
          </ul>

          <GoldDivider className="my-4" />

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#0B4F3A]/15 bg-[#0B4F3A]/5 px-3 py-3">
            <div className="flex items-center gap-2 text-[12px] text-[#0B4F3A]">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.7} />
              نسبة حضور الشهر الحالي
            </div>
            <span className="font-display num text-lg font-bold text-[#0B4F3A]">{monthRate.pct}%</span>
          </div>
        </Card>
      </div>

      {/* ── accounts / roles / login activity (demo data) ─── */}
      <div className="mt-7 grid gap-4 xl:grid-cols-3">
        <Card className="min-w-0 overflow-hidden p-4 md:p-5 xl:col-span-2">
          <SectionTitle
            title="المستخدمون والأدوار"
            subtitle={`${fmt(users.length)} حساب تجريبي · ${fmt(activeUsers)} نشط · ${fmt(
              users.filter((u) => u.twoFactor).length,
            )} بتوثيق ثنائي`}
            action={<Badge tone="gold">بيانات تجريبية</Badge>}
          />
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full min-w-[520px] border-separate border-spacing-y-1 text-right">
              <thead>
                <tr className="text-[10.5px] uppercase tracking-wide text-[#9A8F7C]">
                  <th className="px-2 py-1 font-medium">المستخدم</th>
                  <th className="px-2 py-1 font-medium">الدور</th>
                  <th className="px-2 py-1 font-medium">الحالة</th>
                  <th className="px-2 py-1 font-medium">آخر دخول</th>
                </tr>
              </thead>
              <tbody>
                {[...users]
                  .sort((a, b) => String(b.lastLogin || '').localeCompare(String(a.lastLogin || '')))
                  .slice(0, 8)
                  .map((user) => {
                    const status = USER_STATUS[user.status] || USER_STATUS.pending
                    return (
                      <tr key={user.id} className="bg-[#FFFDF7]/70">
                        <td className="rounded-s-lg px-2 py-2">
                          <div className="flex items-center gap-2">
                            <Avatar name={user.fullName} size={30} tone={user.role === 'teacher' ? 'gold' : 'green'} />
                            <div className="min-w-0">
                              <p className="truncate text-[12px] font-semibold text-[#332D24]">{user.fullName}</p>
                              <p dir="ltr" className="truncate text-[10.5px] text-[#8A7B5E]">
                                {user.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-2">
                          <Badge tone={ROLE_TONE[user.role] || 'muted'}>
                            {ROLE_LABEL[user.role] ?? user.role}
                          </Badge>
                        </td>
                        <td className="px-2 py-2">
                          <Badge tone={status.tone}>{status.label}</Badge>
                        </td>
                        <td className="rounded-e-lg px-2 py-2 text-[11px] text-[#6E6453]">
                          {momentLabel(user.lastLogin)}
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[10.5px] text-[#9A8F7C]">
            <KeyRound className="h-3 w-3" />
            كلمات المرور تجريبية فقط — تُستبدل بجدول المستخدمين الحقيقي عند ربط قاعدة البيانات.
          </p>
        </Card>

        <Card className="p-4 md:p-5">
          <SectionTitle
            title="سجل الدخول"
            subtitle={`${fmt(successLogins)} دخول ناجح · ${fmt(failedLogins)} محاولة فاشلة`}
            action={<Badge tone="green">مباشر</Badge>}
          />
          <ul className="space-y-2">
            {logins.slice(0, 6).map((entry) => (
              <li
                key={entry.id}
                className="flex items-start gap-2.5 rounded-xl border border-[#C6A35D]/20 bg-[#FFFDF7]/60 px-2.5 py-2"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                    entry.result === 'success'
                      ? 'border-[#0B4F3A]/20 bg-[#0B4F3A]/[0.08] text-[#0B4F3A]'
                      : 'border-[#A8442F]/25 bg-[#A8442F]/10 text-[#A8442F]'
                  }`}
                >
                  <Fingerprint className="h-3.5 w-3.5" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-[#332D24]">{entry.userName}</p>
                  <p className="truncate text-[10.5px] text-[#8A7B5E]">
                    {entry.device} · {entry.location}
                  </p>
                  <p dir="ltr" className="truncate text-[10px] text-[#A99E8A]">
                    {entry.ip}
                  </p>
                </div>
                <div className="shrink-0 text-left">
                  <Badge tone={entry.result === 'success' ? 'green' : 'red'}>
                    {entry.result === 'success' ? 'ناجح' : 'فاشل'}
                  </Badge>
                  <p className="mt-1 text-[10px] text-[#A99E8A]">{momentLabel(entry.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* ── role / permission matrix ─────────────────────── */}
      <Card className="mt-4 p-4 md:p-5">
        <SectionTitle
          title="مصفوفة الأدوار والصلاحيات"
          subtitle="الصلاحيات الممنوحة لكل دور في البيانات التجريبية — جاهزة للربط بنظام RBAC الحقيقي"
          action={<Badge tone="gold">RBAC</Badge>}
        />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {ROLE_DEFINITIONS.map((def) => {
            const count = users.filter((u) => u.role === def.role).length
            return (
              <div
                key={def.role}
                className="rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7]/70 px-3 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12.5px] font-bold text-[#0B4F3A]">{def.label}</p>
                  <Badge tone={def.tone}>{fmt(count)} مستخدم</Badge>
                </div>
                <p className="mt-1 text-[10.5px] leading-relaxed text-[#8A7B5E]">{def.description}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {def.permissions.slice(0, 5).map((permission) => (
                    <span
                      key={permission}
                      className="rounded-md border border-[#0B4F3A]/12 bg-[#0B4F3A]/[0.05] px-1.5 py-0.5 text-[10px] text-[#0B4F3A]"
                    >
                      {permissionLabel(permission)}
                    </span>
                  ))}
                  {def.permissions.length > 5 && (
                    <span className="rounded-md border border-[#C6A35D]/40 bg-[#C6A35D]/10 px-1.5 py-0.5 text-[10px] text-[#8A6C2C]">
                      +{def.permissions.length - 5}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}



