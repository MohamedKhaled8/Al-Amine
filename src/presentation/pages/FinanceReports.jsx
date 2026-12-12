import { useEffect, useMemo, useState } from 'react'
import { Wallet, TrendingUp, CalendarRange, Users, PieChart, Info } from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import Chart from '@presentation/components/Chart'
import { Card, PageHeader, SectionTitle, Badge, Stat, Progress } from '@presentation/components/UI'
import { Diamond, GoldDivider, Frieze } from '@presentation/components/Ornament'
import { fmt, money } from '@application/utils/formatters'

export default function FinanceReports() {
  const { data: statRows, loading } = useLiveShared('monthlyStats', { order: 'month' })
  const monthly = statRows || []

  const [methods, setMethods] = useState([])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const byMethod = await db.groupByShared('payments', 'method', { agg: 'sum', field: 'amount' })
        if (alive) setMethods((byMethod || []).filter((m) => m.key))
      } catch {
        if (alive) setMethods([])
      }
    })()
    return () => {
      alive = false
    }
  }, [monthly.length])

  const totals = useMemo(() => {
    const revenue = monthly.reduce((a, m) => a + (m.revenue || 0), 0)
    const best = monthly.reduce((a, m) => ((m.revenue || 0) > (a.revenue || 0) ? m : a), monthly[0] || {})
    return {
      revenue,
      avg: monthly.length ? Math.round(revenue / monthly.length) : 0,
      best,
      students: monthly.length ? monthly[monthly.length - 1].students || 0 : 0,
      sessions: monthly.reduce((a, m) => a + (m.sessions || 0), 0),
    }
  }, [monthly])

  const revenueSpec = {
    kind: 'bar',
    labels: monthly.map((m) => m.label),
    series: [{ name: 'الإيرادات', data: monthly.map((m) => m.revenue || 0), color: '#0B4F3A' }],
  }

  const studentsSpec = {
    kind: 'line',
    labels: monthly.map((m) => m.label),
    series: [{ name: 'عدد الطلاب', data: monthly.map((m) => m.students || 0), color: '#C6A35D' }],
  }

  const methodSpec = {
    kind: 'donut',
    labels: methods.map((m) => m.key),
    series: [{ name: 'المبالغ', data: methods.map((m) => m.value) }],
  }

  const maxRevenue = Math.max(1, ...monthly.map((m) => m.revenue || 0))

  return (
    <div>
      <PageHeader
        eyebrow="التقارير الإدارية"
        title="التقارير المالية الشهرية"
        subtitle="صورة تراكمية لإيرادات المجمع على مدى الأشهر الستة الماضية: الإيراد الشهري، نمو عدد الطلاب، وطرق الدفع."
        actions={<Badge tone="gold">آخر 6 أشهر دراسية</Badge>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Wallet} label="إجمالي الإيرادات" value={money(totals.revenue)} hint="مجموع الأشهر المعروضة" />
        <Stat icon={TrendingUp} label="متوسط الإيراد الشهري" value={money(totals.avg)} tone="gold" delay={60} hint={`${fmt(monthly.length)} أشهر`} />
        <Stat
          icon={CalendarRange}
          label="أعلى شهر"
          value={totals.best?.label || '—'}
          tone="gold"
          delay={120}
          hint={totals.best ? money(totals.best.revenue) : ''}
        />
        <Stat icon={Users} label="الطلاب المسجلون" value={fmt(totals.students)} delay={180} hint={`${fmt(totals.sessions)} حصة منفذة`} />
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionTitle
            title="الإيراد الشهري"
            subtitle="مجموع الاشتراكات المحصّلة في كل شهر"
            action={<Frieze className="h-2.5 w-20 text-[#C6A35D]/60" />}
          />
          <Chart spec={revenueSpec} />
        </Card>
        <Card className="p-4 md:p-5">
          <SectionTitle title="طرق الدفع" subtitle="توزيع المبالغ المحصّلة" />
          {methods.length ? <Chart spec={methodSpec} /> : <div className="py-10 text-center text-xs text-[#8A7B5E]">لا توجد بيانات كافية</div>}
          <GoldDivider className="my-4" />
          <ul className="space-y-2">
            {methods.map((m) => (
              <li key={m.key} className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 text-[#332D24]">
                  <Diamond />
                  {m.key}
                </span>
                <span className="num font-semibold text-[#0B4F3A]">{money(m.value)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionTitle title="نمو عدد الطلاب" subtitle="عدد الطلاب المسجلين في نهاية كل شهر" />
          <Chart spec={studentsSpec} />
        </Card>
        <Card className="p-4 md:p-5">
          <SectionTitle title="ملاحظات التقرير" subtitle="قراءة سريعة للأرقام" />
          <div className="space-y-3">
            <div className="flex gap-2.5 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" strokeWidth={1.8} />
              <p className="text-[11px] leading-relaxed text-[#6E6453]">
                إيراد الشهر الأعلى هو {totals.best?.label || '—'} بمبلغ {money(totals.best?.revenue || 0)}، بفارق{' '}
                {money((totals.best?.revenue || 0) - totals.avg)} عن المتوسط الشهري.
              </p>
            </div>
            <div className="flex gap-2.5 rounded-xl border border-[#0B4F3A]/20 bg-[#0B4F3A]/[0.06] px-3 py-2.5">
              <PieChart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B4F3A]" strokeWidth={1.8} />
              <p className="text-[11px] leading-relaxed text-[#0B4F3A]">
                التقرير مبني على سجلات الاشتراكات الشهرية، ويُحدَّث تلقائياً عند تسجيل أي دفعة جديدة.
              </p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#C6A35D]/25 px-4 py-3">
          <SectionTitle title="كشف الإيرادات الشهري" className="mb-0" subtitle="مقارنة الإيراد وعدد الطلاب" />
          <Badge tone="green">{fmt(monthly.length)} أشهر</Badge>
        </div>

        {loading && !monthly.length ? (
          <div className="py-14 text-center text-xs text-[#8A7B5E]">جارٍ تحميل التقرير…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-start text-[12.5px]">
              <thead>
                <tr className="border-b border-[#C6A35D]/25 bg-[#F8F3E6]/60 text-[11px] text-[#8A7B5E]">
                  <th className="px-4 py-2.5 text-start font-medium">الشهر</th>
                  <th className="px-3 py-2.5 text-start font-medium">الإيراد</th>
                  <th className="px-3 py-2.5 text-center font-medium">الطلاب</th>
                  <th className="px-3 py-2.5 text-center font-medium">الحصص</th>
                  <th className="px-3 py-2.5 text-center font-medium">الحضور</th>
                  <th className="px-4 py-2.5 text-start font-medium">المؤشر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6A35D]/20">
                {monthly.map((m) => (
                  <tr key={m.month} className="transition-colors hover:bg-[#F8F3E6]/60">
                    <td className="px-4 py-2.5 font-medium text-[#332D24]">
                      {m.label} <span className="text-[10.5px] text-[#A99E8A]">{m.month}</span>
                    </td>
                    <td className="num px-3 py-2.5 font-semibold text-[#0B4F3A]">{money(m.revenue)}</td>
                    <td className="num px-3 py-2.5 text-center text-[#6E6453]">{fmt(m.students)}</td>
                    <td className="num px-3 py-2.5 text-center text-[#6E6453]">{fmt(m.sessions)}</td>
                    <td className="num px-3 py-2.5 text-center text-[#6E6453]">
                      {fmt(m.present)} / {fmt((m.present || 0) + (m.absent || 0))}
                    </td>
                    <td className="px-4 py-2.5">
                      <Progress value={Math.round(((m.revenue || 0) / maxRevenue) * 100)} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#C6A35D]/30 bg-[#F8F3E6]/70 text-[12px] font-semibold text-[#0B4F3A]">
                  <td className="px-4 py-2.5">الإجمالي</td>
                  <td className="num px-3 py-2.5">{money(totals.revenue)}</td>
                  <td className="num px-3 py-2.5 text-center">{fmt(totals.students)}</td>
                  <td className="num px-3 py-2.5 text-center">{fmt(totals.sessions)}</td>
                  <td className="px-3 py-2.5 text-center">—</td>
                  <td className="px-4 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}



