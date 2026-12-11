import type { Permissions } from '@/lib/staff';
import type { Tab } from './store';

/**
 * Page-specific help ("تعرّف على هذه الصفحة"). Pure content: no storage, no requests.
 * Each topic may name a practice demo; demos live in PracticeDemos.tsx and only use local state.
 */
export type HelpTopicId =
  'today' | 'presentations' | 'screen' | 'publishing' | 'design' | 'settings' | 'more';

export type PracticeKind = 'editor' | 'presentation' | 'playback' | 'schedule' | 'design';

export type HelpTopic = {
  id: HelpTopicId;
  /** Short label for the topic switcher. */
  label: string;
  title: string;
  intro: string;
  steps: string[];
  practice?: PracticeKind;
};

const tabTopics: Partial<Record<Tab, HelpTopicId>> = {
  الرئيسية: 'today',
  العروض: 'presentations',
  التحكم: 'screen',
  الجدولة: 'publishing',
  السجل: 'publishing',
  'طريقة العرض': 'design',
  القوالب: 'design',
  'خلفية الحصص': 'design',
  الشاشات: 'settings',
  المزيد: 'more',
};

/** Topic for the open page, or null when the page has no help (e.g. the unreleased assistant). */
export const topicForTab = (tab: Tab): HelpTopicId | null => tabTopics[tab] ?? null;

/** Topics this account may open. Design and settings are admin-only, like their pages. */
export function helpTopics(permissions: Permissions): HelpTopic[] {
  const admin = permissions.admin;
  const topics: (HelpTopic | false)[] = [
    {
      id: 'today',
      label: 'اليوم',
      title: 'صفحة اليوم',
      intro: 'هنا تجهّز ما يظهر على الشاشة اليوم: عنوان ورسالة وصور، ثم تنشره عندما يصبح جاهزًا.',
      steps: [
        'اكتب في «جهّز محتواك». ما تكتبه مسودة لا يراها أحد على الشاشة.',
        'راجع «معاينة المسودة» بجانب المحرر، أو زر التكبير على الجوال.',
        '«حفظ المسودة» يحفظ عملك دون عرضه، و«نشر على الشاشة» يرسله إلى الشاشة المحددة.',
        'الصورة المصغّرة «المنشور» أعلى الصفحة تعرض ما على الشاشة فعلًا الآن.',
      ],
      practice: 'editor',
    },
    {
      id: 'presentations',
      label: 'العروض',
      title: 'العروض التقديمية',
      intro:
        'للفعاليات والإذاعة: تُجهَّز ملفات PowerPoint والفيديو والصور على التلفاز مسبقًا، ثم تتحكم بها شريحة بشريحة.',
      steps: [
        admin
          ? 'اختر «وضع التقديم» ثم «تطبيق على الشاشة»؛ يعرض التلفاز شاشة انتظار بشعار المدرسة.'
          : 'إن لم تكن الشاشة في «وضع التقديم»، اطلب من مسؤول الشاشة تفعيله.',
        'أضف ملفات العرض وانتظر حتى يظهر «على التلفزيون ✓» بجانب كل ملف.',
        'الجمهور يرى شاشة الانتظار حتى تبدأ العرض، ثم تنقّل بـ«التالي» و«السابق».',
        '«شاشة سوداء» تخفي العرض مؤقتًا، و«إنهاء العرض» يعيد شاشة الانتظار.',
      ],
      practice: 'presentation',
    },
    {
      id: 'screen',
      label: 'الشاشة',
      title: 'التحكم بالشاشة',
      intro: 'تابع أجهزة العرض المرتبطة بالشاشة المحددة، وتحكّم بالتشغيل والصوت عن بُعد.',
      steps: [
        '«الشاشة متصلة» تعني أن التلفاز يرسل تقاريره الآن؛ «بانتظار جهاز العرض» تعني أنه غير متصل.',
        '«إيقاف مؤقت» و«التالي في القائمة» أوامر فورية تصل إلى التلفاز الحقيقي.',
        '«صوت الشاشة» يضبط الصوت على أجهزة العرض، لا على جوالك.',
        'لربط تلفاز: افتح صفحة /tv عليه، ثم اضغط «ربط جهاز» وأدخل الرمز الظاهر.',
      ],
      practice: 'playback',
    },
    {
      id: 'publishing',
      label: 'الجدولة والنشر',
      title: 'الجدولة وسجل النشر',
      intro: 'خطّط لمحتوى الأيام القادمة، وارجع إلى ما نشرته سابقًا.',
      steps: [
        'جهّز المسودة في «اليوم»، ثم اضغط «جدولة المحتوى» واختر تاريخًا قادمًا.',
        'يُنشر المحتوى المجدول تلقائيًا منتصف الليل بتوقيت الرياض في اليوم المحدد.',
        'احذف الموعد إن تغيّرت الخطة، فلن يُنشر.',
        '«سجل النشر» يحفظ ما نُشر سابقًا، ويمكنك استعادته كمسودة لتعديله.',
      ],
      practice: 'schedule',
    },
    admin && {
      id: 'design',
      label: 'التصميم',
      title: 'التصميم وطريقة العرض',
      intro: 'اختر نوع العرض لكل شاشة، ثم خصّص ألوانها وتوزيع عناصرها.',
      steps: [
        '«طريقة العرض»: المحتوى اليومي، أو صورة وفيديو، أو شرائح الصور، أو وضع التقديم، أو خلفية الحصص.',
        '«القوالب»: وزّع العناصر واضبط الألوان واحفظ تصميمك.',
        '«خلفية الحصص»: الساعة والحصص والصور ولوحة التميز في مكان واحد.',
        'لا يتغير التلفاز حتى تضغط زر التطبيق أو النشر.',
      ],
      practice: 'design',
    },
    admin && {
      id: 'settings',
      label: 'الإعدادات',
      title: 'الشاشات والأجهزة',
      intro: 'لكل شاشة محتواها وقالبها وأجهزتها. من هنا تضيف الشاشات وتديرها.',
      steps: [
        'أضف شاشة لكل تلفاز يعرض محتوى مختلفًا، مثل الساحة والمدخل.',
        'اربط التلفاز بالشاشة المطلوبة من «ربط جهاز» بإدخال الرمز الظاهر على صفحة /tv.',
        'اسم المدرسة وشعارها من قائمة الحساب ← «تعديل هوية المدرسة».',
        'حسابات الزملاء وصلاحياتهم من قائمة الحساب ← «الحسابات والصلاحيات».',
      ],
    },
    {
      id: 'more',
      label: 'المزيد',
      title: 'المزيد',
      intro: admin
        ? 'ما لا تحتاجه كل يوم: الجدولة وسجل النشر، والأخبار، وإعدادات الشاشات والأجهزة.'
        : 'ما لا تحتاجه كل يوم: الجدولة وسجل النشر والأخبار.',
      steps: [
        'اختر عنصرًا من القائمة لفتحه، وارجع بزر «المزيد» أعلى الصفحة.',
        'في كل صفحة زر «تعرّف على هذه الصفحة» يشرحها ويتيح لك التدريب عليها.',
        'يمكنك إعادة الجولة التعريفية من هنا أو من قائمة الحساب.',
      ],
    },
  ];
  return topics.filter((t): t is HelpTopic => !!t);
}
