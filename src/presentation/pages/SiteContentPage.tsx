import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpenText,
  CheckCircle2,
  ExternalLink,
  Footprints,
  HelpCircle,
  Info,
  LayoutTemplate,
  ListChecks,
  Menu,
  PanelBottom,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  STUDENT_HOME_DEFAULTS,
  type StudentHomeContent,
} from '@application/content/studentHomeContent';
import {
  loadStudentHomeContent,
  saveStudentHomeContent,
  useStudentHomeContent,
} from '@infrastructure/data/siteContent';
import { Btn, Card, Field, Input, PageHeader, TextArea } from '@presentation/components/UI';

type SectionKey = keyof StudentHomeContent;

const SECTIONS: { key: SectionKey; label: string; hint: string; icon: typeof Menu }[] = [
  { key: 'nav', label: 'القائمة العلوية', hint: 'أسماء روابط القائمة وزر الدخول', icon: Menu },
  { key: 'hero', label: 'الواجهة الرئيسية', hint: 'العنوان الكبير والوصف والأزرار', icon: Sparkles },
  { key: 'stats', label: 'شريط المعلومات', hint: 'المربعات الخمسة تحت الواجهة', icon: ListChecks },
  { key: 'about', label: 'عن البرنامج', hint: 'فقرة التعريف بالبرنامج', icon: Info },
  { key: 'program', label: 'البرنامج', hint: 'عنوان ووصف قسم المجالات', icon: BookOpenText },
  { key: 'hadith', label: 'الأحاديث', hint: 'الأحاديث المتغيرة تلقائيًا', icon: Quote },
  { key: 'journey', label: 'مسار المشاركة', hint: 'الخطوات الخمس للالتحاق', icon: Footprints },
  { key: 'faq', label: 'الأسئلة الشائعة', hint: 'عنوان القسم', icon: HelpCircle },
  { key: 'footer', label: 'أسفل الصفحة', hint: 'نص التعريف وحقوق النشر', icon: PanelBottom },
];

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>;
}

export default function SiteContentPage() {
  const { content, loaded } = useStudentHomeContent();
  const [draft, setDraft] = useState<StudentHomeContent>(() => clone(content));
  const [active, setActive] = useState<SectionKey>('hero');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadStudentHomeContent(true);
  }, []);

  // pick up the stored copy once it arrives (only while nothing was edited)
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) setDraft(clone(content));
  }, [content, touched]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(content), [draft, content]);

  const update = <K extends SectionKey>(key: K, value: StudentHomeContent[K]) => {
    setTouched(true);
    setNotice(null);
    setDraft((d) => ({ ...d, [key]: value }));
  };

  const setField = <K extends SectionKey>(key: K, field: string, value: string) => {
    update(key, { ...(draft[key] as object), [field]: value } as StudentHomeContent[K]);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveStudentHomeContent(draft);
      setTouched(false);
      setNotice('تم حفظ التعديلات، وظهرت فورًا في صفحة الطالب.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const resetSection = () => {
    update(active, clone(STUDENT_HOME_DEFAULTS[active]));
  };

  const current = SECTIONS.find((s) => s.key === active)!;

  return (
    <>
      <PageHeader
        eyebrow="محتوى الموقع"
        title="نصوص صفحة الطالب"
        subtitle="عدّل أي نص يظهر في الصفحة الرئيسية للطلاب، ثم اضغط «حفظ التعديلات» ليظهر فورًا. كروت المجالات العلمية تُدار لاحقًا من قسم خاص بها."
        actions={
          <a
            href="/student-home"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#C6A35D]/45 bg-[#FFFDF7]/70 px-3 py-1.5 text-[12.5px] font-medium text-[#0B4F3A] transition-colors hover:border-[#C6A35D]/80 hover:bg-[#FFFDF7]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>معاينة الصفحة</span>
          </a>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
        {/* section list */}
        <nav aria-label="أقسام الصفحة" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const on = s.key === active;
              return (
                <li key={s.key} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setActive(s.key)}
                    aria-current={on ? 'true' : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition-colors duration-200 ${
                      on
                        ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC] shadow-[0_10px_22px_-18px_rgba(11,79,58,0.9)]'
                        : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#332D24] hover:border-[#C6A35D]/80'
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                        on ? 'bg-white/10 text-[#E8D6A8]' : 'bg-[#0B4F3A]/[0.07] text-[#0B4F3A]'
                      }`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0">
                      <span className="block whitespace-nowrap text-[13.5px] font-semibold">{s.label}</span>
                      <span className={`hidden text-[11.5px] lg:block ${on ? 'text-[#E8D6A8]/80' : 'text-[#9A8F7C]'}`}>
                        {s.hint}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0 space-y-4">
          <Card className="p-5 md:p-6">
            <div className="relative z-10">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#C6A35D]/25 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#0B4F3A]/[0.07] text-[#0B4F3A]">
                    <current.icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B4F3A]">{current.label}</h2>
                    <p className="text-[12px] text-[#6E6453]">{current.hint}</p>
                  </div>
                </div>
                <Btn variant="quiet" size="sm" onClick={resetSection}>
                  <RotateCcw className="h-4 w-4" />
                  <span>استرجاع النص الأصلي لهذا القسم</span>
                </Btn>
              </div>

              {!loaded ? (
                <p className="py-10 text-center text-[13px] text-[#6E6453]">جارٍ تحميل المحتوى…</p>
              ) : (
                <SectionEditor section={active} draft={draft} update={update} setField={setField} />
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* sticky save bar */}
      <div className="sticky bottom-3 z-20 mt-5">
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-[0_18px_40px_-24px_rgba(7,61,45,0.6)] backdrop-blur transition-colors ${
            dirty ? 'border-[#C6A35D]/70 bg-[#FFFDF7]/95' : 'border-[#C6A35D]/35 bg-[#FFFDF7]/85'
          }`}
        >
          <p className="text-[13px]" role="status">
            {error ? (
              <span className="text-[#A8442F]">{error}</span>
            ) : notice ? (
              <span className="inline-flex items-center gap-1.5 text-[#0B4F3A]">
                <CheckCircle2 className="h-4 w-4" /> {notice}
              </span>
            ) : dirty ? (
              <span className="text-[#8A6C2C]">فيه تعديلات لم تُحفظ بعد.</span>
            ) : (
              <span className="text-[#6E6453]">كل التعديلات محفوظة.</span>
            )}
          </p>
          <div className="flex items-center gap-2">
            {dirty && (
              <Btn
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraft(clone(content));
                  setTouched(false);
                  setError(null);
                }}
              >
                إلغاء التعديلات
              </Btn>
            )}
            <Btn onClick={() => void save()} disabled={!dirty || saving}>
              <Save className="h-4 w-4" />
              <span>{saving ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}</span>
            </Btn>
          </div>
        </div>
      </div>
    </>
  );
}

