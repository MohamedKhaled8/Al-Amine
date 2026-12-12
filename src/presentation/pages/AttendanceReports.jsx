import { useEffect, useMemo, useState } from 'react'
import { Activity, CheckCircle2, UserX, Clock, AlertTriangle, Users } from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import Chart from '@presentation/components/Chart'
import { Card, PageHeader, SectionTitle, Badge, Stat, Select, Progress, Avatar, EmptyState } from '@presentation/components/UI'
import { Diamond, GoldDivider, Frieze } from '@presentation/components/Ornament'
import { fmt, rate, monthLabel, LEVELS } from '@application/utils/formatters'

function shortName(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).join(' ')
}

export default function AttendanceReports() {
  const { data: summaryRows, loading } = useLiveShared('attendanceSummary')
  const summary = summaryRows || []

  const months = useMemo(
    () => Array.from(new Set(summary.map((r) => r.month).filter(Boolean))).sort(),
    [summary],
  )

  const [month, setMonth] = useState('all')
  const [level, setLevel] = useState('all')

  const levels = useMemo(
    () => Array.from(new Set([...LEVELS, ...summary.map((r) => r.level)].filter(Boolean))),
    [summary],
  )

  const rows = useMemo(
    () =>
      summary.filter((r) => {
        if (month !== 'all' && r.month !== month) return false
        if (level !== 'all' && r.level !== level) return false
        return true
      }),
    [summary, month, level],
  )

  const [byLevel, setByLevel] = useState([])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const filters = {}
        if (month !== 'all') filters.month = month
        const [present, absent] = await Promise.all([
          db.groupByShared('attendanceSummary', 'level', { agg: 'sum', field: 'present', filters }),
          db.groupByShared('attendanceSummary', 'level', { agg: 'sum', field: 'absent', filters }),
        ])
        if (!alive) return
        const map = new Map()
        ;(present || []).forEach((g) => map.set(g.key, { key: g.key, present: g.value || 0, absent: 0 }))
        ;(absent || []).forEach((g) => {
          const cur = map.get(g.key) || { key: g.key, present: 0, absent: 0 }
          cur.absent = g.value || 0
          map.set(g.key, cur)
        })
        setByLevel(Array.from(map.values()).filter((x) => x.key))
      } catch {
        if (alive) setByLevel([])
      }
    })()
    return () => {
      alive = false
    }
  }, [month, summary.length])

  const totals = useMemo(() => {
    const present = rows.reduce((a, r) => a + (r.present || 0), 0)
    const absent = rows.reduce((a, r) => a + (r.absent || 0), 0)
    const late = rows.reduce((a, r) => a + (r.late || 0), 0)
    return { present, absent, late, pct: rate(present, absent, late) }
  }, [rows])

  const weak = useMemo(
    () => rows.filter((r) => rate(r.present, r.absent, r.late) < 80).sort((a, b) => rate(a.present, a.absent, a.late) - rate(b.present, b.absent, b.late)),
    [rows],
  )

  const levelSpec = {
    kind: 'bar',
    labels: byLevel.map((l) => l.key.replace('حلقة ', '')),
    series: [
      { name: 'حاضر', data: byLevel.map((l) => l.present), color: '#0B4F3A' },
      { name: 'غائب', data: byLevel.map((l) => l.absent), color: '#C6A35D' },
    ],
    options: { stacked: true },
  }

  const studentSpec = {
    kind: 'bar',
    labels: rows.map((r) => shortName(r.studentName)),
    series: [{ name: 'أيام الحضور', data: rows.map((r) => r.present || 0), color: '#187C60' }],
  }

  return (
    <div>
      <PageHeader
        eyebrow="الإحصاء الشهري"
        title="تقارير الحضور الشهرية والإحصائيات"
        subtitle="ملخص حضور كل طالب في الشهر: الأيام الحاضرة، الغياب، والتأخر — مع تحليل حسب الحلقة وقائمة الطلاب الذين يحتاجون متابعة."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-auto py-2">
              <option value="all">كل الأشهر</option>
              {months.map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </Select>
            <Select value={level} onChange={(e) => setLevel(e.target.value)} className="w-auto py-2">
              <option value="all">كل الحلقات</option>
              {levels.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={CheckCircle2} label="نسبة الحضور" value={`${totals.pct}%`} hint="من إجمالي الأيام المسجلة" />
        <Stat icon={Users} label="أيام الحضور" value={fmt(totals.present)} tone="green" delay={60} hint={`${fmt(rows.length)} طالب`} />
        <Stat icon={UserX} label="أيام الغياب" value={fmt(totals.absent)} tone="clay" delay={120} hint="في الشهر المحدد" />
        <Stat icon={Clock} label="التأخر" value={fmt(totals.late)} tone="gold" delay={180} hint="حالات تأخر مسجلة" />
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-3">
        <Card className="p-4 md:p-5">
          <SectionTitle title="الحضور حسب الحلقة" subtitle="حاضر مقابل غائب" action={<Frieze className="h-2.5 w-16 text-[#C6A35D]/60" />} />
          {byLevel.length ? <Chart spec={levelSpec} /> : <div className="py-10 text-center text-xs text-[#8A7B5E]">لا توجد بيانات</div>}
        </Card>

        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionTitle title="أيام الحضور لكل طالب" subtitle="خلال الشهر المحدد" action={<Badge tone="gold">{month === 'all' ? 'كل الأشهر' : monthLabel(month)}</Badge>} />
          {rows.length ? <Chart spec={studentSpec} /> : <div className="py-10 text-center text-xs text-[#8A7B5E]">لا توجد بيانات</div>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#C6A35D]/25 px-4 py-3">
            <SectionTitle title="كشف الحضور الشهري" className="mb-0" subtitle={`${fmt(rows.length)} طالب · ${month === 'all' ? 'كل الأشهر' : monthLabel(month)}`} />
            <Activity className="hidden h-4 w-4 text-[#C6A35D] sm:block" />
          </div>

          {loading && !summary.length ? (
            <div className="py-14 text-center text-xs text-[#8A7B5E]">جارٍ تحميل التقرير…</div>
          ) : rows.length === 0 ? (
            <div className="p-4">
              <EmptyState icon={Activity} title="لا توجد بيانات لهذا الشهر" note="اختر شهراً آخر أو حلقة أخرى." />
            </div>
          ) : (
            <ul className="divide-y divide-[#C6A35D]/20">
              {rows.map((r) => {
                const pct = rate(r.present, r.absent, r.late)
                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <Avatar name={r.studentName} size={34} tone={pct >= 90 ? 'green' : 'gold'} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-[#332D24]">{r.studentName}</p>
                      <p className="truncate text-[10.5px] text-[#8A7B5E]">{r.level}</p>
                    </div>
                    <div className="flex items-center gap-2 text-[10.5px]">
                      <span className="num rounded-md bg-[#0B4F3A]/10 px-1.5 py-0.5 font-semibold text-[#0B4F3A]">
                        {fmt(r.present)} حاضر
                      </span>
                      <span className="num rounded-md bg-[#C6A35D]/15 px-1.5 py-0.5 text-[#8A6C2C]">{fmt(r.late)} متأخر</span>
                      <span className="num rounded-md bg-[#A8442F]/10 px-1.5 py-0.5 text-[#A8442F]">{fmt(r.absent)} غائب</span>
                    </div>
                    <div className="flex w-24 shrink-0 items-center gap-2">
                      <Progress value={pct} tone={pct >= 90 ? 'emerald' : 'gold'} />
                      <span className="num text-[10.5px] font-semibold text-[#332D24]">{pct}%</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <SectionTitle title="طلاب يحتاجون متابعة" subtitle="نسبة حضور أقل من 80%" />
            {weak.length === 0 ? (
              <p className="flex items-center gap-2 rounded-xl border border-[#0B4F3A]/20 bg-[#0B4F3A]/[0.06] px-3 py-2.5 text-[11.5px] text-[#0B4F3A]">
                <CheckCircle2 className="h-4 w-4" /> جميع الطلاب في نطاق حضور جيد.
              </p>
            ) : (
              <ul className="space-y-2">
                {weak.map((r) => {
                  const pct = rate(r.present, r.absent, r.late)
                  return (
                    <li key={r.id} className="flex items-center gap-2.5 rounded-xl border border-[#A8442F]/15 bg-[#A8442F]/[0.05] px-3 py-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#A8442F]" strokeWidth={1.8} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] font-medium text-[#332D24]">{r.studentName}</p>
                        <p className="truncate text-[10px] text-[#8A7B5E]">{r.level}</p>
                      </div>
                      <span className="num text-[11px] font-bold text-[#A8442F]">{pct}%</span>
                    </li>
                  )
                })}
              </ul>
            )}
            <GoldDivider className="my-4" />
            <p className="text-[11px] leading-relaxed text-[#6E6453]">
              المتابعة تكون بالتواصل الإداري مع ولي الأمر، ولا تُرسل إشعارات تلقائية عند الغياب.
            </p>
          </Card>

          <Card className="p-4">
            <SectionTitle title="ملخص الحلقة" subtitle="توزيع الحضور" />
            <ul className="space-y-2">
              {byLevel.map((l) => {
                const t = l.present + l.absent || 1
                return (
                  <li key={l.key} className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-2 text-[#332D24]">
                      <Diamond />
                      {l.key}
                    </span>
                    <span className="num font-semibold text-[#0B4F3A]">{Math.round((l.present / t) * 100)}%</span>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}



