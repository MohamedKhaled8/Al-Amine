export const MONTHS: Readonly<Record<string, string>> = {
  '2025-09': 'سبتمبر',
  '2025-10': 'أكتوبر',
  '2025-11': 'نوفمبر',
  '2025-12': 'ديسمبر',
  '2026-01': 'يناير',
  '2026-02': 'فبراير',
  '2026-03': 'مارس',
  '2026-04': 'أبريل',
  '2026-05': 'مايو',
  '2026-06': 'يونيو',
  '2026-07': 'يوليو',
  '2026-08': 'أغسطس',
  '2026-09': 'سبتمبر',
  '2026-10': 'أكتوبر',
  '2026-11': 'نوفمبر',
  '2026-12': 'ديسمبر',
};

export const LEVELS = [
  'حلقة النور',
  'حلقة الفرقان',
  'حلقة البيان',
  'حلقة الإحسان',
  'حلقة الهدى',
] as const;

export function fmt(n: number | string | null | undefined): string {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0';
  return new Intl.NumberFormat('en-US').format(v);
}

export function money(n: number | string | null | undefined): string {
  return `${fmt(n)} ر.س`;
}

export function todayISO(): string {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function currentMonth(): string {
  return todayISO().slice(0, 7);
}

export function arabicDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function shortDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      day: 'numeric',
      month: 'long',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function monthLabel(month?: string | null): string {
  if (!month) return '—';
  return `${MONTHS[month] ?? month} ${month.slice(0, 4)}`;
}

export function rate(present = 0, absent = 0, late = 0): number {
  const total = present + absent + late;
  if (!total) return 0;
  return Math.round((present / total) * 100);
}

export function attendanceTone(status: string): 'green' | 'gold' | 'red' {
  if (status === 'حاضر') return 'green';
  if (status === 'متأخر') return 'gold';
  return 'red';
}

export function paymentTone(status: string): 'green' | 'gold' | 'red' {
  if (status === 'مدفوع') return 'green';
  if (status === 'معلق') return 'gold';
  return 'red';
}

export const CATEGORIES = ['تلاوات مرتلة', 'تلاوات مجودة', 'مراجعة الحفظ', 'تعليمي', 'مرئيات'] as const;

export const RECITERS = [
  { id: 'alafasy', name: 'مشاري العفاسي' },
  { id: 'sudais', name: 'عبد الرحمن السديس' },
  { id: 'shuraim', name: 'سعود الشريم' },
  { id: 'husary', name: 'محمود خليل الحصري' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي' },
  { id: 'maher', name: 'ماهر المعيقلي' },
  { id: 'hudhaify', name: 'علي الحذيفي' },
  { id: 'shaatree', name: 'أبو بكر الشاطري' },
  { id: 'ajamy', name: 'أحمد العجمي' },
  { id: 'husary_mujawwad', name: 'الحصري (مجوّد)' },
] as const;

export const SURAHS = [
  { n: 1, name: 'الفاتحة' },
  { n: 2, name: 'البقرة' },
  { n: 3, name: 'آل عمران' },
  { n: 18, name: 'الكهف' },
  { n: 19, name: 'مريم' },
  { n: 36, name: 'يس' },
  { n: 55, name: 'الرحمن' },
  { n: 56, name: 'الواقعة' },
  { n: 67, name: 'الملك' },
  { n: 78, name: 'النبأ' },
  { n: 87, name: 'الأعلى' },
  { n: 112, name: 'الإخلاص' },
] as const;
