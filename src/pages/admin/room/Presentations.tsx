import { ArrowLeft, FileUp, Layers, Monitor, Music2, Play, Presentation } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { withDisplayMode } from '@/lib/slideshow';
import { BackgroundAudioEditor } from '../BackgroundAudioEditor';
import { modeName } from '../DisplayModes';
import { PresentationEditor } from '../PresentationEditor';
import { ShowEditor } from '../ShowEditor';
import { useAdmin } from '../store';
import { FoldCard } from './Card';
import { useRoom } from './context';
import { PublishDock } from './PublishDock';
import { TvFrame } from './Tv';

const steps = [
  [Monitor, 'شغّل وضع التقديم', 'يعرض التلفاز شاشة انتظار بشعار المدرسة.'],
  [FileUp, 'أرسل الملفات', 'PowerPoint وفيديو وصور، تُحفظ كلها على التلفاز قبل البدء.'],
  [Play, 'ابدأ العرض', 'وتنقّل بين الشرائح من جوالك.'],
] as const;

/**
 * «العروض»: from an idle screen to presenting. Preparing never starts a show; the audience sees
 * the waiting screen until «ابدأ العرض». While presenting this page is the remote.
 */
export function Presentations() {
  const { permissions } = useAuth();
  const { data, content, template, setTemplate, applyDisplayMode, busy } = useAdmin();
  const { openModes } = useRoom();
  if (!data) return null;
  const mode = template.displayMode || 'daily';
  const saved = data.screen.template.displayMode || 'daily';

  if (mode === 'show')
    return (
      <div className="cr-present">
        <ShowEditor />
        {permissions.admin && saved === 'show' && (
          <p className="cr-present-exit">
            انتهت الفعالية؟
            <button type="button" className="cr-btn compact" onClick={openModes}>
              <Layers size={16} aria-hidden="true" />
              العودة إلى عرض آخر
            </button>
          </p>
        )}
      </div>
    );

  if (mode === 'presentation')
    return (
      <div className="cr-present cr-legacy">
        <div className="cr-callout" role="note">
          <FileUp size={22} aria-hidden="true" />
          <div>
            <b>ملف PowerPoint (وضع سابق)</b>
            <p>
              يبقى كما هو على هذه الشاشة. للعروض الجديدة استخدم «وضع التقديم»: يدعم الفيديو أيضًا.
            </p>
          </div>
          {permissions.admin && (
            <div className="cr-callout-actions">
              <button
                type="button"
                className="cr-btn"
                disabled={busy}
                onClick={() => setTemplate((t) => withDisplayMode(t, 'show'))}
              >
                الانتقال إلى وضع التقديم
              </button>
            </div>
          )}
        </div>
        <fieldset disabled={busy} className="cr-cards">
          <section className="cr-card">
            <PresentationEditor />
          </section>
          <FoldCard
            title="صوت الخلفية"
            icon={Music2}
            value={content.backgroundAudio?.name || 'بدون صوت'}
          >
            <BackgroundAudioEditor />
          </FoldCard>
        </fieldset>
        <PublishDock later={false} />
      </div>
    );

  return (
    <div className="cr-present-start">
      <div className="cr-stage">
        <div className="cr-stage-bar">
          <span className="cr-tag">على الشاشة</span>
          <span className="cr-stage-note">{modeName(saved)}</span>
        </div>
        <TvFrame glow={data.screen.template.background}>
          <Screen
            content={data.current?.content || content}
            template={data.screen.template}
            school={data.school}
          />
        </TvFrame>
      </div>
      <section className="cr-present-pitch" aria-labelledby="cr-present-title">
        <h2 id="cr-present-title">لديك فعالية أو إذاعة؟</h2>
        <ol>
          {steps.map(([Icon, title, text]) => (
            <li key={title}>
              <Icon size={22} aria-hidden="true" />
              <span>
                <b>{title}</b>
                <small>{text}</small>
              </span>
            </li>
          ))}
        </ol>
        {permissions.admin ? (
          <>
            <button
              type="button"
              className="cr-btn primary big"
              disabled={busy}
              onClick={() => void applyDisplayMode('show')}
            >
              <Presentation size={20} aria-hidden="true" />
              تشغيل وضع التقديم
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <p className="cr-note">
              سيحل على «{data.screen.name}» محل «{modeName(saved)}» فورًا، وتعود إليه متى شئت.
            </p>
          </>
        ) : (
          <p className="cr-note">
            هذه الشاشة ليست في وضع التقديم. اطلب من مسؤول الحساب تشغيله من صفحة «العروض».
          </p>
        )}
      </section>
    </div>
  );
}
