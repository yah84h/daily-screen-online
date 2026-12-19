import '@/web/tokens.css';
import '@/web/public.css';
import '@/web/home.css';
import { useEffect, useRef, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { ArrowDown, ArrowLeft, Check, Monitor, Pause, Play, SkipForward, Tv } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { WORDMARK } from '@/lib/brand';
import StudioDemo from './home/StudioDemo';
import { Phone, SCREEN, TEACHER, TvMessage, TvSet } from './home/parts';

/*
 * Public homepage — a test version, not open for public use. It never requires an account,
 * never redirects, and offers no pricing, signup, demo-request or sales path. Illustrations use
 * sample content (never school data); one understated «نسخة تجريبية» note states availability.
 * The studio near the top is a local sandbox (see ./home/StudioDemo.tsx): it never talks to a
 * screen, the API or storage.
 */

const TODAY = {
  sub: 'إذاعة الصف الثاني (ب)',
  title: 'القراءة تصنع الفرق',
  body: 'اقرأ عشر صفحات اليوم، وشارك فكرة واحدة مع زميلك.',
};

/**
 * Broadcast timecode ruler under the hero: hairline ticks, a longer tick each "hour", and one
 * accent playhead at the studio's slot. Decorative SVG strokes only (no gradient, no blur).
 */
function SignalField() {
  const ticks = Array.from({ length: 121 }, (_, i) => i * 10);
  return (
    <svg
      className="home-signal"
      viewBox="0 0 1200 28"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {ticks.map((x) => (
        <line
          key={x}
          x1={x}
          x2={x}
          y1={x % 120 === 0 ? 4 : x % 60 === 0 ? 12 : 18}
          y2="28"
          opacity={x % 120 === 0 ? 0.55 : 0.28}
        />
      ))}
      <line className="home-signal-head" x1="1104" x2="1104" y1="0" y2="28" />
    </svg>
  );
}

/** The day's running order, previewing the page: one slot per moment the story follows. */
const RUN_ORDER = [
  { time: '٦:٥٥', period: 'ص', place: 'قبل الطابور', what: 'رسالة الصباح' },
  { time: '٧:١٥', period: 'ص', place: 'الطابور الصباحي', what: 'التحكم بالشاشة' },
  { time: '٩:٣٠', period: 'ص', place: 'المسرح المدرسي', what: 'العرض التقديمي' },
  { time: '١٢:٤٠', period: 'م', place: 'بعد الحصة الخامسة', what: 'جدولة الأسبوع' },
];

function Chip({ children, primary, on }: { children: ReactNode; primary?: boolean; on?: boolean }) {
  return (
    <span className={'home-chip-btn' + (primary ? ' primary' : '') + (on ? ' is-on' : '')}>
      {children}
    </span>
  );
}

/* ---------- Chapter art: layered product depictions (sample content) ---------- */

function ControlArt() {
  return (
    <div
      className="home-art home-art-control"
      role="img"
      aria-label={`رسم توضيحي: ${TEACHER} أوقف ${SCREEN} مؤقتًا من صفحة التحكم على جواله، والشاشة متصلة.`}
    >
      <TvSet
        tone="paused"
        tally="متوقفة مؤقتًا"
        time="٧:١٥ ص"
        overlay={
          <span className="home-tv-paused">
            <Pause size={18} />
          </span>
        }
      >
        <TvMessage m={TODAY} />
      </TvSet>
      <svg className="home-link-path" viewBox="0 0 120 80" aria-hidden="true" focusable="false">
        <path d="M118 70 C 80 70, 50 10, 2 10" />
      </svg>
      <Phone title="التحكم" className="home-remote">
        <span className="home-status ok">الشاشة متصلة</span>
        <span className="home-remote-grid">
          <Chip>
            <Pause size={13} /> إيقاف مؤقت
          </Chip>
          <Chip primary on>
            <Play size={13} /> تشغيل / متابعة
          </Chip>
          <Chip>
            <SkipForward size={13} /> التالي في القائمة
          </Chip>
        </span>
        <span className="home-volume">
          <small>صوت الشاشة</small>
          <span className="home-volume-track">
            <i />
          </span>
        </span>
      </Phone>
    </div>
  );
}

const SLIDES = ['الافتتاح', 'القرآن الكريم', 'تكريم المتميزين', 'كلمة المدير', 'الختام'];

function StageArt() {
  return (
    <div
      className="home-art home-art-stage"
      role="img"
      aria-label="رسم توضيحي: عرض تقديمي على شاشة المسرح، وقائمة ملفات جاهزة على التلفزيون، وأزرار التنقل بين الشرائح."
    >
      <div className="home-stage-screen">
        <div className="home-slide">
          <small>حفل التكريم · الفصل الدراسي الأول</small>
          <b>تكريم المتميزين</b>
          <span className="home-slide-rule" />
          <p>طلاب لوحة التميز لهذا الأسبوع</p>
        </div>
        <span className="home-slide-count">الشريحة ٣ من ٥</span>
      </div>
      <div className="home-files">
        <b>ملفات العرض</b>
        <ul>
          {['حفل التكريم.pptx', 'افتتاحية الحفل.mp4', 'صور الفائزين (١٢)'].map((f) => (
            <li key={f}>
              <span dir="auto">{f}</span>
              <small>
                على التلفزيون <Check size={12} />
              </small>
            </li>
          ))}
        </ul>
      </div>
      <div className="home-presenter">
        <ol className="home-thumbs">
          {SLIDES.map((s, i) => (
            <li key={s} className={i === 2 ? 'is-current' : undefined}>
              <span>{['١', '٢', '٣', '٤', '٥'][i]}</span>
              {s}
            </li>
          ))}
        </ol>
        <span className="home-presenter-keys">
          <Chip>السابق</Chip>
          <Chip primary>التالي</Chip>
          <Chip>شاشة سوداء</Chip>
          <Chip>إنهاء العرض</Chip>
        </span>
      </div>
    </div>
  );
}

const RUNDOWN = [
  { day: 'الأحد', title: 'النظافة مسؤولية الجميع', sub: 'إذاعة الصف الثالث (أ)' },
  { day: 'الإثنين', title: 'سلامتك في المختبر', sub: 'إذاعة نادي العلوم' },
  { day: 'الثلاثاء', title: '', sub: '' },
  { day: 'الأربعاء', title: 'يوم اللغة العربية', sub: 'إذاعة الصف الأول (ب)' },
  { day: 'الخميس', title: 'تكريم المتميزين', sub: 'إذاعة الصف الثاني (أ)' },
];

function RundownArt() {
  return (
    <div
      className="home-art home-art-rundown"
      role="img"
      aria-label="رسم توضيحي: جدول الأسبوع القادم برسالة مجدولة لكل يوم تُنشر منتصف الليل، وسجل النشر خلفه."
    >
      <div className="home-history">
        <b>سجل النشر</b>
        <span>
          <small>اليوم</small>
          {TODAY.title}
        </span>
        <span>
          <small>أمس</small>
          احترام الوقت
        </span>
        <Chip>استعادة كمسودة</Chip>
      </div>
      <div className="home-rundown">
        <div className="home-rundown-head">
          <b>الأسبوع القادم</b>
          <Chip primary>جدولة المحتوى</Chip>
        </div>
        <ol>
          {RUNDOWN.map((row) => (
            <li key={row.day} className={row.title ? undefined : 'is-empty'}>
              <span className="home-rundown-day">{row.day}</span>
              <span className="home-rundown-at">١٢:٠٠ ص</span>
              {row.title ? (
                <span className="home-rundown-what">
                  <b>{row.title}</b>
                  <small>{row.sub}</small>
                </span>
              ) : (
                <span className="home-rundown-what">
                  <small>لم يُجدول بعد</small>
                </span>
              )}
              {row.title && <span className="home-rundown-state">مجدول</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const chapters = [
  {
    id: 'control',
    time: '٧:١٥',
    period: 'ص',
    place: 'الطابور الصباحي',
    title: 'يوقف الشاشة أثناء الطابور، ثم يتابع التشغيل',
    text: `من صفحة «التحكم» على جواله يتأكد ${TEACHER} أن الشاشة متصلة، فيضغط «إيقاف مؤقت» حين يبدأ الطابور، ثم يتابع التشغيل بعده. أوامر فورية تصل إلى التلفاز، دون أن يقف أمامه.`,
    facts: [
      ['التالي في القائمة', 'ينتقل إلى المحتوى التالي فورًا.'],
      ['صوت الشاشة', 'يضبط صوت التلفاز نفسه، لا صوت الجوال.'],
    ],
    art: <ControlArt />,
  },
  {
    id: 'stage',
    time: '٩:٣٠',
    period: 'ص',
    place: 'المسرح المدرسي',
    title: 'يقدّم حفل التكريم شريحةً بشريحة',
    text: 'يجهّز ملفات PowerPoint والفيديو والصور على تلفاز المسرح مسبقًا، وينتظر علامة «على التلفزيون» بجانب كل ملف. يرى الجمهور شاشة انتظار بشعار المدرسة حتى يبدأ، ثم يتنقّل بـ«التالي» و«السابق».',
    facts: [
      ['شاشة سوداء', 'تخفي العرض لحظة دون إنهائه.'],
      ['إنهاء العرض', 'يعيد شاشة الانتظار.'],
    ],
    art: <StageArt />,
  },
  {
    id: 'rundown',
    time: '١٢:٤٠',
    period: 'م',
    place: 'بعد الحصة الخامسة',
    title: 'يجدول رسائل الأسبوع القادم مرة واحدة',
    text: 'يجهّز كل مسودة ثم يضغط «جدولة المحتوى» ويختار يومها، فتُنشر تلقائيًا منتصف الليل بتوقيت الرياض في ذلك اليوم. وإن تغيّرت الخطة يحذف الموعد فلا يُنشر.',
    facts: [['سجل النشر', 'يحفظ ما نُشر سابقًا، ويستعيده كمسودة لتعديله.']],
    art: <RundownArt />,
  },
];

/** Public homepage (test preview). It never requires an account and never redirects. */
export default function Welcome() {
  const { session, loading, permissions } = useAuth();
  const staff =
    !loading && !!session && (permissions.admin || permissions.daily || permissions.news);
  const workspace = permissions.admin || permissions.daily ? '/admin' : '/news';
  const rootRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLElement>(null);
  const storyRef = useRef<HTMLElement>(null);

  // Once-only viewport reveals. Content is visible by default; it is only hidden after this
  // arms it, so without the observer, with reduced motion or if this never runs, it stays shown.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof window.IntersectionObserver !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const items = [...root.querySelectorAll<HTMLElement>('[data-reveal]')];
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
    );
    root.classList.add('home-motion');
    items.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove('home-motion');
    };
  }, []);

  // Arriving with #how or #studio (shared link): land on that section.
  useEffect(() => {
    if (location.hash === '#how') storyRef.current?.scrollIntoView();
    if (location.hash === '#studio') studioRef.current?.scrollIntoView();
  }, []);

  // Native anchor jump (no smooth-scroll hijacking); then move keyboard focus into the section.
  const jump = (ref: RefObject<HTMLElement | null>) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
    requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));
  };

  return (
    <div className="ds-root home" dir="rtl" lang="ar" ref={rootRef}>
      <header className="pub-header home-header">
        <Link className="pub-brand" to="/">
          <span className="pub-brand-mark" aria-hidden="true">
            <Monitor size={20} />
          </span>
          <span className="ds-wordmark">{WORDMARK}</span>
        </Link>
        <nav className="home-nav" aria-label="أقسام الصفحة">
          <a href="#studio" onClick={jump(studioRef)}>
            الاستوديو
          </a>
          <a href="#how" onClick={jump(storyRef)}>
            يوم مع إذاعتي
          </a>
        </nav>
        {staff ? (
          <Link className="ds-btn home-header-cta" to={workspace}>
            لوحة التحكم
          </Link>
        ) : (
          <Link className="ds-btn home-header-cta" to="/login">
            تسجيل الدخول
          </Link>
        )}
      </header>

      <main>
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="home-kicker">
              <span className="home-onair" aria-hidden="true" />
              استوديو الإذاعة المدرسية
            </p>
            <h1 id="home-title">
              <span>من جوالك</span> <span>إلى شاشات مدرستك.</span>
            </h1>
          </div>
          <div className="home-hero-aside">
            <p className="home-lead">
              اكتب رسالة الإذاعة الصباحية، راجعها، ثم انشرها بنفسك على شاشة الممر أو المسرح. وتحكّم
              بما يُعرض الآن، أو جدوله لما بعد، من المكان نفسه.
            </p>
            <div className="home-actions">
              <a className="ds-btn primary" href="#studio" onClick={jump(studioRef)}>
                جرّب الاستوديو
                <ArrowDown size={18} aria-hidden="true" />
              </a>
              <a className="ds-btn home-ghost" href="#how" onClick={jump(storyRef)}>
                شاهد كيف تعمل
              </a>
              {staff && (
                <Link className="ds-btn home-ghost" to={workspace}>
                  متابعة إلى لوحة التحكم
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              )}
            </div>
            <p className="home-note">
              نسخة تجريبية، والدخول حاليًا لحسابات الطاقم المصرّح لها في المدارس المشاركة.
            </p>
          </div>
          <div className="home-runorder">
            <SignalField />
            <ol aria-label="برنامج اليوم في هذه الصفحة">
              {RUN_ORDER.map((slot, i) => (
                <li key={slot.time} className={i === 0 ? 'is-next' : undefined}>
                  <span className="home-runorder-time">
                    <b>{slot.time}</b> {slot.period}
                  </span>
                  <span className="home-runorder-what">{slot.what}</span>
                  <small>{slot.place}</small>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="studio"
          className="home-studio-sec"
          aria-labelledby="studio-title"
          tabIndex={-1}
          ref={studioRef}
        >
          <header className="home-sec-head home-studio-head">
            <p className="home-stamp">
              <b>٦:٥٥</b> ص <span>قبل الطابور</span>
            </p>
            <h2 id="studio-title">جرّبها هنا: رسالة الصباح، من المسودة إلى الشاشة</h2>
            <p>
              هكذا يجهّز {TEACHER} إذاعة اليوم من جواله. اختر رسالة أو اكتب رسالتك وراقب المعاينة؛
              لا يتغيّر التلفاز حتى تضغط «نشر على الشاشة».
            </p>
          </header>
          <StudioDemo />
        </section>

        <section
          id="how"
          className="home-day"
          aria-labelledby="how-title"
          tabIndex={-1}
          ref={storyRef}
        >
          <header className="home-sec-head home-day-head">
            <h2 id="how-title">بعد النشر: يوم واحد مع إذاعتي</h2>
            <p>
              الرسالة على الشاشة واليوم الدراسي بدأ. هكذا يتابع {TEACHER} شاشات مدرسته حتى نهاية
              الدوام، من جواله.
            </p>
          </header>
          <ol className="home-chapters">
            {chapters.map((c) => (
              <li key={c.id} className={'home-chapter home-ch-' + c.id} data-reveal>
                <p className="home-stamp home-chapter-time">
                  <b>{c.time}</b> {c.period} <span>{c.place}</span>
                </p>
                <div className="home-chapter-copy">
                  <h3 id={'ch-' + c.id}>{c.title}</h3>
                  <p className="home-chapter-text">{c.text}</p>
                  <dl className="home-facts">
                    {c.facts.map(([term, desc]) => (
                      <div key={term}>
                        <dt>«{term}»</dt>
                        <dd>{desc}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="home-chapter-art">{c.art}</div>
              </li>
            ))}
          </ol>
        </section>

        <section className="home-close" aria-labelledby="close-title" data-reveal>
          <h2 id="close-title">
            <span>على الشاشة،</span> <span>فقط ما تقرّره أنت.</span>
          </h2>
          <div className="home-close-aside">
            <p>
              المسودة تبقى مسودة حتى تضغط «نشر على الشاشة»، والمجدول يُنشر في يومه فقط. وما يُعرض
              الآن تراه وتتحكم به من جوالك.
            </p>
            <a className="home-close-link" href="#studio" onClick={jump(studioRef)}>
              عُد إلى الاستوديو
              <ArrowLeft size={16} aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Placeholder: names only, on purpose. No roles or bios until the makers write them. */}
        <section className="home-makers" aria-labelledby="makers-title">
          <h2 id="makers-title">
            عن صنّاع <span className="ds-wordmark">{WORDMARK}</span>{' '}
            <bdi dir="ltr">(placeholder)</bdi>
          </h2>
          <ul className="home-makers-list">
            <li className="home-maker">يحيى</li>
            <li className="home-maker">
              <bdi dir="ltr">Archo</bdi>
            </li>
          </ul>
        </section>
      </main>

      <footer className="pub-footer home-footer">
        <span className="ds-wordmark">{WORDMARK}</span>
        <a className="home-tv-setup" href="/tv">
          <Tv size={15} aria-hidden="true" />
          إعداد شاشة عرض
        </a>
      </footer>
    </div>
  );
}
