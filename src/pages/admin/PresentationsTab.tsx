import { FileUp, Music2, Presentation, Settings2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { withDisplayMode } from '@/lib/slideshow';
import { useAdmin } from './store';
import { PresentationEditor } from './PresentationEditor';
import { ShowEditor } from './ShowEditor';
import { BackgroundAudioEditor } from './BackgroundAudioEditor';
import { PublishBar } from './studio/PublishBar';
import { PresentStage } from './studio/PresentStage';

const kinds = [
  {
    id: 'show',
    icon: Presentation,
    name: 'وضع التقديم',
    text: 'للفعاليات: PowerPoint وفيديو وصور، تُجهَّز كلها على التلفاز قبل البدء.',
  },
] as const;
// Legacy PowerPoint mode: not selectable; listed only for a screen already in it.
const legacyKind = {
  id: 'presentation',
  icon: FileUp,
  name: 'ملف PowerPoint (وضع سابق)',
  text: 'الوضع الحالي لهذه الشاشة. لإضافة PowerPoint جديد استخدم «وضع التقديم».',
} as const;

const modeNames: Record<string, string> = {
  daily: 'المحتوى اليومي',
  loop: 'الخلفية والساعة',
  media: 'صورة أو فيديو',
  slideshow: 'شرائح الصور',
  presentation: 'ملف PowerPoint (وضع سابق)',
  show: 'وضع التقديم',
};

/**
 * Dedicated home for presentations. Choosing a kind only changes the draft: the TV changes when
 * the user explicitly applies (show) or publishes (PowerPoint). Uploading never starts a show.
 */
export function PresentationsTab() {
  const { permissions } = useAuth();
  const { data, template, setTemplate, busy, setTab } = useAdmin();
  const mode = template.displayMode || 'daily';
  const saved = data?.screen.template?.displayMode || 'daily';
  const presenting = mode === 'show' || mode === 'presentation';
  return (
    <div className="ds-presentations cs-present">
      {!presenting && <PresentStage step={0} />}
      <section className="cs-present-kind" aria-label="نوع العرض التقديمي">
        <div className="cs-present-kind-head">
          <div>
            <h2>طريقة العرض التقديمي</h2>
            <p>
              على الشاشة الآن: <b>{modeNames[saved] || saved}</b>. لن يتغير التلفاز حتى تطبّق أو
              تنشر.
            </p>
          </div>
          {permissions.admin && (
            <button className="button white" onClick={() => setTab('طريقة العرض')}>
              <Settings2 size={16} />
              كل أنواع العرض
            </button>
          )}
        </div>
        {permissions.admin ? (
          <div className="ds-choice" role="radiogroup" aria-label="طريقة العرض التقديمي">
            {[
              ...kinds,
              ...(saved === 'presentation' || mode === 'presentation' ? [legacyKind] : []),
            ].map(({ id, icon: Icon, name, text }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={mode === id}
                disabled={busy || !data}
                onClick={() => setTemplate((t) => withDisplayMode(t, id))}
              >
                <span className="ds-choice-icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <span>
                  <b>{name}</b>
                  <small>{text}</small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          !presenting && (
            <p className="ds-muted-note">
              هذه الشاشة ليست في وضع عرض تقديمي. اطلب من مسؤول الشاشة تفعيل «وضع التقديم» (يدعم
              ملفات PowerPoint).
            </p>
          )
        )}
      </section>
      {mode === 'show' && <ShowEditor />}
      {mode === 'presentation' && (
        <>
          <fieldset disabled={!data || busy} className="ds-card ds-plain-fieldset">
            <PresentationEditor />
            <details className="studio-audio-section">
              <summary>
                <Music2 size={17} /> صوت الخلفية
              </summary>
              <section aria-label="صوت الخلفية">
                <BackgroundAudioEditor />
              </section>
            </details>
          </fieldset>
          <PublishBar schedule={false} />
        </>
      )}
    </div>
  );
}
