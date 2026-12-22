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
  { label: 'اليوم', tour: 'nav-today', icon: House, tabs: ['الرئيسية'] },
  { label: 'العروض', tour: 'nav-presentations', icon: Presentation, tabs: ['العروض'] },
  { label: 'الشاشة', tour: 'nav-screen', icon: Radio, tabs: ['التحكم'] },
  {
    label: 'التصميم',
    tour: 'nav-design',
    icon: Palette,
    // One workspace; each id opens it on the matching canvas (old deep links keep working).
    tabs: ['طريقة العرض', 'القوالب', 'خلفية الحصص', 'المناسبات'],
    admin: true,
  },
  {
    label: 'المزيد',
    tour: 'nav-more',
    icon: LayoutGrid,
    tabs: ['المزيد', 'المساعد', 'الجدولة', 'السجل', 'الشاشات'],
  },
] satisfies {
  label: string;
  /** data-tour hook the guided tour uses to highlight this destination. */
  tour: string;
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
  badge?: 'schedule';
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
        badge: 'schedule',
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

/** Workspace header: one line of purpose, never a hero. [title, purpose] */
export const workspaceHeads: Record<Tab, [string, string]> = {
  الرئيسية: ['اليوم', 'جهّز المسودة وراجعها، ثم انشرها على الشاشة المحددة.'],
  العروض: ['العروض', 'جهّز ملفات العرض على التلفاز، ثم قدّمها من جوالك.'],
  التحكم: ['الشاشة', 'ما يعرضه التلفاز الآن، التشغيل والصوت، والأجهزة المرتبطة.'],
  'طريقة العرض': ['التصميم', 'نوع العرض، ثم تصميم كل لوحة لهذه الشاشة.'],
  القوالب: ['التصميم', 'نوع العرض، ثم تصميم كل لوحة لهذه الشاشة.'],
  'خلفية الحصص': ['التصميم', 'نوع العرض، ثم تصميم كل لوحة لهذه الشاشة.'],
  المناسبات: ['التصميم', 'نوع العرض، ثم تصميم كل لوحة لهذه الشاشة.'],
  المزيد: ['المزيد', 'النشر، الأجهزة والإعدادات، الأخبار والمساعدة.'],
  الجدولة: ['النشر والسجل', 'المواعيد القادمة، وما نُشر سابقًا لاستعادته كمسودة.'],
  السجل: ['النشر والسجل', 'المواعيد القادمة، وما نُشر سابقًا لاستعادته كمسودة.'],
  الشاشات: ['الشاشات والإعدادات', 'الشاشات وهوية المدرسة والتخزين.'],
  المساعد: ['المساعد الذكي', 'اطلب تعديلًا بكلماتك.'],
};

/** Design canvases; each maps to the tab id that opens it. */
export const designCanvases = [
  { tab: 'القوالب', label: 'تصميم اليومي' },
  { tab: 'خلفية الحصص', label: 'الخلفية والساعة' },
  { tab: 'المناسبات', label: 'المناسبات' },
] satisfies { tab: Tab; label: string }[];
