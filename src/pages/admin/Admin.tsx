import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowUpLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  KeyRound,
  Smartphone,
  LogOut,
  Maximize2,
  Monitor,
  Newspaper,
  Plus,
  School,
  Users,
  WifiOff,
} from 'lucide-react';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { WORDMARK } from '@/lib/brand';
import { defaultTemplate } from '@/lib/types';
import { AdminProvider, fmtTime, useAdmin, type Tab } from './store';
import { moreItems, navigation, sectionLabels } from './navigation';
import { HomeTab } from './HomeTab';
import { Modals, SettingsModal } from './Modals';
import { AdminWelcome } from './AdminWelcome';
import { GuidedTour } from './GuidedTour';
import { PageHelp } from './PageHelp';
import { markTour, tourSeen, tourSteps, type TourStatus } from './onboarding';
import '@/web/tokens.css';
import '@/web/app.css';
import '@/web/onboarding.css';

// Each workspace loads only when opened: the first screen (اليوم) stays light on phones.
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })));
const AssistantTab = named(() => import('./AssistantTab'), 'AssistantTab');
// Lazy reference only; never rendered while the AI Helper shows "coming soon", so nothing loads.
void AssistantTab;
const ScheduleTab = named(() => import('./ScheduleTab'), 'ScheduleTab');
const TemplateTab = named(() => import('./TemplateTab'), 'TemplateTab');
const HistoryTab = named(() => import('./HistoryTab'), 'HistoryTab');
const LoopTab = named(() => import('./LoopTab'), 'LoopTab');
const DisplayModes = named(() => import('./DisplayModes'), 'DisplayModes');
const RemoteMediaPanel = named(() => import('./RemoteMediaPanel'), 'RemoteMediaPanel');
const CustomDaysEditor = named(() => import('./CustomDaysEditor'), 'CustomDaysEditor');
const PresentationsTab = named(() => import('./PresentationsTab'), 'PresentationsTab');

const descriptions: Record<Tab, [string, string]> = {
  المساعد: ['مساعد يعرف شاشتك.', 'اسأل، أرفق ملفًا، وراجع التعديلات قبل تطبيقها.'],
  الرئيسية: ['محتوى يستحق العرض.', 'جهّز رسالة اليوم، راجعها، ثم انشرها على الشاشة.'],
  العروض: ['العروض التقديمية.', 'PowerPoint ووضع التقديم للفعاليات، مع تحكم من الجوال.'],
  التحكم: ['شاشتك، تحت تحكمك.', 'التشغيل والصوت والتنزيلات على أجهزة العرض المرتبطة.'],
  'طريقة العرض': ['كل شاشة، بطريقتها.', 'اختر نوع العرض، ثم خصّص شكله وتوزيعه.'],
  القوالب: ['كل شاشة، بطريقتها.', 'وزّع العناصر واضبط الألوان واحفظ تصميمك.'],
  'خلفية الحصص': ['كل شاشة، بطريقتها.', 'الساعة، الحصص، الصور ولوحة التميز في مكان واحد.'],
  الجدولة: ['خطّط لليوم التالي.', 'رتّب المحتوى القادم وارجع إلى ما نشرته سابقًا.'],
  السجل: ['خطّط لليوم التالي.', 'تحديثات محفوظة يمكنك استعادتها كمسودة.'],
  الشاشات: ['مساحة المدرسة.', 'إدارة الشاشات والأجهزة وهوية المدرسة.'],
  المزيد: ['كل شيء آخر.', 'المواعيد، السجل، المساعد وإعدادات حسابك.'],
};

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
  const { session, loading, permissions, error, refresh } = useAuth();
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
      <Studio />
    </AdminProvider>
  );
}

/** Small published-screen thumbnail. It is the saved state, never the draft. */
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

