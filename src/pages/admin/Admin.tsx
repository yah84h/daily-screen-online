import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Compass,
  Feather,
  KeyRound,
  Smartphone,
  LogOut,
  Monitor,
  School,
  Users,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { ThemeToggle } from '@/components/ThemeToggle';
import { WORDMARK } from '@/lib/brand';
import { SIMPLE_PATH, prefersSimple } from '@/lib/simpleMode';
import { AdminProvider, useAdmin, type Tab } from './store';
import { navigation, workspaceHeads } from './navigation';
import { HomeTab } from './HomeTab';
import { Modals, SettingsModal } from './Modals';
import { GuidedTour } from './GuidedTour';
import { PageHelp } from './PageHelp';
import { TargetBar } from './shell/TargetBar';
import { MoreHub } from './shell/MoreHub';
import { TourInvite } from './shell/TourInvite';
import { markTour, tourSeen, tourSteps, type TourStatus } from './onboarding';
import '@/web/tokens.css';
import '@/web/app.css';
import '@/web/onboarding.css';
import '@/web/control-space.css';

// Each workspace loads only when opened: the first screen (اليوم) stays light on phones.
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })));
const AssistantTab = named(() => import('./AssistantTab'), 'AssistantTab');
// Lazy reference only; never rendered while the AI Helper shows "coming soon", so nothing loads.
void AssistantTab;
const PublishingTab = named(() => import('./PublishingTab'), 'PublishingTab');
const DesignWorkspace = named(() => import('./DesignWorkspace'), 'DesignWorkspace');
const RemoteMediaPanel = named(() => import('./RemoteMediaPanel'), 'RemoteMediaPanel');
const PresentationsTab = named(() => import('./PresentationsTab'), 'PresentationsTab');

const SimpleMode = lazy(() => import('../simple/SimpleMode'));

const designTabs: Tab[] = ['طريقة العرض', 'القوالب', 'خلفية الحصص', 'المناسبات'];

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
        <Studio />
      )}
    </AdminProvider>
  );
}

/** Waits (briefly) for a lazily loaded section, then brings it into view and focuses it. */
function revealWhenReady(id: string) {
  let tries = 0;
  const look = () => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ block: 'start' });
      el.focus({ preventScroll: true });
    } else if (tries++ < 60) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/**
 * The signed-in control space ("Operate"): a navigation rail (bottom bar on phones), the selected
 * screen as a persistent target bar, a one-line workspace header, then the workspace itself.
 */
