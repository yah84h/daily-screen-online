import {
  Bot,
  CalendarDays,
  House,
  LayoutGrid,
  Palette,
  Presentation,
  Radio,
  Settings,
} from 'lucide-react';
import type { Tab } from './store';

/**
 * One bar: bottom of the phone, side rail on wide screens. Everyday jobs first; presentations
 * get their own destination; everything else lives in "More".
 */
export const navigation = [
  { label: 'اليوم', tour: 'nav-today', icon: House, tabs: ['الرئيسية'] },
  { label: 'العروض', tour: 'nav-presentations', icon: Presentation, tabs: ['العروض'] },
  { label: 'الشاشة', tour: 'nav-screen', icon: Radio, tabs: ['التحكم'] },
  {
    label: 'التصميم',
    tour: 'nav-design',
    icon: Palette,
    tabs: ['طريقة العرض', 'القوالب', 'خلفية الحصص'],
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

/** Pages that open from the "More" list, with a back arrow instead of a sub-menu. */
export const moreItems = [
  {
    tab: 'الجدولة',
    icon: CalendarDays,
    title: 'الجدولة وسجل النشر',
    hint: 'المواعيد القادمة والمحتوى المنشور سابقًا',
  },

  { tab: 'المساعد', icon: Bot, title: 'المساعد الذكي', hint: 'اطلب تعديلًا بكلماتك' },
  {
    tab: 'الشاشات',
    icon: Settings,
    title: 'الأجهزة والإعدادات',
    hint: 'الشاشات، الأجهزة وهوية المدرسة',
    admin: true,
  },
] satisfies { tab: Tab; icon: typeof House; title: string; hint: string; admin?: boolean }[];

export const sectionLabels: Partial<Record<Tab, string>> = {
  'طريقة العرض': 'نوع العرض',
  القوالب: 'تصميم اليومي',
  'خلفية الحصص': 'الخلفية والساعة',
  الجدولة: 'الجدولة وسجل النشر',
  السجل: 'الجدولة وسجل النشر',
  المساعد: 'المساعد الذكي',
  الشاشات: 'الأجهزة والإعدادات',
};
