import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, Maximize2, Music2, Palette, Presentation } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { useAdmin } from './store';
import { DailyContentFields } from './studio/DailyContentFields';
import { DailyMediaFields } from './studio/DailyMediaFields';
import { BackgroundAudioEditor } from './BackgroundAudioEditor';
import { MediaOnlyEditor, ModeChooserWidget, isPresentationMode, modeName } from './DisplayModes';
import { PublishBar } from './studio/PublishBar';
import { MainPhotoPicker } from './studio/MainPhotoPicker';
import { LiveVolumeWidget } from './studio/LiveVolumeWidget';

type Widget = 'mode' | 'topic' | 'media' | 'volume';
const widgets: [Widget, string][] = [
  ['mode', 'نوع العرض'],
  ['topic', 'موضوع اليوم'],
  ['media', 'الصور والوسائط'],
  ['volume', 'صوت الشاشة'],
];
const tabId = (id: Widget) => 'today-widget-' + id;
const panelId = (id: Widget) => 'today-widget-panel-' + id;

/** Widget shown first: the one that edits what this display mode actually puts on screen. */
const firstWidget = (mode: string): Widget =>
  mode === 'media' || mode === 'slideshow' ? 'media' : 'topic';

/**
 * Today: one draft editor with inline widgets. Opening a widget never saves, applies, publishes
 * or sends a screen command; each control inside is the existing one, writing to the same draft
 * in the store, so switching widgets keeps every unsaved edit. Only «نشر على الشاشة» publishes,
 * only «نوع العرض» cards change the mode (with the usual confirmation before leaving a live
 * presentation), and «صوت الشاشة» is live (the remote volume), never part of the draft.
 */