function Studio() {
  const { data, loadError, tab, setTab, setModal, toast, fileInput, reload } = useAdmin();
  const { permissions, signOut, staff } = useAuth();
  const [online, setOnline] = useState(navigator.onLine);
  const account = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [touring, setTouring] = useState(false);
  const [invite, setInvite] = useState(false);
  const tourReturn = useRef<HTMLElement | null>(null);
  const staffId = staff?.id;
  const mustChangePassword = staff?.mustChangePassword === true;
  // First use on this device: invite (inline, never a blocking pop-up) until the tour is taken
  // or declined. Not while a password change is pending, and not when storage is unavailable
  // (the invitation would come back on every visit).
  useEffect(() => {
    setInvite(!!staffId && !mustChangePassword && tourSeen(staffId) === false);
  }, [staffId, mustChangePassword]);
  const declineTour = () => {
    if (staffId) markTour(staffId, 'skipped');
    setInvite(false);
    heading.current?.focus({ preventScroll: true });
  };
  const openTour = () => {
    const active = document.activeElement;
    const fromAccount = !!account.current?.contains(active);
    if (account.current) account.current.open = false;
    // Return focus to the opener; inside the (now closed) account menu that is its summary.
    tourReturn.current = fromAccount
      ? (account.current?.querySelector('summary') ?? null)
      : active instanceof HTMLElement && active !== document.body
        ? active
        : heading.current;
    setModal('');
    // The tour starts on Today; it mounts once Today has rendered (see below).
    setTab('الرئيسية');
    window.scrollTo({ top: 0, behavior: 'instant' });
    setTouring(true);
  };
  const closeTour = (status: TourStatus) => {
    if (staffId) markTour(staffId, status);
    setTouring(false);
    setInvite(false);
    // The tour may have switched tabs: fall back to the page heading if the opener is gone.
    requestAnimationFrame(() => {
      const back = tourReturn.current?.isConnected ? tourReturn.current : heading.current;
      back?.focus({ preventScroll: true });
    });
  };
  // Non-admins never land on an admin-only workspace (e.g. a remembered Design deep link).
  const allowed = permissions.admin || (!designTabs.includes(tab) && tab !== 'الشاشات');
  const current: Tab = allowed ? tab : 'الرئيسية';
  const group = navigation.find((item) => (item.tabs as Tab[]).includes(current));
  const remembered = useRef<Record<string, Tab>>({});
  useEffect(() => {
    if (group) remembered.current[group.label] = current;
  }, [current, group]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && account.current?.open) {
        account.current.open = false;
        account.current.querySelector('summary')?.focus();
      }
    };
    const outside = (event: PointerEvent) => {
      if (account.current?.open && !account.current.contains(event.target as Node))
        account.current.open = false;
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    window.addEventListener('keydown', escape);
    window.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('pointerdown', outside);
    };
  }, []);
  const navigate = (next: Tab, anchor?: string) => {
    setTab(next);
    if (account.current) account.current.open = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
    if (anchor) revealWhenReady(anchor);
  };
  const [title, purpose] = workspaceHeads[current];
  const inMore = group?.label === 'المزيد' && current !== 'المزيد';
  const isDesign = designTabs.includes(current);
  return (
    <div className="ds-root ds-app cs-app" dir="rtl">
      <a className="ds-skip" href="#studio-content">
        انتقل إلى المحتوى
      </a>
      {fileInput}
      <aside className="ds-rail">
        <a className="ds-brand" href="/admin">
          <span className="ds-brand-mark" aria-hidden="true">
            <Monitor size={20} />
          </span>
          <span className="ds-brand-text">
            <span className="ds-wordmark">{WORDMARK}</span>
            <small>{data?.school.name || 'مساحة المدرسة'}</small>
          </span>
        </a>
        <nav className="ds-nav" aria-label="التنقل الرئيسي">
          {navigation
            .filter((item) => !('admin' in item && item.admin) || permissions.admin)
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  data-tour={item.tour}
                  aria-current={group?.label === item.label ? 'page' : undefined}
                  onClick={() =>
                    navigate(
                      item.label === 'المزيد'
                        ? 'المزيد'
                        : remembered.current[item.label] || item.tabs[0],
                    )
                  }
                >
                  <span className="ds-nav-icon" aria-hidden="true">
                    <Icon size={21} />
                  </span>
                  <span className="ds-nav-label">{item.label}</span>
                  {item.label === 'المزيد' && !!data?.schedule.length && (
                    <small aria-hidden="true">{data.schedule.length}</small>
                  )}
                </button>
              );
            })}
        </nav>
        <details className="ds-account" ref={account}>
          <summary aria-label="الحساب" data-tour="account">
            <span className="ds-avatar" aria-hidden="true">
              {staff?.username?.slice(0, 1) || 'م'}
            </span>
            <span className="ds-account-name">{staff?.username || 'حساب المدرسة'}</span>
          </summary>
          <div className="ds-account-menu">
            <b>{staff?.username || 'حساب المدرسة'}</b>
            {permissions.admin && (
              <button
                onClick={() => {
                  account.current?.removeAttribute('open');
                  setModal('school-identity');
                }}
              >
                <School size={16} aria-hidden="true" />
                تعديل هوية المدرسة
              </button>
            )}
            {permissions.admin && (
              <a href="/users">
                <Users size={16} aria-hidden="true" />
                الحسابات والصلاحيات
              </a>
            )}
            <Link to={SIMPLE_PATH}>
              <Feather size={16} aria-hidden="true" />
              الوضع البسيط
            </Link>
            <a href="/password">
              <KeyRound size={16} aria-hidden="true" />
              تغيير كلمة المرور
            </a>
            <a href="/install">
              <Smartphone size={16} aria-hidden="true" />
              الإضافة إلى الشاشة الرئيسية
            </a>
            <button type="button" onClick={openTour}>
              <Compass size={16} aria-hidden="true" />
              الجولة التعريفية
            </button>
            <button onClick={() => void signOut()}>
              <LogOut size={16} aria-hidden="true" />
              تسجيل الخروج
            </button>
          </div>
        </details>
      </aside>
      <main className="ds-main cs-main" id="studio-content">
        {!online && (
          <div className="ds-notice">
            <WifiOff size={18} aria-hidden="true" />
            <span>أنت غير متصل. ستحتاج إلى الاتصال لحفظ التغييرات وإرسالها للشاشة.</span>
          </div>
        )}
        {loadError && (
          <div className="ds-notice error" role="alert">
            <span>{loadError}</span>
            <button className="button white" onClick={() => void reload()}>
              إعادة المحاولة
            </button>
          </div>
        )}
        <TargetBar onStatus={() => navigate('التحكم')} />
        <header className="cs-head">
          {inMore && (
            <button type="button" className="ds-back" onClick={() => navigate('المزيد')}>
              <ChevronRight size={18} aria-hidden="true" />
              المزيد
            </button>
          )}
          <div className="cs-head-text">
            <h1 ref={heading} tabIndex={-1}>
              {title}
            </h1>
            <p>{purpose}</p>
          </div>
          <PageHelp tab={current} onTour={openTour} />
          <ThemeToggle />
        </header>
        {current === 'الرئيسية' && staff?.username && (
          <p className="cs-greeting">
            أهلًا، <bdi>{staff.username}</bdi>
          </p>
        )}
        {current === 'الرئيسية' && invite && (
          <TourInvite onTour={openTour} onDecline={declineTour} />
        )}
        {!data ? (
          <LoadingStudio />
        ) : (
          <Suspense fallback={<LoadingStudio />}>
            <div
              className="studio-page"
              data-workspace={isDesign ? 'design' : current}
              key={isDesign ? 'design' : current === 'السجل' ? 'الجدولة' : current}
            >
              {current === 'المزيد' && <MoreHub onOpen={navigate} onTour={openTour} />}
              {/* AssistantTab kept intact but not mounted until launch. */}
              {current === 'المساعد' && (
                <section className="card coming-soon" role="status">
                  <h2 dir="ltr">-COMING SOON !-</h2>
                </section>
              )}
              {current === 'الرئيسية' && <HomeTab />}
              {current === 'العروض' && <PresentationsTab />}
              {current === 'التحكم' && <RemoteMediaPanel />}
              {permissions.admin && isDesign && <DesignWorkspace />}
              {(current === 'الجدولة' || current === 'السجل') && <PublishingTab />}
              {permissions.admin && current === 'الشاشات' && (
                <section className="studio-settings cs-settings">
                  <SettingsModal />
                </section>
              )}
            </div>
          </Suspense>
        )}
      </main>
      {toast && (
        <div className="studio-toast" role="status">
          <Check size={18} aria-hidden="true" />
          {toast}
        </div>
      )}
      <Modals />
      {touring && data && current === 'الرئيسية' && (
        <GuidedTour steps={() => tourSteps(permissions)} onClose={closeTour} />
      )}
    </div>
  );
}
