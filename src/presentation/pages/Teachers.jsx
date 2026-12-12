import { useMemo, useState } from 'react'
import { GraduationCap, UserPlus, Users, BookOpenCheck, Search } from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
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
  Stat,
  EmptyState,
} from '@presentation/components/UI'
import { ArchWatermark, Diamond, GoldDivider } from '@presentation/components/Ornament'
import { fmt, arabicDate, todayISO, LEVELS } from '@application/utils/formatters'

const ROLES = ['مقرئ', 'محفظ', 'معلمة تحفيظ', 'معلمة تجويد', 'معلم تجويد', 'مشرف عام']

export default function Teachers() {
  const { data: teacherRows, loading } = useLiveShared('teachers', { order: 'name' })
  const { data: sessionRows } = useLiveShared('teacherSessions')
  const { data: studentRows } = useLiveShared('students')

  const teachers = teacherRows || []
  const sessions = sessionRows || []
  const students = studentRows || []

  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [form, setForm] = useState({ name: '', role: ROLES[1], halaqa: LEVELS[0] })

  const women = useMemo(() => teachers.filter((t) => String(t.role).includes('معلمة')), [teachers])
  const men = useMemo(() => teachers.filter((t) => !String(t.role).includes('معلمة')), [teachers])

  const shown = useMemo(() => {
    const base = tab === 'men' ? men : tab === 'women' ? women : teachers
    const t = q.trim()
    if (!t) return base
    return base.filter((x) => String(x.name).includes(t) || String(x.halaqa).includes(t) || String(x.role).includes(t))
  }, [tab, men, women, teachers, q])

  const totalPlanned = sessions.reduce((a, s) => a + (s.planned || 0), 0)

  async function submit(e) {
    e.preventDefault()
    if (!form.name.trim()) {
      setErr('يرجى إدخال اسم المعلم')
      return
    }
    setSaving(true)
    setErr('')
    try {
      await db.insertShared(
        'teachers',
        {
          name: form.name.trim(),
          role: form.role,
          halaqa: form.halaqa,
          joined: todayISO(),
          students: 0,
        },
        undefined,
        { visibleTo: 'public' },
      )
      setForm({ name: '', role: ROLES[1], halaqa: LEVELS[0] })
      setOpen(false)
    } catch (e2) {
      setErr(e2?.say || 'تعذّر حفظ بيانات المعلم.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="الكادر التعليمي"
        title="إدارة المعلمين والمعلمات"
        subtitle="سجل الكادر التعليمي: التخصص، الحلقة المسؤول عنها، عدد الطلاب، وحالة الحصص الشهرية لكل معلم."
        actions={
          <Btn variant="gold" onClick={() => setOpen(true)}>
            <UserPlus className="h-4 w-4" /> إضافة معلم
          </Btn>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon={GraduationCap} label="إجمالي الكادر" value={fmt(teachers.length)} hint="معلمون ومعلمات" />
        <Stat icon={Users} label="المعلمون" value={fmt(men.length)} hint="حلقات الطلاب" tone="gold" delay={60} />
        <Stat icon={Users} label="المعلمات" value={fmt(women.length)} hint="حلقات البنات" tone="gold" delay={120} />
        <Stat icon={BookOpenCheck} label="الحصص المخططة" value={fmt(totalPlanned)} hint="هذا الشهر" delay={180} />
      </div>

      <Card className="mb-4 p-3 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { k: 'all', l: `الكل (${fmt(teachers.length)})` },
              { k: 'men', l: `المعلمون (${fmt(men.length)})` },
              { k: 'women', l: `المعلمات (${fmt(women.length)})` },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k)}
                className={`rounded-lg border px-3 py-1.5 text-[12px] transition-colors ${
                  tab === t.k
                    ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]'
                    : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453] hover:border-[#C6A35D]/70'
                }`}
              >
                {t.l}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A99E8A]" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الحلقة…" className="pe-9" />
          </div>
        </div>
      </Card>

      {loading && !teachers.length ? (
        <div className="py-16 text-center text-xs text-[#8A7B5E]">جارٍ تحميل الكادر التعليمي…</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={GraduationCap} title="لا يوجد معلمون مطابقون" note="جرّب تعديل البحث أو الفلتر." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((t, i) => {
            const s = sessions.find((x) => x.id === `ts-${t.id}` || x.name === t.name)
            const adherence = s && s.planned ? Math.round((s.attended / s.planned) * 100) : 0
            const studentCount = t.students || students.filter((st) => st.teacherId === t.id).length
            return (
              <Card key={t.id} className="rise overflow-hidden" style={{ animationDelay: `${i * 45}ms` }}>
                <div className="relative border-b border-[#C6A35D]/25 bg-gradient-to-l from-[#F8F3E6] to-[#FFFDF7] px-4 py-4">
                  <ArchWatermark className="pointer-events-none absolute -left-6 -top-8 h-32 w-24 text-[#0B4F3A]/[0.07]" />
                  <div className="relative flex items-start gap-3">
                    <Avatar name={t.name} size={44} tone={String(t.role).includes('معلمة') ? 'gold' : 'green'} />
                    <div className="min-w-0 flex-1">
                      <p className="font-display truncate text-[13.5px] font-bold text-[#0B4F3A]">{t.name}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[#8A7B5E]">{t.halaqa}</p>
                    </div>
                    <Badge tone="gold" className="shrink-0">
                      {t.role}
                    </Badge>
                  </div>
                </div>

                <div className="px-4 py-3.5">
                  <div className="mb-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-[#C6A35D]/25 bg-[#FFFDF7] px-2.5 py-2">
                      <p className="text-[10px] text-[#8A7B5E]">عدد الطلاب</p>
                      <p className="font-display num text-[15px] font-bold text-[#0B4F3A]">{fmt(studentCount)}</p>
                    </div>
                    <div className="rounded-lg border border-[#C6A35D]/25 bg-[#FFFDF7] px-2.5 py-2">
                      <p className="text-[10px] text-[#8A7B5E]">حصص منفذة</p>
                      <p className="font-display num text-[15px] font-bold text-[#0B4F3A]">
                        {s ? `${fmt(s.attended)} / ${fmt(s.planned)}` : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-[#6E6453]">الالتزام بالحصص</span>
                    <span className="num font-semibold text-[#0B4F3A]">{adherence}%</span>
                  </div>
                  <Progress value={adherence} tone={adherence >= 90 ? 'emerald' : 'gold'} />

                  <GoldDivider className="my-3" />
                  <p className="text-[10.5px] text-[#A99E8A]">انضم إلى المجمع في {arabicDate(t.joined)}</p>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="إضافة عضو للكادر التعليمي"
        subtitle="يظهر مباشرة في قائمة المعلمين"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Btn variant="quiet" onClick={() => setOpen(false)}>
              إلغاء
            </Btn>
            <Btn onClick={submit} disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : 'حفظ'}
            </Btn>
          </div>
        }
      >
        <form onSubmit={submit} className="space-y-3">
          <Field label="الاسم الكامل">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: سعد بن عبد الله العمري" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="التخصص">
              <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="الحلقة">
              <Select value={form.halaqa} onChange={(e) => setForm({ ...form, halaqa: e.target.value })}>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {err && <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[12px] text-[#A8442F]">{err}</p>}
          <p className="flex items-center gap-2 text-[11px] text-[#A99E8A]">
            <Diamond /> تُضاف الحصص الشهرية تلقائياً في تقرير حضور المعلمين.
          </p>
        </form>
      </Modal>
    </div>
  )
}



