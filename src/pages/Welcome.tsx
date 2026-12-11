import '@/web/tokens.css';
import '@/web/public.css';
import '@/web/home.css';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowLeft, Monitor, Tv } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { WORDMARK } from '@/lib/brand';

/*
 * Public homepage — a TEST preview, not open for public use. It never requires an account,
 * never redirects, and offers no pricing, signup, demo-request or sales path. Every message,
 * name and screen shown in the illustrations is sample content and is labelled as such.
 */

// Sample content only (not school data). Arabic-Indic digits as on the TV output.
const SAMPLE = {
  screen: 'شاشة الممر الرئيسي',
  teacher: 'أ. نورة',
  yesterday: {
    title: 'احترام الوقت',
    sub: 'إذاعة الصف الأول (أ)',
    body: 'كل دقيقة في الحصة لها قيمة.',
  },
  today: {
    title: 'القراءة تصنع الفرق',
    sub: 'إذاعة الصف الثاني (ب)',
    body: 'اقرأ عشر صفحات اليوم، وشارك فكرة واحدة مع زميلك.',
  },
};

type Message = { title: string; sub: string; body: string };

function TvMessage({ m, className }: { m: Message; className?: string }) {
  return (
    <div className={'home-tv-msg ' + (className || '')}>
      <small>{m.sub}</small>
      <b>{m.title}</b>
      <p>{m.body}</p>
    </div>
  );
}

/** Illustrated school TV. `light` adds the page's single soft light, behind the hero TV only. */
function TvDepiction({
  children,
  status = 'على الشاشة',
  time = '٠٧:٠٥',
  light = false,
}: {
  children: ReactNode;
  status?: ReactNode;
  time?: string;
  light?: boolean;
}) {
  return (
    <div className="home-tv">
      {light && <span className="home-tv-light" />}
      <div className="home-tv-frame">
        <div className="home-tv-screen">
          <div className="home-tv-top">
            <span>{SAMPLE.screen}</span>
            <i>{status}</i>
          </div>
          <div className="home-tv-stage">{children}</div>
          <div className="home-tv-bottom">
            <span>الأحد</span>
            <span>{time}</span>
          </div>
        </div>
      </div>
      <span className="home-tv-stand" />
    </div>
  );
}

function Phone({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="home-phone">
      <div className="home-phone-bar">
        <span>{title}</span>
        <small>{SAMPLE.teacher}</small>
      </div>
      <div className="home-phone-body">{children}</div>
    </div>
  );
}

function Field({ label, value, long }: { label: string; value: string; long?: boolean }) {
  return (
    <span className={'home-field' + (long ? ' long' : '')}>
      <small>{label}</small>
      <span>{value}</span>
    </span>
  );
}

function PublishRow({ pressed }: { pressed?: boolean }) {
  return (
    <span className="home-publish">
      <span className="home-chip-btn">حفظ المسودة</span>
      <span className={'home-chip-btn primary' + (pressed ? ' home-press' : '')}>
        نشر على الشاشة
      </span>
    </span>
  );
}

