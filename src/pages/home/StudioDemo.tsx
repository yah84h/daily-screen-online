import { useEffect, useId, useRef, useState } from 'react';
import { RotateCcw, Send } from 'lucide-react';
import { SCREEN, TEACHER, TvMessage, TvSet, clockLabel, type Message } from './parts';

/*
 * Homepage studio — SANDBOX ONLY. A mock editor and a depicted TV that share local React state
 * and nothing else: no account, API, storage, screen pairing, playback or control calls. Reloading
 * the page discards everything. tests/homepage-studio.test.mjs enforces the import allowlist and
 * tests/homepage-browser.mjs checks that using the demo makes no requests and writes no storage.
 */

type Preset = Message & { id: string; label: string };

const PRESETS: Preset[] = [
  {
    id: 'reading',
    label: 'القراءة',
    sub: 'إذاعة الصف الثاني (ب)',
    title: 'القراءة تصنع الفرق',
    body: 'اقرأ عشر صفحات اليوم، وشارك فكرة واحدة مع زميلك.',
  },
  {
    id: 'lab',
    label: 'المختبر',
    sub: 'إذاعة نادي العلوم',
    title: 'سلامتك في المختبر',
    body: 'ارتدِ النظارة الواقية، واتبع تعليمات معلمك قبل أي تجربة.',
  },
  {
    id: 'honor',
    label: 'التكريم',
    sub: 'إذاعة الصف الثالث (أ)',
    title: 'تكريم المتميزين',
    body: 'نهنئ طلاب لوحة التميز لهذا الأسبوع، ونلقاكم في الحفل بعد الفسحة.',
  },
];

/** What the depicted TV shows before the visitor publishes anything: yesterday's message. */
const ON_AIR: Message = {
  sub: 'إذاعة الصف الأول (أ)',
  title: 'احترام الوقت',
  body: 'كل دقيقة في الحصة لها قيمة.',
};

const START_CLOCK = 7 * 60 + 4; // sample clock, «٧:٠٤ ص»
const TITLE_MAX = 34;
const BODY_MAX = 110;

const clean = (m: Message): Message => ({
  sub: m.sub.trim(),
  title: m.title.trim(),
  body: m.body.trim(),
});
const same = (a: Message, b: Message) => {
  const x = clean(a),
    y = clean(b);
  return x.sub === y.sub && x.title === y.title && x.body === y.body;
};

