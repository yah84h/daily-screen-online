import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Compass,
  Feather,
  Info,
  KeyRound,
  LogOut,
  School,
  Smartphone,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import * as api from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { examOf } from '@/lib/exam';
import { riyadhToday } from '@/lib/types';
import { WORDMARK } from '@/lib/brand';
import { SIMPLE_PATH } from '@/lib/simpleMode';
import { ThemeToggle } from '@/components/ThemeToggle';
import { GuidedTour } from '../GuidedTour';
import { PageHelp } from '../PageHelp';
import { designCanvases, navigation, workspaceHeads } from '../navigation';
import { markTour, tourSeen, tourSteps, type TourStatus } from '../onboarding';
import { useAdmin, type Tab } from '../store';
import { RoomContext, type Question, type Room } from './context';
import { Dialogs } from './Dialogs';
import { flyToAir } from './flight';
import { ModeChooser } from './Modes';
import { Sheet } from './Sheet';
import { Today } from './Today';
import { TopBar } from './TopBar';
import { num, shortDate } from './words';
import '@/web/control-room.css';
import '@/web/control-room-pages.css';
import '@/web/control-room-guide.css';

// Each page loads only when opened: the first one (اليوم) stays light on phones.
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, key: K) =>
  lazy(() => load().then((m) => ({ default: m[key] })));
const Publishing = named(() => import('./Publishing'), 'Publishing');
const Design = named(() => import('./Design'), 'Design');
const ScreenPage = named(() => import('./ScreenPage'), 'ScreenPage');
const Presentations = named(() => import('./Presentations'), 'Presentations');
const More = named(() => import('./More'), 'More');
const Settings = named(() => import('./Settings'), 'Settings');
const Welcome = lazy(() => import('../guide/Welcome').then((m) => ({ default: m.Welcome })));
const loadFinder = () => import('./Finder');
const Finder = lazy(() => loadFinder().then((m) => ({ default: m.Finder })));

const designTabs: Tab[] = designCanvases.map((canvas) => canvas.tab);

/** Page styles, by what the page is. Pages with a stage put the TV beside their tools. */
const layoutOf = (tab: Tab) =>
  designTabs.includes(tab)
    ? 'design'
    : tab === 'الرئيسية'
      ? 'today'
      : tab === 'التحكم'
        ? 'screen'
        : tab === 'العروض'
          ? 'present'
          : 'plain';

