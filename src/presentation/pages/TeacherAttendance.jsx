import { useMemo } from 'react'
import { BookOpenCheck, Clock, CheckCircle2, UserX, Info, TrendingUp } from 'lucide-react'

import { useLiveShared } from '@application/hooks/useCollection'
import Chart from '@presentation/components/Chart'
import { Card, PageHeader, SectionTitle, Badge, Avatar, Progress, Stat, EmptyState } from '@presentation/components/UI'
import { Diamond, GoldDivider, Frieze } from '@presentation/components/Ornament'
import { fmt, monthLabel } from '@application/utils/formatters'

function shortName(name = '') {
  const parts = name.split(' ').filter(Boolean)
  return parts.slice(0, 2).join(' ')
}

export default function TeacherAttendance() {
  const { data: sessionRows, loading } = useLiveShared('teacherSessions', { order: 'name' })
  const { data: statRows } = useLiveShared('monthlyStats', { order: 'month' })

  const sessions = sessionRows || []
  const monthly = statRows || []

  const totals = useMemo(() => {
    const planned = sessions.reduce((a, s) => a + (s.planned || 0), 0)
    const attended = sessions.reduce((a, s) => a + (s.attended || 0), 0)
    const absent = sessions.reduce((a, s) => a + (s.absent || 0), 0)
    return { planned, attended, absent, pct: planned ? Math.round((attended / planned) * 100) : 0 }
  }, [sessions])

  const spec = {
    kind: 'bar',
    labels: sessions.map((s) => shortName(s.name)),
    series: [
      { name: 'حصص مخططة', data: sessions.map((s) => s.planned || 0), color: '#C6A35D' },
      { name: 'حصص منفذة', data: sessions.map((s) => s.attended || 0), color: '#0B4F3A' },
    ],
  }

  const trendSpec = {
    kind: 'line',
    labels: monthly.map((m) => m.label),
    series: [{ name: 'حصص منفذة شهرياً', data: monthly.map((m) => m.sessions || 0), color: '#187C60' }],
  }

  return (
    <div>
      <PageHeader
        eyebrow="متابعة الكادر"
        title="حضور المعلمين وعدد الحصص"
        subtitle="حضور المعلم يُحتسب من الحصص التعليمية الفعلية التي أُقيمت فعلاً — لا من الحضور اليومي — ليعكس الالتزام الحقيقي بجدول الحلقات."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={BookOpenCheck} label="حصص مخططة" value={fmt(totals.planned)} hint="إجمالي الشهر" />
        <Stat icon={CheckCircle2} label="حصص منفذة" value={fmt(totals.attended)} tone="green" delay={60} hint="حسب سجل الحصص" />
        <Stat icon={UserX} label="حصص غير منفذة" value={fmt(totals.absent)} tone="clay" delay={120} hint="بحاجة متابعة" />
        <Stat icon={TrendingUp} label="نسبة الالتزام" value={`${totals.pct}%`} tone="gold" delay={180} hint="منفذة ÷ مخططة" />
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionTitle
            title="الحصص لكل معلم"
            subtitle="المخطط مقابل المنفذ خلال الشهر الحالي"
            action={<Badge tone="gold">الشهر الحالي</Badge>}
          />
          <Chart spec={spec} />
        </Card>

        <Card className="p-4 md:p-5">
          <SectionTitle title="اتجاه الحصص المنفذة" subtitle="على مدى الأشهر الستة الماضية" />
          <Chart spec={trendSpec} />
          <GoldDivider className="my-4" />
          <div className="flex gap-2.5 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" strokeWidth={1.8} />
            <p className="text-[11px] leading-relaxed text-[#6E6453]">
              تُسجَّل الحصة عند إقامتها فعلياً، ويُبنى عليها تقرير الحضور الشهري للمعلمين.
            </p>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#C6A35D]/25 px-4 py-3">
          <SectionTitle title="سجل الحصص الشهري" className="mb-0" subtitle={`${fmt(sessions.length)} عضو في الكادر`} />
          <Frieze className="hidden h-2.5 w-24 text-[#C6A35D]/60 sm:block" />
        </div>

        {loading && !sessions.length ? (
          <div className="py-14 text-center text-xs text-[#8A7B5E]">جارٍ تحميل سجل الحصص…</div>
        ) : sessions.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={BookOpenCheck} title="لا توجد حصص مسجلة" note="أضف أعضاء الكادر أولاً من صفحة المعلمين." />
          </div>
        ) : (
          <>
            {/* phone cards */}
            <ul className="divide-y divide-[#C6A35D]/20 md:hidden">
              {sessions.map((s) => {
                const pct = s.planned ? Math.round((s.attended / s.planned) * 100) : 0
                return (
                  <li key={s.id} className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={s.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-semibold text-[#332D24]">{s.name}</p>
                        <p className="truncate text-[10.5px] text-[#8A7B5E]">
                          {s.role} · {s.halaqa}
                        </p>
                      </div>
                      <Badge tone={pct >= 90 ? 'green' : pct >= 80 ? 'gold' : 'red'}>{pct}%</Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <Progress value={pct} tone={pct >= 90 ? 'emerald' : 'gold'} />
                      <span className="num shrink-0 text-[10.5px] text-[#8A7B5E]">
                        {fmt(s.attended)}/{fmt(s.planned)}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>

            {/* desktop table */}
            <div className="hidden md:block">
              <table className="w-full text-start text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#C6A35D]/25 bg-[#F8F3E6]/60 text-[11px] text-[#8A7B5E]">
                    <th className="px-4 py-2.5 text-start font-medium">المعلم</th>
                    <th className="px-3 py-2.5 text-start font-medium">التخصص</th>
                    <th className="px-3 py-2.5 text-start font-medium">الحلقة</th>
                    <th className="px-3 py-2.5 text-center font-medium">مخططة</th>
                    <th className="px-3 py-2.5 text-center font-medium">منفذة</th>
                    <th className="px-3 py-2.5 text-center font-medium">غير منفذة</th>
                    <th className="px-4 py-2.5 text-start font-medium">نسبة الالتزام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C6A35D]/20">
                  {sessions.map((s) => {
                    const pct = s.planned ? Math.round((s.attended / s.planned) * 100) : 0
                    return (
                      <tr key={s.id} className="transition-colors hover:bg-[#F8F3E6]/60">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={s.name} size={30} />
                            <span className="font-medium text-[#332D24]">{s.name}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[#6E6453]">{s.role}</td>
                        <td className="px-3 py-2.5 text-[#6E6453]">{s.halaqa}</td>
                        <td className="num px-3 py-2.5 text-center text-[#6E6453]">{fmt(s.planned)}</td>
                        <td className="num px-3 py-2.5 text-center font-semibold text-[#0B4F3A]">{fmt(s.attended)}</td>
                        <td className="num px-3 py-2.5 text-center text-[#A8442F]">{fmt(s.absent)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <Progress value={pct} tone={pct >= 90 ? 'emerald' : 'gold'} className="w-24" />
                            <span className="num text-[11px] font-semibold text-[#332D24]">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#C6A35D]/25 bg-[#F8F3E6]/50 px-4 py-2.5 text-[11px] text-[#8A7B5E]">
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#C6A35D]" />
            آخر تحديث للسجل: {monthLabel(monthly[monthly.length - 1]?.month || '')}
          </span>
          <span className="flex items-center gap-1.5">
            <Diamond />
            مجموع الحصص {fmt(totals.planned)}
          </span>
        </div>
      </Card>
    </div>
  )
}



