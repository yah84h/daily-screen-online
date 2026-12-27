import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  ChevronDown,
  Image as ImageIcon,
  Link2,
  Maximize2,
  MessageSquareText,
  Music2,
  Palette,
  Presentation,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DailyMedia } from '@/components/DailyMedia';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { withDisplayMode } from '@/lib/slideshow';
import type { Content } from '@/lib/types';
import { BackgroundAudioEditor } from '../BackgroundAudioEditor';
import { CropEditor } from '../CropEditor';
import { DailyMediaEditor } from '../DailyMediaEditor';
import { isPresentationMode, modeName } from '../DisplayModes';
import { useExamDraft } from '../examDraft';
import { MediaEditor } from '../MediaEditor';
import { SlideshowEditor } from '../SlideshowEditor';
import { useAdmin } from '../store';
import { MainPhotoPicker } from '../studio/MainPhotoPicker';
import { Card, FoldCard, Switch } from './Card';
import { useRoom } from './context';
import { ExamCards } from './Exam';
import { PublishDock } from './PublishDock';
import { SetupList } from './SetupList';
import { TvFrame } from './Tv';
import { WeekStrip } from './WeekStrip';
import { num, shortDate } from './words';
import { Stage } from './Stage';

/**
 * Today: the draft on the big monitor, the tools that change it beside it, one publish button
 * under it. Everything here writes the same draft; only the dock saves, schedules or publishes.
 */