export default function StudioDemo() {
  const id = useId();
  const [draft, setDraft] = useState<Message>(PRESETS[0]);
  const [preset, setPreset] = useState<string | null>(PRESETS[0].id);
  const [live, setLive] = useState<Message>(ON_AIR);
  const [previous, setPrevious] = useState<Message | null>(null);
  const [clock, setClock] = useState(START_CLOCK);
  const [sends, setSends] = useState(0);
  const [log, setLog] = useState<{ n: number; at: string; title: string }[]>([]);
  const [announce, setAnnounce] = useState('');
  const tvRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const empty = !draft.title.trim();
  const dirty = !same(draft, live);
  const canSend = dirty && !empty;

  const edit = (patch: Partial<Message>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setPreset(null);
  };

  const choose = (p: Preset) => {
    setDraft({ sub: p.sub, title: p.title, body: p.body });
    setPreset(p.id);
  };

  const publish = () => {
    if (!canSend) return;
    const at = clock + 1;
    const next = clean(draft);
    setPrevious(live);
    setLive(next);
    setClock(at);
    setSends((n) => n + 1);
    setLog((l) => [{ n: sends + 1, at: clockLabel(at), title: next.title }, ...l].slice(0, 3));
    setAnnounce('');
    // Re-announce even when the same text repeats; the TV region itself is not live.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => setAnnounce(`تم النشر على ${SCREEN} الساعة ${clockLabel(at)}: «${next.title}».`),
      60,
    );
    // On narrow screens the TV sits below the editor: bring it into view, without stealing focus.
    requestAnimationFrame(() => {
      const tv = tvRef.current;
      if (!tv) return;
      const r = tv.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= window.innerHeight) return;
      const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      tv.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    });
  };

  const reset = () => {
    window.clearTimeout(timer.current);
    setDraft(PRESETS[0]);
    setPreset(PRESETS[0].id);
    setLive(ON_AIR);
    setPrevious(null);
    setClock(START_CLOCK);
    setSends(0);
    setLog([]);
    setAnnounce('أُعيدت التجربة إلى بدايتها.');
  };

  const touched = sends > 0 || preset !== PRESETS[0].id;

  return (
    <div className="home-studio" data-sends={sends}>
      <div className="home-console">
        <div className="home-console-bar">
          <span className="home-console-title">
            <b>اليوم</b>
            <small>{TEACHER}</small>
          </span>
          <span className="home-sandbox">تجربة داخل هذه الصفحة فقط · لا تتصل بأي شاشة</span>
        </div>

        <div className="home-presets" role="group" aria-labelledby={id + '-presets'}>
          <span id={id + '-presets'} className="home-label">
            ابدأ برسالة جاهزة
          </span>
          <div className="home-presets-row">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="home-preset"
                aria-pressed={preset === p.id}
                onClick={() => choose(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <label className="home-input">
          <span className="home-label">عنوان اليوم</span>
          <input
            type="text"
            value={draft.title}
            maxLength={TITLE_MAX}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => edit({ title: e.target.value })}
          />
        </label>
        <label className="home-input">
          <span className="home-label">
            الرسالة الرئيسية
            <small aria-hidden="true">
              {draft.body.length.toLocaleString('ar-u-nu-arab')} /{' '}
              {BODY_MAX.toLocaleString('ar-u-nu-arab')}
            </small>
          </span>
          <textarea
            value={draft.body}
            rows={3}
            maxLength={BODY_MAX}
            spellCheck={false}
            onChange={(e) => edit({ body: e.target.value })}
          />
        </label>

        <div className="home-mini-preview" aria-hidden="true">
          <small>معاينة المسودة</small>
          <TvMessage m={{ ...draft, title: draft.title || 'اكتب عنوان اليوم' }} />
        </div>

        <div className="home-console-actions">
          <span
            id={id + '-state'}
            className={'home-status ' + (empty ? 'idle' : dirty ? 'warn' : 'ok')}
          >
            {empty ? 'اكتب عنوانًا أولًا' : dirty ? 'مسودة لم تُنشر بعد' : 'منشور على الشاشة'}
          </span>
          <span className="home-console-buttons">
            {touched && (
              <button type="button" className="ds-btn home-reset" onClick={reset}>
                <RotateCcw size={16} aria-hidden="true" />
                إعادة التجربة
              </button>
            )}
            {/* aria-disabled, not disabled: focus stays on the button after publishing. */}
            <button
              type="button"
              className="ds-btn primary home-send"
              aria-disabled={!canSend}
              aria-describedby={id + '-state'}
              onClick={publish}
            >
              نشر على الشاشة
              <Send size={16} aria-hidden="true" className="home-send-icon" />
            </button>
          </span>
        </div>
        <p className="home-announce" role="status" aria-live="polite">
          {announce}
        </p>
      </div>

      <div className="home-wire" aria-hidden="true">
        <span className="home-wire-line" />
        {sends > 0 && <span className="home-wire-pulse" key={sends} />}
      </div>

      <figure className="home-program" ref={tvRef}>
        <figcaption className="home-program-cap">
          <span className="home-label">الشاشة المحددة</span>
          <b>{SCREEN}</b>
        </figcaption>
        <TvSet
          className="home-tv-program"
          time={sends ? 'آخر تحديث ' + clockLabel(clock) : 'منذ أمس'}
          flash={sends > 0 && <span className="home-tv-sweep" key={sends} aria-hidden="true" />}
          overlay={
            sends > 0 && (
              <span className="home-tv-updated" key={sends} aria-hidden="true">
                تم التحديث
              </span>
            )
          }
        >
          {previous && sends > 0 && (
            <TvMessage key={'out' + sends} m={previous} className="home-tv-out" />
          )}
          <TvMessage key={'in' + sends} m={live} className={sends ? 'home-tv-in' : undefined} />
        </TvSet>
        <ol className="home-log" aria-label="ما نُشر في هذه التجربة">
          {log.length === 0 ? (
            <li className="home-log-empty">لم تنشر شيئًا بعد. الشاشة تعرض رسالة الأمس.</li>
          ) : (
            log.map((entry) => (
              <li key={entry.n}>
                <span>{entry.at}</span>
                <b>{entry.title}</b>
              </li>
            ))
          )}
        </ol>
      </figure>
    </div>
  );
}
