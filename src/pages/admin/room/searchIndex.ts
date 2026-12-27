import type { Tab } from '../store';

export type Place = {
  title: string;
  /** Where it lives, shown under the title. */
  where: string;
  /** Other words people may type for it. */
  words: string;
  tab: Tab;
  anchor?: string;
  section?: string;
  admin?: boolean;
};

const today = 'اليوم';
const screen = 'الشاشة';
const daily = 'التصميم · تصميم اليومي';
const loop = 'التصميم · الخلفية والساعة';
const exams = 'التصميم · الاختبارات';

/** Settings that live inside pages. `section` names the panel a deep editor should open. */
export const places: Place[] = [
  {
    title: 'رسالة اليوم',
    where: today,
    words: 'عنوان نص كتابة محتوى موضوع',
    tab: 'الرئيسية',
    anchor: 'today-message',
  },
  {
    title: 'الصورة أو الفيديو',
    where: today,
    words: 'صوره رفع وسائط قص رابط درايف drive mp4',
    tab: 'الرئيسية',
    anchor: 'today-media',
  },
  {
    title: 'التاريخ على الشاشة',
    where: today,
    words: 'يوم تقويم',
    tab: 'الرئيسية',
    anchor: 'today-date',
  },
  {
    title: 'الشارة والتذييل ورمز QR',
    where: today,
    words: 'باركود اضافات عبارة badge',
    tab: 'الرئيسية',
    anchor: 'today-extras',
  },
  {
    title: 'صوت الخلفية',
    where: today,
    words: 'موسيقى نشيد mp3 صوت',
    tab: 'الرئيسية',
    anchor: 'today-audio',
  },
  {
    title: 'مستوى الصوت والتشغيل',
    where: screen,
    words: 'صوت كتم ايقاف تشغيل ريموت تحكم',
    tab: 'التحكم',
    anchor: 'screen-remote',
  },
  {
    title: 'الأجهزة المرتبطة',
    where: screen,
    words: 'تلفاز تلفزيون ربط جهاز رمز اتصال',
    tab: 'التحكم',
    anchor: 'screen-devices',
  },
  {
    title: 'إعادة تشغيل التلفاز أو إطفاؤه',
    where: screen,
    words: 'شاشة سوداء تحديث تعليق عطل مشكلة',
    tab: 'التحكم',
    anchor: 'screen-devices',
  },
  {
    title: 'رابط صفحة التلفاز',
    where: screen,
    words: 'tv رابط نسخ',
    tab: 'التحكم',
    anchor: 'screen-devices',
  },
  {
    title: 'المواعيد القادمة',
    where: 'النشر والسجل',
    words: 'جدولة موعد تقويم',
    tab: 'الجدولة',
  },
  {
    title: 'استعادة منشور سابق',
    where: 'النشر والسجل',
    words: 'سجل قديم رجوع تاريخ النشر',
    tab: 'السجل',
    anchor: 'publishing-history',
  },
  {
    title: 'توزيع عناصر الشاشة اليومية',
    where: daily,
    words: 'قالب ترتيب مكان',
    tab: 'القوالب',
    section: 'ready',
    admin: true,
  },
  {
    title: 'ألوان الشاشة اليومية',
    where: daily,
    words: 'لون الوان',
    tab: 'القوالب',
    section: 'colors',
    admin: true,
  },
  {
    title: 'الخط وحجم النص',
    where: daily,
    words: 'خط كتابة تكبير محاذاة هجري',
    tab: 'القوالب',
    section: 'text',
    admin: true,
  },
  {
    title: 'حجم الصورة ومكانها',
    where: daily,
    words: 'صوره زوايا',
    tab: 'القوالب',
    section: 'image',
    admin: true,
  },
  {
    title: 'صور الخلفية المتتابعة',
    where: daily,
    words: 'خلفية مؤثرات شرائح',
    tab: 'القوالب',
    section: 'background',
    admin: true,
  },
  {
    title: 'لوحة التميز',
    where: loop,
    words: 'متصدرين طلاب قدرات برو نجوم اسماء',
    tab: 'خلفية الحصص',
    section: 'لوحة التميز',
    admin: true,
  },
  {
    title: 'أوقات الحصص',
    where: loop,
    words: 'جدول توقيت صيفي شتوي حصة اخبار فسحة',
    tab: 'خلفية الحصص',
    section: 'الحصص والأخبار',
    admin: true,
  },
  {
    title: 'ألوان خلفية الحصص',
    where: loop,
    words: 'لون الوان',
    tab: 'خلفية الحصص',
    section: 'الألوان',
    admin: true,
  },
  {
    title: 'مكان الساعة ولوحة التميز',
    where: loop,
    words: 'توزيع قوالب ترتيب',
    tab: 'خلفية الحصص',
    section: 'التوزيع والقوالب',
    admin: true,
  },
  {
    title: 'إظهار عناصر وإخفاؤها',
    where: loop,
    words: 'حذف شعار طويق الوزارة',
    tab: 'خلفية الحصص',
    section: 'إظهار وإخفاء العناصر',
    admin: true,
  },
  {
    title: 'نصوص مخصصة على الخلفية',
    where: loop,
    words: 'كتابة عبارة خط',
    tab: 'خلفية الحصص',
    section: 'نصوص مخصصة',
    admin: true,
  },
  {
    title: 'الخلفية المتحركة',
    where: loop,
    words: 'نمط html فيديو امواج',
    tab: 'خلفية الحصص',
    section: 'تنويعات خلفية الحصص',
    admin: true,
  },
  {
    title: 'حجم الساعة والعناصر',
    where: loop,
    words: 'تكبير تصغير',
    tab: 'خلفية الحصص',
    section: 'أحجام عناصر الشاشة',
    admin: true,
  },
  {
    title: 'ألوان لوحة الاختبارات',
    where: exams,
    words: 'لون الوان اختبار لجان',
    tab: 'تصميم الاختبارات',
    anchor: 'exam-colors',
    admin: true,
  },
  {
    title: 'شفافية لوحة الاختبارات',
    where: exams,
    words: 'شفاف زجاجي بطاقات صفوف اختبار',
    tab: 'تصميم الاختبارات',
    anchor: 'exam-clear',
    admin: true,
  },
  {
    title: 'خلفية الاختبارات المتحركة',
    where: exams,
    words: 'حركة امواج انيميشن صورة خلفية اختبار',
    tab: 'تصميم الاختبارات',
    anchor: 'exam-backdrop',
    admin: true,
  },
  {
    title: 'شكل مؤقت الاختبار وحجمه',
    where: exams,
    words: 'موقت عداد وقت دائرة ثواني تكبير',
    tab: 'تصميم الاختبارات',
    anchor: 'exam-timer',
    admin: true,
  },
  {
    title: 'تصاميم المناسبات',
    where: 'التصميم · المناسبات',
    words: 'يوم وطني يوم عالمي html',
    tab: 'المناسبات',
    admin: true,
  },
  {
    title: 'التناوب التلقائي وانتقال الشعار',
    where: 'التصميم',
    words: 'تبديل متصدرين تلقائي',
    tab: 'طريقة العرض',
    anchor: 'design-running',
    admin: true,
  },
  {
    title: 'إضافة شاشة أو تسميتها',
    where: 'الشاشات والإعدادات',
    words: 'شاشات حذف اسم رابط العرض',
    tab: 'الشاشات',
    admin: true,
  },
  {
    title: 'تنظيف الصور غير المستخدمة',
    where: 'الشاشات والإعدادات',
    words: 'تخزين مساحة حذف',
    tab: 'الشاشات',
    anchor: 'settings-storage',
    admin: true,
  },
];

/** Spelling differences people do not think about: hamzas, ta marbuta, alef maqsura, harakat. */
export const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[\u064b-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();

/** Every typed word must start some word (with or without «ال»); better titles rank first. */
export function score(query: string, title: string, words: string) {
  const wanted = plain(query).split(' ').filter(Boolean);
  if (!wanted.length) return 1;
  const strip = (word: string) => word.replace(/^(و|ب|ل)?ال/, '');
  const split = (text: string) =>
    plain(text)
      .split(/[\s·،/()«»:]+/)
      .flatMap((word) => [word, strip(word)]);
  const inTitle = split(title);
  const inWords = split(words);
  let total = 0;
  for (const word of wanted) {
    const bare = strip(word) || word;
    const hits = (list: string[]) =>
      list.some((item) => item.startsWith(word) || item.startsWith(bare));
    if (hits(inTitle)) total += 3;
    else if (hits(inWords)) total += 1;
    else return 0;
  }
  return total + (plain(title).startsWith(plain(query)) ? 2 : 0);
}
