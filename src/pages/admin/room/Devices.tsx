import { useEffect, useState } from 'react';
import { ArrowUpLeft, ChevronDown, Copy, Moon, Power, RotateCw, Sun, Unlink } from 'lucide-react';
import * as api from '@/lib/api';
import { onTvStatus, sendTvCommand } from '@/lib/tvHealth';
import { tokenTag, type DeviceStatus, type TvCommandName } from '@/lib/tvWatchdog';
import type { Device } from '@/lib/types';
import { modeName } from '../DisplayModes';
import { fmtDateTime, useAdmin } from '../store';
import { useRoom } from './context';
import { ago, num } from './words';

const waiting: Record<string, string> = { pending: 'بانتظار الربط', loading: 'يبدأ التشغيل' };

/**
 * The selected screen's TVs, one card each: is it connected, what is it doing, and the commands
 * for when something looks wrong. Commands go to the TV at once; unlinking always asks first.
 */
export function Devices() {
  const { data, run, busy, notify } = useAdmin();
  const { ask } = useRoom();
  const [live, setLive] = useState<Record<string, DeviceStatus>>({});
  const [sending, setSending] = useState('');
  const [, tick] = useState(0);
  const screenId = data?.screen.id;
  const linked = data?.devices.length || 0;
  useEffect(() => {
    if (!screenId || !linked) return;
    const off = onTvStatus(screenId, (status) =>
      setLive((all) => ({ ...all, [status.tag]: status })),
    );
    const timer = setInterval(() => tick((n) => n + 1), 15_000); // refresh «متصل» labels
    // Ask every TV to report now instead of waiting for its next heartbeat.
    void sendTvCommand(screenId, 'all', 'ping').catch(() => {});
    return () => {
      off();
      clearInterval(timer);
    };
  }, [screenId, linked]);
  if (!data) return null;

  const command = async (target: string, name: TvCommandName, label: string) => {
    if (
      name === 'restart' &&
      !(await ask({
        title: 'إعادة تشغيل العرض؟',
        text: 'يُغلق التلفاز صفحة العرض ويفتحها بأحدث نسخة. تختفي الصورة ثوانيَ قليلة.',
        action: 'إعادة التشغيل',
      }))
    )
      return;
    setSending(target + name);
    try {
      await sendTvCommand(data.screen.id, target, name);
      notify('أُرسل الأمر: ' + label);
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSending('');
    }
  };
  const commands = (target: string, dark?: boolean) => (
    <div className="cr-device-commands">
      <button
        type="button"
        className="cr-btn compact"
        disabled={!!sending}
        onClick={() => void command(target, 'reload', 'تحديث الصفحة')}
      >
        <RotateCw size={16} aria-hidden="true" />
        تحديث
      </button>
      <button
        type="button"
        className="cr-btn compact"
        disabled={!!sending}
        onClick={() => void command(target, 'restart', 'إعادة التشغيل')}
      >
        <Power size={16} aria-hidden="true" />
        إعادة تشغيل
      </button>
      {dark !== true && (
        <button
          type="button"
          className="cr-btn compact"
          disabled={!!sending}
          onClick={() => void command(target, 'blackout', 'شاشة سوداء')}
        >
          <Moon size={16} aria-hidden="true" />
          شاشة سوداء
        </button>
      )}
      {dark !== false && (
        <button
          type="button"
          className="cr-btn compact"
          disabled={!!sending}
          onClick={() => void command(target, 'wake', 'إظهار العرض')}
        >
          <Sun size={16} aria-hidden="true" />
          إظهار العرض
        </button>
      )}
    </div>
  );
  const unlink = async (device: Device) => {
    if (
      await ask({
        title: `إلغاء ربط «${device.label || 'تلفاز'}»؟`,
        text: 'يتوقف عن عرض محتوى هذه الشاشة، ويظهر عليه رمز ربط جديد.',
        action: 'إلغاء الربط',
        danger: true,
      })
    )
      void run(() => api.unpairDevice(device.token), 'تم إلغاء الربط.');
  };
  const card = (device: Device) => {
    const tag = tokenTag(device.token);
    const status = live[tag] || device.status || null;
    const seen = Math.max(
      status?.at || 0,
      device.last_seen_at ? Date.parse(device.last_seen_at) : 0,
    );
    const online = seen > 0 && Date.now() - seen < 90_000;
    const errors = [...(status?.errors || [])].reverse();
    const doing =
      status &&
      (status.blackout
        ? 'شاشة سوداء'
        : modeName(status.mode) || waiting[status.mode] || status.mode);
    return (
      <li key={device.token} className={'cr-device' + (online ? ' on' : '')}>
        <header>
          <i aria-hidden="true" />
          <span>
            <b>{device.label || 'تلفاز'}</b>
            <small>
              {online
                ? 'متصل الآن' + (doing ? ' · ' + doing : '')
                : seen
                  ? 'غير متصل · آخر ظهور ' + ago(new Date(seen).toISOString())
                  : 'لم يتصل بعد'}
              {online && status && !status.online && ' · يعرض المحتوى المحفوظ'}
            </small>
          </span>
          <button
            type="button"
            className="cr-icon danger"
            aria-label="إلغاء الربط"
            title="إلغاء الربط"
            disabled={busy}
            onClick={() => void unlink(device)}
          >
            <Unlink size={18} aria-hidden="true" />
          </button>
        </header>
        {commands(tag, status ? !!status.blackout : undefined)}
        {status && (
          <details className="cr-more">
            <summary>
              تفاصيل فنية
              {!!errors.length && ` · ${num(errors.length)} من الأخطاء`}
              <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <p className="cr-note">
              الإصدار <bdi>{status.version}</bdi> · يعمل منذ{' '}
              {fmtDateTime(new Date(status.startedAt).toISOString())}
              {status.failures > 0 && ` · محاولات اتصال فاشلة: ${num(status.failures)}`}
            </p>
            {!!errors.length && (
              <ul className="cr-device-errors">
                {errors.map((error) => (
                  <li key={error.at}>
                    {fmtDateTime(new Date(error.at).toISOString())}
                    <span dir="auto">{error.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>
        )}
      </li>
    );
  };
  const url = location.origin + '/tv';
  return (
    <div className="cr-devices" data-testid="device-health">
      {linked ? (
        <>
          {linked > 1 && (
            <div className="cr-device all">
              <b>كل الأجهزة معًا</b>
              {commands('all')}
            </div>
          )}
          <ul>{data.devices.map(card)}</ul>
        </>
      ) : (
        <p className="cr-empty">
          لا يوجد تلفاز على «{data.screen.name}» بعد. افتح الرابط أدناه على التلفاز، ثم اضغط «ربط
          تلفاز» وأدخل الرمز الظاهر عليه.
        </p>
      )}
      <div className="cr-tv-link">
        <label>
          رابط صفحة التلفاز
          <input dir="ltr" readOnly value={url} onFocus={(event) => event.target.select()} />
        </label>
        <button
          type="button"
          className="cr-icon"
          aria-label="نسخ الرابط"
          title="نسخ الرابط"
          onClick={() =>
            void navigator.clipboard
              .writeText(url)
              .then(() => notify('تم نسخ رابط التلفاز'))
              .catch(() => notify('حدّد الرابط وانسخه يدويًا'))
          }
        >
          <Copy size={18} aria-hidden="true" />
        </button>
        <a
          className="cr-icon"
          href="/tv"
          target="_blank"
          rel="noreferrer"
          aria-label="فتح صفحة التلفاز"
          title="فتح صفحة التلفاز"
        >
          <ArrowUpLeft size={19} aria-hidden="true" />
        </a>
      </div>
      <p className="cr-note">
        لملء الشاشة اضغط F11 على التلفاز. ولعرض حالة الاتصال عليه اضغط الحرف S أو انقر مرتين.
      </p>
    </div>
  );
}
