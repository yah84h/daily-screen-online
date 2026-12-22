import type { Permissions } from '@/lib/staff';

/**
 * First-use guided tour: steps and per user + device completion.
 *
 * Completion lives in localStorage only (no backend). The key holds the tour version and the
 * opaque staff id; the value holds a status and a timestamp. Never the username, tokens or any
 * session data. Bump TOUR_VERSION when the tour changes enough to be worth offering again.
 */
export const TOUR_VERSION = 1;
const PREFIX = 'ezaati:tour:';

export type TourStatus = 'done' | 'skipped';

const keyFor = (staffId: string) => `${PREFIX}v${TOUR_VERSION}:${staffId}`;

/** null when storage is unavailable (private mode, blocked): then we never auto-offer. */
export function tourSeen(staffId: string): boolean | null {
  try {
    return localStorage.getItem(keyFor(staffId)) !== null;
  } catch {
    return null;
  }
}

export function markTour(staffId: string, status: TourStatus) {
  try {
    localStorage.setItem(keyFor(staffId), JSON.stringify({ status, at: Date.now() }));
  } catch {}
}

export type TourStep = {
  /** Value of the data-tour attribute on the existing control to highlight. */
  target: string;
  title: string;
  body: string;
};

/** Steps the account may see. Every target is an existing control; the tour never presses it. */
export function tourSteps(permissions: Permissions): TourStep[] {
  return [
    {
      target: 'nav-today',
      title: 'اليوم',
      body: 'هنا تجهّز محتوى الشاشة: عنوان اليوم والرسالة والصور. ما تكتبه يبقى مسودة لا تظهر على الشاشة.',
    },
    {
      target: 'publish',
      title: 'النشر على الشاشة',
      body: 'عندما تجهز المسودة، اضغط «نشر على الشاشة». لا يُنشر شيء إلا بضغطك أنت، ولن ننشر شيئًا أثناء هذه الجولة.',
    },
    {
      target: 'nav-presentations',
      title: 'العروض',
      body: 'ملفات PowerPoint ووضع التقديم للفعاليات، مع التحكم بالشرائح من جوالك.',
    },
    {
      target: 'nav-screen',
      title: 'الشاشة',
      body: 'تابع الأجهزة المرتبطة، وتحكم بالتشغيل والصوت على الشاشة المحددة.',
    },
    {
      target: 'nav-more',
      title: 'المزيد',
      body: permissions.admin
        ? 'الجدولة وسجل النشر، والأخبار، وإعدادات الأجهزة وهوية المدرسة.'
        : 'الجدولة وسجل النشر، والأخبار.',
    },
    {
      target: 'account',
      title: 'حسابك والمساعدة',
      body: 'من هنا تغيّر كلمة المرور أو تسجّل الخروج، وتعيد هذه الجولة متى شئت.',
    },
  ];
}
