import { useId, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PracticeKind } from './pageHelpTopics';

/*
 * Practice demos for page help. SANDBOX ONLY: every demo keeps its state in local React state
 * and is thrown away when the help closes. Nothing here may import the admin store, the API,
 * auth, storage or anything that talks to a screen (tests/page-help-browser.mjs checks this).
 */

const digits = (n: number) => n.toLocaleString('ar-u-nu-arab');

/** Polite status line for practice feedback (screen readers hear every change). */
function Feedback({ text }: { text: string }) {
  return (
    <p className="ds-practice-feedback" role="status" aria-live="polite">
      {text}
    </p>
  );
}

export function PracticeDemo({ kind }: { kind: PracticeKind }) {
  if (kind === 'presentation') return <PresentationPractice />;
  if (kind === 'editor') return <EditorPractice />;
  if (kind === 'playback') return <PlaybackPractice />;
  if (kind === 'schedule') return <SchedulePractice />;
  return <DesignPractice />;
}

/* ---------- Presentations: built-in sample slides, waiting screen, next/previous, blackout ---------- */

type Slide = { title: string; sub?: string; bullets?: string[]; big?: string; note: string };

const SLIDES: Slide[] = [
  {
    title: 'الإذاعة الصباحية',
    sub: 'عرض تجريبي · أربع شرائح',
    note: 'رحّب بالطلاب، ثم عرّف بفقرات اليوم.',
  },
  {
    title: 'فقرات اليوم',
    bullets: ['القرآن الكريم', 'حديث اليوم', 'كلمة الصباح', 'هل تعلم؟'],
    note: 'قدّم كل فقرة باسم الطالب المشارك فيها.',
  },
  {
    title: 'هل تعلم؟',
    big: '٨ دقائق',
    sub: 'يصل ضوء الشمس إلى الأرض في نحو ثماني دقائق.',
    note: 'اسأل الطلاب أولًا قبل إظهار الإجابة.',
  },
  { title: 'شكرًا لكم', sub: 'يومًا دراسيًا موفقًا', note: 'اختم العرض ثم اضغط «إنهاء العرض».' },
];

