import { useCallback, useEffect, useRef, useState } from 'react';
import { RotationEditor } from './RotationEditor';
import { useAuth } from '@/lib/auth';
import { withDisplayMode } from '@/lib/slideshow';
import {
  Clock,
  Images,
  Image as ImageIcon,
  PanelsTopLeft,
  Presentation,
  Monitor,
} from 'lucide-react';
import { SlideshowEditor } from './SlideshowEditor';
import { MediaEditor } from './MediaEditor';
import { useAdmin } from './store';
const modes = [
  ['daily', 'المحتوى اليومي', 'رسالة وصورة بهوية المدرسة', PanelsTopLeft],
  ['media', 'صورة / فيديو فقط', 'ملء الشاشة دون أي عناصر', ImageIcon],
  ['slideshow', 'عرض شرائح الصور', 'صور متتابعة بملء الشاشة', Images],
  [
    'show',
    'وضع التقديم',
    'الأفضل للفعاليات: PowerPoint وفيديو وصور، يُجهَّز كله قبل البدء',
    Presentation,
  ],
  // Legacy: listed only while a screen is already in this mode, never offered as a new choice.
  [
    'presentation',
    'ملف PowerPoint (وضع سابق)',
    'الوضع الحالي لهذه الشاشة · لإضافة PowerPoint استخدم وضع التقديم',
    PanelsTopLeft,
  ],
  ['loop', 'خلفية الحصص', 'خلفية متحركة، ساعة وحصة', Clock],
] as const;
type ModeId = (typeof modes)[number][0];
/** PowerPoint and the show/presenter flow both drive a live presentation. */
export const isPresentationMode = (mode: string) => mode === 'show' || mode === 'presentation';
export const modeName = (id: string) => modes.find(([key]) => key === id)?.[1] || '';

/**
 * The one display-mode chooser (طريقة العرض page and Today's «نوع العرض» widget). Choosing a
 * card saves only the mode on the selected screen; arrows move focus only. Leaving a live
 * presentation always asks first, and applies only to the screen that was under confirmation.
 */
function useModeChooser() {
  const { template, applyDisplayMode, busy, data } = useAdmin();
  const [pending, setPending] = useState<ModeId | null>(null);
  const applied = (data?.screen.template.displayMode || 'daily') as ModeId;
  const shown = pending ?? ((template.displayMode || 'daily') as ModeId);
  const [confirming, setConfirming] = useState<{ id: ModeId; screenId: string } | null>(null);
  const visible = modes.filter(([id]) => id !== 'presentation' || applied === 'presentation');
  const apply = async (id: ModeId) => {
    setPending(id);
    try {
      await applyDisplayMode(id);
    } finally {
      setPending(null);
    }
  };
  const choose = (id: ModeId) => {
    if (busy || !data || pending || id === applied) return;
    if (isPresentationMode(applied)) {
      setConfirming({ id, screenId: data.screen.id });
      return;
    }
    void apply(id);
  };
  const cancelConfirm = useCallback(() => setConfirming(null), []);
  const proceed = () => {
    const target = confirming;
    setConfirming(null);
    // Only apply to the exact screen that was under confirmation.
    if (!target || !data || data.screen.id !== target.screenId) return;
    void apply(target.id);
  };
  const cards = (
    <div className="mode-cards" role="radiogroup" aria-label="نوع العرض">
      {visible.map(([id, name, description, Icon]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={shown === id}
          tabIndex={shown === id ? 0 : -1}
          disabled={busy || !data}
          className={'mode-card ' + (shown === id ? 'selected' : '')}
          onClick={() => choose(id)}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            const next =
              (visible.findIndex(([key]) => key === id) +
                (['ArrowLeft', 'ArrowDown'].includes(event.key) ? 1 : -1) +
                visible.length) %
              visible.length;
            // Arrows move focus only; Enter/Space applies, so browsing never switches the TV.
            event.currentTarget
              .parentElement!.querySelectorAll<HTMLButtonElement>('[role="radio"]')
              [next].focus();
          }}
        >
          <span className="mode-icon">
            <Icon size={25} />
          </span>
          <span>
            <b>{name}</b>
            <small>{description}</small>
          </span>
          <i aria-hidden="true" />
        </button>
      ))}
    </div>
  );
  const confirm = confirming && (
    <LeavePresentationConfirm
      target={modeName(confirming.id)}
      legacy={applied === 'presentation'}
      onCancel={cancelConfirm}
      onProceed={proceed}
    />
  );
  return { applied, pending, cards, confirm };
}

/** Today's «نوع العرض» widget: the same chooser, compact, with an inline status line. */
export function ModeChooserWidget() {
  const { applied, pending, cards, confirm } = useModeChooser();
  return (
    <div className="ds-widget-modes" aria-busy={!!pending}>
      <p className="ds-widget-hint">يُطبَّق النوع الذي تختاره مباشرة على الشاشة المحددة.</p>
      {cards}
      <p className="ds-widget-status" role="status" aria-live="polite">
        {pending
          ? 'جارٍ تطبيق «' + modeName(pending) + '» على الشاشة…'
          : 'المطبَّق على الشاشة الآن: «' + modeName(applied) + '».'}
      </p>
      {confirm}
    </div>
  );
}

