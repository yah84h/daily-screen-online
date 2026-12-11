import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Volume2 } from 'lucide-react';
import { useRemoteMedia } from '@/lib/remoteMedia';
import { useAdmin } from '../store';
import { isPresentationMode } from '../DisplayModes';

/**
 * Today's «صوت الشاشة» widget: the TV's live volume, through the same media-control path as
 * «الشاشة». It is not part of the draft: it never saves, publishes or touches the draft, and
 * opening it only reads the state (no watch request). A volume message is sent only when the
 * slider actually moves.
 */
export function LiveVolumeWidget() {
  const { data, setTab } = useAdmin();
  if (!data) return null;
  const mode = data.screen.template.displayMode || 'daily';
  if (isPresentationMode(mode))
    return (
      <div className="ds-widget-live">
        <span className="ds-live-tag">مباشر</span>
        <p className="ds-widget-hint">
          صوت العرض التقديمي يُضبط من أزرار العرض نفسه في صفحة العروض، دون إيقافه.
        </p>
        <button type="button" className="button white" onClick={() => setTab('العروض')}>
          فتح العروض
          <ArrowLeft size={17} aria-hidden="true" />
        </button>
      </div>
    );
  return <ScreenVolume key={data.screen.id} screen={data.screen.id} name={data.screen.name} />;
}

function ScreenVolume({ screen, name }: { screen: string; name: string }) {
  const remote = useRemoteMedia(screen, '', { watch: false });
  const [online, setOnline] = useState(navigator.onLine);
  const [volume, setVolume] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queued = useRef<number | null>(null);
  const send = remote.send;
  const flush = () => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = null;
    const value = queued.current;
    queued.current = null;
    if (value === null) return;
    void send({ action: 'set', patch: { volume: value } })
      .catch(() => {})
      .finally(() => {
        if (queued.current === null) setVolume(null);
      });
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    addEventListener('online', update);
    addEventListener('offline', update);
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => {
      removeEventListener('online', update);
      removeEventListener('offline', update);
      clearInterval(timer);
      // Leaving the widget mid-drag still delivers the last value the user chose.
      flushRef.current();
    };
  }, []);
  const state = remote.state;
  const shown = volume ?? state?.volume ?? 1;
  const live = Object.values(state?.reports || {}).some((report) => now - report.at < 15000);
  const status = !online
    ? 'لا يوجد اتصال بالإنترنت. سيعمل الضبط عند عودة الاتصال.'
    : remote.pending
      ? 'جارٍ إرسال مستوى الصوت للشاشة…'
      : !state
        ? remote.error
          ? ''
          : 'جارٍ قراءة صوت الشاشة…'
        : (live ? 'الشاشة متصلة' : 'لا يوجد جهاز عرض متصل الآن؛ يُطبَّق الصوت عند اتصاله') +
          (state.paused ? ' · التشغيل متوقف مؤقتًا' : '');
  return (
    <div className="ds-widget-live">
      <span className="ds-live-tag">مباشر · ليس جزءًا من المسودة</span>
      <p className="ds-widget-hint">
        يتغيّر صوت «{name}» فورًا على التلفاز، دون حفظ أو نشر، ولا يغيّر تشغيل المحتوى الحالي.
      </p>
      <label className="remote-volume-label">
        <span>
          <Volume2 size={18} aria-hidden="true" />
          صوت الشاشة الآن · {Math.round(shown * 100)}٪
        </span>
        <input
          aria-label="مستوى صوت الشاشة الآن"
          type="range"
          min="0"
          max="1"
          step=".01"
          value={shown}
          disabled={!state || !online}
          onChange={(event) => {
            const value = +event.target.value;
            setVolume(value);
            queued.current = value;
            if (debounce.current) clearTimeout(debounce.current);
            debounce.current = setTimeout(() => flushRef.current(), 250);
          }}
        />
      </label>
      {status && (
        <p className="ds-widget-status" role="status" aria-live="polite">
          {status}
        </p>
      )}
      {online && remote.error && <p role="alert">{remote.error}</p>}
    </div>
  );
}
