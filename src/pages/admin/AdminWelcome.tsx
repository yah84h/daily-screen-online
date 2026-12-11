import { Link } from 'react-router-dom';
import { CalendarDays, Compass, Newspaper, PenLine, Presentation, Radio } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { Tab } from './store';

/**
 * Signed-in greeting on Today with a collapsed list of shortcuts. Shortcuts only navigate or
 * open the tour; none of them saves, publishes or changes anything.
 */
export function AdminWelcome({
  invite,
  onNavigate,
  onWrite,
  onTour,
  onDecline,
}: {
  /** First use on this device: show the optional tour invitation. */
  invite: boolean;
  onNavigate: (tab: Tab) => void;
  onWrite: () => void;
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
      <details className="ds-quick">
        <summary>اختصارات سريعة</summary>
        <ul className="ds-quick-list" aria-label="اختصارات سريعة">
          <li>
            <button type="button" onClick={onWrite}>
              <PenLine size={17} aria-hidden="true" />
              اكتب محتوى اليوم
            </button>
          </li>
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
