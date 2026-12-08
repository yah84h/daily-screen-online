import '@/web/tokens.css';
import '@/web/public.css';
import { Monitor, Wrench } from 'lucide-react';

/**
 * Deployment-only maintenance notice. Opt-in: shown only when the build sets
 * VITE_MAINTENANCE=1 (see main.tsx). TV and display routes never render it, so a TV that is
 * already playing keeps its cached screen and resumes polling normally after the update.
 */
export default function Maintenance() {
  const note = (import.meta.env.VITE_MAINTENANCE_MESSAGE as string | undefined)?.trim();
  return (
    <div className="ds-root pub-auth pub-maintenance" dir="rtl" lang="ar">
      <main>
        <section className="pub-form" aria-labelledby="maintenance-title" role="status">
          <span className="pub-brand-mark" aria-hidden="true">
            <Wrench size={20} />
          </span>
          <div>
            <h1 id="maintenance-title">نجري تحديثًا قصيرًا</h1>
            <p className="pub-form-lead">
              {note || 'لوحة التحكم غير متاحة مؤقتًا. حاول مرة أخرى بعد قليل.'}
            </p>
          </div>
          <p className="pub-note">
            <Monitor size={16} aria-hidden="true" /> شاشات العرض تستمر في عرض آخر محتوى منشور ولا
            تحتاج إلى أي إجراء.
          </p>
          <button type="button" className="ds-btn block" onClick={() => location.reload()}>
            إعادة المحاولة
          </button>
        </section>
      </main>
    </div>
  );
}
