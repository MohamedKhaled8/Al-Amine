/**
 * Editable copy of the public student home (/student-home).
 *
 * The admin dashboard stores a partial JSON document; `mergeStudentHome` lays it
 * over these defaults so a missing or malformed field always falls back to the
 * original wording. The subject cards (العقيدة، السيرة …) are not part of this
 * document: they will be managed from the dashboard on their own later.
 */

export interface HomeStat {
  value: string;
  unit: string;
  label: string;
}

export interface HomeHadith {
  text: string;
  source: string;
}

export interface HomeStep {
  title: string;
  text: string;
}

export interface StudentHomeContent {
  nav: {
    home: string;
    about: string;
    aboutProgram: string;
    aboutProject: string;
    plan: string;
    curriculum: string;
    schedule: string;
    faculty: string;
    library: string;
    admissions: string;
    admin: string;
    login: string;
  };
  hero: {
    title: string;
    titleAccent: string;
    subtitle: string;
    lede: string;
    primaryGuest: string;
    primaryMember: string;
    secondary: string;
  };
  stats: HomeStat[];
  about: { title: string; text: string; button: string };
  program: { title: string; text: string };
  hadith: { label: string; items: HomeHadith[] };
  journey: { title: string; text: string; button: string; steps: HomeStep[] };
  /** the questions themselves are managed on the FAQ page (faq_items) */
  faq: { title: string };
  footer: {
    text: string;
    aboutTitle: string;
    vision: string;
    moreTitle: string;
    register: string;
    copyright: string;
    tagline: string;
  };
}