function Loading() {
  return (
    <div className="cr-loading" role="status" aria-label="جارٍ التحميل">
      <div className="cr-loading-tv" />
      <div className="cr-loading-panel">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

/** Waits (briefly) for a lazily loaded part, opens it if folded, then shows and focuses it. */
function revealWhenReady(id: string) {
  let tries = 0;
  const look = () => {
    const el = document.getElementById(id);
    if (el) {
      if (el instanceof HTMLDetailsElement) el.open = true;
      el.scrollIntoView({ block: 'start' });
      el.focus({ preventScroll: true });
      el.classList.add('cr-found');
      setTimeout(() => el.classList.remove('cr-found'), 1600);
    } else if (tries++ < 90) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/**
 * The control room: which screen you operate and what is on air always at the top, one rail of
 * five pages (a bottom bar on phones), and on each page the TV as the main thing with its tools
 * beside it.
 */
export function ControlRoom() {
  const store = useAdmin();
  const { data, loadError, tab, setTab, modal, setModal, toast, fileInput, reload } = store;
  const { permissions, signOut, staff } = useAuth();
  const root = useRef<HTMLDivElement>(null);
  const account = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [touring, setTouring] = useState(false);
  const [welcoming, setWelcoming] = useState(false);
  const [finding, setFinding] = useState(false);
  const [choosingMode, setChoosingMode] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [section, setSection] = useState<Room['section']>(null);
  const [question, setQuestion] = useState<(Question & { answer: (yes: boolean) => void }) | null>(
    null,
  );
  const [flying, setFlying] = useState(false);
  const [landed, setLanded] = useState(0);
  const staffId = staff?.id;
  const mustChangePassword = staff?.mustChangePassword === true;

  // First visit on this device: the welcome opens once, by itself. Not while a password change
  // is pending, and not when storage is unavailable (it would come back on every visit).
  const ready = !!data;
  useEffect(() => {
    if (ready && staffId && !mustChangePassword && tourSeen(staffId) === false) setWelcoming(true);
  }, [ready, staffId, mustChangePassword]);

  // Non-admins never land on an admin-only page (e.g. a remembered Design deep link).
  const allowed = permissions.admin || (!designTabs.includes(tab) && tab !== 'الشاشات');
  const current: Tab = allowed ? tab : 'الرئيسية';
  const pages = navigation.filter((item) => !('admin' in item && item.admin) || permissions.admin);
  const position = pages.findIndex((item) => (item.tabs as Tab[]).includes(current));
  const group = pages[position];
  const remembered = useRef<Record<string, Tab>>({});
  useEffect(() => {
    if (group) remembered.current[group.label] = current;
  }, [current, group]);

  const closeAccount = () => {
    if (account.current) account.current.open = false;
  };
  const go = useCallback<Room['go']>(
    (next, { anchor, section: panel } = {}) => {
      setTab(next);
      closeAccount();
      window.scrollTo({ top: 0, behavior: 'instant' });
      heading.current?.focus({ preventScroll: true });
      if (panel) setSection({ id: panel, at: Date.now() });
      if (anchor) revealWhenReady(anchor);
    },
    [setTab],
  );

  const ask = useCallback(
    (next: Question) =>
      new Promise<boolean>((resolve) =>
        setQuestion({
          ...next,
          answer: (yes) => {
            setQuestion(null);
            resolve(yes);
          },
        }),
      ),
    [],
  );

  // Handlers below read the latest store through a ref, so the room value stays stable.
  const latest = useRef(store);
  latest.current = store;
  const switchScreen = useCallback(
    async (id: string) => {
      const now = latest.current;
      if (now.busy) return now.notify('انتظر اكتمال الحفظ أو رفع الصورة.');
      const target = now.data?.screens.find((screen) => screen.id === id);
      if (
        (now.dirty || now.templateDirty) &&
        !(await ask({
          title: 'لديك تعديلات لم تُحفظ',
          text: `الانتقال إلى «${target?.name}» سيتجاهل تعديلاتك على «${now.data?.screen.name}». احفظها أولًا إن أردت الاحتفاظ بها.`,
          action: 'تجاهل وانتقل',
          danger: true,
        }))
      )
        return;
      latest.current.selectScreen(id, true);
    },
    [ask],
  );
  const publish = useCallback(async () => {
    const { template, content } = latest.current;
    const day = template.displayMode === 'exam' ? examOf(content)?.date : '';
    if (
      day &&
      day !== riyadhToday() &&
      !(await ask({
        title: `هذه لوحة ${shortDate(day)}`,
        text: 'نشرها الآن يضعها على التلفاز مكان لوحة اليوم. لتظهر وحدها في يومها استخدم «جدولة».',
        action: 'نشرها الآن',
        danger: true,
      }))
    )
      return;
    setFlying(true);
    try {
      if (!(await latest.current.publishScreen())) return;
      await flyToAir(root.current);
      setLanded(Date.now());
    } finally {
      setFlying(false);
    }
  }, [ask]);

  // The guide gives focus back to its opener; from the account menu (which closes) that is the
  // menu's button, and after an opener that is gone (or none, on a first visit) the page title.
  const opener = useRef<HTMLElement | null>(null);
  const rememberOpener = () => {
    const active = document.activeElement;
    opener.current = account.current?.contains(active)
      ? (account.current?.querySelector('summary') ?? null)
      : active instanceof HTMLElement && active !== document.body
        ? active
        : null;
    closeAccount();
  };
  const closeGuide = (status: TourStatus) => {
    if (staffId) markTour(staffId, status);
    setWelcoming(false);
    setTouring(false);
    requestAnimationFrame(() => {
      const back = opener.current?.isConnected ? opener.current : heading.current;
      opener.current = null;
      back?.focus({ preventScroll: true });
    });
  };
  const startTour = useCallback(() => {
    rememberOpener();
    setWelcoming(false);
    setModal('');
    setTab('الرئيسية');
    window.scrollTo({ top: 0, behavior: 'instant' });
    setTouring(true);
  }, [setModal, setTab]);
  const openWelcome = useCallback(() => {
    rememberOpener();
    setModal('');
    setWelcoming(true);
  }, [setModal]);

  const room = useMemo<Room>(
    () => ({
      go,
      section,
      schedule: (date = '') => {
        setScheduleDate(date);
        setModal('schedule');
      },
      scheduleDate,
      switchScreen: (id) => void switchScreen(id),
      openModes: () => setChoosingMode(true),
      openSearch: () => setFinding(true),
      startTour,
      openWelcome,
      ask,
      publish,
      flying,
      landed,
    }),
    [
      go,
      section,
      scheduleDate,
      switchScreen,
      startTour,
      openWelcome,
      ask,
      publish,
      flying,
      landed,
      setModal,
    ],
  );

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && account.current?.open) {
        closeAccount();
        account.current.querySelector('summary')?.focus();
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      // By physical key as well: on an Arabic layout K and S type other letters.
      const pressed = (key: string, code: string) =>
        event.key.toLowerCase() === key || event.code === code;
      const blocked = !!document.querySelector('.cr-app dialog[open], .cr-app .tour');
      if (pressed('k', 'KeyK')) {
        event.preventDefault();
        if (!blocked) setFinding(true);
      } else if (pressed('s', 'KeyS')) {
        // Never the browser's «save page»; on the pages with a draft it saves the draft.
        event.preventDefault();
        const now = latest.current;
        if (!blocked && !now.busy && now.data && now.tab === 'الرئيسية')
          void now.run(() => api.saveDraft(now.data!.screen.id, now.content), 'تم حفظ المسودة.');
      }
    };
    const outside = (event: PointerEvent) => {
      if (account.current?.open && !account.current.contains(event.target as Node)) closeAccount();
    };
    // Search opens by keyboard: have it ready, so the first letters typed are not lost.
    const warm = window.setTimeout(() => void loadFinder().catch(() => undefined), 1500);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    window.addEventListener('keydown', keys);
    window.addEventListener('pointerdown', outside);
    return () => {
      window.clearTimeout(warm);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      window.removeEventListener('keydown', keys);
      window.removeEventListener('pointerdown', outside);
    };
  }, []);

  const [title, purpose] = workspaceHeads[current];
  const layout = layoutOf(current);
  const inMore = group?.label === 'المزيد' && current !== 'المزيد';
  return (
    <RoomContext.Provider value={room}>
      <div className="ds-root cr-app" dir="rtl" ref={root}>
        <a className="cr-skip" href="#studio-content">
          انتقل إلى المحتوى
        </a>
        {fileInput}
        <aside className="cr-rail">
          <a className="cr-brand ds-brand" href="/admin">
            <span className="ds-wordmark">{WORDMARK}</span>
          </a>
          <nav
            className="cr-nav"
            aria-label="التنقل الرئيسي"
            data-tour="nav"
            style={{ '--cr-count': pages.length, '--cr-at': position } as CSSProperties}
          >
            <span className="cr-nav-mark" aria-hidden="true" />
            {pages.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  aria-current={group?.label === item.label ? 'page' : undefined}
                  onClick={() =>
                    go(
                      item.label === 'المزيد'
                        ? 'المزيد'
                        : remembered.current[item.label] || item.tabs[0],
                    )
                  }
                >
                  <span className="cr-nav-icon" aria-hidden="true">
                    <Icon size={22} />
                    {item.label === 'المزيد' && !!data?.schedule.length && (
                      <small>{num(data.schedule.length)}</small>
                    )}
                  </span>
                  <span className="cr-nav-label">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>
        <TopBar>
          <ThemeToggle />
          <details className="cr-account" ref={account}>
            <summary aria-label="الحساب" title={staff?.username || 'الحساب'}>
              <span aria-hidden="true">{staff?.username?.slice(0, 1) || 'م'}</span>
            </summary>
            <div className="cr-account-menu">
              <p>
                <b>{staff?.username || 'حساب المدرسة'}</b>
                <small>{permissions.admin ? 'مسؤول' : 'محرر المحتوى'}</small>
              </p>
              {permissions.admin && (
                <button
                  type="button"
                  onClick={() => {
                    closeAccount();
                    setModal('school-identity');
                  }}
                >
                  <School size={18} aria-hidden="true" />
                  تعديل هوية المدرسة
                </button>
              )}
              {permissions.admin && (
                <a href="/users">
                  <Users size={18} aria-hidden="true" />
                  الحسابات والصلاحيات
                </a>
              )}
              <Link to={SIMPLE_PATH}>
                <Feather size={18} aria-hidden="true" />
                الوضع البسيط
              </Link>
              <a href="/password">
                <KeyRound size={18} aria-hidden="true" />
                تغيير كلمة المرور
              </a>
              <a href="/install">
                <Smartphone size={18} aria-hidden="true" />
                الإضافة إلى الشاشة الرئيسية
              </a>
              <hr />
              <button type="button" onClick={openWelcome}>
                <Sparkles size={18} aria-hidden="true" />
                البداية والتدريب
              </button>
              <button type="button" onClick={startTour}>
                <Compass size={18} aria-hidden="true" />
                الجولة التعريفية
              </button>
              <hr />
              <button type="button" onClick={() => void signOut()}>
                <LogOut size={18} aria-hidden="true" />
                تسجيل الخروج
              </button>
            </div>
          </details>
        </TopBar>
        <main className="cr-main" id="studio-content" data-layout={layout}>
          <header className="cr-head">
            {inMore && (
              <button type="button" className="cr-back" onClick={() => go('المزيد')}>
                <ChevronRight size={18} aria-hidden="true" />
                المزيد
              </button>
            )}
            <div className="cr-head-row">
              <h1 ref={heading} tabIndex={-1}>
                {title}
              </h1>
              <PageHelp tab={current} onTour={startTour} />
            </div>
            <p>{purpose}</p>
            {!online && (
              <div className="cr-notice" role="status">
                <WifiOff size={18} aria-hidden="true" />
                <span>
                  أنت غير متصل بالإنترنت. لن يُحفظ شيء أو يصل إلى الشاشة حتى يعود الاتصال.
                </span>
              </div>
            )}
            {loadError && (
              <div className="cr-notice error" role="alert">
                <span>{loadError}</span>
                <button type="button" className="cr-btn compact" onClick={() => void reload()}>
                  إعادة المحاولة
                </button>
              </div>
            )}
          </header>
          {!data ? (
            !loadError && <Loading />
          ) : (
            <Suspense fallback={<Loading />}>
              <div className="studio-page" key={layout === 'plain' ? group?.label + title : layout}>
                {current === 'الرئيسية' && <Today />}
                {current === 'العروض' && <Presentations />}
                {current === 'التحكم' && <ScreenPage />}
                {permissions.admin && layout === 'design' && <Design />}
                {(current === 'الجدولة' || current === 'السجل') && <Publishing />}
                {permissions.admin && current === 'الشاشات' && <Settings />}
                {current === 'المزيد' && <More />}
                {/* The assistant is built but not released: AssistantTab stays unmounted. */}
                {current === 'المساعد' && (
                  <section className="cr-soon" role="status">
                    <h2 dir="ltr">-COMING SOON !-</h2>
                    <p>المساعد الذكي في الطريق.</p>
                  </section>
                )}
              </div>
            </Suspense>
          )}
        </main>
        <Dialogs />
        {choosingMode && data && (
          <Sheet
            size="wide"
            title="ماذا تعرض الشاشة؟"
            text={`يُطبَّق اختيارك مباشرة على «${data.screen.name}» فقط.`}
            onClose={() => setChoosingMode(false)}
          >
            <ModeChooser onApplied={() => setChoosingMode(false)} />
          </Sheet>
        )}
        {question && (
          <Sheet
            role="alertdialog"
            size="small"
            title={question.title}
            text={question.text}
            onClose={() => question.answer(false)}
          >
            <div className="cr-sheet-actions">
              <button
                type="button"
                className={'cr-btn ' + (question.danger ? 'danger' : 'primary')}
                onClick={() => question.answer(true)}
              >
                {question.action}
              </button>
              <button
                type="button"
                className="cr-btn"
                data-autofocus
                onClick={() => question.answer(false)}
              >
                إلغاء
              </button>
            </div>
          </Sheet>
        )}
        <Suspense fallback={null}>
          {finding && <Finder onClose={() => setFinding(false)} />}
          {welcoming && data && !modal && (
            <Welcome name={staff?.username || 'بك'} onClose={closeGuide} onTour={startTour} />
          )}
        </Suspense>
        {touring && data && current === 'الرئيسية' && (
          <GuidedTour steps={() => tourSteps(permissions)} onClose={closeGuide} />
        )}
        <Toast text={toast} />
      </div>
    </RoomContext.Provider>
  );
}

/** Shown in the top layer where supported, so it is never hidden behind an open dialog. */
function Toast({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!text || !el?.showPopover) return;
    el.popover = 'manual';
    el.showPopover();
    return () => {
      if (el.isConnected && el.matches(':popover-open')) el.hidePopover();
    };
  }, [text]);
  return (
    <div className="cr-toast-region" role="status">
      {text && (
        <div className="cr-toast" ref={box}>
          {/^(تم|تمت|حُذفت|أُرسل|الصورة جاهزة|صورة الطالب جاهزة)/.test(text) ? (
            <Check size={18} aria-hidden="true" />
          ) : (
            <Info size={18} aria-hidden="true" />
          )}
          {text}
        </div>
      )}
    </div>
  );
}
