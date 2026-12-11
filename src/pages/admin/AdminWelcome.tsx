import { Link } from 'react-router-dom';
import {
  ArrowRightLeft,
  CalendarDays,
  Compass,
  ImagePlus,
  Newspaper,
  PenLine,
  Presentation,
  Radio,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { Tab } from './store';

/**
 * Signed-in greeting on Today with three quick actions and a collapsed list of shortcuts.
 * Quick actions only focus the existing editor, open the real screen selector or the existing
 * photo picker; the draft still needs the usual «نشر على الشاشة». Shortcuts only navigate or open
 * the tour; none of them saves, publishes or changes anything.
 */
export function AdminWelcome({
  invite,
  onNavigate,
  onWrite,
  onSwitch,
  onPhoto,
  ready,
  onTour,
  onDecline,
}: {
  /** First use on this device: show the optional tour invitation. */
  invite: boolean;
  onNavigate: (tab: Tab) => void;
  onWrite: () => void;
  /** Absent when there is only one screen to choose. */
  onSwitch?: () => void;
  /** Absent when the current display mode has no photo (presentations). */
  onPhoto?: () => void;
  /** Data loaded and nothing saving or uploading. */
  ready: boolean;
  onTour: () => void;
  onDecline: () => void;
}) {
  const { staff, permissions } = useAuth();
  // Rendered as text (never HTML) and isolated so a Latin name does not reorder the line.
  const name = staff?.username?.trim();
  return (
    <section className="ds-welcome" aria-labelledby="ds-welcome-title">
      <h2 id="ds-welcome-title" className="ds-welcome-title">
        {name ? (
          <>
            أهلًا، <bdi className="ds-welcome-name">{name}</bdi>
          </>
        ) : (
          'أهلًا بك'
        )}
      </h2>
      <div className="ds-quick-actions" role="group" aria-label="إجراءات سريعة">
        <button type="button" disabled={!ready} onClick={onWrite}>
          <PenLine size={18} aria-hidden="true" />
          تعديل سريع
        </button>
        {onSwitch && (
          <button type="button" disabled={!ready} onClick={onSwitch}>
            <ArrowRightLeft size={18} aria-hidden="true" />
            تبديل الشاشة
          </button>
        )}
        {onPhoto && (
          <button type="button" disabled={!ready} onClick={onPhoto}>
            <ImagePlus size={18} aria-hidden="true" />
            إضافة صورة
          </button>
        )}
      </div>
      <details className="ds-quick">
        <summary>اختصارات سريعة</summary>
        <ul className="ds-quick-list" aria-label="اختصارات سريعة">
          <li>
            <button type="button" onClick={() => onNavigate('العروض')}>
              <Presentation size={17} aria-hidden="true" />
              فتح العروض
            </button>
          </li>
          <li>
            <button type="button" onClick={() => onNavigate('التحكم')}>
              <Radio size={17} aria-hidden="true" />
              التحكم بالشاشة
            </button>
          </li>
          <li>
            <button type="button" onClick={() => onNavigate('الجدولة')}>
              <CalendarDays size={17} aria-hidden="true" />
              الجدولة وسجل النشر
            </button>
          </li>
          {permissions.news && (
            <li>
              <Link to="/news">
                <Newspaper size={17} aria-hidden="true" />
                الأخبار والمعرفة
              </Link>
            </li>
          )}
          <li>
            <button type="button" onClick={onTour}>
              <Compass size={17} aria-hidden="true" />
              الجولة التعريفية
            </button>
          </li>
        </ul>
      </details>
      {invite && (
        <div className="ds-tour-invite" role="group" aria-labelledby="ds-tour-invite-title">
          <span className="ds-tour-invite-icon" aria-hidden="true">
            <Compass size={20} />
          </span>
          <div className="ds-tour-invite-text">
            <b id="ds-tour-invite-title">جديد هنا؟ خذ جولة قصيرة</b>
            <small>
              نعرّفك على اليوم والنشر والعروض والشاشة. لن يُحفظ أو يُنشر شيء أثناء الجولة.
            </small>
          </div>
          <div className="ds-tour-invite-actions">
            <button type="button" className="button primary" onClick={onTour}>
              ابدأ الجولة
            </button>
            <button type="button" className="tour-skip" onClick={onDecline}>
              ليس الآن
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