/**
 * Design's mode band: what this screen shows (applied immediately, with the same confirmation
 * before leaving a live presentation), and how it behaves while running (rotation and the logo
 * transition, which are design edits saved with «حفظ إعدادات التشغيل» or any design save).
 */
export function DisplayModes() {
  const { template, setTemplate, busy, data, saveDesign } = useAdmin();
  const { applied, pending, cards, confirm } = useModeChooser();
  return (
    <section
      className="display-control-room cs-mode-band"
      aria-labelledby="cs-mode-band-title"
      aria-busy={!!pending}
    >
      <div className="cs-mode-band-head">
        <h2 id="cs-mode-band-title">نوع العرض على الشاشة</h2>
        <p className="cs-mode-band-status" role="status" aria-live="polite">
          {pending
            ? 'جارٍ تطبيق «' + modeName(pending) + '» على الشاشة…'
            : 'المطبَّق الآن: «' +
              modeName(applied) +
              '». يُطبَّق اختيارك مباشرة على هذه الشاشة فقط.'}
        </p>
      </div>
      {cards}
      <details className="cs-mode-runtime">
        <summary>
          <Monitor size={17} aria-hidden="true" />
          أثناء التشغيل
          <small>التناوب التلقائي وانتقال الشعار</small>
        </summary>
        <div className="cs-mode-runtime-body">
          <RotationEditor />
          <label className="mode-transition-toggle">
            <input
              type="checkbox"
              aria-label="انتقال بشعار المدرسة"
              checked={template.modeTransitions !== false}
              disabled={busy || !data}
              onChange={(e) => setTemplate((t) => ({ ...t, modeTransitions: e.target.checked }))}
            />
            <span>
              <b>انتقال بشعار المدرسة</b>
              <small>
                عند التبديل بين المحتوى اليومي والصورة/الفيديو وخلفية الحصص: مقدمة، ثم حركة انتظار
                أثناء التجهيز، ثم خاتمة تكشف الوضع الجديد.
              </small>
            </span>
          </label>
          <div className="cs-mode-runtime-save">
            <button
              type="button"
              className="button white"
              disabled={busy || !data}
              onClick={() => void saveDesign()}
            >
              حفظ إعدادات التشغيل
            </button>
            <small>يحفظ تصميم هذه الشاشة كما هو الآن، دون نشر محتوى اليوم.</small>
          </div>
        </div>
      </details>
      {confirm}
    </section>
  );
}

/** Styled, accessible replacement for window.confirm when leaving a live presentation. */
export function LeavePresentationConfirm({
  target,
  legacy,
  onCancel,
  onProceed,
}: {
  target: string;
  legacy: boolean;
  onCancel: () => void;
  onProceed: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancel.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('button') || []);
      const first = items[0],
        last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', keydown);
      previous?.focus({ preventScroll: true });
    };
  }, [onCancel]);
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        ref={panel}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-presentation-title"
        aria-describedby="leave-presentation-text"
        className="modal"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="leave-presentation-title">إيقاف العرض التقديمي؟</h2>
        <p id="leave-presentation-text">
          {legacy
            ? 'هذه الشاشة في وضع «ملف PowerPoint» السابق، ولن يظهر كخيار بعد التبديل. يمكنك إضافة PowerPoint داخل «وضع التقديم».'
            : 'سيتوقف العرض التقديمي الحالي على هذه الشاشة.'}{' '}
          سيتم التبديل إلى «{target}».
        </p>
        <div className="button-row">
          <button ref={cancel} type="button" className="button white" onClick={onCancel}>
            إلغاء
          </button>
          <button type="button" className="button primary" onClick={onProceed}>
            إيقاف العرض والتبديل
          </button>
        </div>
      </div>
    </div>
  );
}

/** One entry point for single media and fullscreen photo playlists. Existing playlists are retained. */
export function MediaOnlyEditor() {
  const { template, setTemplate, busy } = useAdmin();
  const { permissions } = useAuth();
  const multiple = template.displayMode === 'slideshow';
  return (
    <section className="media-only-panel">
      <h2>وسائط بملء الشاشة</h2>
      {permissions.admin && (
        <div
          className="segmented media-source-tabs"
          role="tablist"
          aria-label="نوع وسائط ملء الشاشة"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!multiple}
            disabled={busy}
            onClick={() => setTemplate((t) => withDisplayMode(t, 'media'))}
          >
            صورة واحدة / فيديو
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={multiple}
            disabled={busy}
            onClick={() => setTemplate((t) => withDisplayMode(t, 'slideshow'))}
          >
            صور متعددة · عرض شرائح
          </button>
        </div>
      )}
      {multiple ? <SlideshowEditor fullscreen /> : <MediaEditor />}
    </section>
  );
}