interface EditorProps {
  section: SectionKey;
  draft: StudentHomeContent;
  update: <K extends SectionKey>(key: K, value: StudentHomeContent[K]) => void;
  setField: <K extends SectionKey>(key: K, field: string, value: string) => void;
}

function SectionEditor({ section, draft, update, setField }: EditorProps) {
  switch (section) {
    case 'nav': {
      const n = draft.nav;
      const f = (field: keyof typeof n, label: string) => (
        <Field label={label}>
          <Input value={n[field]} onChange={(e) => setField('nav', field, e.target.value)} />
        </Field>
      );
      return (
        <Grid>
          {f('home', 'الرئيسية')}
          {f('about', 'عن البرنامج (القائمة)')}
          {f('aboutProgram', 'عن البرنامج (القائمة المنسدلة)')}
          {f('aboutProject', 'تعريف بالمشروع')}
          {f('plan', 'الخطة الدراسية')}
          {f('curriculum', 'المنهج الدراسي')}
          {f('schedule', 'الجدول الزمني')}
          {f('faculty', 'هيئة التدريس')}
          {f('library', 'سلسلة الأمين العلمية')}
          {f('admissions', 'القبول والتسجيل (للزوار فقط)')}
          {f('admin', 'لوحة الإدارة')}
          {f('login', 'زر دخول المشاركين')}
        </Grid>
      );
    }
    case 'hero': {
      const h = draft.hero;
      return (
        <div className="space-y-4">
          <Grid>
            <Field label="العنوان الكبير">
              <Input value={h.title} onChange={(e) => setField('hero', 'title', e.target.value)} />
            </Field>
            <Field label="الكلمة المميزة في آخر العنوان" hint="تظهر باللون الذهبي، مثل «جَهْلَهُ»">
              <Input value={h.titleAccent} onChange={(e) => setField('hero', 'titleAccent', e.target.value)} />
            </Field>
          </Grid>
          <Field label="النص الثاني تحت العنوان">
            <Input value={h.subtitle} onChange={(e) => setField('hero', 'subtitle', e.target.value)} />
          </Field>
          <Field label="فقرة الوصف" hint="كل سطر جديد هنا يظهر في سطر جديد في الصفحة">
            <TextArea rows={4} value={h.lede} onChange={(e) => setField('hero', 'lede', e.target.value)} />
          </Field>
          <Grid>
            <Field label="الزر الأساسي للزائر" hint="يفتح صفحة إنشاء حساب">
              <Input value={h.primaryGuest} onChange={(e) => setField('hero', 'primaryGuest', e.target.value)} />
            </Field>
            <Field label="الزر الأساسي لمن سجّل دخوله" hint="يفتح المكتبة بدل صفحة التسجيل">
              <Input value={h.primaryMember} onChange={(e) => setField('hero', 'primaryMember', e.target.value)} />
            </Field>
            <Field label="الزر الثاني">
              <Input value={h.secondary} onChange={(e) => setField('hero', 'secondary', e.target.value)} />
            </Field>
          </Grid>
        </div>
      );
    }
    case 'stats':
      return (
        <div className="space-y-3">
          {draft.stats.map((stat, i) => (
            <ItemBox key={i} title={`المربع ${i + 1}`}>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_2fr]">
                <Field label="النص الأساسي">
                  <Input
                    value={stat.value}
                    onChange={(e) => update('stats', draft.stats.map((s, j) => (j === i ? { ...s, value: e.target.value } : s)))}
                  />
                </Field>
                <Field label="كلمة صغيرة بجانبه" hint="اختياري، مثل «مستويات»">
                  <Input
                    value={stat.unit}
                    onChange={(e) => update('stats', draft.stats.map((s, j) => (j === i ? { ...s, unit: e.target.value } : s)))}
                  />
                </Field>
                <Field label="السطر الصغير تحته">
                  <Input
                    value={stat.label}
                    onChange={(e) => update('stats', draft.stats.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)))}
                  />
                </Field>
              </div>
            </ItemBox>
          ))}
        </div>
      );
    case 'about':
      return (
        <div className="space-y-4">
          <Field label="العنوان">
            <Input value={draft.about.title} onChange={(e) => setField('about', 'title', e.target.value)} />
          </Field>
          <Field label="الفقرة">
            <TextArea rows={5} value={draft.about.text} onChange={(e) => setField('about', 'text', e.target.value)} />
          </Field>
          <Field label="نص الزر">
            <Input value={draft.about.button} onChange={(e) => setField('about', 'button', e.target.value)} />
          </Field>
        </div>
      );
    case 'program':
      return (
        <div className="space-y-4">
          <Field label="العنوان">
            <Input value={draft.program.title} onChange={(e) => setField('program', 'title', e.target.value)} />
          </Field>
          <Field label="الوصف" hint="كروت المجالات (العقيدة، السيرة…) ستُضاف من قسم خاص بها لاحقًا">
            <TextArea rows={4} value={draft.program.text} onChange={(e) => setField('program', 'text', e.target.value)} />
          </Field>
        </div>
      );
    case 'hadith':
      return (
        <div className="space-y-4">
          <Field label="العنوان فوق الحديث">
            <Input value={draft.hadith.label} onChange={(e) => setField('hadith', 'label', e.target.value)} />
          </Field>
          <ListEditor
            items={draft.hadith.items}
            title={(i) => `الحديث ${i + 1}`}
            addLabel="إضافة حديث"
            blank={{ text: '', source: '' }}
            onChange={(items) => update('hadith', { ...draft.hadith, items })}
            render={(item, set) => (
              <div className="space-y-3">
                <Field label="نص الحديث">
                  <TextArea rows={3} value={item.text} onChange={(e) => set({ ...item, text: e.target.value })} />
                </Field>
                <Field label="المصدر">
                  <Input value={item.source} onChange={(e) => set({ ...item, source: e.target.value })} />
                </Field>
              </div>
            )}
          />
        </div>
      );
    case 'journey':
      return (
        <div className="space-y-4">
          <Field label="العنوان">
            <Input value={draft.journey.title} onChange={(e) => setField('journey', 'title', e.target.value)} />
          </Field>
          <Field label="الوصف">
            <TextArea value={draft.journey.text} onChange={(e) => setField('journey', 'text', e.target.value)} />
          </Field>
          <Field label="نص الزر">
            <Input value={draft.journey.button} onChange={(e) => setField('journey', 'button', e.target.value)} />
          </Field>
          {draft.journey.steps.map((step, i) => (
            <ItemBox key={i} title={`الخطوة ${String(i + 1).padStart(2, '0')}`}>
              <Grid>
                <Field label="عنوان الخطوة">
                  <Input
                    value={step.title}
                    onChange={(e) =>
                      update('journey', {
                        ...draft.journey,
                        steps: draft.journey.steps.map((s, j) => (j === i ? { ...s, title: e.target.value } : s)),
                      })
                    }
                  />
                </Field>
                <Field label="وصف الخطوة">
                  <Input
                    value={step.text}
                    onChange={(e) =>
                      update('journey', {
                        ...draft.journey,
                        steps: draft.journey.steps.map((s, j) => (j === i ? { ...s, text: e.target.value } : s)),
                      })
                    }
                  />
                </Field>
              </Grid>
            </ItemBox>
          ))}
        </div>
      );
    case 'faq':
      return (
        <div className="space-y-4">
          <Field label="عنوان القسم">
            <Input value={draft.faq.title} onChange={(e) => setField('faq', 'title', e.target.value)} />
          </Field>
          <Link
            to="/admin/faq"
            className="flex items-center justify-between gap-3 rounded-xl border border-[#C6A35D]/40 bg-[#F8F3E6]/70 px-4 py-3 text-[13px] text-[#0B4F3A] transition-colors hover:bg-[#F8F3E6]"
          >
            <span>الأسئلة وإجاباتها وترتيبها تُدار من صفحة «الأسئلة الشائعة».</span>
            <span className="inline-flex items-center gap-1 font-semibold">
              فتح الصفحة <ExternalLink className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>
      );
    case 'footer': {
      const ft = draft.footer;
      return (
        <div className="space-y-4">
          <Field label="نص التعريف">
            <TextArea rows={4} value={ft.text} onChange={(e) => setField('footer', 'text', e.target.value)} />
          </Field>
          <Grid>
            <Field label="عنوان العمود الأول">
              <Input value={ft.aboutTitle} onChange={(e) => setField('footer', 'aboutTitle', e.target.value)} />
            </Field>
            <Field label="رابط «الرؤية والرسالة»">
              <Input value={ft.vision} onChange={(e) => setField('footer', 'vision', e.target.value)} />
            </Field>
            <Field label="عنوان العمود الثاني">
              <Input value={ft.moreTitle} onChange={(e) => setField('footer', 'moreTitle', e.target.value)} />
            </Field>
            <Field label="رابط «التسجيل في الأكاديمية»">
              <Input value={ft.register} onChange={(e) => setField('footer', 'register', e.target.value)} />
            </Field>
            <Field label="حقوق النشر">
              <Input value={ft.copyright} onChange={(e) => setField('footer', 'copyright', e.target.value)} />
            </Field>
            <Field label="الشعار الصغير">
              <Input value={ft.tagline} onChange={(e) => setField('footer', 'tagline', e.target.value)} />
            </Field>
          </Grid>
          <p className="text-[12px] text-[#9A8F7C]">باقي روابط أسفل الصفحة تأخذ نفس أسماء القائمة العلوية.</p>
        </div>
      );
    }
    default:
      return null;
  }
}