export const STUDENT_HOME_DEFAULTS: StudentHomeContent = {
  nav: {
    home: 'الرئيسية',
    about: 'عن البرنامج',
    aboutProgram: 'عن البرنامج',
    aboutProject: 'تعريف بالمشروع',
    plan: 'الخطة الدراسية',
    curriculum: 'المنهج الدراسي',
    schedule: 'الجدول الزمني',
    faculty: 'هيئة التدريس',
    library: 'سلسلة الأمين العلمية',
    admissions: 'القبول والتسجيل',
    admin: 'لوحة الإدارة',
    login: 'دخول المشاركين',
  },
  hero: {
    title: 'ما لا يسع المسلم',
    titleAccent: 'جَهْلَهُ',
    subtitle: 'برنامج مجمع الأمين التعليمي للعلوم الشرعية واللغة العربية',
    lede:
      'نبدأ رحلتك مع علم نافع، كتابًا نافعًا ومنهجًا واضحًا للنهوض،\nوتتعلّم مبادئ العلوم الإسلامية باللغة العربية وما لا يسع المسلم\nأن يكون جاهلًا به، في بيئة تعليمية متكاملة وحديثة.',
    primaryGuest: 'سجّل الآن',
    primaryMember: 'ابدأ التعلّم',
    secondary: 'استعرض الخطة الدراسية',
  },
  stats: [
    { value: 'مجاني بالكامل', unit: '', label: 'دون أي رسوم دراسية' },
    { value: 'شهادة إتمام معتمدة', unit: '', label: 'عند اجتياز المستويات' },
    { value: 'عبر الإنترنت', unit: '', label: 'في أي مكان وزمان' },
    { value: '4', unit: 'مستويات', label: 'عامان · 12 أسبوعاً للمستوى' },
    { value: '17 يناير', unit: '', label: '15 ساعة أسبوعياً · الدورة التالية' },
  ],
  about: {
    title: 'عن برنامج مجمع الأمين التعليمي',
    text: 'برنامجُ مجمعِ الأمينِ التعليميِّ برنامجٌ إلكترونيٌّ تفاعليٌّ، يهدفُ إلى تقريبِ العلمِ الشرعيِّ للراغبين فيه، يوفّر لمتابعيه منصَّةً تفاعلية عن طريق شبكة الإنترنت بإشراف نخبة من المعلمين والمتخصصين.',
    button: 'اكتشف المزيد',
  },
  program: {
    title: 'البرنامج',
    text: 'يوفر برنامج مجمع الأمين التعليمي سبعة مجالات علميّة للمشاركين فيه لتعزيز فهمٍ وسطيّ صحيح متدرجٌ للإسلام مقترنٌ بالدّليل وبأدوات عصريّة وأسلوب سهل وممتع.',
  },
  hadith: {
    label: 'قال رسول الله ﷺ',
    items: [
      {
        text: 'مَن سلَكَ طريقًا يلتَمِسُ فيهِ علمًا ؛ سَهَّلَ اللَّهُ لَهُ بهِ طريقًا إلى الجنَّةِ',
        source: 'صحيح مسلم',
      },
      { text: 'مَن يُرِدِ اللَّهُ بهِ خَيرًا يُفَقِّهْهُ في الدِّينِ', source: 'متفق عليه (البخاري ومسلم)' },
      { text: 'خيرُكُم مَن تعلَّمَ القرآنَ وعلَّمَهُ', source: 'صحيح البخاري' },
      {
        text: 'إنَّ اللَّهَ وملائكتَهُ وأَهْلَ السَّمواتِ والأرضِ حتَّى النَّملةَ في جُحْرِها وحتَّى الحوتَ ليصلُّونَ على مُعلِّمِ النَّاسِ الخيرَ',
        source: 'سنن الترمذي',
      },
      {
        text: 'إذا ماتَ الإنسانُ انقطعَ عنهُ عملُهُ إلَّا من ثلاثةٍ: إلَّا من صدقةٍ جاريةٍ، أو علمٍ يُنتفَعُ بِهِ، أو ولدٍ صالحٍ يدعو لَهُ',
        source: 'صحيح مسلم',
      },
    ],
  },
  journey: {
    title: 'مسارك للمشاركة في البرنامج',
    text: 'اشترك في برنامج مجمع الأمين التعليمي عبر الإنترنت من أيّ مكان في العالم وابدأ رحلتك التفاعلية بشكل مجانيّ.',
    button: 'اكتشف المزيد',
    steps: [
      { title: 'اختر المسار', text: 'قم بالتسجيل واختر المسار التعليمي المناسب لك' },
      { title: 'احصل على موارد علمية', text: 'احصل على موارد علمية بينما تنتظر بداية الدورة' },
      { title: 'شارك و تواصل', text: 'شارك في المنصة والمحاضرات والكتب والمنتديات' },
      { title: 'قدم الاختبارات النهائية', text: 'تقدم في البرنامج من خلال اجتياز الامتحانات التفاعلية' },
      { title: 'احصل على شهادة الاتمام', text: 'احصل على شهادة التخرّج عند إتمامك البرنامج بنجاح' },
    ],
  },
  faq: {
    title: 'أسئلة شائعة',
  },
  footer: {
    text: 'مجمعُ الأمينِ التعليميُّ - برنامجٌ إلكترونيٌّ تفاعليٌّ عن طريقِ الإنترنت يصلكَ أينما كنتَ، ويتيحُ لكَ اكتسابَ العلومِ الشرعيةِ وفقَ المبادئِ الأساسيةِ للإسلامِ الوسطيِّ المستندِ إلى القرآنِ والسُّنّةِ وبفهمِ السّلفِ الصالحِ.',
    aboutTitle: 'عن مجمع الأمين التعليمي',
    vision: 'الرؤية والرسالة',
    moreTitle: 'المزيد',
    register: 'التسجيل في الأكاديمية',
    copyright: 'مجمع الأمين التعليمي © 2026',
    tagline: 'بوابة التعليم الإلكتروني المتكاملة',
  },
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Keeps only the fields the defaults know about, with the right types. */
function mergeValue<T>(base: T, stored: unknown, fixedLength: boolean): T {
  if (typeof base === 'string') return (typeof stored === 'string' ? stored : base) as T;
  if (Array.isArray(base)) {
    if (!Array.isArray(stored)) return base;
    const template = base[0];
    if (fixedLength) {
      return base.map((item, i) => mergeValue(item, stored[i], false)) as T;
    }
    return stored
      .filter(isObject)
      .slice(0, 50)
      .map((item) => mergeValue(template, item, false)) as T;
  }
  if (isObject(base)) {
    const src = isObject(stored) ? stored : {};
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(base)) {
      // stats and journey steps carry fixed icons/numbers, so their count is fixed
      const fixed = key === 'stats' || key === 'steps';
      out[key] = mergeValue(value, src[key], fixed);
    }
    return out as T;
  }
  return base;
}

export function mergeStudentHome(stored: unknown): StudentHomeContent {
  return mergeValue(STUDENT_HOME_DEFAULTS, stored, false);
}