export function Today() {
  const { permissions } = useAuth();
  const { data, content, template, dirty, templateDirty, busy, setModal, setTab } = useAdmin();
  const { openModes } = useRoom();
  const mode = template.displayMode || 'daily';
  const presenting = isPresentationMode(mode);
  const mediaFirst = mode === 'media' || mode === 'slideshow';
  const exam = mode === 'exam';
  useExamDraft(exam);
  const screenId = data?.screen.id;
  // During a live presentation the draft stays closed until the user explicitly opens it.
  const [draftOpen, setDraftOpen] = useState(false);
  const seenScreen = useRef(screenId);
  useEffect(() => {
    if (seenScreen.current === screenId) return;
    seenScreen.current = screenId;
    setDraftOpen(false);
  }, [screenId]);
  useEffect(() => {
    if (!presenting) setDraftOpen(false);
  }, [presenting]);
  if (!data) return null;
  const changed = dirty || templateDirty;
  const editing = !presenting || draftOpen;
  // While presenting, preview the draft as the daily screen it is being prepared for.
  const previewTemplate =
    presenting && draftOpen ? { ...template, displayMode: 'daily' as const } : template;

  const message = <MessageCard key="message" note={mediaFirst ? modeName(mode) : ''} />;
  const media = mediaFirst ? <FullMediaCard key="media" /> : <PictureCard key="media" />;
  return (
    <div className="cr-room cr-today">
      <Stage label="معاينة المسودة">
        <div className="cr-stage-bar">
          <span className={'cr-tag' + (changed && editing ? ' changed' : '')}>
            {presenting && !draftOpen ? 'على الشاشة' : 'مسودة'}
          </span>
          {permissions.admin ? (
            <button
              type="button"
              className="cr-mode-button"
              aria-label={'نوع العرض: ' + modeName(mode)}
              aria-haspopup="dialog"
              onClick={openModes}
            >
              <small>نوع العرض</small>
              <b>{modeName(mode)}</b>
              <ChevronDown size={16} aria-hidden="true" />
            </button>
          ) : (
            <span className="cr-mode-button plain" title="يغيّره مسؤول الحساب">
              <small>نوع العرض</small>
              <b>{modeName(mode)}</b>
            </span>
          )}
          <span className="cr-stage-tools">
            {permissions.admin && (
              <button
                type="button"
                className="cr-icon"
                aria-label="تعديل التصميم"
                title="تعديل الألوان والتوزيع"
                onClick={() =>
                  setTab(mode === 'loop' ? 'خلفية الحصص' : exam ? 'تصميم الاختبارات' : 'القوالب')
                }
              >
                <Palette size={19} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="cr-icon"
              aria-label="تكبير المعاينة"
              title="تكبير المعاينة"
              onClick={() => setModal('preview')}
            >
              <Maximize2 size={18} aria-hidden="true" />
            </button>
          </span>
        </div>
        <TvFrame glow={template.background} flight tour="stage">
          <Screen content={content} template={previewTemplate} school={data.school} />
        </TvFrame>
        {editing && <PublishDock draftOnly={presenting} />}
        <WeekStrip />
      </Stage>

      <section className="cr-panel studio-editor" aria-label="تحرير محتوى الشاشة">
        <SetupList />
        {presenting && (
          <div className="cr-callout" role="group" aria-labelledby="today-choice">
            <Presentation size={22} aria-hidden="true" />
            <div>
              <b id="today-choice">الشاشة تعرض عرضًا تقديميًا الآن</b>
              <p>
                {draftOpen
                  ? 'أنت تجهّز مسودة فقط، والعرض مستمر. لتظهر هذه المسودة غيّر «نوع العرض» ثم انشر.'
                  : 'أدِر العرض وملفاته من «العروض». ويمكنك تجهيز رسالة اليوم كمسودة دون إيقافه.'}
              </p>
            </div>
            <div className="cr-callout-actions">
              <button type="button" className="cr-btn primary" onClick={() => setTab('العروض')}>
                فتح العروض
                <ArrowLeft size={17} aria-hidden="true" />
              </button>
              {!draftOpen && (
                <button type="button" className="cr-btn" onClick={() => setDraftOpen(true)}>
                  تحرير المسودة
                </button>
              )}
            </div>
          </div>
        )}
        {editing && exam && (
          <fieldset disabled={busy} className="cr-cards">
            <ExamCards />
          </fieldset>
        )}
        {editing && !exam && (
          <fieldset disabled={busy} className="cr-cards">
            {mediaFirst ? [media, message] : [message, media]}
            <DateCard />
            <ExtrasCard />
            {!presenting && (
              <FoldCard
                id="today-audio"
                title="صوت الخلفية"
                icon={Music2}
                value={content.backgroundAudio?.name || 'بدون صوت'}
              >
                <BackgroundAudioEditor />
              </FoldCard>
            )}
          </fieldset>
        )}
      </section>
    </div>
  );
}

function MessageCard({ note }: { note: string }) {
  const { content, edit } = useAdmin();
  const body = useRef<HTMLTextAreaElement>(null);
  // The field grows with the message, so the whole text is always readable while editing.
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }, [content.body]);
  return (
    <Card id="today-message" title="رسالة اليوم" icon={MessageSquareText} tour="editor">
      {note && (
        <p className="cr-note" role="note">
          «{note}» يعرض الوسائط بملء الشاشة، فلن تظهر الرسالة حتى تغيّر نوع العرض.
        </p>
      )}
      <div className="cr-field">
        <label htmlFor="daily-title">العنوان</label>
        <small className="cr-counter">
          {num(content.title.length)} / {num(100)}
        </small>
        <input
          id="daily-title"
          className="cr-title-input"
          aria-label="عنوان اليوم"
          maxLength={100}
          value={content.title}
          onChange={(event) => edit('title', event.target.value)}
          placeholder="عن ماذا سنتحدث اليوم؟"
        />
      </div>
      <div className="cr-field">
        <label htmlFor="daily-subtitle">عنوان فرعي</label>
        <small className="cr-counter">اختياري</small>
        <input
          id="daily-subtitle"
          aria-label="العنوان الفرعي"
          maxLength={160}
          value={content.subtitle}
          onChange={(event) => edit('subtitle', event.target.value)}
          placeholder="جملة قصيرة تمهّد لرسالتك"
        />
      </div>
      <div className="cr-field">
        <label htmlFor="daily-body">النص</label>
        <small className="cr-counter">
          {num(content.body.length)} / {num(700)}
        </small>
        <textarea
          ref={body}
          id="daily-body"
          aria-label="الرسالة الرئيسية"
          maxLength={700}
          rows={3}
          value={content.body}
          onChange={(event) => edit('body', event.target.value)}
          placeholder="رسالة قصيرة تُقرأ بسهولة من بعيد"
        />
      </div>
    </Card>
  );
}

/** The daily picture or video: see it, replace it, remove it. Links and cropping stay folded. */
function PictureCard() {
  const { content, edit, chooseImage } = useAdmin();
  return (
    <Card id="today-media" title="الصورة أو الفيديو" icon={ImageIcon}>
      {content.image ? (
        <div className="cr-picture">
          <div className="cr-picture-view">
            <DailyMedia
              src={content.image}
              type={content.imageType}
              large={false}
              crop={content.imageCrop}
            />
          </div>
          <div className="cr-picture-actions">
            <button type="button" className="cr-btn" onClick={() => chooseImage('image')}>
              <Upload size={17} aria-hidden="true" />
              استبدال الصورة أو الفيديو
            </button>
            <button
              type="button"
              className="cr-icon danger"
              aria-label="إزالة الصورة"
              title="إزالة"
              onClick={() => edit('image', '')}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="cr-drop" onClick={() => chooseImage('image')}>
          <Upload size={24} aria-hidden="true" />
          <b>اختر صورة أو فيديو</b>
          <small>JPG أو PNG أو GIF أو MP4 من جهازك</small>
        </button>
      )}
      {content.image && (
        <details className="cr-more">
          <summary>
            قص الصورة وتكبيرها
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <CropEditor
            value={content.imageCrop}
            onChange={(value) => edit('imageCrop', value)}
            label="ضبط قص الصورة"
          />
        </details>
      )}
      <details className="cr-more">
        <summary>
          <Link2 size={16} aria-hidden="true" />
          استخدام رابط بدل ملف
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <DailyMediaEditor />
      </details>
    </Card>
  );
}

