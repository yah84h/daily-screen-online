import { ArrowUpLeft, Copy, Plus, Trash2 } from 'lucide-react';
import { DeviceHealthPanel } from '@/components/DeviceHealthPanel';
import * as api from '@/lib/api';
import { useAdmin } from '../store';

const lastSeen = (at: string | null) =>
  at && Date.now() - new Date(at).getTime() < 90_000
    ? 'متصل الآن'
    : at
      ? 'آخر ظهور: ' +
        new Date(at).toLocaleString('ar-SA-u-ca-gregory', { timeZone: 'Asia/Riyadh' })
      : 'لم يتصل بعد';

/**
 * The selected screen's TVs: pair, copy/open the TV link, see each device's last contact,
 * unlink (with confirmation), and the remote health controls. Shared by «الشاشة» and the
 * post-pairing «إعداد الشاشة» dialog; every action applies to the selected screen only.
 */
export function DeviceManager({ pairButton = true }: { pairButton?: boolean }) {
  const { data, run, busy, setModal, notify } = useAdmin();
  const tvURL = location.origin + '/tv';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tvURL);
      notify('تم نسخ رابط التلفزيون');
    } catch {
      notify('حدّد الرابط وانسخه يدويًا');
    }
  };
  if (!data) return null;
  return (
    <div className="cs-devices-body">
      <div className="admin-link-card cs-tv-link">
        <b>رابط صفحة التلفزيون</b>
        <input
          aria-label="رابط التلفزيون"
          dir="ltr"
          readOnly
          value={tvURL}
          onFocus={(e) => e.target.select()}
        />
        <div className="cs-tv-link-actions">
          <button type="button" className="button white" onClick={copy}>
            <Copy size={16} />
            نسخ الرابط
          </button>
          <a
            className="button white"
            href="/tv"
            target="_blank"
            rel="noreferrer"
            aria-label="فتح صفحة التلفزيون"
          >
            <ArrowUpLeft size={16} aria-hidden="true" />
            فتح
          </a>
          {pairButton && (
            <button
              type="button"
              className="button primary"
              disabled={busy}
              onClick={() => setModal('pair')}
            >
              <Plus size={16} />
              ربط جهاز
            </button>
          )}
        </div>
        <small>
          افتح الرابط على التلفزيون واضغط F11، ثم أدخل الرمز الظاهر عليه في «ربط جهاز». اضغط S على
          لوحة مفاتيح التلفزيون (أو انقر نقرًا مزدوجًا) لعرض حالة الاتصال.
        </small>
      </div>
      <div className="device-list">
        <b>الأجهزة المربوطة بـ«{data.screen.name}»</b>
        {!data.devices.length && (
          <p className="field-hint">لا توجد أجهزة مربوطة بهذه الشاشة بعد.</p>
        )}
        {data.devices.map((d) => (
          <div className="list-row" key={d.token}>
            <span>
              <b>{d.label || 'تلفزيون'}</b>
              <small>{lastSeen(d.last_seen_at)}</small>
            </span>
            <button
              className="icon-button"
              aria-label="إلغاء الربط"
              onClick={() =>
                confirm('إلغاء ربط هذا الجهاز؟') &&
                run(() => api.unpairDevice(d.token), 'تم إلغاء الربط.')
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      <DeviceHealthPanel screenId={data.screen.id} devices={data.devices} />
    </div>
  );
}