function Studio() {
  const {
    data,
    loadError,
    tab,
    setTab,
    setModal,
    toast,
    fileInput,
    selectScreen,
    reload,
    busy,
    template,
    chooseImage,
  } = useAdmin();
  const { permissions, signOut, staff } = useAuth();
  const [online, setOnline] = useState(navigator.onLine);
  const account = useRef<HTMLDetailsElement>(null);
  const screenPicker = useRef<HTMLSelectElement>(null);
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
  const mode = template.displayMode || 'daily';
  /** First visible draft field on Today; in presentation modes, the «فتح العروض» step instead. */
  const writeToday = () => {
    const field = [
      ...document.querySelectorAll<HTMLElement>(
        '.studio-editor :is(input:not([type="file"]), textarea, select):not(:disabled), .ds-redirect-card .button',
      ),
    ].find((el) => el.getClientRects().length > 0);
    field?.scrollIntoView({ block: 'center' });
    field?.focus({ preventScroll: true });
  };
  /** Opens the real screen selector (same select, same unsaved-changes guard). */
  const switchScreen = () => {
    const select = screenPicker.current;
    if (!select || select.disabled) return;
    const box = select.closest<HTMLElement>('.ds-screen-picker');
    box?.scrollIntoView({ block: 'nearest' });
    select.focus({ preventScroll: true });
    if (box) {
      box.dataset.attention = '';
      window.setTimeout(() => delete box.dataset.attention, 1600);
    }
    try {
      select.showPicker?.();
    } catch {
      // Not supported for <select> here (e.g. older Safari): the focused, highlighted picker remains.
    }
  };
  /**
   * Opens the existing photo picker of the current draft: the Today image (uploads into the draft
   * only, like «اختر صورة أو فيديو»), or the media/slideshow editor's own picker. Never publishes.
   */
  const addPhoto = () => {
    if (busy) return;
    if (mode === 'daily' || mode === 'loop') {
      document.querySelector('.studio-media-fields')?.scrollIntoView({ block: 'center' });
      chooseImage('image');
      return;
    }
    const panel = document.querySelector<HTMLElement>('.media-only-panel');
    panel?.scrollIntoView({ block: 'start' });
    panel?.querySelector<HTMLInputElement>('input[type="file"]:not(:disabled)')?.click();
  };
  const group = navigation.find((item) => (item.tabs as Tab[]).includes(tab));
  const remembered = useRef<Record<string, Tab>>({});
  useEffect(() => {
    if (group) remembered.current[group.label] = tab;
  }, [tab, group]);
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
  const navigate = (next: Tab) => {
    setTab(next);
    if (account.current) account.current.open = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  };
  const onlineDevices =
    data?.devices.filter(
      (device) => device.last_seen_at && Date.now() - Date.parse(device.last_seen_at) < 90000,
    ).length || 0;
  const title = descriptions[tab];
  const inMore = group?.label === 'المزيد' && tab !== 'المزيد';
  const status = onlineDevices
    ? `${onlineDevices} جهاز متصل`
    : data?.devices.length
      ? 'الأجهزة غير متصلة'
      : 'لم تُربط أجهزة';
  return (
    <div className="ds-root ds-app" dir="rtl">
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
      <main className="ds-main" id="studio-content">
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
        {tab === 'الرئيسية' && (
          <AdminWelcome
            invite={invite}
            onNavigate={navigate}
            onWrite={writeToday}
            onSwitch={data && data.screens.length > 1 ? switchScreen : undefined}
            onPhoto={mode === 'show' || mode === 'presentation' ? undefined : addPhoto}
            ready={!!data && !busy}
            onTour={openTour}
            onDecline={declineTour}
          />
        )}
        {tab !== 'المزيد' && (
          <section className="ds-context" aria-label="الشاشة المحددة">
            <div className="ds-context-main">
              <label className="ds-screen-picker">
                <span className="sr-only">الشاشة المحددة</span>
                <Monitor size={18} aria-hidden="true" />
                <select
                  ref={screenPicker}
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
              <div className="ds-context-meta">
                <button
                  type="button"
                  className={'ds-status' + (onlineDevices ? ' connected' : '')}
                  aria-label="فتح مراقبة الشاشة"
                  title={status}
                  onClick={() => navigate('التحكم')}
                >
                  <i aria-hidden="true" />
                  {status}
                </button>
                <span className="ds-last-publish">
                  {data?.current
                    ? 'آخر نشر ' + fmtTime(data.current.created_at)
                    : 'لم يُنشر محتوى بعد'}
                </span>
              </div>
              {tab === 'التحكم' && (
                <div className="ds-context-actions">
                  <button
                    className="button white"
                    disabled={!data || busy}
                    onClick={() => setModal('pair')}
                  >
                    <Plus size={16} />
                    ربط جهاز
                  </button>
                  <a
                    className="icon-button"
                    href="/tv"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="فتح صفحة التلفزيون"
                  >
                    <ArrowUpLeft size={19} />
                  </a>
                </div>
              )}
            </div>
            <PublishedThumb />
          </section>
        )}
        <div className="ds-page-heading">
          {inMore && (
            <button className="ds-back" onClick={() => navigate('المزيد')}>
              <ChevronRight size={18} aria-hidden="true" />
              المزيد
            </button>
          )}
          <p className="ds-eyebrow">
            {inMore ? sectionLabels[tab] : group?.label || 'مساحة العمل'}
          </p>
          <h1 ref={heading} tabIndex={-1}>
            {title[0]}
          </h1>
          <p className="ds-lead">{title[1]}</p>
          <PageHelp tab={tab} onTour={openTour} />
        </div>
        {group && group.label !== 'المزيد' && group.tabs.length > 1 && (
          <nav className="ds-subnav" aria-label={group.label}>
            {group.tabs.map((item) => (
              <button
                key={item}
                aria-current={tab === item ? 'page' : undefined}
                onClick={() => navigate(item)}
              >
                {sectionLabels[item] || item}
              </button>
            ))}
          </nav>
        )}
        {!data ? (
          <LoadingStudio />
        ) : (
          <Suspense fallback={<LoadingStudio />}>
            <div className="studio-page" key={tab === 'السجل' ? 'الجدولة' : tab}>
              {tab === 'المزيد' && (
                <div className="ds-more">
                  <ul className="ds-list">
                    {moreItems
                      .filter((item) => !('admin' in item && item.admin) || permissions.admin)
                      .map((item) => {
                        const Icon = item.icon;
                        return (
                          <li key={item.tab}>
                            <button onClick={() => navigate(item.tab)}>
                              <span className="ds-list-icon" aria-hidden="true">
                                <Icon size={21} />
                              </span>
                              <span className="ds-list-text">
                                <b>{item.title}</b>
                                <small>{item.hint}</small>
                              </span>
                              {item.tab === 'الجدولة' && !!data.schedule.length && (
                                <em>{data.schedule.length}</em>
                              )}
                              <ChevronLeft size={18} aria-hidden="true" />
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                  <ul className="ds-list">
                    <li>
                      <Link to="/news">
                        <span className="ds-list-icon" aria-hidden="true">
                          <Newspaper size={21} />
                        </span>
                        <span className="ds-list-text">
                          <b>الأخبار والمعرفة</b>
                          <small>شريط الأخبار والأسئلة التقنية</small>
                        </span>
                        <ChevronLeft size={18} aria-hidden="true" />
                      </Link>
                    </li>
                  </ul>
                  <ul className="ds-list" aria-label="المساعدة">
                    <li>
                      <button type="button" onClick={openTour}>
                        <span className="ds-list-icon" aria-hidden="true">
                          <Compass size={21} />
                        </span>
                        <span className="ds-list-text">
                          <b>الجولة التعريفية</b>
                          <small>تعرّف على اليوم والنشر والعروض والشاشة من جديد</small>
                        </span>
                        <ChevronLeft size={18} aria-hidden="true" />
                      </button>
                    </li>
                  </ul>
                </div>
              )}
              {/* AssistantTab kept intact but not mounted until launch. */}
              {tab === 'المساعد' && (
                <section className="card coming-soon" role="status">
                  <h2 dir="ltr">-COMING SOON !-</h2>
                </section>
              )}
              {tab === 'الرئيسية' && <HomeTab />}
              {tab === 'العروض' && <PresentationsTab />}
              {tab === 'التحكم' && <RemoteMediaPanel />}
              {permissions.admin && tab === 'طريقة العرض' && <DisplayModes />}
              {permissions.admin && tab === 'القوالب' && <TemplateTab />}
              {permissions.admin && tab === 'خلفية الحصص' && <LoopTab />}
              {permissions.admin && tab === 'خلفية الحصص' && (
                <CustomDaysEditor key={data.screen.id} />
              )}
              {(tab === 'الجدولة' || tab === 'السجل') && (
                <>
                  <label className="ds-filter">
                    <span>عرض سجلات النشر</span>
                    <select
                      value={tab}
                      onChange={(event) =>
                        setTab(event.target.value === 'السجل' ? 'السجل' : 'الجدولة')
                      }
                    >
                      <option value="الجدولة">المواعيد القادمة</option>
                      <option value="السجل">سجل النشر</option>
                    </select>
                  </label>
                  {tab === 'الجدولة' ? <ScheduleTab /> : <HistoryTab />}
                </>
              )}
              {permissions.admin && tab === 'الشاشات' && (
                <section className="studio-settings">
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
      {touring && data && tab === 'الرئيسية' && (
        <GuidedTour steps={() => tourSteps(permissions)} onClose={closeTour} />
      )}
    </div>
  );
}
