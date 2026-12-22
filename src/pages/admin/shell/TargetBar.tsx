import { Maximize2, Monitor } from 'lucide-react';
import { Screen } from '@/components/Screen';
import { defaultTemplate } from '@/lib/types';
import { fmtTime, useAdmin } from '../store';

/** Compact published-screen thumbnail. It is the saved state, never the draft. */
function PublishedThumb() {
  const { data, setModal } = useAdmin();
  return (
    <button
      type="button"
      className="ds-tv-thumb studio-mobile-tv-preview"
      aria-label="معاينة المحتوى المنشور"
      title="معاينة المحتوى المنشور"
      disabled={!data}
      onClick={() => setModal('published-preview')}
    >
      <span className="ds-tv-thumb-screen" aria-hidden="true" inert>
        {data?.current ? (
          <Screen
            content={data.current.content}
            template={{ ...defaultTemplate, ...data.screen.template }}
            school={data.school}
          />
        ) : (
          <span className="ds-tv-thumb-empty">
            <Monitor size={18} />
          </span>
        )}
      </span>
      <span className="ds-tv-thumb-label" aria-hidden="true">
        <i />
        المنشور
        <Maximize2 size={12} />
      </span>
    </button>
  );
}

export const onlineCount = (devices: { last_seen_at?: string | null }[] = []) =>
  devices.filter(
    (device) => device.last_seen_at && Date.now() - Date.parse(device.last_seen_at) < 90000,
  ).length;

/**
 * The operated target, on every workspace: which screen every draft, command and preview here
 * applies to. The picker is the only screen selector (with the unsaved-changes guard in the
 * store); the status opens «الشاشة»; the thumbnail at the physical left shows what is published.
 */
export function TargetBar({ onStatus }: { onStatus: () => void }) {
  const { data, busy, selectScreen } = useAdmin();
  const online = onlineCount(data?.devices);
  const status = online
    ? `${online} جهاز متصل`
    : data?.devices.length
      ? 'الأجهزة غير متصلة'
      : 'لم تُربط أجهزة';
  return (
    <section className="cs-target" aria-label="الشاشة المحددة">
      <div className="cs-target-main">
        <label className="ds-screen-picker">
          <span className="sr-only">الشاشة المحددة</span>
          <Monitor size={18} aria-hidden="true" />
          <select
            aria-label="الشاشة المحددة"
            disabled={!data || busy}
            value={data?.screen.id || ''}
            onChange={(event) => selectScreen(event.target.value)}
          >
            {data?.screens.map((screen) => (
              <option value={screen.id} key={screen.id}>
                {screen.name}
              </option>
            ))}
          </select>
        </label>
        <div className="cs-target-meta">
          <button
            type="button"
            className={'ds-status' + (online ? ' connected' : '')}
            aria-label="فتح مراقبة الشاشة"
            title={status}
            onClick={onStatus}
          >
            <i aria-hidden="true" />
            {status}
          </button>
          <span className="ds-last-publish">
            {data?.current ? 'آخر نشر ' + fmtTime(data.current.created_at) : 'لم يُنشر محتوى بعد'}
          </span>
        </div>
      </div>
      <PublishedThumb />
    </section>
  );
}