/** Full-screen media modes: one picture or video, or a slideshow of pictures. */
function FullMediaCard() {
  const { template, setTemplate, busy } = useAdmin();
  const { permissions } = useAuth();
  const many = template.displayMode === 'slideshow';
  return (
    <Card id="today-media" title="وسائط بملء الشاشة" icon={ImageIcon}>
      {permissions.admin && (
        <div className="cr-segments" role="tablist" aria-label="نوع وسائط ملء الشاشة">
          <button
            type="button"
            role="tab"
            aria-selected={!many}
            disabled={busy}
            onClick={() => setTemplate((t) => withDisplayMode(t, 'media'))}
          >
            صورة أو فيديو
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={many}
            disabled={busy}
            onClick={() => setTemplate((t) => withDisplayMode(t, 'slideshow'))}
          >
            شرائح صور
          </button>
        </div>
      )}
      <MainPhotoPicker />
      {many ? <SlideshowEditor fullscreen /> : <MediaEditor />}
    </Card>
  );
}

function DateCard() {
  const { content, edit, selectContentDate, dateLoading, dateNotice } = useAdmin();
  return (
    <FoldCard
      id="today-date"
      title="التاريخ"
      icon={CalendarDays}
      value={content.autoDate ? 'تاريخ اليوم تلقائيًا' : shortDate(content.date)}
    >
      <Switch
        label="استخدام تاريخ اليوم تلقائيًا"
        hint="أوقفه لتختار يومًا وتحمّل محتواه المجدول هنا."
        checked={content.autoDate}
        disabled={dateLoading}
        onChange={(on) => {
          if (on)
            void selectContentDate(
              new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' }),
              true,
            );
          else edit('autoDate', false);
        }}
      />
      {!content.autoDate && (
        <input
          type="date"
          aria-label="تاريخ المحتوى والمعاينة"
          disabled={dateLoading}
          value={content.date}
          onChange={(event) => void selectContentDate(event.target.value)}
        />
      )}
      {(dateLoading || dateNotice) && (
        <p role="status" className="cr-note">
          {dateLoading ? 'جارٍ تحميل محتوى اليوم المحدد…' : dateNotice}
        </p>
      )}
    </FoldCard>
  );
}

const extras = [
  ['showSubtitle', 'العنوان الفرعي'],
  ['showBadge', 'شارة فوق العنوان'],
  ['showFooter', 'عبارة أسفل الشاشة'],
  ['showSecondary', 'صورة إضافية'],
  ['showQR', 'رمز QR'],
] as const satisfies readonly (readonly [keyof Content, string])[];

/** Small on-screen elements. Each switch shows its own setting right under it when on. */
function ExtrasCard() {
  const { content, edit, chooseImage } = useAdmin();
  const on = extras.filter(([key]) => content[key]).length;
  return (
    <FoldCard
      id="today-extras"
      title="عناصر إضافية"
      icon={Sparkles}
      value={on ? `${num(on)} من ${num(extras.length)} ظاهرة` : 'كلها مخفية'}
    >
      {extras.map(([key, label]) => (
        <div className="cr-extra" key={key}>
          <Switch
            label={label}
            checked={!!content[key]}
            onChange={(checked) => edit(key, checked)}
          />
          {key === 'showBadge' && content.showBadge && (
            <select
              aria-label="نص الشارة"
              value={content.badge}
              onChange={(event) => edit('badge', event.target.value)}
            >
              {['موضوع اليوم', 'مهم', 'تذكير', 'اليوم', 'فعالية'].map((badge) => (
                <option key={badge}>{badge}</option>
              ))}
            </select>
          )}
          {key === 'showFooter' && content.showFooter && (
            <input
              aria-label="نص التذييل"
              value={content.footer}
              placeholder="عبارة قصيرة تظهر أسفل الشاشة"
              onChange={(event) => edit('footer', event.target.value)}
            />
          )}
          {key === 'showSecondary' && content.showSecondary && (
            <button type="button" className="cr-btn" onClick={() => chooseImage('secondary')}>
              <Upload size={17} aria-hidden="true" />
              {content.secondary ? 'تغيير الصورة الإضافية' : 'رفع صورة إضافية'}
            </button>
          )}
          {key === 'showQR' && content.showQR && (
            <button type="button" className="cr-btn" onClick={() => chooseImage('qr')}>
              <Upload size={17} aria-hidden="true" />
              {content.qr ? 'تغيير صورة رمز QR' : 'رفع صورة رمز QR'}
            </button>
          )}
        </div>
      ))}
    </FoldCard>
  );
}
