import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UserPlus, Users, GraduationCap, Phone, CalendarDays, BookMarked, ChevronLeft, Wallet } from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import { useWide } from '@application/hooks/useWide'
import {
  Card,
  PageHeader,
  SectionTitle,
  Badge,
  Btn,
  Avatar,
  Progress,
  Modal,
  Field,
  Input,
  Select,
  EmptyState,
  Stat,
} from '@presentation/components/UI'
import { ArchWatermark, Diamond, GoldDivider } from '@presentation/components/Ornament'
import { fmt, money, arabicDate, todayISO, rate, LEVELS, paymentTone } from '@application/utils/formatters'

function StudentProfile({ student, summaryRow, payment }) {
  if (!student) {
    return (
      <EmptyState
        icon={Users}
        title="اختر طالباً من القائمة"
        note="سيظهر هنا ملفه الشخصي الكامل مع بيانات الحفظ والحضور والاشتراك."
      />
    )
  }

  const pct = rate(summaryRow?.present, summaryRow?.absent, summaryRow?.late)
  const juzPct = Math.min(100, Math.round(((student.juz || 0) / 30) * 100))

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#C6A35D]/40 bg-gradient-to-b from-[#FFFDF7] to-[#F7F2E5]">
      <div className="panel-emerald relative px-4 pb-6 pt-5">
        <ArchWatermark className="pointer-events-none absolute -left-8 -top-10 h-44 w-32 text-[#E8D6A8]/15" />
        <div className="relative flex items-center gap-3">
          <Avatar name={student.name} size={52} tone="gold" />
          <div className="min-w-0">
            <p className="font-display truncate text-[15px] font-bold text-[#F8F5EC]">{student.name}</p>
            <p className="mt-0.5 text-[11.5px] text-[#E8D6A8]/85">
              {student.level} · {student.teacherName}
            </p>
          </div>
        </div>
        <div className="relative mt-4 flex flex-wrap gap-1.5">
          <Badge tone={student.status === 'منتظم' ? 'green' : 'red'} className="border-[#E8D6A8]/40 bg-[#04241B]/50">
            {student.status}
          </Badge>
          <Badge tone="gold" className="border-[#E8D6A8]/40 bg-[#04241B]/40 text-[#E8D6A8]">
            {fmt(student.juz)} جزء محفوظ
          </Badge>
        </div>
      </div>

      <div className="relative space-y-4 px-4 py-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
            <span className="text-[#6E6453]">مستوى الحفظ</span>
            <span className="num font-semibold text-[#0B4F3A]">{juzPct}%</span>
          </div>
          <Progress value={juzPct} />
        </div>

        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#C6A35D]/30 bg-[#C6A35D]/20">
          {[
            { k: 'حاضر', v: fmt(summaryRow?.present || 0), c: 'text-[#0B4F3A]' },
            { k: 'متأخر', v: fmt(summaryRow?.late || 0), c: 'text-[#9A8452]' },
            { k: 'غائب', v: fmt(summaryRow?.absent || 0), c: 'text-[#A8442F]' },
          ].map((x) => (
            <div key={x.k} className="bg-[#FFFDF7] px-2 py-2 text-center">
              <p className={`font-display num text-base font-bold ${x.c}`}>{x.v}</p>
              <p className="text-[10px] text-[#8A7B5E]">{x.k}</p>
            </div>
          ))}
        </div>
        <p className="-mt-2 text-center text-[10.5px] text-[#A99E8A]">نسبة الحضور {pct}% — الشهر الحالي</p>

        <GoldDivider />

        <dl className="space-y-2.5 text-[12px]">
          {[
            { icon: Users, k: 'ولي الأمر', v: student.guardian || '—' },
            { icon: GraduationCap, k: 'المعلم المسؤول', v: student.teacherName || '—' },
            { icon: CalendarDays, k: 'تاريخ التسجيل', v: arabicDate(student.joined) },
            { icon: Wallet, k: 'الاشتراك الشهري', v: money(student.fee || 0) },
          ].map((row) => {
            const Icon = row.icon
            return (
              <div key={row.k} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" strokeWidth={1.8} />
                <dt className="w-28 shrink-0 text-[#8A7B5E]">{row.k}</dt>
                <dd className="min-w-0 flex-1 font-medium text-[#332D24]">{row.v}</dd>
              </div>
            )
          })}
        </dl>

        <div className="flex items-center justify-between rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
          <span className="flex items-center gap-2 text-[11.5px] text-[#6E6453]">
            <BookMarked className="h-3.5 w-3.5 text-[#C6A35D]" strokeWidth={1.8} />
            اشتراك الشهر
          </span>
          <Badge tone={paymentTone(payment?.status || 'معلق')}>{payment?.status || 'لا يوجد سجل'}</Badge>
        </div>

        <Btn as={Link} to="/portal" variant="ghost" className="w-full">
          عرض بوابة ولي الأمر
          <ChevronLeft className="h-4 w-4" />
        </Btn>
      </div>
    </div>
  )
}