export function HomeTab() {
  const { permissions } = useAuth();
  const { data, content, template, dirty, templateDirty, busy, setModal, setTab } = useAdmin();
  const mode = template.displayMode || 'daily';
  const presenting = isPresentationMode(mode);
  const daily = mode === 'daily' || mode === 'loop';
  const screenId = data?.screen.id;
  const [widget, setWidget] = useState<Widget>(() => firstWidget(mode));
  // During a live presentation, the draft stays closed until the user explicitly chooses it.
  const [draftOpen, setDraftOpen] = useState<Record<'topic' | 'media', boolean>>({
    topic: false,
    media: false,
  });
  const tabs = useRef<HTMLDivElement>(null);
  // Another screen: start again from its own first widget, with its draft closed.
  const seenScreen = useRef(screenId);
  useEffect(() => {
    if (seenScreen.current === screenId) return;
    seenScreen.current = screenId;
    setWidget(firstWidget(mode));
    setDraftOpen({ topic: false, media: false });
  }, [screenId, mode]);
  useEffect(() => {
    if (!presenting) setDraftOpen({ topic: false, media: false });
  }, [presenting]);

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const index = widgets.findIndex(([id]) => tabId(id) === event.currentTarget.id);
    // RTL: the next tab sits to the left.
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? widgets.length - 1
          : (index + (event.key === 'ArrowLeft' ? 1 : -1) + widgets.length) % widgets.length;
    setWidget(widgets[next][0]);
    tabs.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  /**
   * Live presentation: a clear choice, neither of which stops the presentation. The topic is
   * usually a draft for later; photos and videos for the show belong in Presentations.
   */
  const presentationChoice = (which: 'topic' | 'media') => {
    const draftFirst = which === 'topic';
    const actions = [
      <button
        key="draft"
        type="button"
        className={'button ' + (draftFirst ? 'primary' : 'white')}
        onClick={() => setDraftOpen((open) => ({ ...open, [which]: true }))}
      >
        {draftFirst ? 'تحرير مسودة الموضوع' : 'تحرير صورة المسودة'}
      </button>,
      <button
        key="presentations"
        type="button"
        className={'button ' + (draftFirst ? 'white' : 'primary')}
        onClick={() => setTab('العروض')}
      >
        فتح العروض
        <ArrowLeft size={17} aria-hidden="true" />
      </button>,
    ];
    return (
      <div className="ds-widget-choice" role="group" aria-labelledby={'today-choice-' + which}>
        <span className="ds-choice-icon" aria-hidden="true">
          <Presentation size={22} />
        </span>
        <div>
          <b id={'today-choice-' + which}>الشاشة تعرض عرضًا تقديميًا الآن</b>
          <p>
            {draftFirst
              ? 'جهّز موضوع اليوم كمسودة دون إيقاف العرض، أو أدِر العرض من صفحة العروض.'
              : 'صور العرض وفيديوهاته تُضاف من صفحة العروض. ويمكنك تجهيز صورة المسودة دون إيقاف العرض.'}
          </p>
        </div>
        <div className="ds-widget-choice-actions">{draftFirst ? actions : actions.reverse()}</div>
      </div>
    );
  };
  const draftOnlyNote = (
    <p className="ds-widget-note" role="note">
      مسودة فقط: يبقى العرض التقديمي على الشاشة. لتظهر هذه المسودة غيّر «نوع العرض» ثم انشر.
    </p>
  );

  const panel = () => {
    if (widget === 'mode')
      return permissions.admin ? (
        <ModeChooserWidget />
      ) : (
        <p className="ds-widget-hint">
          {'نوع العرض على هذه الشاشة: «' +
            modeName(data?.screen.template.displayMode || 'daily') +
            '». يغيّره مسؤول الحساب.'}
        </p>
      );
    if (widget === 'topic') {
      if (presenting && !draftOpen.topic) return presentationChoice('topic');
      return (
        <>
          {presenting && draftOnlyNote}
          {(mode === 'media' || mode === 'slideshow') && (
            <p className="ds-widget-note" role="note">
              «{modeName(mode)}» يعرض الوسائط بملء الشاشة، فلن يظهر الموضوع حتى تغيّر نوع العرض.
            </p>
          )}
          <DailyContentFields />
        </>
      );
    }
    if (widget === 'volume')
      return permissions.daily || permissions.admin ? (
        <LiveVolumeWidget />
      ) : (
        <p className="ds-widget-hint">صوت الشاشة يضبطه من لديه صلاحية المحتوى اليومي.</p>
      );
    if (presenting && !draftOpen.media) return presentationChoice('media');
    return (
      <>
        {presenting && draftOnlyNote}
        <MainPhotoPicker />
        {daily || presenting ? <DailyMediaFields /> : <MediaOnlyEditor />}
      </>
    );
  };

  return (
    <div className="studio-composer">
      <div className={'studio-compose-grid' + (presenting ? ' single' : '')}>
        <section className="studio-editor" aria-label="تحرير محتوى الشاشة">
          <div className="studio-panel-heading">
            <div>
              <h2>جهّز محتواك</h2>
              <p>المسودة لا تظهر على الشاشة حتى تنشرها.</p>
            </div>
            <div className="studio-editor-summary">
              <span className={'studio-draft-tag' + (dirty || templateDirty ? ' changed' : '')}>
                {dirty || templateDirty ? 'تعديلات غير منشورة' : 'جاهز للتعديل'}
              </span>
              {!presenting && (
                <button
                  type="button"
                  className="icon-button studio-mobile-draft-preview"
                  aria-label="معاينة المسودة"
                  onClick={() => setModal('preview')}
                >
                  <Maximize2 size={18} />
                </button>
              )}
            </div>
          </div>
          <div className="ds-widget-tabs" role="tablist" aria-label="أدوات التعديل" ref={tabs}>
            {widgets.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={tabId(id)}
                aria-selected={widget === id}
                aria-controls={widget === id ? panelId(id) : undefined}
                tabIndex={widget === id ? 0 : -1}
                onClick={() => setWidget(id)}
                onKeyDown={onTabKey}
              >
                {label}
              </button>
            ))}
          </div>
          <fieldset disabled={!data || busy} className="studio-editor-body">
            {/* key: each widget is already a different editor (drafts live in the store), so
                remounting on switch only replays the CSS entrance; focus stays on the tab. */}
            <div
              key={widget}
              className="ds-widget-panel"
              role="tabpanel"
              id={panelId(widget)}
              aria-labelledby={tabId(widget)}
            >
              {panel()}
            </div>
            {!presenting && (
              <details className="studio-audio-section">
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
        {!presenting && (
          <section className="studio-preview" aria-label="معاينة المسودة">
            <div className="studio-panel-heading">
              <div>
                <h2>معاينة المسودة</h2>
                <p>{data?.screen.name}</p>
              </div>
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
              معاينة صامتة للمسودة، وليست ما يعرضه التلفاز الآن.
            </p>
            {permissions.admin && (
              <button
                className="button white"
                onClick={() => setTab(mode === 'loop' ? 'خلفية الحصص' : 'القوالب')}
              >
                <Palette size={17} />
                تعديل التصميم
              </button>
            )}
          </section>
        )}
      </div>
      {(!presenting || draftOpen.topic || draftOpen.media) && <PublishBar draftOnly={presenting} />}
    </div>
  );
}
