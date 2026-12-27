import {
  Bot,
  CalendarDays,
  Feather,
  History,
  House,
  LayoutGrid,
  MonitorSmartphone,
  Newspaper,
  Palette,
  Presentation,
  Radio,
  Settings,
  Users,
} from 'lucide-react';
import type { Tab } from './store';

/**
 * One bar: bottom of the phone, side rail on wide screens. Four workspaces with one job each,
 * plus «المزيد» for plainly grouped, less frequent tasks.
 */
export const navigation = [
  { label: 'اليوم', icon: House, tabs: ['الرئيسية'] },
  { label: 'العروض', icon: Presentation, tabs: ['العروض'] },
  { label: 'الشاشة', icon: Radio, tabs: ['التحكم'] },
  {
    label: 'التصميم',

    icon: Palette,
    // One workspace; each id opens it on the matching canvas (old deep links keep working).
    tabs: ['طريقة العرض', 'القوالب', 'خلفية الحصص', 'تصميم الاختبارات', 'المناسبات'],
    admin: true,
  },
  {
    label: 'المزيد',

    icon: LayoutGrid,
    tabs: ['المزيد', 'المساعد', 'الجدولة', 'السجل', 'الشاشات'],
  },
] satisfies {
  label: string;
  icon: typeof House;
  tabs: Tab[];
  admin?: boolean;
}[];

/** A row in «المزيد»: opens a page (tab), a route (href), or the device section of «الشاشة». */
export type MoreItem = {
  key: string;
  icon: typeof House;
  title: string;
  hint: string;
  tab?: Tab;
  href?: string;
  /** Element id to bring into view after opening `tab`. */
  anchor?: string;
  admin?: boolean;
  news?: boolean;
};

/** «المزيد», grouped by task. Each group has a plain heading; nothing is a tab row. */
export const moreGroups: { title: string; items: MoreItem[] }[] = [
  {
    title: 'النشر',
    items: [
      {
        key: 'schedule',
        tab: 'الجدولة',
        icon: CalendarDays,
        title: 'المواعيد القادمة',
        hint: 'محتوى مجدول يُنشر منتصف الليل بتوقيت الرياض',
      },
      {
        key: 'history',
        tab: 'السجل',
        anchor: 'publishing-history',
        icon: History,
        title: 'سجل النشر',
        hint: 'ما نُشر سابقًا، ويمكن استعادته كمسودة',
      },
    ],
  },
  {
    title: 'الأجهزة والإعدادات',
    items: [
      {
        key: 'devices',
        tab: 'التحكم',
        anchor: 'screen-devices',
        icon: MonitorSmartphone,
        title: 'الأجهزة المرتبطة',
        hint: 'ربط تلفاز جديد، حالة الأجهزة وإلغاء الربط',
      },
      {
        key: 'screens',
        tab: 'الشاشات',
        icon: Settings,
        title: 'الشاشات وهوية المدرسة',
        hint: 'إضافة الشاشات وتسميتها، الشعار والتخزين',
        admin: true,
      },
      {
        key: 'simple',
        href: '/simple',
        icon: Feather,
        title: 'الوضع البسيط',
        hint: 'صفحة واحدة سهلة: الصورة والاسم وشكل الشاشة فقط',
      },
      {
        key: 'users',
        href: '/users',
        icon: Users,
        title: 'الحسابات والصلاحيات',
        hint: 'حسابات الزملاء وما يستطيع كل منهم فعله',
        admin: true,
      },
    ],
  },
  {
    title: 'الأخبار والمساعد',
    items: [
      {
        key: 'news',
        href: '/news',
        icon: Newspaper,
        title: 'الأخبار والمعرفة',
        hint: 'شريط الأخبار والأسئلة التقنية',
        news: true,
      },
      { key: 'assistant', tab: 'المساعد', icon: Bot, title: 'المساعد الذكي', hint: 'قريبًا' },
    ],
  },
];

/** Page header: a title and one line of purpose, never a hero. [title, purpose] */
const design: [string, string] = ['التصميم', 'نوع العرض، وشكل كل شاشة: ألوانها وخطوطها وتوزيعها.'];
const publishing: [string, string] = [
  'النشر والسجل',
  'ما سيظهر في الأيام القادمة، وما ظهر سابقًا.',
];
export const workspaceHeads: Record<Tab, [string, string]> = {
  الرئيسية: ['اليوم', 'اكتب، راجع المسودة على الشاشة الكبيرة، ثم انشر.'],
  العروض: ['العروض', 'للفعاليات والإذاعة: جهّز الملفات على التلفاز، ثم قدّم من جوالك.'],
  التحكم: ['الشاشة', 'التلفاز الحقيقي بين يديك: الصوت والتشغيل والأجهزة.'],
  'طريقة العرض': design,
  القوالب: design,
  'خلفية الحصص': design,
  'تصميم الاختبارات': design,
  المناسبات: design,
  المزيد: ['المزيد', 'المواعيد والسجل، والأجهزة والإعدادات.'],
  الجدولة: publishing,
  السجل: publishing,
  الشاشات: ['الشاشات والإعدادات', 'شاشات المدرسة وهويتها والتخزين.'],
  المساعد: ['المساعد الذكي', 'اطلب تعديلًا بكلماتك.'],
};

/** Design's parts; each maps to the tab id that opens it. */
export const designCanvases = [
  { tab: 'طريقة العرض', label: 'نوع العرض' },
  { tab: 'القوالب', label: 'تصميم اليومي' },
  { tab: 'خلفية الحصص', label: 'الخلفية والساعة' },
  { tab: 'تصميم الاختبارات', label: 'الاختبارات' },
  { tab: 'المناسبات', label: 'المناسبات' },
] satisfies { tab: Tab; label: string }[];
