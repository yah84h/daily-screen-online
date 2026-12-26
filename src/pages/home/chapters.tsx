import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { Check, Pause, Play, SkipForward } from 'lucide-react';
import { useInView } from './motion';
import { Phone, SCREEN, TEACHER, TvSet, arabicDigits, clockParts } from './parts';

/* «يوم مع إذاعتي»: three moments of one school day, each with a small moving illustration. */

/** Counts up while the illustration is on screen. Stays 0 without motion. */
function useBeat(ref: RefObject<HTMLElement | null>, playing: boolean, ms: number) {
  const [beat, setBeat] = useState(0);
  const running = useInView(ref, '-20% 0px') && playing;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setBeat((n) => n + 1), ms);
    return () => clearInterval(timer);
  }, [running, ms]);
  return beat;
}

function Chip({ children, on }: { children: ReactNode; on?: boolean }) {
  return <span className={'home-chip' + (on ? ' is-on' : '')}>{children}</span>;
}

const TODAY = {
  message: {
    sub: 'إذاعة الصف الثاني (ب)',
    title: 'القراءة تصنع الفرق',
    body: 'اقرأ عشر صفحات اليوم، وشارك فكرة واحدة مع زميلك.',
  },
  time: '٧:١٥ ص',
};

function ControlArt({ playing }: { playing: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const paused = useBeat(ref, playing, 2600) % 2 === 0;
  return (
    <div
      ref={ref}
      className="home-art home-art-control"
      role="img"
      aria-label={`رسم توضيحي: ${TEACHER} يوقف ${SCREEN} مؤقتًا من صفحة التحكم على جواله ثم يتابع التشغيل، والشاشة متصلة.`}
    >
      <TvSet
        now={TODAY}
        tone={paused ? 'paused' : 'live'}
        tally={paused ? 'متوقفة مؤقتًا' : 'على الهواء'}
        overlay={
          <span className={'home-tv-paused' + (paused ? ' is-on' : '')}>
            <Pause size={18} />
          </span>
        }
      />
      <Phone title="التحكم" className="home-remote">
        <span className="home-status">الشاشة متصلة</span>
        <span className="home-remote-grid">
          <Chip on={paused}>
            <Pause size={13} /> إيقاف مؤقت
          </Chip>
          <Chip on={!paused}>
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

const SLIDES = [
  ['الافتتاح', 'حفل التكريم'],
  ['القرآن الكريم', 'تلاوة من طلاب المدرسة'],
  ['تكريم المتميزين', 'طلاب لوحة التميز لهذا الأسبوع'],
  ['كلمة المدير', 'كلمة لأولياء الأمور والطلاب'],
  ['الختام', 'شكرًا لحضوركم'],
];

function StageArt({ playing }: { playing: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const current = (useBeat(ref, playing, 2400) + 2) % SLIDES.length;
  const [title, sub] = SLIDES[current];
  return (
    <div
      ref={ref}
      className="home-art home-art-stage"
      role="img"
      aria-label="رسم توضيحي: عرض تقديمي على شاشة المسرح، وقائمة ملفات جاهزة على التلفزيون، وأزرار التنقل بين الشرائح."
    >
      <div className={'home-stage-screen' + (current % 2 ? ' white' : '')}>
        <div className="home-slide" key={current}>
          <b>{title}</b>
          <p>{sub}</p>
        </div>
        <span className="home-slide-count">
          الشريحة {arabicDigits(current + 1)} من {arabicDigits(SLIDES.length)}
        </span>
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
          {SLIDES.map(([name], i) => (
            <li key={name} className={i === current ? 'is-current' : undefined}>
              <span>{arabicDigits(i + 1)}</span>
              {name}
            </li>
          ))}
        </ol>
        <span className="home-presenter-keys">
          <Chip>السابق</Chip>
          <Chip on>التالي</Chip>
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
      aria-label="رسم توضيحي: جدول الأسبوع القادم برسالة مجدولة لكل يوم تُنشر منتصف الليل."
    >
      <div className="home-rundown">
        <div className="home-rundown-head">
          <b>الأسبوع القادم</b>
          <Chip on>جدولة المحتوى</Chip>
        </div>
        <ol>
          {RUNDOWN.map((row, i) => (
            <li
              key={row.day}
              className={row.title ? undefined : 'is-empty'}
              style={{ '--i': i } as CSSProperties}
            >
              <span className="home-rundown-day">{row.day}</span>
              <span className="home-rundown-at">١٢:٠٠ ص</span>
              <span className="home-rundown-what">
                {row.title ? (
                  <>
                    <b>{row.title}</b>
                    <small>{row.sub}</small>
                  </>
                ) : (
                  <small>لم يُجدول بعد</small>
                )}
              </span>
              {row.title && <span className="home-rundown-state">مجدول</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** The school clock moves on from the previous moment when its panel arrives. */
function Clock({ from, to, moving }: { from: number; to: number; moving: boolean }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const seen = useInView(ref, '0px 0px -15% 0px');
  const [minutes, setMinutes] = useState(to);
  const done = useRef(false);
  useEffect(() => {
    if (!seen || !moving || done.current) return;
    done.current = true;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - start) / 1100);
      setMinutes(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setMinutes(to);
    };
  }, [seen, moving, from, to]);
  const [time, period] = clockParts(minutes);
  return (
    <p className="home-clock" ref={ref}>
      <b>{time}</b> {period}
    </p>
  );
}

const CHAPTERS = [
  {
    id: 'control',
    at: 7 * 60 + 15,
    place: 'الطابور الصباحي',
    title: 'يوقف الشاشة أثناء الطابور، ثم يتابع التشغيل',
    text: `من صفحة «التحكم» على جواله يتأكد ${TEACHER} أن الشاشة متصلة، فيضغط «إيقاف مؤقت» حين يبدأ الطابور، ثم يتابع بعده. أوامر فورية، دون أن يقف أمام التلفاز.`,
    fact: ['صوت الشاشة', 'يضبط صوت التلفاز نفسه، لا صوت الجوال.'],
    Art: ControlArt,
  },
  {
    id: 'stage',
    at: 9 * 60 + 30,
    place: 'المسرح المدرسي',
    title: 'يقدّم حفل التكريم شريحةً بشريحة',
    text: 'يجهّز ملفات PowerPoint والفيديو والصور على تلفاز المسرح مسبقًا، ثم يتنقّل بـ«التالي» و«السابق». ويرى الجمهور شاشة انتظار بشعار المدرسة حتى يبدأ.',
    fact: ['شاشة سوداء', 'تخفي العرض لحظة دون إنهائه.'],
    Art: StageArt,
  },
  {
    id: 'rundown',
    at: 12 * 60 + 40,
    place: 'بعد الحصة الخامسة',
    title: 'يجدول رسائل الأسبوع القادم مرة واحدة',
    text: 'يجهّز كل مسودة ثم يضغط «جدولة المحتوى» ويختار يومها، فتُنشر تلقائيًا منتصف الليل بتوقيت الرياض. وإن تغيّرت الخطة يحذف الموعد فلا يُنشر.',
    fact: ['سجل النشر', 'يحفظ ما نُشر سابقًا، ويستعيده كمسودة لتعديله.'],
    Art: RundownArt,
  },
];

export function Chapters({ playing, motion }: { playing: boolean; motion: boolean }) {
  return (
    <ol className="home-chapters">
      {CHAPTERS.map(({ id, at, place, title, text, fact, Art }, i) => (
        <li key={id} className={'home-chapter home-ch-' + id}>
          {/* Panels stack on wide screens, each in the opposite colour of the one it covers. */}
          <div className={'home-panel' + (i % 2 ? '' : ' ds-invert')} data-progress="covered">
            <div className="home-chapter-copy" data-reveal>
              <Clock from={i ? CHAPTERS[i - 1].at : 6 * 60 + 55} to={at} moving={motion} />
              <p className="home-place">{place}</p>
              <h3 id={'ch-' + id}>{title}</h3>
              <p className="home-chapter-text">{text}</p>
              <p className="home-fact">
                <b>«{fact[0]}»</b> {fact[1]}
              </p>
            </div>
            <div className="home-chapter-art" data-reveal>
              <Art playing={playing} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
