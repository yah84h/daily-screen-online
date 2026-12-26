import { useEffect, useReducer, useRef } from 'react';
import { Send } from 'lucide-react';
import { useInView } from './motion';
import { Phone, SCREEN, TvSet, clockLabel, type Message } from './parts';

/** What the depicted teacher publishes, over and over. Sample content only. */
const MESSAGES: Message[] = [
  { sub: 'إذاعة الصف الأول (أ)', title: 'صباح الخير', body: 'يوم جديد، وبداية هادئة للجميع.' },
  {
    sub: 'إذاعة الصف الثاني (ب)',
    title: 'القراءة تصنع الفرق',
    body: 'اقرأ عشر صفحات اليوم، وشارك فكرة واحدة مع زميلك.',
  },
  {
    sub: 'إذاعة نادي العلوم',
    title: 'سلامتك في المختبر',
    body: 'ارتدِ النظارة الواقية قبل أي تجربة.',
  },
  {
    sub: 'إذاعة الصف الثالث (أ)',
    title: 'تكريم المتميزين',
    body: 'نهنئ طلاب لوحة التميز لهذا الأسبوع.',
  },
];
const message = (n: number) => MESSAGES[n % MESSAGES.length];
const START = 6 * 60 + 55;

type State = { n: number; typed: number; phase: 'typing' | 'press' | 'sent' };
const step = (s: State): State => {
  if (s.phase === 'sent') return { n: s.n + 1, typed: 0, phase: 'typing' };
  if (s.phase === 'press') return { ...s, phase: 'sent' };
  return s.typed < message(s.n).title.length
    ? { ...s, typed: s.typed + 1 }
    : { ...s, phase: 'press' };
};
const wait = (s: State) =>
  s.phase === 'sent'
    ? 3600
    : s.phase === 'press'
      ? 280
      : !s.typed
        ? 500
        : s.typed < message(s.n).title.length
          ? 70
          : 650;

/** The phone writes, presses publish, and the TV flips. Without motion: the published state. */
export function HeroStage({ playing, onSend }: { playing: boolean; onSend: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref);
  const [state, next] = useReducer(step, playing, (motion): State => {
    const typed = message(1).title.length;
    return motion ? { n: 1, typed: 0, phase: 'typing' } : { n: 1, typed, phase: 'sent' };
  });
  const running = playing && seen;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(next, wait(state));
    return () => clearTimeout(timer);
  }, [state, running]);

  const { n, typed, phase } = state;
  const sent = phase === 'sent';
  useEffect(() => {
    if (sent) onSend();
  }, [sent, onSend]);

  const shown = sent ? n : n - 1;
  const face = (i: number) => ({ message: message(i), time: clockLabel(START + i * 5) });
  return (
    <div
      ref={ref}
      className="home-stage"
      data-progress="rise"
      role="img"
      aria-label={`رسم توضيحي: رسالة تُكتب على الجوال، وعند الضغط على «نشر» تظهر على ${SCREEN}.`}
    >
      <TvSet n={shown} now={face(shown)} before={shown > 0 ? face(shown - 1) : null} />
      <Phone title="اليوم" className={'home-writer is-' + phase}>
        <small>عنوان اليوم</small>
        <span className="home-writer-field">
          {message(n).title.slice(0, typed)}
          <i />
        </span>
        <span className="home-writer-send">
          {sent ? 'نُشر' : 'نشر على الشاشة'}
          <Send size={14} className="home-send-icon" />
        </span>
      </Phone>
    </div>
  );
}