function SlideView({ slide }: { slide: Slide }) {
  return (
    <div className="ds-practice-slide">
      <h4>{slide.title}</h4>
      {slide.big && <strong>{slide.big}</strong>}
      {slide.sub && <p>{slide.sub}</p>}
      {slide.bullets && (
        <ul>
          {slide.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PresentationPractice() {
  const [live, setLive] = useState(false);
  const [index, setIndex] = useState(0);
  const [black, setBlack] = useState(false);
  const [notes, setNotes] = useState(false);
  const total = SLIDES.length;
  const slide = SLIDES[index];
  const next = SLIDES[index + 1];
  const go = (to: number) => {
    if (!live) return;
    setIndex(Math.min(Math.max(to, 0), total - 1));
    setBlack(false);
  };
  const start = () => {
    setLive(true);
    setIndex(0);
    setBlack(false);
  };
  const end = () => {
    setLive(false);
    setBlack(false);
  };
  const status = !live
    ? 'الجمهور يرى شاشة الانتظار. اضغط «ابدأ العرض».'
    : black
      ? 'الشاشة سوداء الآن في التدريب.'
      : `الشريحة ${digits(index + 1)} من ${digits(total)}: ${slide.title}`;
  // Right-to-left: the left arrow moves forward, like the «التالي» button's chevron.
  const keydown = (event: React.KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowLeft: () => go(index + 1),
      PageDown: () => go(index + 1),
      ' ': () => go(index + 1),
      ArrowRight: () => go(index - 1),
      PageUp: () => go(index - 1),
      Home: () => go(0),
      End: () => go(total - 1),
      b: () => live && setBlack((v) => !v),
      B: () => live && setBlack((v) => !v),
    };
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };
  return (
    <div className="ds-practice-present">
      <div
        className="ds-practice-stage"
        tabIndex={0}
        role="group"
        aria-roledescription="عرض تجريبي"
        aria-label="شاشة العرض التجريبية. الأسهم للتنقل، وحرف B للشاشة السوداء."
        onKeyDown={keydown}
      >
        {!live ? (
          <div className="ds-practice-waiting">
            <Monitor size={28} aria-hidden="true" />
            <b>شاشة الانتظار</b>
            <small>يراها الجمهور حتى تبدأ العرض</small>
          </div>
        ) : black ? (
          <div className="ds-practice-black" />
        ) : (
          <SlideView key={index} slide={slide} />
        )}
        <span className="ds-practice-stage-tag" aria-hidden="true">
          تدريب
        </span>
      </div>
      <Feedback text={status} />
      <div className="ds-practice-nav">
        <button
          type="button"
          className="button white"
          disabled={!live || index === 0}
          onClick={() => go(index - 1)}
        >
          <ChevronRight size={18} aria-hidden="true" />
          السابق
        </button>
        <span className="ds-practice-count" aria-hidden="true">
          {live ? `${digits(index + 1)} / ${digits(total)}` : '—'}
        </span>
        <button
          type="button"
          className="button primary"
          disabled={!live || index === total - 1}
          onClick={() => go(index + 1)}
        >
          التالي
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="ds-practice-row">
        {live ? (
          <button type="button" className="button white" onClick={end}>
            إنهاء العرض
          </button>
        ) : (
          <button type="button" className="button primary" onClick={start}>
            <Play size={16} aria-hidden="true" />
            ابدأ العرض
          </button>
        )}
        <button
          type="button"
          className="button white"
          disabled={!live}
          aria-pressed={black}
          onClick={() => setBlack((v) => !v)}
        >
          {black ? 'إظهار الشاشة' : 'شاشة سوداء'}
        </button>
        <button
          type="button"
          className="button white"
          aria-pressed={notes}
          onClick={() => setNotes((v) => !v)}
        >
          ملاحظات المقدّم
        </button>
      </div>
      {notes && (
        <div className="ds-practice-notes">
          <p>
            <b>ملاحظة:</b> {slide.note}
          </p>
          <p>
            <b>التالي:</b> {next ? next.title : 'نهاية العرض'}
          </p>
        </div>
      )}
      <ol className="ds-practice-thumbs" aria-label="شرائح العرض التجريبي">
        {SLIDES.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              disabled={!live}
              aria-current={live && i === index ? 'true' : undefined}
              onClick={() => go(i)}
            >
              <span aria-hidden="true">{digits(i + 1)}</span>
              {s.title}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Today: edit a draft, preview it, "publish" to a practice screen ---------- */

type Draft = { title: string; message: string };

function MiniScreen({
  label,
  draft,
  empty,
}: {
  label: string;
  draft: Draft | null;
  empty: string;
}) {
  return (
    <figure className="ds-practice-mini">
      <div className="ds-practice-mini-screen">
        {draft ? (
          <>
            <b>{draft.title || '…'}</b>
            <span>{draft.message}</span>
          </>
        ) : (
          <span className="ds-practice-mini-empty">{empty}</span>
        )}
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function EditorPractice() {
  const id = useId();
  const initial: Draft = {
    title: 'صباح الخير يا أبطال',
    message: 'اختبار الرياضيات غدًا في الحصة الثالثة.',
  };
  const [draft, setDraft] = useState<Draft>(initial);
  const [published, setPublished] = useState<Draft | null>(null);
  const [feedback, setFeedback] = useState('عدّل النص وشاهد المعاينة تتغير. لن يُحفظ شيء.');
  const changed =
    !published || published.title !== draft.title || published.message !== draft.message;
  return (
    <div className="ds-practice-editor">
      <div className="ds-practice-fields">
        <label htmlFor={id + '-title'}>
          عنوان اليوم
          <input
            id={id + '-title'}
            value={draft.title}
            maxLength={60}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label htmlFor={id + '-message'}>
          الرسالة
          <input
            id={id + '-message'}
            value={draft.message}
            maxLength={120}
            onChange={(e) => setDraft({ ...draft, message: e.target.value })}
          />
        </label>
      </div>
      <div className="ds-practice-pair">
        <MiniScreen label="معاينة المسودة" draft={draft} empty="" />
        <MiniScreen label="الشاشة التجريبية" draft={published} empty="لم يُنشر شيء بعد" />
      </div>
      <p className="ds-practice-tag">{changed ? 'تعديلات غير منشورة' : 'لا تعديلات جديدة'}</p>
      <div className="ds-practice-row">
        <button
          type="button"
          className="button white"
          onClick={() => setFeedback('حُفظت المسودة في التدريب فقط. لم يُحفظ شيء في حسابك.')}
        >
          حفظ المسودة (تدريب)
        </button>
        <button
          type="button"
          className="button primary"
          disabled={!draft.title.trim()}
          onClick={() => {
            setPublished({ ...draft });
            setFeedback('ظهر المحتوى على الشاشة التجريبية فقط. شاشتك الحقيقية لم تتغير.');
          }}
        >
          نشر (تدريب)
        </button>
        <button
          type="button"
          className="ds-practice-reset"
          onClick={() => {
            setDraft(initial);
            setPublished(null);
            setFeedback('أُعيد التدريب من البداية.');
          }}
        >
          <RotateCcw size={15} aria-hidden="true" />
          إعادة التدريب
        </button>
      </div>
      <Feedback text={feedback} />
    </div>
  );
}

/* ---------- Screen: play/pause, playlist and volume on a practice TV ---------- */

const PLAYLIST = ['فيديو: ترحيب الصباح', 'صورة: جدول الاختبارات', 'فيديو: نشاط الأسبوع'];

function PlaybackPractice() {
  const [connected, setConnected] = useState(true);
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);
  const [volume, setVolume] = useState(60);
  const [muted, setMuted] = useState(false);
  const item = PLAYLIST[index];
  const step = (by: number) => setIndex((i) => (i + by + PLAYLIST.length) % PLAYLIST.length);
  const status = !connected
    ? 'بانتظار جهاز العرض: الأوامر لا تصل حتى يتصل التلفاز.'
    : `${paused ? 'متوقف مؤقتًا' : 'يُعرض الآن'}: ${item} · الصوت ${muted ? 'مكتوم' : digits(volume) + '٪'}`;
  return (
    <div className="ds-practice-playback">
      <div className="ds-practice-tv" data-off={!connected || undefined}>
        <span className={'ds-practice-badge' + (connected ? ' ok' : '')}>
          {connected ? 'الشاشة متصلة' : 'بانتظار جهاز العرض'}
        </span>
        {connected && (
          <>
            <b>{item}</b>
            <small>{paused ? 'متوقف مؤقتًا' : 'قيد التشغيل'}</small>
          </>
        )}
        <span className="ds-practice-stage-tag" aria-hidden="true">
          تدريب
        </span>
      </div>
      <Feedback text={status} />
      <div className="ds-practice-row">
        <button
          type="button"
          className="button primary"
          disabled={!connected}
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
          {paused ? 'تشغيل / متابعة' : 'إيقاف مؤقت'}
        </button>
        <button
          type="button"
          className="button white"
          disabled={!connected}
          onClick={() => step(-1)}
        >
          <SkipBack size={16} aria-hidden="true" />
          السابق في القائمة
        </button>
        <button
          type="button"
          className="button white"
          disabled={!connected}
          onClick={() => step(1)}
        >
          <SkipForward size={16} aria-hidden="true" />
          التالي في القائمة
        </button>
      </div>
      <div className="ds-practice-volume">
        <label>
          <span>
            <Volume2 size={17} aria-hidden="true" /> صوت الشاشة · {digits(volume)}٪
          </span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={volume}
            disabled={!connected}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
        <button
          type="button"
          className="button white"
          disabled={!connected}
          aria-pressed={muted}
          onClick={() => setMuted((v) => !v)}
        >
          <VolumeX size={16} aria-hidden="true" />
          كتم الصوت
        </button>
      </div>
      <label className="ds-practice-check">
        <input
          type="checkbox"
          checked={!connected}
          onChange={(e) => setConnected(!e.target.checked)}
        />
        جرّب: ماذا يحدث إذا انقطع اتصال التلفاز؟
      </label>
    </div>
  );
}

/* ---------- Publishing: schedule a date, delete it, restore history as a draft ---------- */

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayAfter = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return ymd(d);
};
const dateLabel = (value: string) =>
  new Date(value + 'T00:00:00').toLocaleDateString('ar-SA-u-ca-gregory', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

type Planned = { id: number; title: string; date: string };

function SchedulePractice() {
  const id = useId();
  const tomorrow = dayAfter(1);
  const [title, setTitle] = useState('يوم الصحة المدرسي');
  const [date, setDate] = useState(dayAfter(2));
  const [planned, setPlanned] = useState<Planned[]>([
    { id: 1, title: 'تذكير: الاختبارات القصيرة', date: dayAfter(3) },
  ]);
  const [feedback, setFeedback] = useState('أضف موعدًا تجريبيًا أو احذفه. لن يُجدول شيء فعلًا.');
  const history = [
    { title: 'أسبوع القراءة', when: 'نُشر أمس' },
    { title: 'تهنئة الفائزين', when: 'نُشر قبل ٣ أيام' },
  ];
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setFeedback('اكتب عنوانًا للمحتوى أولًا.');
    if (!date || date < tomorrow) return setFeedback('اختر تاريخًا من الغد فصاعدًا.');
    setPlanned((list) =>
      [...list, { id: Date.now(), title: title.trim(), date }].sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
    );
    setFeedback(`أُضيف موعد تجريبي يوم ${dateLabel(date)}. لن يُنشر شيء.`);
  };
  return (
    <div className="ds-practice-schedule">
      <form className="ds-practice-fields" onSubmit={add}>
        <label htmlFor={id + '-title'}>
          عنوان المحتوى
          <input
            id={id + '-title'}
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label htmlFor={id + '-date'}>
          تاريخ النشر
          <input
            id={id + '-date'}
            type="date"
            min={tomorrow}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <button type="submit" className="button primary">
          <CalendarDays size={16} aria-hidden="true" />
          جدولة (تدريب)
        </button>
      </form>
      <Feedback text={feedback} />
      <h4 className="ds-practice-subtitle">المواعيد القادمة (تدريب)</h4>
      {planned.length ? (
        <ul className="ds-practice-list">
          {planned.map((p) => (
            <li key={p.id}>
              <span>
                <b>{p.title}</b>
                <small>{dateLabel(p.date)} · منتصف الليل بتوقيت الرياض</small>
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label={'حذف الموعد التجريبي: ' + p.title}
                onClick={() => {
                  setPlanned((list) => list.filter((x) => x.id !== p.id));
                  setFeedback(`حُذف الموعد التجريبي «${p.title}».`);
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ds-practice-empty">لا مواعيد تجريبية.</p>
      )}
      <h4 className="ds-practice-subtitle">سجل النشر (تدريب)</h4>
      <ul className="ds-practice-list">
        {history.map((h) => (
          <li key={h.title}>
            <span>
              <b>{h.title}</b>
              <small>{h.when}</small>
            </span>
            <button
              type="button"
              className="button white"
              onClick={() =>
                setFeedback(`استُعيد «${h.title}» كمسودة تجريبية. مسودتك الحقيقية لم تتغير.`)
              }
            >
              استعادة كمسودة
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Design: display mode, colour and alignment on a practice screen ---------- */

const MODES = [
  { id: 'daily', name: 'المحتوى اليومي' },
  { id: 'media', name: 'صورة / فيديو فقط' },
  { id: 'loop', name: 'خلفية الحصص' },
] as const;
// Practice-only swatches for the mock screen; not the app's brand colours.
const COLOURS = [
  { id: 'blue', name: 'أزرق', value: '#3b6fd8' },
  { id: 'green', name: 'أخضر', value: '#2f8f5b' },
  { id: 'gold', name: 'ذهبي', value: '#b8892b' },
  { id: 'maroon', name: 'عنابي', value: '#8c2f45' },
] as const;

type Look = { mode: (typeof MODES)[number]['id']; colour: (typeof COLOURS)[number]['id'] };

function DesignPreview({ look }: { look: Look }) {
  const colour = COLOURS.find((c) => c.id === look.colour)!.value;
  return (
    <div
      className="ds-practice-design-screen"
      style={{ '--practice-accent': colour } as React.CSSProperties}
    >
      {look.mode === 'daily' && (
        <>
          <i className="ds-practice-bar" />
          <b>صباح الخير</b>
          <span>رسالة اليوم بهوية المدرسة</span>
        </>
      )}
      {look.mode === 'media' && (
        <span className="ds-practice-media">
          <Play size={22} aria-hidden="true" />
          صورة أو فيديو بملء الشاشة
        </span>
      )}
      {look.mode === 'loop' && (
        <>
          <strong>٧:٣٠</strong>
          <span>الحصة الأولى</span>
          <i className="ds-practice-bar" />
        </>
      )}
    </div>
  );
}

function DesignPractice() {
  const name = useId();
  const [look, setLook] = useState<Look>({ mode: 'daily', colour: 'blue' });
  const [applied, setApplied] = useState<Look>({ mode: 'daily', colour: 'blue' });
  const [feedback, setFeedback] = useState('غيّر النوع واللون، ثم طبّق على الشاشة التجريبية.');
  const pending = look.mode !== applied.mode || look.colour !== applied.colour;
  return (
    <div className="ds-practice-design">
      <fieldset className="ds-practice-choices">
        <legend>طريقة العرض</legend>
        {MODES.map((m) => (
          <label key={m.id}>
            <input
              type="radio"
              name={name + '-mode'}
              checked={look.mode === m.id}
              onChange={() => setLook({ ...look, mode: m.id })}
            />
            {m.name}
          </label>
        ))}
      </fieldset>
      <fieldset className="ds-practice-choices ds-practice-swatches">
        <legend>اللون الرئيسي</legend>
        {COLOURS.map((c) => (
          <label key={c.id}>
            <input
              type="radio"
              name={name + '-colour'}
              checked={look.colour === c.id}
              onChange={() => setLook({ ...look, colour: c.id })}
            />
            <i aria-hidden="true" style={{ background: c.value }} />
            {c.name}
          </label>
        ))}
      </fieldset>
      <div className="ds-practice-pair">
        <figure className="ds-practice-mini">
          <DesignPreview look={look} />
          <figcaption>المسودة</figcaption>
        </figure>
        <figure className="ds-practice-mini">
          <DesignPreview look={applied} />
          <figcaption>الشاشة التجريبية</figcaption>
        </figure>
      </div>
      <div className="ds-practice-row">
        <button
          type="button"
          className="button primary"
          disabled={!pending}
          onClick={() => {
            setApplied(look);
            setFeedback('طُبّق التصميم على الشاشة التجريبية فقط. تصميم شاشتك لم يتغير.');
          }}
        >
          تطبيق (تدريب)
        </button>
      </div>
      <Feedback text={feedback} />
    </div>
  );
}
