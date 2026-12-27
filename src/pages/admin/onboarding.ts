import type { Permissions } from '@/lib/staff';

/**
 * First-use guide: per user + device completion, and the tour's stops.
 *
 * Completion lives in localStorage only (no backend). The key holds the guide version and the
 * opaque staff id; the value holds a status and a timestamp. Never the username, tokens or any
 * session data. Bump TOUR_VERSION when the panel changes enough to be worth introducing again
 * (2: the control-room layout).
 */
export const TOUR_VERSION = 2;
const PREFIX = 'ezaati:tour:';
const SETUP_PREFIX = 'ezaati:setup-hidden:';

export type TourStatus = 'done' | 'skipped';

const keyFor = (staffId: string) => `${PREFIX}v${TOUR_VERSION}:${staffId}`;

/** null when storage is unavailable (private mode, blocked): then we never open by ourselves. */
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

/** The setup checklist on Today: closed for good by this user on this device. */
export function setupHidden(staffId: string): boolean {
  try {
    return localStorage.getItem(SETUP_PREFIX + staffId) === '1';
  } catch {
    return false;
  }
}

export function hideSetup(staffId: string) {
  try {
    localStorage.setItem(SETUP_PREFIX + staffId, '1');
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
      target: 'stage',
      title: 'مسودتك على شاشة كبيرة',
      body: 'هكذا سيبدو المحتوى على التلفاز. جرّب وعدّل بحرّية: لا يتغير التلفاز حتى تنشر.',
    },
    {
      target: 'editor',
      title: 'اكتب هنا',
      body: 'كل كلمة تكتبها تظهر على المسودة فورًا. وتحتها الصورة والتاريخ وبقية الإضافات.',
    },
    {
      target: 'publish',
      title: 'ثم انشر',
      body: '«نشر على الشاشة» يرسل المسودة إلى التلفاز. ويمكنك حفظها، أو جدولتها ليوم قادم.',
    },
    {
      target: 'onair',
      title: 'ما على التلفاز الآن',
      body: 'هذه الشاشة الصغيرة تعرض آخر ما نشرته، وتبقى أمامك في كل صفحة. اضغطها لتكبيرها.',
    },
    {
      target: 'nav',
      title: 'بقية الأدوات',
      body: permissions.admin
        ? '«العروض» للفعاليات، و«الشاشة» للصوت والأجهزة، و«التصميم» للألوان والتوزيع، و«المزيد» لما سواها.'
        : '«العروض» للفعاليات، و«الشاشة» للصوت والأجهزة، و«المزيد» للمواعيد وسجل النشر.',
    },
    {
      target: 'search',
      title: 'لا تجد شيئًا؟ ابحث عنه',
      body: 'اكتب ما تريد، مثل «الشعار» أو «الصوت»، وتفتح لك الصفحة مباشرة. وفي كل صفحة زر يشرحها.',
    },
  ];
}