const beats = [
  {
    time: '٦:٥٥ ص',
    title: 'تُجهّز إذاعة الصباح من جوالها',
    text: `قبل الطابور تكتب ${SAMPLE.teacher} عنوان اليوم والرسالة الرئيسية، وتراجعها في المعاينة كما ستظهر من بعيد. تُحفظ مسودةً، ولا يتغير شيء على الشاشة بعد.`,
    label: 'رسم توضيحي: محرر رسالة اليوم على الجوال، والمسودة لم تُنشر بعد.',
    art: (
      <div className="home-art home-art-prepare">
        <Phone title="اليوم">
          <span className="home-status warn">تعديلات غير منشورة</span>
          <Field label="عنوان اليوم" value={SAMPLE.today.title} />
          <Field label="العنوان الفرعي" value={SAMPLE.today.sub} />
          <Field label="الرسالة الرئيسية" value={SAMPLE.today.body} long />
          <PublishRow />
        </Phone>
        <div className="home-mini-preview">
          <small>معاينة المسودة</small>
          <TvMessage m={SAMPLE.today} />
        </div>
      </div>
    ),
  },
  {
    time: '٧:٠٥ ص',
    title: 'تنشرها بنفسها، بضغطة مقصودة',
    text: `لا يُنشر شيء تلقائيًا. تتأكد من اختيار «${SAMPLE.screen}» ثم تضغط «نشر على الشاشة»، فتحل رسالة اليوم مكان رسالة الأمس على التلفاز.`,
    label: `رسم توضيحي: الضغط على «نشر على الشاشة» يحدّث ${SAMPLE.screen} من رسالة الأمس إلى رسالة اليوم.`,
    art: (
      <div className="home-art home-art-publish">
        <Phone title="نشر">
          <span className="home-field">
            <small>الشاشة المحددة</small>
            <span>{SAMPLE.screen}</span>
          </span>
          <PublishRow pressed />
          <span className="home-status ok home-published">تم النشر · ٧:٠٥ ص</span>
        </Phone>
        <TvDepiction
          status={
            <>
              <span className="home-tv-flag-prev">على الشاشة</span>
              <span className="home-tv-flag-next">تم التحديث</span>
            </>
          }
        >
          <TvMessage m={SAMPLE.yesterday} className="home-tv-prev" />
          <TvMessage m={SAMPLE.today} className="home-tv-next" />
        </TvDepiction>
      </div>
    ),
  },
  {
    time: '٧:١٥ ص',
    title: 'تتحكم بالشاشة وتجدول ما بعدها',
    text: 'من الجوال نفسه توقف الشاشة مؤقتًا أثناء الطابور ثم تتابع التشغيل، وتجدول محتوى الأيام القادمة ليظهر صباح يومه بتوقيت الرياض.',
    label: 'رسم توضيحي: التحكم عن بعد بالشاشة وقائمة المحتوى القادم.',
    art: (
      <div className="home-art home-art-control">
        <Phone title="الشاشة">
          <span className="home-status ok">الشاشة متصلة</span>
          <span className="home-controls">
            <span className="home-chip-btn">إيقاف مؤقت</span>
            <span className="home-chip-btn primary">تشغيل / متابعة</span>
          </span>
        </Phone>
        <div className="home-schedule">
          <span className="home-schedule-head">
            <b>المحتوى القادم</b>
            <span className="home-chip-btn">جدولة المحتوى</span>
          </span>
          <ul>
            <li>
              <span>الإثنين</span>
              <b>النظافة مسؤولية الجميع</b>
              <small>إذاعة الصف الثالث (أ)</small>
            </li>
            <li>
              <span>الثلاثاء</span>
              <b>سلامتك في المختبر</b>
              <small>إذاعة نادي العلوم</small>
            </li>
            <li>
              <span>الأربعاء</span>
              <b>تكريم المتميزين</b>
              <small>إذاعة الصف الثاني (أ)</small>
            </li>
          </ul>
        </div>
      </div>
    ),
  },
];

