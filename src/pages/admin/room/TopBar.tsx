import { useEffect, useState, type ReactNode } from 'react';
import { ChevronsUpDown, Maximize2, Search } from 'lucide-react';
import { WORDMARK } from '@/lib/brand';
import { onlineCount } from '../shell/TargetBar';
import { useAdmin } from '../store';
import { useRoom } from './context';
import { MiniTv } from './Tv';
import { devicesOnline } from './words';

/**
 * Always in reach on every page: which screen you are operating, whether its TVs are connected,
 * search, and the on-air monitor at the physical left (what is really published, never the draft).
 */
export function TopBar({ children }: { children: ReactNode }) {
  const { openSearch } = useRoom();
  return (
    <header className="cr-top">
      <a className="cr-top-brand ds-brand" href="/admin">
        <span className="ds-wordmark">{WORDMARK}</span>
      </a>
      <ScreenSwitch />
      <div className="cr-tools">
        <button
          type="button"
          className="cr-find"
          data-tour="search"
          aria-label="ابحث في اللوحة"
          aria-keyshortcuts="Control+K Meta+K"
          onClick={openSearch}
        >
          <Search size={19} aria-hidden="true" />
          <span>ابحث عن أي إعداد…</span>
          <kbd dir="ltr" aria-hidden="true">
            {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}
          </kbd>
        </button>
        {children}
      </div>
      <OnAir />
    </header>
  );
}

function ScreenSwitch() {
  const { data, busy } = useAdmin();
  const { switchScreen, go } = useRoom();
  const online = onlineCount(data?.devices);
  const status = online
    ? devicesOnline(online)
    : data?.devices.length
      ? 'التلفاز غير متصل'
      : 'لم يُربط تلفاز بعد';
  return (
    <section className="cr-switch" aria-label="الشاشة المحددة">
      <div className="cr-switch-main">
        <span className="cr-switch-school">{data?.school.name || 'مساحة المدرسة'}</span>
        <span className="cr-switch-name" aria-hidden="true">
          <b>{data?.screen.name || '…'}</b>
          <ChevronsUpDown size={18} />
        </span>
        <select
          aria-label="الشاشة المحددة"
          disabled={!data || busy}
          value={data?.screen.id || ''}
          onChange={(event) => switchScreen(event.target.value)}
        >
          {data?.screens.map((screen) => (
            <option value={screen.id} key={screen.id}>
              {screen.name}
            </option>
          ))}
        </select>
      </div>
      <button
        type="button"
        className={'cr-live' + (online ? ' on' : '')}
        title="فتح صفحة الشاشة"
        onClick={() => go('التحكم')}
      >
        <i aria-hidden="true" />
        {status}
      </button>
    </section>
  );
}

function OnAir() {
  const { data, setModal } = useAdmin();
  const { flying, landed } = useRoom();
  // While a publish is in flight keep the old picture; swap it when the new one lands.
  const [shown, setShown] = useState(data);
  useEffect(() => {
    if (!flying) setShown(data);
  }, [data, flying]);
  return (
    <button
      type="button"
      className="cr-onair"
      data-tour="onair"
      aria-label="معاينة المحتوى المنشور"
      title="ما يظهر على التلفاز الآن"
      disabled={!data}
      onClick={() => setModal('published-preview')}
    >
      <span
        className={'cr-onair-glass' + (landed ? ' landed' : '')}
        key={landed}
        data-fly-to=""
        aria-hidden="true"
      >
        {shown?.current ? (
          <MiniTv
            content={shown.current.content}
            template={shown.screen.template}
            school={shown.school}
          />
        ) : (
          <span className="cr-onair-empty">لا شيء بعد</span>
        )}
      </span>
      <span className="cr-onair-label" aria-hidden="true">
        على الشاشة
        <Maximize2 size={12} />
      </span>
    </button>
  );
}