function ItemBox({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#C6A35D]/45 bg-[#FFFDF7]/80 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-[#0B4F3A]">
          <LayoutTemplate className="h-3.5 w-3.5 text-[#C6A35D]" />
          {title}
        </span>
        {actions}
      </div>
      {children}
    </div>
  );
}

interface ListEditorProps<T> {
  items: T[];
  title: (index: number) => string;
  addLabel: string;
  blank: T;
  onChange: (items: T[]) => void;
  render: (item: T, set: (next: T) => void) => ReactNode;
}

function ListEditor<T>({ items, title, addLabel, blank, onChange, render }: ListEditorProps<T>) {
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const iconBtn =
    'grid h-8 w-8 place-items-center rounded-lg border border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453] transition-colors hover:border-[#0B4F3A]/40 hover:text-[#0B4F3A] disabled:opacity-40';
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <ItemBox
          key={i}
          title={title(i)}
          actions={
            <div className="flex items-center gap-1.5">
              <button type="button" className={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} aria-label="تحريك لأعلى">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={iconBtn}
                onClick={() => move(i, 1)}
                disabled={i === items.length - 1}
                aria-label="تحريك لأسفل"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={`${iconBtn} hover:!border-[#A8442F]/50 hover:!text-[#A8442F]`}
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                aria-label="حذف"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          }
        >
          {render(item, (next) => onChange(items.map((it, j) => (j === i ? next : it))))}
        </ItemBox>
      ))}
      <Btn variant="ghost" onClick={() => onChange([...items, clone(blank)])}>
        <Plus className="h-4 w-4" />
        <span>{addLabel}</span>
      </Btn>
    </div>
  );
}