/** Public homepage (test preview). It never requires an account and never redirects. */
export default function Welcome() {
  const { session, loading, permissions } = useAuth();
  const staff =
    !loading && !!session && (permissions.admin || permissions.daily || permissions.news);
  const workspace = permissions.admin || permissions.daily ? '/admin' : '/news';
  const rootRef = useRef<HTMLDivElement>(null);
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
      { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
    );
    root.classList.add('home-motion');
    items.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove('home-motion');
    };
  }, []);

  // Arriving with #how (shared link): land on the story.
  useEffect(() => {
    if (location.hash === '#how') storyRef.current?.scrollIntoView();
  }, []);

  // Native anchor jump (no smooth-scroll hijacking); then move keyboard focus into the story.
  const toStory = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
    requestAnimationFrame(() => storyRef.current?.focus({ preventScroll: true }));
  };

  return (
    <div className="ds-root home" dir="rtl" lang="ar" ref={rootRef}>
      <header className="pub-header home-header">
        <Link className="pub-brand" to="/">
          <span className="pub-brand-mark" aria-hidden="true">
            <Monitor size={20} />
          </span>
          <span className="ds-wordmark">{WORDMARK}</span>
          <span className="home-badge">معاينة تجريبية</span>
        </Link>
        {staff ? (
          <Link className="ds-btn" to={workspace}>
            لوحة التحكم
          </Link>
        ) : (
          <Link className="ds-btn" to="/login">
            تسجيل الدخول
          </Link>
        )}
      </header>

      <main>
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="home-kicker">معاينة تجريبية · غير متاحة للاستخدام العام</p>
            <h1 id="home-title">من جوالك إلى شاشات مدرستك.</h1>
            <p className="home-lead">
              اكتب رسالة الإذاعة الصباحية من جوالك، راجعها، ثم انشرها بنفسك على شاشة الممر أو
              المسرح. وتابع ما يُعرض الآن، أو جدوله لما بعد، من المكان نفسه.
            </p>
            <div className="home-actions">
              <a className="ds-btn primary" href="#how" onClick={toStory}>
                شاهد كيف تعمل
                <ArrowDown size={18} aria-hidden="true" />
              </a>
              {staff && (
                <Link className="ds-btn" to={workspace}>
                  متابعة إلى لوحة التحكم
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              )}
            </div>
            <p className="home-note">
              الدخول مقتصر حاليًا على حسابات الطاقم المصرّح لها في المدارس المشاركة بالتجربة.
            </p>
          </div>

          <figure className="home-hero-demo">
            <div
              className="home-demo"
              role="img"
              aria-label={`رسم توضيحي: رسالة اليوم «${SAMPLE.today.title}» على ${SAMPLE.screen}، والجوال الذي نُشرت منه.`}
            >
              <TvDepiction light>
                <TvMessage m={SAMPLE.today} />
              </TvDepiction>
              <div className="home-demo-phone">
                <Phone title="اليوم">
                  <Field label="عنوان اليوم" value={SAMPLE.today.title} />
                  <span className="home-status ok">منشور على الشاشة</span>
                </Phone>
              </div>
            </div>
            <figcaption className="home-sample">محتوى توضيحي — ليس بيانات مدرسة حقيقية.</figcaption>
          </figure>
        </section>

        <section
          id="how"
          className="home-story"
          aria-labelledby="how-title"
          tabIndex={-1}
          ref={storyRef}
        >
          <div className="home-story-head">
            <h2 id="how-title">كيف تعمل: صباح واحد مع إذاعتي</h2>
            <p className="home-sample">
              محتوى توضيحي: معلمة تُعدّ إذاعة الصباح لشاشة الممر. الأسماء والرسائل أمثلة.
            </p>
          </div>
          <ol className="home-beats">
            {beats.map((beat, i) => (
              <li className="home-beat" data-reveal key={beat.title}>
                <div className="home-beat-copy">
                  <span className="home-step">
                    <b>{['١', '٢', '٣'][i]}</b>
                    {beat.time}
                  </span>
                  <h3>{beat.title}</h3>
                  <p>{beat.text}</p>
                </div>
                <div className="home-beat-art" role="img" aria-label={beat.label}>
                  {beat.art}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="home-preview" aria-labelledby="preview-title">
          <h2 id="preview-title">نسخة تجريبية، وليست متاحة للاستخدام العام بعد.</h2>
          <p>
            هذه الصفحة تشرح الفكرة بمحتوى توضيحي، ولا تعرض بيانات حقيقية من أي مدرسة. نجرّب إذاعتي
            حاليًا مع طاقم محدد، والدخول لحساباتهم المصرّح لها فقط.
          </p>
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
        <span>
          <span className="ds-wordmark">{WORDMARK}</span> · معاينة تجريبية
        </span>
        <a className="home-tv-setup" href="/tv">
          <Tv size={15} aria-hidden="true" />
          إعداد شاشة عرض
        </a>
      </footer>
    </div>
  );
}