export default function Students() {
  const { data: studentRows, loading } = useLiveShared('students', { order: '-joined' })
  const { data: summaryRows } = useLiveShared('attendanceSummary')
  const { data: paymentRows } = useLiveShared('payments')
  const { data: teacherRows } = useLiveShared('teachers')
  const wide = useWide()

  const students = studentRows || []
  const summary = summaryRows || []
  const payments = paymentRows || []
  const teachers = teacherRows || []

  const [q, setQ] = useState('')
  const [level, setLevel] = useState('all')
  const [status, setStatus] = useState('all')
  const [selectedId, setSelectedId] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [form, setForm] = useState({
    name: '',
    level: LEVELS[0],
    teacherId: '',
    guardian: '',
    fee: '300',
  })

  const levels = useMemo(
    () => Array.from(new Set([...LEVELS, ...students.map((s) => s.level)].filter(Boolean))),
    [students],
  )

  const filtered = useMemo(
    () =>
      students.filter((s) => {
        if (level !== 'all' && s.level !== level) return false
        if (status !== 'all' && s.status !== status) return false
        if (q.trim()) {
          const t = q.trim()
          return (
            String(s.name || '').includes(t) ||
            String(s.guardian || '').includes(t) ||
            String(s.teacherName || '').includes(t)
          )
        }
        return true
      }),
    [students, level, status, q],
  )

  const chosen = students.find((s) => s.id === selectedId) || null
  const chosenSummary = summary.find((r) => r.studentId === chosen?.id)
  const chosenPayment = payments.find((p) => p.studentId === chosen?.id)

  async function submit(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      setErr('يرجى إدخال اسم الطالب')
      return
    }
    setSaving(true)
    setErr('')
    const teacher = teachers.find((t) => t.id === form.teacherId)
    try {
      await db.insertShared(
        'students',
        {
          name: form.name.trim(),
          level: form.level,
          teacherId: form.teacherId || '',
          teacherName: teacher?.name || '',
          guardian: form.guardian.trim(),
          joined: todayISO(),
          juz: 0,
          fee: Number(form.fee) || 300,
          status: 'منتظم',
        },
        undefined,
        { groupId: 'key:majma-roster', visibleTo: 'creator-and-admin' },
      )
      setForm({ name: '', level: LEVELS[0], teacherId: '', guardian: '', fee: '300' })
      setAddOpen(false)
    } catch (e2) {
      setErr(e2?.say || 'تعذّر حفظ الطالب، يرجى المحاولة مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="السجلات الأكاديمية"
        title="إدارة الطلاب وملفاتهم الشخصية"
        subtitle="كل طالب بسجل واحد متكامل: الحلقة، المعلم المسؤول، ولي الأمر، تقدم الحفظ، والحضور والاشتراك الشهري."
        actions={
          <Btn variant="gold" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" /> إضافة طالب
          </Btn>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Users} label="المسجلون" value={fmt(students.length)} hint="في جميع الحلقات" />
        <Stat
          icon={GraduationCap}
          label="الحلقات"
          value={fmt(levels.length)}
          hint="حلقات تحت الإشراف"
          tone="gold"
          delay={60}
        />
        <Stat
          icon={BookMarked}
          label="معدل الحفظ"
          value={`${fmt(
            students.length
              ? Math.round(students.reduce((a, s) => a + (Number(s.juz) || 0), 0) / students.length)
              : 0,
          )} جزء`}
          hint="متوسط أجزاء الطالب"
          delay={120}
        />
        <Stat
          icon={Wallet}
          label="اشتراك شهري متوقع"
          value={money(students.reduce((a, s) => a + (Number(s.fee) || 0), 0))}
          hint="مجموع رسوم الطلاب"
          tone="clay"
          delay={180}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div>
          <Card className="mb-4 p-3 md:p-4">
            <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A99E8A]" />
                <Input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="ابحث باسم الطالب أو ولي الأمر…"
                  className="pe-9"
                />
              </div>
              <Select value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="all">جميع الحلقات</option>
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">جميع الحالات</option>
                <option value="منتظم">منتظم</option>
                <option value="متعثر">متعثر</option>
              </Select>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#C6A35D]/25 px-4 py-3">
              <SectionTitle title="قائمة الطلاب" className="mb-0" subtitle={`${fmt(filtered.length)} طالب`} />
            </div>

            {loading && !students.length ? (
              <div className="py-14 text-center text-xs text-[#8A7B5E]">جارٍ تحميل السجلات…</div>
            ) : filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState icon={Users} title="لا توجد نتائج" note="جرّب تغيير كلمة البحث أو الفلاتر." />
              </div>
            ) : (
              <ul className="divide-y divide-[#C6A35D]/20">
                {filtered.map((s) => {
                  const sum = summary.find((r) => r.studentId === s.id)
                  const p = rate(sum?.present, sum?.absent, sum?.late)
                  return (
                    <li key={s.id}>
                      <button
                        onClick={() => setSelectedId(s.id)}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-[#F8F3E6] ${
                          selectedId === s.id ? 'bg-[#F5EFE0]' : ''
                        }`}
                      >
                        <Avatar name={s.name} size={40} tone={s.status === 'منتظم' ? 'green' : 'gold'} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold text-[#332D24]">{s.name}</p>
                          <p className="truncate text-[11px] text-[#8A7B5E]">
                            {s.level} · {s.teacherName || 'بدون معلم'}
                          </p>
                        </div>
                        <div className="hidden w-28 shrink-0 md:block">
                          <div className="mb-1 flex items-center justify-between text-[10px] text-[#8A7B5E]">
                            <span>الحضور</span>
                            <span className="num">{p}%</span>
                          </div>
                          <Progress value={p} />
                        </div>
                        <Badge tone={s.status === 'منتظم' ? 'green' : 'red'} className="shrink-0">
                          {s.status}
                        </Badge>
                        <ChevronLeft className="h-4 w-4 shrink-0 text-[#C6A35D]" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-2">
            <SectionTitle title="الملف الشخصي" subtitle="تفاصيل الطالب المحدد" />
            <StudentProfile student={chosen} summaryRow={chosenSummary} payment={chosenPayment} />
          </div>
        </div>
      </div>

      {/* mobile profile sheet */}
      <Modal
        open={!wide && !!chosen}
        onClose={() => setSelectedId(null)}
        title="ملف الطالب"
        subtitle={chosen?.name}
      >
        <StudentProfile student={chosen} summaryRow={chosenSummary} payment={chosenPayment} />
      </Modal>

      {/* add student */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="إضافة طالب جديد"
        subtitle="يُفتح ملف الطالب مباشرة بعد الحفظ"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Btn variant="quiet" onClick={() => setAddOpen(false)}>
              إلغاء
            </Btn>
            <Btn onClick={submit} disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : 'حفظ الملف'}
            </Btn>
          </div>
        }
      >
        <form onSubmit={submit} className="space-y-3">
          <Field label="اسم الطالب">
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="مثال: عبد الله محمد الأحمد"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الحلقة">
              <Select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="المعلم المسؤول">
              <Select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                <option value="">بدون تحديد</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ولي الأمر">
              <Input
                value={form.guardian}
                onChange={(e) => setForm({ ...form, guardian: e.target.value })}
                placeholder="اسم ولي الأمر"
              />
            </Field>
            <Field label="الاشتراك الشهري (ر.س)">
              <Input
                type="number"
                inputMode="numeric"
                value={form.fee}
                onChange={(e) => setForm({ ...form, fee: e.target.value })}
              />
            </Field>
          </div>
          {err && <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[12px] text-[#A8442F]">{err}</p>}
          <p className="flex items-center gap-2 text-[11px] text-[#A99E8A]">
            <Diamond />
            يُسجَّل تاريخ الانضمام تلقائياً بتاريخ اليوم.
          </p>
        </form>
      </Modal>
    </div>
  )
}



