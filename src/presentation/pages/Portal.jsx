import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, HeartHandshake, CalendarCheck2, BookMarked, Wallet, GraduationCap, AudioLines, ChevronLeft, Users, CheckCircle2 } from 'lucide-react'

import { useLiveShared } from '@application/hooks/useCollection'
import { Card, SectionTitle, Badge, Btn, Avatar, Progress, Input, EmptyState } from '@presentation/components/UI'
import { ArchWatermark, OrnamentCorner, Diamond, GoldDivider } from '@presentation/components/Ornament'
import { LogoMark } from '@presentation/components/Brand'
import { fmt, money, arabicDate, rate, paymentTone, monthLabel, currentMonth } from '@application/utils/formatters'

export default function Portal() {
  const { data: studentRows, loading } = useLiveShared('students', { order: 'name' })
  const { data: summaryRows } = useLiveShared('attendanceSummary')
  const { data: paymentRows } = useLiveShared('payments')
  const { data: libraryRows } = useLiveShared('library', { order: 'order' })

  const students = studentRows || []
  const summary = summaryRows || []
  const payments = paymentRows || []
  const library = libraryRows || []

  const [q, setQ] = useState('')
  const [childId, setChildId] = useState('')

  useEffect(() => {
    if (!childId && students.length) setChildId(students[0].id)
  }, [students, childId])

  const child = students.find((s) => s.id === childId) || null
  const childSummary = summary.find((r) => r.studentId === child?.id)
  const childPayment = payments.find((p) => p.studentId === child?.id)
  const pct = rate(childSummary?.present, childSummary?.absent, childSummary?.late)

  const shown = useMemo(() => {
    const t = q.trim()
    if (!t) return students
    return students.filter((s) => String(s.name).includes(t) || String(s.guardian || '').includes(t))
  }, [students, q])

  const recordings = library.slice(0, 3)

  return (
    <div className="mx-auto w-full max-w-5xl">
      {/* welcoming header */}
      <section className="rise relative mb-6 overflow-hidden rounded-2xl border border-[#C6A35D]/45 bg-gradient-to-l from-[#FFFDF7] via-[#FAF5E8] to-[#F4EEDF]">
        <ArchWatermark className="pointer-events-none absolute -left-10 -top-16 h-72 w-56 text-[#0B4F3A]/[0.08]" />
        <OrnamentCorner className="pointer-events-none absolute right-0 top-0 h-16 w-16 text-[#C6A35D]/60" flipX />
        <div className="relative px-5 py-7 text-center md:px-10 md:py-9">
          <div className="mx-auto mb-3 w-fit rounded-2xl border border-[#C6A35D]/50 bg-[#FFFDF7] p-2">
            <LogoMark size={40} tone="emerald" />
          </div>
          <p className="text-[10.5px] tracking-[0.26em] text-[#9A8452]">مجمع الأمين · مركز تحفيظ القرآن الكريم</p>
          <h1 className="font-display mt-2 text-xl font-bold text-[#0B4F3A] md:text-2xl">بوابة الطلاب وأولياء الأمور</h1>
          <p className="mx-auto mt-2 max-w-xl text-[13px] leading-relaxed text-[#6E6453]">
            أهلاً بكم. اختاروا الطالب لعرض حضوره الشهري، تقدمه في الحفظ، اشتراكه، وتسجيلات حلقته التعليمية.
          </p>
          <div className="mx-auto mt-5 max-w-sm">
            <div className="relative">
              <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A99E8A]" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ابحث باسم الطالب…"
                className="pe-9 text-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* child selector */}
      <div className="mb-5">
        <div className="mb-2.5 flex items-center gap-2 text-[11.5px] text-[#8A7B5E]">
          <Users className="h-3.5 w-3.5 text-[#C6A35D]" />
          <span>اختر الطالب</span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C6A35D]/50" />
        </div>
        {loading && !students.length ? (
          <div className="py-8 text-center text-xs text-[#8A7B5E]">جارٍ التحميل…</div>
        ) : shown.length === 0 ? (
          <EmptyState icon={Search} title="لا يوجد طالب بهذا الاسم" note="تأكد من كتابة الاسم كما هو مسجل في المجمع." />
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {shown.map((s) => {
              const active = s.id === childId
              return (
                <button
                  key={s.id}
                  onClick={() => setChildId(s.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                    active
                      ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]'
                      : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#332D24] hover:border-[#C6A35D]/80'
                  }`}
                >
                  <Avatar name={s.name} size={30} tone={active ? 'gold' : 'green'} />
                  <span className="text-[12px] font-medium">{s.name.split(' ').slice(0, 2).join(' ')}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {child ? (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { k: 'نسبة الحضور', v: `${pct}%`, icon: CheckCircle2 },
              { k: 'الأجزاء المحفوظة', v: `${fmt(child.juz)} / 30`, icon: BookMarked },
              { k: 'الاشتراك الشهري', v: money(child.fee || 0), icon: Wallet },
              { k: 'حالة الاشتراك', v: childPayment?.status || 'لا يوجد سجل', icon: Wallet },
            ].map((x) => {
              const Icon = x.icon
              return (
                <Card key={x.k} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-[#6E6453]">{x.k}</p>
                      <p className="font-display num mt-1 text-lg font-bold text-[#0B4F3A]">{x.v}</p>
                    </div>
                    <Icon className="h-4 w-4 text-[#C6A35D]" strokeWidth={1.7} />
                  </div>
                </Card>
              )
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {/* child card */}
            <Card className="overflow-hidden">
              <div className="panel-emerald relative px-4 pb-5 pt-5">
                <ArchWatermark className="pointer-events-none absolute -left-8 -top-10 h-40 w-28 text-[#E8D6A8]/15" />
                <div className="relative flex items-center gap-3">
                  <Avatar name={child.name} size={50} tone="gold" />
                  <div className="min-w-0">
                    <p className="font-display truncate text-[14.5px] font-bold text-[#F8F5EC]">{child.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#E8D6A8]/85">
                      {child.level} · {child.teacherName}
                    </p>
                  </div>
                </div>
                <div className="relative mt-3 flex flex-wrap gap-1.5">
                  <Badge tone="gold" className="border-[#E8D6A8]/40 bg-[#04241B]/45 text-[#E8D6A8]">
                    {child.status}
                  </Badge>
                  <Badge tone="green" className="border-[#E8D6A8]/40 bg-[#04241B]/45">
                    منذ {arabicDate(child.joined)}
                  </Badge>
                </div>
              </div>
              <div className="space-y-3 px-4 py-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                    <span className="text-[#6E6453]">تقدم الحفظ</span>
                    <span className="num font-semibold text-[#0B4F3A]">{Math.round(((child.juz || 0) / 30) * 100)}%</span>
                  </div>
                  <Progress value={((child.juz || 0) / 30) * 100} />
                </div>
                <GoldDivider />
                <dl className="space-y-2 text-[12px]">
                  <div className="flex items-start gap-2">
                    <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" />
                    <dt className="w-24 shrink-0 text-[#8A7B5E]">المعلم</dt>
                    <dd className="font-medium text-[#332D24]">{child.teacherName || '—'}</dd>
                  </div>
                  <div className="flex items-start gap-2">
                    <HeartHandshake className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" />
                    <dt className="w-24 shrink-0 text-[#8A7B5E]">ولي الأمر</dt>
                    <dd className="font-medium text-[#332D24]">{child.guardian || '—'}</dd>
                  </div>
                </dl>
              </div>
            </Card>

            {/* attendance */}
            <Card className="p-4">
              <SectionTitle title="الحضور الشهري" subtitle={monthLabel(childSummary?.month || currentMonth())} />
              <div className="mb-4 flex items-end justify-between">
                <span className="font-display num text-3xl font-bold text-[#0B4F3A]">{pct}%</span>
                <Badge tone={pct >= 90 ? 'green' : pct >= 80 ? 'gold' : 'red'}>
                  {pct >= 90 ? 'حضور ممتاز' : pct >= 80 ? 'حضور جيد' : 'يحتاج متابعة'}
                </Badge>
              </div>
              <Progress value={pct} />
              <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#C6A35D]/30 bg-[#C6A35D]/20">
                {[
                  { k: 'حاضر', v: childSummary?.present || 0, c: 'text-[#0B4F3A]' },
                  { k: 'متأخر', v: childSummary?.late || 0, c: 'text-[#9A8452]' },
                  { k: 'غائب', v: childSummary?.absent || 0, c: 'text-[#A8442F]' },
                ].map((x) => (
                  <div key={x.k} className="bg-[#FFFDF7] px-2 py-2.5 text-center">
                    <p className={`font-display num text-lg font-bold ${x.c}`}>{fmt(x.v)}</p>
                    <p className="text-[10px] text-[#8A7B5E]">{x.k}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
                <CalendarCheck2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" />
                <p className="text-[11px] leading-relaxed text-[#6E6453]">
                  يُحدَّث السجل يومياً بعد اعتماد حضور الحلقة من المعلم.
                </p>
              </div>
            </Card>

            {/* subscription + recordings */}
            <div className="space-y-4">
              <Card className="p-4">
                <SectionTitle title="الاشتراك" subtitle={monthLabel(childPayment?.month || currentMonth())} />
                <div className="flex items-center justify-between rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-3">
                  <div>
                    <p className="text-[11px] text-[#8A7B5E]">قيمة الاشتراك</p>
                    <p className="font-display num text-lg font-bold text-[#0B4F3A]">{money(childPayment?.amount || child.fee || 0)}</p>
                  </div>
                  <Badge tone={paymentTone(childPayment?.status || 'معلق')}>{childPayment?.status || 'غير مسجل'}</Badge>
                </div>
                <p className="mt-2 text-[10.5px] text-[#A99E8A]">
                  {childPayment?.date ? `تم السداد في ${arabicDate(childPayment.date)}` : 'لم يُسجَّل سداد لهذا الشهر بعد'}
                </p>
              </Card>

              <Card className="p-4">
                <SectionTitle title="تسجيلات الحلقة" subtitle="من المكتبة الصوتية" />
                <ul className="space-y-1.5">
                  {recordings.map((r) => (
                    <li key={r.id} className="flex items-center gap-2 rounded-lg border border-[#C6A35D]/20 bg-[#FFFDF7]/70 px-2.5 py-2">
                      <AudioLines className="h-3.5 w-3.5 shrink-0 text-[#0B4F3A]" strokeWidth={1.8} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11.5px] font-medium text-[#332D24]">{r.surahName}</p>
                        <p className="truncate text-[10px] text-[#8A7B5E]">{r.reciterName}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <Btn as={Link} to="/library" variant="ghost" size="sm" className="mt-3 w-full">
                  فتح المكتبة الصوتية <ChevronLeft className="h-3.5 w-3.5" />
                </Btn>
              </Card>
            </div>
          </div>
        </>
      ) : (
        <Card className="p-6">
          <EmptyState
            icon={Users}
            title="لم يتم اختيار طالب"
            note="استخدم البحث أعلاه أو اختر اسماً من القائمة لعرض الملف."
          />
        </Card>
      )}

      <p className="mt-6 text-center text-[10.5px] text-[#A99E8A]">
        للاستفسار عن أي بيان في هذه الصفحة، يُرجى مراجعة إدارة المجمع.
      </p>
    </div>
  )
}



