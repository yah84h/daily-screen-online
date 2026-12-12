import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Maximize2, Music2, Palette, Presentation } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { useAdmin } from './store';
import { DailyContentFields } from './studio/DailyContentFields';
import { DailyMediaFields } from './studio/DailyMediaFields';
import { BackgroundAudioEditor } from './BackgroundAudioEditor';
import { MediaOnlyEditor, ModeChooserWidget, isPresentationMode, modeName } from './DisplayModes';
import { PublishBar } from './studio/PublishBar';
import { MainPhotoPicker } from './studio/MainPhotoPicker';

/**
 * Today: compose the selected screen's draft, then publish it. One document instead of tabs:
 * the mode line (what the screen shows; admins change it with the usual confirmation before
 * leaving a live presentation), «موضوع اليوم», «الصور والوسائط» and background audio, all writing
 * the same draft in the store. The draft column shows the draft preview and the only publish
 * controls. Nothing here sends a live screen command: playback and volume live in «الشاشة».
 */
export function HomeTab() {
  const { permissions } = useAuth();
  const { data, content, template, dirty, templateDirty, busy, setModal, setTab } = useAdmin();
  const mode = template.displayMode || 'daily';
  const applied = data?.screen.template.displayMode || 'daily';
  const presenting = isPresentationMode(mode);
  const daily = mode === 'daily' || mode === 'loop';
  const mediaFirst = mode === 'media' || mode === 'slideshow';
  const screenId = data?.screen.id;
  // During a live presentation the draft stays closed until the user explicitly opens it.
  const [draftOpen, setDraftOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const seenScreen = useRef(screenId);
  useEffect(() => {
    if (seenScreen.current === screenId) return;
    seenScreen.current = screenId;
    setDraftOpen(false);
    setModeOpen(false);
  }, [screenId]);
  useEffect(() => {
    if (!presenting) setDraftOpen(false);
  }, [presenting]);
  const changed = dirty || templateDirty;
  const editing = !presenting || draftOpen;

  const topic = (
    <section className="cs-compose-section" aria-labelledby="cs-topic-title" key="topic">
      <div className="cs-section-head">
        <h2 id="cs-topic-title">موضوع اليوم</h2>
        <span className="ds-draft-tag">مسودة</span>
      </div>
      {mediaFirst && (
        <p className="ds-widget-note" role="note">
          «{modeName(mode)}» يعرض الوسائط بملء الشاشة، فلن يظهر الموضوع حتى تغيّر نوع العرض.
        </p>
      )}
      <DailyContentFields />
    </section>
  );
  const media = (
    <section className="cs-compose-section" aria-labelledby="cs-media-title" key="media">
      <div className="cs-section-head">
        <h2 id="cs-media-title">الصور والوسائط</h2>
        <span className="ds-draft-tag">مسودة</span>
      </div>
      <MainPhotoPicker />
      {daily || presenting ? <DailyMediaFields /> : <MediaOnlyEditor />}
    </section>
  );

  return (
    <div className={'cs-today' + (presenting ? ' presenting' : '')}>
      <section className="cs-mode-line" aria-label="وضع الشاشة">
        <div className="cs-mode-line-text">
          <span className="cs-mode-line-label">على الشاشة الآن</span>
          <b>«{modeName(applied)}»</b>
        </div>
        {permissions.admin ? (
          <div className="cs-mode-line-actions">
            <button
              type="button"
              className="button white"
              aria-expanded={modeOpen}
              aria-controls="cs-mode-chooser"
              onClick={() => setModeOpen((open) => !open)}
            >
              تغيير نوع العرض
              <ChevronDown size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="تعديل التصميم"
              title="تعديل التصميم"
              onClick={() => setTab(mode === 'loop' ? 'خلفية الحصص' : 'القوالب')}
            >
              <Palette size={18} />
            </button>
          </div>
        ) : (
          <small className="cs-mode-line-hint">يغيّره مسؤول الحساب.</small>
        )}
        {permissions.admin && modeOpen && (
          <div className="cs-mode-line-chooser" id="cs-mode-chooser">
            <ModeChooserWidget />
          </div>
        )}
      </section>

      {presenting && (
        <div
          className="ds-widget-choice cs-present-notice"
          role="group"
          aria-labelledby="today-choice"
        >
          <span className="ds-choice-icon" aria-hidden="true">
            <Presentation size={22} />
          </span>
          <div>
            <b id="today-choice">الشاشة تعرض عرضًا تقديميًا الآن</b>
            <p>
              أدِر العرض وصوره وفيديوهاته من «العروض». ويمكنك تجهيز موضوع اليوم وصورته كمسودة دون
              إيقاف العرض.
            </p>
          </div>
          <div className="ds-widget-choice-actions">
            <button type="button" className="button primary" onClick={() => setTab('العروض')}>
              فتح العروض
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
            {!draftOpen && (
              <button type="button" className="button white" onClick={() => setDraftOpen(true)}>
                تحرير المسودة
              </button>
            )}
          </div>
        </div>
      )}

      {editing && (
        <div className="cs-today-grid">
          <section className="cs-compose studio-editor" aria-label="تحرير محتوى الشاشة">
            <div className="cs-compose-head">
              <span className={'studio-draft-tag' + (changed ? ' changed' : '')}>
                {changed ? 'تعديلات غير منشورة' : 'لا تعديلات جديدة'}
              </span>
              {!presenting && (
                <button
                  type="button"
                  className="button white studio-mobile-draft-preview"
                  aria-label="معاينة المسودة"
                  onClick={() => setModal('preview')}
                >
                  <Maximize2 size={17} aria-hidden="true" />
                  معاينة
                </button>
              )}
              {presenting && (
                <p className="ds-widget-note" role="note">
                  مسودة فقط: يبقى العرض التقديمي على الشاشة. لتظهر هذه المسودة غيّر «نوع العرض» ثم
                  انشر.
                </p>
              )}
            </div>
            <fieldset disabled={!data || busy} className="studio-editor-body cs-compose-body">
              {mediaFirst ? [media, topic] : [topic, media]}
              {!presenting && (
                <details className="studio-audio-section cs-compose-section">
                  <summary>
                    <Music2 size={17} /> صوت الخلفية <span className="ds-draft-tag">مسودة</span>
                  </summary>
                  <section aria-label="صوت الخلفية">
                    <BackgroundAudioEditor />
                  </section>
                </details>
              )}
            </fieldset>
          </section>
          <div className="cs-draft-column">
            {!presenting && (
              <section className="studio-preview cs-draft-preview" aria-label="معاينة المسودة">
                <div className="cs-section-head">
                  <h2>معاينة المسودة</h2>
                  <button
                    className="icon-button"
                    aria-label="تكبير المعاينة"
                    onClick={() => setModal('preview')}
                  >
                    <Maximize2 size={18} />
                  </button>
                </div>
                <div className="preview-card">
                  <Screen content={content} template={template} school={data?.school} />
                </div>
                <p className="studio-preview-note">
                  معاينة صامتة للمسودة على «{data?.screen.name}»، وليست ما يعرضه التلفاز الآن.
                </p>
              </section>
            )}
            <PublishBar draftOnly={presenting} />
          </div>
        </div>
      )}
    </div>
  );
}
