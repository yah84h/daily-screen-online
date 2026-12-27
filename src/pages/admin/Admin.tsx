import { Suspense, lazy } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { SIMPLE_PATH, prefersSimple } from '@/lib/simpleMode';
import { ControlRoom } from './room/ControlRoom';
import { AdminProvider } from './store';
import '@/web/tokens.css';
// The simple mode and the loading screen are styled by these two; the control room is not.
import '@/web/app.css';
import '@/web/control-space.css';

// Built but not released: a lazy reference keeps it in the project without loading it anywhere.
void lazy(() => import('./AssistantTab').then((m) => ({ default: m.AssistantTab })));

const SimpleMode = lazy(() => import('../simple/SimpleMode'));

function LoadingStudio() {
  return (
    <div className="studio-loading" aria-label="جارٍ تحميل لوحة الإدارة" role="status">
      <div />
      <div />
      <div />
      <span>جارٍ تجهيز مساحة شاشتك…</span>
    </div>
  );
}

export default function Admin() {
  const { session, loading, permissions, staff, error, refresh } = useAuth();
  const simple = useLocation().pathname === SIMPLE_PATH;
  if (loading)
    return (
      <div className="ds-root ds-app" dir="rtl">
        <LoadingStudio />
      </div>
    );
  if (!session) return <Navigate to="/login" replace />;
  if (!permissions.admin && !permissions.daily)
    return <Navigate to={permissions.news ? '/news' : '/login'} replace />;
  if (error)
    return (
      <div className="ds-root ds-app" dir="rtl">
        <div className="studio-error">
          <h1>تعذّر تحميل حسابك</h1>
          <p role="alert">{error}</p>
          <button className="button primary" onClick={() => void refresh()}>
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  return (
    <AdminProvider>
      {simple ? (
        <Suspense fallback={<div className="loading-page" />}>
          <SimpleMode />
        </Suspense>
      ) : prefersSimple(staff?.id) ? (
        // This user chose the simple mode on this device; its «الوضع الكامل» button clears it.
        <Navigate to={SIMPLE_PATH} replace />
      ) : (
        <ControlRoom />
      )}
    </AdminProvider>
  );
}
