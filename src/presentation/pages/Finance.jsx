import { useEffect, useMemo, useState } from 'react'
import { Wallet, Plus, Search, AlertTriangle, CheckCircle2, ReceiptText, Diamond as IconDiamond } from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import Chart from '@presentation/components/Chart'
import {
  Card,
  PageHeader,
  SectionTitle,
  Badge,
  Btn,
  Avatar,
  Modal,
  Field,
  Input,
  Select,
  Stat,
  EmptyState,
  Progress,
} from '@presentation/components/UI'
import { Diamond, GoldDivider } from '@presentation/components/Ornament'
import { fmt, money, arabicDate, todayISO, currentMonth, paymentTone, monthLabel } from '@application/utils/formatters'

const METHODS = ['نقداً', 'شبكة', 'تحويل بنكي']

export default function Finance() {
  const { data: paymentRows, loading } = useLiveShared('payments', { order: '-createdAt' })
  const { data: studentRows } = useLiveShared('students')
  const payments = paymentRows || []
  const students = studentRows || []

  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [agg, setAgg] = useState(null)
  const [form, setForm] = useState({
    studentId: '',
    amount: '',
    method: METHODS[0],
    status: 'مدفوع',
  })

  const sig = `${payments.length}:${payments.filter((p) => p.status === 'مدفوع').length}`

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [collected, pending, late, byStatus] = await Promise.all([
          db.sumShared('payments', 'amount', { status: 'مدفوع' }),
          db.sumShared('payments', 'amount', { status: 'معلق' }),
          db.sumShared('payments', 'amount', { status: 'متأخر' }),
          db.groupByShared('payments', 'status'),
        ])
        if (alive) setAgg({ collected: collected || 0, pending: pending || 0, late: late || 0, byStatus: byStatus || [] })
      } catch {
        if (alive) setAgg({ collected: 0, pending: 0, late: 0, byStatus: [] })
      }
    })()
    return () => {
      alive = false
    }
  }, [sig])

  const filtered = useMemo(
    () =>
      payments.filter((p) => {
        if (tab !== 'all' && p.status !== tab) return false
        if (q.trim()) return String(p.studentName || '').includes(q.trim())
        return true
      }),
    [payments, tab, q],
  )

  const totalDue = (agg?.pending || 0) + (agg?.late || 0)
  const collectPct = agg && agg.collected + totalDue > 0 ? Math.round((agg.collected / (agg.collected + totalDue)) * 100) : 0

  const spec = {
    kind: 'donut',
    labels: (agg?.byStatus || []).map((g) => g.key),
    series: [{ name: 'الاشتراكات', data: (agg?.byStatus || []).map((g) => g.count) }],
  }

  async function submit(e) {
    e.preventDefault()
    const student = students.find((s) => s.id === form.studentId)
    if (!student) {
      setErr('يرجى اختيار الطالب')
      return
    }
    const amount = Number(form.amount) || Number(student.fee) || 0
    if (!amount) {
      setErr('يرجى إدخال مبلغ صحيح')
      return
    }
    setSaving(true)
    setErr('')
    try {
      await db.insertShared(
        'payments',
        {
          studentId: student.id,
          studentName: student.name,
          amount,
          method: form.status === 'مدفوع' ? form.method : '',
          status: form.status,
          month: currentMonth(),
          date: form.status === 'مدفوع' ? todayISO() : '',
        },
        undefined,
        { visibleTo: 'public' },
      )
      setNotice(`تم تسجيل دفعة ${money(amount)} للطالب ${student.name}`)
      setForm({ studentId: '', amount: '', method: METHODS[0], status: 'مدفوع' })
      setOpen(false)
    } catch (e2) {
      setErr(e2?.say || 'تعذّر تسجيل الدفعة.')
    } finally {
      setSaving(false)
    }
  }

  function pickStudent(id) {
    const s = students.find((x) => x.id === id)
    setForm((f) => ({ ...f, studentId: id, amount: s ? String(s.fee || '') : f.amount }))
  }

  return (
    <div>
      <PageHeader
        eyebrow="الشؤون المالية"
        title="الحسابات والاشتراكات والمدفوعات"
        subtitle="متابعة اشتراكات الطلاب الشهرية: المحصّل، المعلّق، والمتأخر — مع تسجيل الدفعات وربط كل دفعة بملف الطالب."
        actions={
          <Btn variant="gold" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> تسجيل دفعة
          </Btn>
        }
      />

      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#0B4F3A]/25 bg-[#0B4F3A]/[0.06] px-3.5 py-2.5 text-[12px] text-[#0B4F3A]">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={Wallet} label="المحصّل" value={money(agg?.collected ?? 0)} hint={`${fmt(payments.filter((p) => p.status === 'مدفوع').length)} دفعة`} />
        <Stat icon={ReceiptText} label="المعلّق" value={money(agg?.pending ?? 0)} tone="gold" delay={60} hint="بانتظار السداد" />
        <Stat icon={AlertTriangle} label="المتأخر" value={money(agg?.late ?? 0)} tone="clay" delay={120} hint="تجاوز موعد الاستحقاق" />
        <Stat icon={IconDiamond} label="نسبة التحصيل" value={`${collectPct}%`} tone="gold" delay={180} hint={monthLabel(currentMonth())} />
      </div>

      <div className="mb-5 grid gap-4 xl:grid-cols-3">
        <Card className="p-4 md:p-5 xl:col-span-2">
          <SectionTitle
            title="سجل المدفوعات"
            subtitle="كل دفعة مرتبطة بطالب وشهر اشتراك"
            action={<Badge tone="gold">{fmt(filtered.length)} سجل</Badge>}
          />

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['all', 'مدفوع', 'معلق', 'متأخر'].map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`rounded-lg border px-3 py-1.5 text-[11.5px] transition-colors ${
                    tab === t
                      ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]'
                      : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453] hover:border-[#C6A35D]/70'
                  }`}
                >
                  {t === 'all' ? 'الكل' : t}
                </button>
              ))}
            </div>
            <div className="relative ms-auto w-full sm:w-56">
              <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A99E8A]" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث باسم الطالب…" className="pe-9" />
            </div>
          </div>

          {loading && !payments.length ? (
            <div className="py-14 text-center text-xs text-[#8A7B5E]">جارٍ تحميل السجلات…</div>
          ) : filtered.length === 0 ? (
            <EmptyState icon={Wallet} title="لا توجد دفعات مطابقة" note="جرّب فلتراً آخر أو سجّل دفعة جديدة." />
          ) : (
            <ul className="divide-y divide-[#C6A35D]/20">
              {filtered.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={p.studentName || '؟'} size={36} tone={p.status === 'مدفوع' ? 'green' : 'gold'} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-[#332D24]">{p.studentName}</p>
                    <p className="truncate text-[10.5px] text-[#8A7B5E]">
                      {monthLabel(p.month)} {p.method ? `· ${p.method}` : ''} {p.date ? `· ${arabicDate(p.date)}` : ''}
                    </p>
                  </div>
                  <span className="font-display num shrink-0 text-[13px] font-bold text-[#0B4F3A]">{money(p.amount)}</span>
                  <Badge tone={paymentTone(p.status)} className="shrink-0">
                    {p.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-4 md:p-5">
            <SectionTitle title="توزيع حالات الاشتراك" subtitle="لشهر الاشتراك الحالي" />
            {(agg?.byStatus || []).length ? <Chart spec={spec} /> : <div className="py-10 text-center text-xs text-[#8A7B5E]">…</div>}
            <GoldDivider className="my-4" />
            <div className="space-y-2">
              {(agg?.byStatus || []).map((g) => (
                <div key={g.key} className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-2 text-[#332D24]">
                    <Diamond />
                    {g.key}
                  </span>
                  <span className="num font-semibold text-[#0B4F3A]">{fmt(g.count)}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 md:p-5">
            <SectionTitle title="متابعة التحصيل" subtitle="نسبة ما تم تحصيله من إجمالي المستحق" />
            <div className="mb-2 flex items-end justify-between">
              <span className="font-display num text-2xl font-bold text-[#0B4F3A]">{collectPct}%</span>
              <span className="text-[11px] text-[#8A7B5E]">من {money((agg?.collected || 0) + totalDue)}</span>
            </div>
            <Progress value={collectPct} />
            <div className="mt-3 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
              <p className="text-[11px] leading-relaxed text-[#6E6453]">
                الاشتراكات المتأخرة تحتاج متابعة مع ولي الأمر، وتظهر أيضاً في بوابة الأولياء.
              </p>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="تسجيل دفعة اشتراك"
        subtitle="تُربط الدفعة بملف الطالب وشهر الاشتراك الحالي"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Btn variant="quiet" onClick={() => setOpen(false)}>
              إلغاء
            </Btn>
            <Btn onClick={submit} disabled={saving}>
              {saving ? 'جارٍ التسجيل…' : 'تسجيل الدفعة'}
            </Btn>
          </div>
        }
      >
        <form onSubmit={submit} className="space-y-3">
          <Field label="الطالب">
            <Select value={form.studentId} onChange={(e) => pickStudent(e.target.value)}>
              <option value="">اختر الطالب…</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — {s.level}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="المبلغ (ر.س)">
              <Input
                type="number"
                inputMode="numeric"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="350"
              />
            </Field>
            <Field label="حالة الدفعة">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="مدفوع">مدفوع</option>
                <option value="معلق">معلق</option>
                <option value="متأخر">متأخر</option>
              </Select>
            </Field>
          </div>
          {form.status === 'مدفوع' && (
            <Field label="طريقة الدفع">
              <Select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          {err && <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[12px] text-[#A8442F]">{err}</p>}
          <p className="flex items-center gap-2 text-[11px] text-[#A99E8A]">
            <Diamond /> شهر الاشتراك يُحدَّد تلقائياً بحسب تاريخ اليوم.
          </p>
        </form>
      </Modal>
    </div>
  )
}



