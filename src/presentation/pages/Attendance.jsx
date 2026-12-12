import { useEffect, useMemo, useState } from 'react'
import { CalendarCheck2, Check, Save, Users, Clock, UserX, ChevronRight, ChevronLeft, Info } from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import { Card, PageHeader, SectionTitle, Badge, Btn, Avatar, EmptyState, Stat } from '@presentation/components/UI'
import { Diamond, GoldDivider } from '@presentation/components/Ornament'
import { fmt, todayISO, arabicDate, shortDate, LEVELS } from '@application/utils/formatters'

const STATES = [
  { key: 'حاضر', icon: Check, on: 'bg-[#0B4F3A] text-[#F8F5EC] border-[#0B4F3A]' },
  { key: 'متأخر', icon: Clock, on: 'bg-[#C6A35D] text-[#2A2418] border-[#B4914C]' },
  { key: 'غائب', icon: UserX, on: 'bg-[#A8442F] text-[#FBF3EE] border-[#8E3927]' },
]

export default function Attendance() {
  const [date, setDate] = useState(todayISO())
  const [level, setLevel] = useState('all')
  const [marks, setMarks] = useState({})
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const attendanceFilters = useMemo(() => ({ date }), [date])

  const { data: studentRows, loading } = useLiveShared('students', { order: 'name' })
  const { data: recordRows } = useLiveShared('attendance', { filters: attendanceFilters })
  const { data: allRows } = useLiveShared('attendance')

  const students = studentRows || []
  const records = recordRows || []
  const all = allRows || []

  const levels = useMemo(
    () => Array.from(new Set([...LEVELS, ...students.map((s) => s.level)].filter(Boolean))),
    [students],
  )

  const visible = useMemo(
    () => (level === 'all' ? students : students.filter((s) => s.level === level)),
    [students, level],
  )

  const sig = useMemo(
    () => `${date}|${students.map((s) => s.id).join(',')}|${records.map((r) => `${r.studentId}:${r.status}`).join(',')}`,
    [date, students, records],
  )

  useEffect(() => {
    const next = {}
    students.forEach((s) => {
      const found = records.find((r) => r.studentId === s.id)
      next[s.id] = found?.status || 'حاضر'
    })
    setMarks(next)
    setNotice('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])

  const counts = useMemo(() => {
    const base = { حاضر: 0, متأخر: 0, غائب: 0 }
    visible.forEach((s) => {
      const st = marks[s.id] || 'حاضر'
      base[st] += 1
    })
    return base
  }, [visible, marks])

  const recorded = records.length > 0
  const lastSavedDay = useMemo(() => {
    const dates = all.map((r) => r.date).filter(Boolean).sort()
    return dates.length ? dates[dates.length - 1] : null
  }, [all])

  function shift(days) {
    const d = new Date(date)
    d.setDate(d.getDate() + days)
    setDate(d.toISOString().slice(0, 10))
  }

  async function save() {
    setSaving(true)
    setNotice('')
    const rows = visible.map((s) => ({
      id: `att-${date}-${s.id}`,
      studentId: s.id,
      studentName: s.name,
      level: s.level,
      teacherName: s.teacherName || '',
      date,
      status: marks[s.id] || 'حاضر',
    }))
    try {
      await db.insertManyShared('attendance', rows, { idField: 'id', visibleTo: 'public' })
      setNotice(`تم حفظ حضور ${fmt(rows.length)} طالباً بتاريخ ${arabicDate(date)}`)
    } catch (e) {
      setNotice(e?.say || 'تعذّر حفظ الحضور، يرجى المحاولة مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  function markAll(status) {
    const next = { ...marks }
    visible.forEach((s) => {
      next[s.id] = status
    })
    setMarks(next)
  }

  return (
    <div>
      <PageHeader
        eyebrow="المتابعة اليومية"
        title="الحضور والغياب للطلاب"
        subtitle="سجّل حضور الحلقة في دقائق: اختر اليوم والحلقة، ثم حدّد حالة كل طالب. يُحفظ السجل ليومه ويمكن تعديله لاحقاً."
        actions={
          <div className="flex items-center gap-2 rounded-xl border border-[#C6A35D]/40 bg-[#FFFDF7] px-1.5 py-1">
            <button onClick={() => shift(-1)} aria-label="اليوم السابق" className="p-1.5 text-[#0B4F3A]">
              <ChevronRight className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent px-1 text-[12.5px] text-[#332D24] focus:outline-none"
            />
            <button onClick={() => shift(1)} aria-label="اليوم التالي" className="p-1.5 text-[#0B4F3A]">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <Btn variant="quiet" size="sm" onClick={() => setDate(todayISO())}>
              اليوم
            </Btn>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Users} label="طلاب الحلقة" value={fmt(visible.length)} hint={level === 'all' ? 'جميع الحلقات' : level} />
        <Stat icon={Check} label="حاضر" value={fmt(counts.حاضر)} tone="green" delay={60} hint="حسب التحديد الحالي" />
        <Stat icon={Clock} label="متأخر" value={fmt(counts.متأخر)} tone="gold" delay={120} hint="حسب التحديد الحالي" />
        <Stat icon={UserX} label="غائب" value={fmt(counts.غائب)} tone="clay" delay={180} hint="حسب التحديد الحالي" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C6A35D]/25 px-4 py-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setLevel('all')}
                className={`rounded-lg border px-3 py-1.5 text-[12px] transition-colors ${
                  level === 'all'
                    ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]'
                    : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453]'
                }`}
              >
                كل الحلقات
              </button>
              {levels.map((l) => (
                <button
                  key={l}
                  onClick={() => setLevel(l)}
                  className={`rounded-lg border px-3 py-1.5 text-[12px] transition-colors ${
                    level === l
                      ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]'
                      : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Btn variant="ghost" size="sm" onClick={() => markAll('حاضر')}>
                تحضير الجميع
              </Btn>
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#F8F3E6]/60 px-4 py-2 text-[11.5px] text-[#8A7B5E]">
            <span>{arabicDate(date)}</span>
            {recorded ? (
              <Badge tone="green">سجل محفوظ — {fmt(records.length)} طالب</Badge>
            ) : (
              <Badge tone="gold">سجل جديد</Badge>
            )}
          </div>

          {loading && !students.length ? (
            <div className="py-14 text-center text-xs text-[#8A7B5E]">جارٍ تحميل الطلاب…</div>
          ) : visible.length === 0 ? (
            <div className="p-4">
              <EmptyState icon={Users} title="لا يوجد طلاب في هذه الحلقة" note="اختر حلقة أخرى أو أضف طالباً من صفحة الطلاب." />
            </div>
          ) : (
            <ul className="divide-y divide-[#C6A35D]/20">
              {visible.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <Avatar name={s.name} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-[#332D24]">{s.name}</p>
                    <p className="truncate text-[10.5px] text-[#8A7B5E]">
                      {s.level} · {s.teacherName || 'بدون معلم'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {STATES.map((st) => {
                      const active = (marks[s.id] || 'حاضر') === st.key
                      const Icon = st.icon
                      return (
                        <button
                          key={st.key}
                          onClick={() => setMarks((m) => ({ ...m, [s.id]: st.key }))}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11.5px] transition-colors ${
                            active ? st.on : 'border-[#C6A35D]/35 bg-[#FFFDF7] text-[#8A7B5E] hover:border-[#C6A35D]/70'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                          <span className="hidden sm:inline">{st.key}</span>
                        </button>
                      )
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[#C6A35D]/30 bg-[#F8F3E6]/90 px-4 py-3 backdrop-blur">
            <p className="text-[11.5px] text-[#6E6453]">
              حاضر {fmt(counts.حاضر)} · متأخر {fmt(counts.متأخر)} · غائب {fmt(counts.غائب)}
            </p>
            <Btn onClick={save} disabled={saving || !visible.length}>
              <Save className="h-4 w-4" />
              {saving ? 'جارٍ الحفظ…' : 'حفظ الحضور'}
            </Btn>
          </div>
        </Card>

        <div className="space-y-4">
          {notice && (
            <div className="rounded-xl border border-[#0B4F3A]/25 bg-[#0B4F3A]/[0.06] px-3 py-2.5 text-[12px] text-[#0B4F3A]">
              {notice}
            </div>
          )}

          <Card className="p-4">
            <SectionTitle title="آخر سجل حضور" subtitle="أحدث يوم تم توثيقه" />
            {lastSavedDay ? (
              <>
                <p className="font-display text-[15px] font-semibold text-[#0B4F3A]">{arabicDate(lastSavedDay)}</p>
                <div className="mt-3 space-y-2">
                  {['حاضر', 'متأخر', 'غائب'].map((st) => {
                    const n = all.filter((r) => r.date === lastSavedDay && r.status === st).length
                    const total = all.filter((r) => r.date === lastSavedDay).length || 1
                    return (
                      <div key={st}>
                        <div className="mb-1 flex items-center justify-between text-[11.5px]">
                          <span className="text-[#6E6453]">{st}</span>
                          <span className="num font-semibold text-[#332D24]">{fmt(n)}</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#332D24]/10">
                          <div
                            className={`h-full rounded-full ${
                              st === 'حاضر' ? 'bg-[#0B4F3A]' : st === 'متأخر' ? 'bg-[#C6A35D]' : 'bg-[#A8442F]'
                            }`}
                            style={{ width: `${Math.round((n / total) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <p className="text-[12px] text-[#8A7B5E]">لم يُسجَّل حضور بعد.</p>
            )}
            <GoldDivider className="my-4" />
            <div className="flex gap-2.5 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" strokeWidth={1.8} />
              <p className="text-[11px] leading-relaxed text-[#6E6453]">
                حضور الطالب مرتبط بحلقته ومعلمه، ويظهر في تقرير الحضور الشهري وفي بوابة ولي الأمر.
              </p>
            </div>
          </Card>

          <Card className="p-4">
            <SectionTitle title="توزيع الحلقات" subtitle="عدد الطلاب في كل حلقة" />
            <ul className="space-y-2">
              {levels.map((l) => {
                const n = students.filter((s) => s.level === l).length
                return (
                  <li key={l} className="flex items-center justify-between text-[12px]">
                    <span className="flex items-center gap-2 text-[#332D24]">
                      <Diamond />
                      {l}
                    </span>
                    <span className="num font-semibold text-[#0B4F3A]">{fmt(n)}</span>
                  </li>
                )
              })}
            </ul>
            <div className="mt-3 flex items-center gap-2 text-[10.5px] text-[#A99E8A]">
              <CalendarCheck2 className="h-3.5 w-3.5" />
              آخر تحديث للقائمة: {shortDate(todayISO())}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}



