import '@/web/tokens.css';
import '@/web/public.css';
import '@/web/home.css';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type RefObject,
} from 'react';
import { ArrowDown, ArrowLeft, Monitor, Pause, Play, Tv } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useAuth } from '@/lib/auth';
import { WORDMARK } from '@/lib/brand';
import { Chapters } from './home/chapters';
import { HeroStage } from './home/HeroStage';
import { motionAllowed, useScrollProgress } from './home/motion';
import { TEACHER } from './home/parts';
import { SignalField } from './home/SignalField';
import StudioDemo from './home/StudioDemo';

/*
 * Public homepage — a test version, not open for public use. It never requires an account,
 * never redirects, and offers no pricing, signup, demo-request or sales path. Illustrations use
 * sample content (never school data); one understated «نسخة تجريبية» note states availability.
 * The studio is a local sandbox (see ./home/StudioDemo.tsx): it never talks to a screen, the API
 * or storage. Black and white only: publishing is shown as the TV flipping between the two.
 */

const TICKER = [
  'القراءة تصنع الفرق',
  'سلامتك في المختبر',
  'احترام الوقت',
  'تكريم المتميزين',
  'يوم اللغة العربية',
  'النظافة مسؤولية الجميع',
];
const CLOSING = 'على الشاشة، فقط ما تقرّره أنت.'.split(' ');

/** Public homepage (test preview). It never requires an account and never redirects. */
export default function Welcome() {
  const { session, loading, permissions } = useAuth();
  const staff =
    !loading && !!session && (permissions.admin || permissions.daily || permissions.news);
  const workspace = permissions.admin || permissions.daily ? '/admin' : '/news';
  const rootRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLElement>(null);
  const storyRef = useRef<HTMLElement>(null);
  const [motion] = useState(motionAllowed);
  const [paused, setPaused] = useState(false);
  const playing = motion && !paused;
  const pulse = useRef<() => void>(() => {});
  const wave = useCallback(() => pulse.current(), []);
  useScrollProgress(rootRef, motion);

  // Once-only viewport reveals. Content is visible by default; it is only hidden after this
  // arms it, so without the observer, with reduced motion or if this never runs, it stays shown.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !motion) return;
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
  }, [motion]);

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
    <div
      className={'ds-root home' + (paused ? ' is-paused' : '')}
      dir="rtl"
      lang="ar"
      ref={rootRef}
    >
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
        <div className="home-header-side">
          <ThemeToggle />
          {staff ? (
            <Link className="ds-btn primary" to={workspace}>
              لوحة التحكم
            </Link>
          ) : (
            <Link className="ds-btn primary" to="/login">
              تسجيل الدخول
            </Link>
          )}
        </div>
      </header>

      <main>
        <section className="home-hero" aria-labelledby="home-title">
          <SignalField pulse={pulse} on={playing} />
          <h1 id="home-title" data-clear>
            <span>من جوالك</span> <span>إلى شاشات مدرستك.</span>
          </h1>
          <div className="home-hero-foot">
            <p className="home-lead" data-clear>
              اكتب رسالة الإذاعة الصباحية وانشرها بنفسك على شاشة الممر أو المسرح. وتحكّم بما يُعرض
              الآن، أو جدوله لما بعد.
            </p>
            <div className="home-actions" data-clear>
              <a className="ds-btn primary" href="#studio" onClick={jump(studioRef)}>
                جرّب الاستوديو
                <ArrowDown size={18} aria-hidden="true" />
              </a>
              <a className="ds-btn" href="#how" onClick={jump(storyRef)}>
                شاهد كيف تعمل
              </a>
              {staff && (
                <Link className="ds-btn" to={workspace}>
                  متابعة إلى لوحة التحكم
                  <ArrowLeft size={18} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
          <HeroStage playing={playing} onSend={wave} />
          <div className="home-hero-note">
            <p className="home-note" data-clear>
              نسخة تجريبية، والدخول حاليًا لحسابات الطاقم المصرّح لها في المدارس المشاركة.
            </p>
            {motion && (
              <button
                type="button"
                className="home-pause"
                data-clear
                onClick={() => setPaused((value) => !value)}
              >
                {paused ? (
                  <Play size={15} aria-hidden="true" />
                ) : (
                  <Pause size={15} aria-hidden="true" />
                )}
                {paused ? 'تشغيل الحركة' : 'إيقاف الحركة'}
              </button>
            )}
          </div>
        </section>

        <div className="home-ticker ds-invert" aria-hidden="true">
          <div className="home-ticker-track">
            {[0, 1].map((copy) => (
              <span key={copy}>
                {TICKER.map((title) => (
                  <b key={title}>{title}</b>
                ))}
              </span>
            ))}
          </div>
        </div>

        <section
          id="studio"
          className="home-studio-sec"
          aria-labelledby="studio-title"
          tabIndex={-1}
          ref={studioRef}
        >
          <header className="home-sec-head" data-reveal>
            <h2 id="studio-title">دورك الآن: اكتب، ثم انشر.</h2>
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
          <header className="home-sec-head" data-reveal>
            <h2 id="how-title">بعد النشر: يوم واحد مع إذاعتي</h2>
            <p>هكذا يتابع {TEACHER} شاشات مدرسته من جواله حتى نهاية الدوام.</p>
          </header>
          <Chapters playing={playing} motion={motion} />
        </section>

        <section className="home-close" aria-labelledby="close-title">
          <h2
            id="close-title"
            data-progress="read"
            style={{ '--n': CLOSING.length } as CSSProperties}
          >
            {CLOSING.map((word, i) => (
              <span key={word} style={{ '--i': i } as CSSProperties}>
                {word}{' '}
              </span>
            ))}
          </h2>
          <p>
            المسودة تبقى مسودة حتى تضغط «نشر على الشاشة»، والمجدول يُنشر في يومه فقط. وما يُعرض الآن
            تراه وتتحكم به من جوالك.
          </p>
          <a className="ds-btn" href="#studio" onClick={jump(studioRef)}>
            عُد إلى الاستوديو
          </a>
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

      <footer className="home-footer">
        <a className="home-tv-setup" href="/tv">
          <Tv size={15} aria-hidden="true" />
          إعداد شاشة عرض
        </a>
        <span className="ds-wordmark">{WORDMARK}</span>
      </footer>
    </div>
  );
}
