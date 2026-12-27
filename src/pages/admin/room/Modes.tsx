import { useCallback, useState } from 'react';
import { Check } from 'lucide-react';
import { isPresentationMode, modeName } from '../DisplayModes';
import { useAdmin } from '../store';
import { Sheet } from './Sheet';

const modes = [
  ['daily', 'المحتوى اليومي', 'رسالة وصورة بهوية المدرسة'],
  ['media', 'صورة / فيديو فقط', 'ملء الشاشة دون أي عناصر'],
  ['slideshow', 'عرض شرائح الصور', 'صور متتابعة بملء الشاشة'],
  ['show', 'وضع التقديم', 'للفعاليات: PowerPoint وفيديو وصور'],
  // Legacy: listed only while a screen is already in this mode, never offered as a new choice.
  ['presentation', 'ملف PowerPoint (وضع سابق)', 'الوضع الحالي لهذه الشاشة'],
  ['loop', 'خلفية الحصص', 'خلفية متحركة وساعة وحصة'],
  ['exam', 'وضع الاختبارات', 'اللجان والوقت المتبقي والغياب'],
] as const;
type ModeId = (typeof modes)[number][0];

/** A drawing of what each mode looks like on the TV: shapes only, no text. */
function ModePicture({ id }: { id: ModeId }) {
  return (
    <span className={'cr-mode-tv ' + id} aria-hidden="true">
      {id === 'daily' && (
        <>
          <i className="line big" />
          <i className="line" />
          <i className="line short" />
          <i className="picture" />
        </>
      )}
      {id === 'media' && <i className="play" />}
      {id === 'slideshow' && (
        <>
          <i className="slide" />
          <i className="slide" />
          <i className="slide" />
        </>
      )}
      {(id === 'show' || id === 'presentation') && (
        <>
          <i className="line big" />
          <i className="line" />
          <i className="dots" />
        </>
      )}
      {id === 'loop' && (
        <>
          <i className="wave" />
          <i className="clock" />
        </>
      )}
      {id === 'exam' && (
        <>
          <i className="band" />
          <i className="row" />
          <i className="row" />
          <i className="row" />
        </>
      )}
    </span>
  );
}

/**
 * The one display-mode chooser (Today's «نوع العرض» sheet and the Design page). Choosing applies
 * the mode to the selected screen at once and saves nothing else; arrows only move focus. Leaving
 * a running presentation always asks first, and applies only to the screen that was asked about.
 */
export function ModeChooser({ onApplied }: { onApplied?: () => void }) {
  const { template, applyDisplayMode, busy, data } = useAdmin();
  const [pending, setPending] = useState<ModeId | null>(null);
  const applied = (data?.screen.template.displayMode || 'daily') as ModeId;
  const shown = pending ?? ((template.displayMode || 'daily') as ModeId);
  const [confirming, setConfirming] = useState<{ id: ModeId; screenId: string } | null>(null);
  const visible = modes.filter(([id]) => id !== 'presentation' || applied === 'presentation');
  const apply = async (id: ModeId) => {
    setPending(id);
    try {
      if (await applyDisplayMode(id)) onApplied?.();
    } finally {
      setPending(null);
    }
  };
  const choose = (id: ModeId) => {
    if (busy || !data || pending || id === applied) return;
    if (isPresentationMode(applied)) setConfirming({ id, screenId: data.screen.id });
    else void apply(id);
  };
  const cancel = useCallback(() => setConfirming(null), []);
  const proceed = () => {
    const target = confirming;
    setConfirming(null);
    if (!target || !data || data.screen.id !== target.screenId) return;
    void apply(target.id);
  };
  return (
    <div className="cr-modes" aria-busy={!!pending}>
      <div className="cr-mode-list" role="radiogroup" aria-label="نوع العرض">
        {visible.map(([id, name, description], index) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={shown === id}
            tabIndex={shown === id ? 0 : -1}
            disabled={busy || !data}
            className="cr-mode"
            onClick={() => choose(id)}
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
              event.preventDefault();
              const step = ['ArrowLeft', 'ArrowDown'].includes(event.key) ? 1 : -1;
              event.currentTarget
                .parentElement!.querySelectorAll<HTMLButtonElement>('[role="radio"]')
                [(index + step + visible.length) % visible.length].focus();
            }}
          >
            <ModePicture id={id} />
            <span className="cr-mode-text">
              <b>{name}</b>
              <small>{description}</small>
            </span>
            <span className="cr-mode-check" aria-hidden="true">
              <Check size={14} />
            </span>
          </button>
        ))}
      </div>
      <p className="cr-note" role="status" aria-live="polite">
        {pending
          ? 'جارٍ تطبيق «' + modeName(pending) + '» على الشاشة…'
          : 'المطبَّق على الشاشة الآن: «' + modeName(applied) + '».'}
      </p>
      {confirming && (
        <Sheet
          role="alertdialog"
          size="small"
          title="إيقاف العرض التقديمي؟"
          text={
            (applied === 'presentation'
              ? 'هذه الشاشة في وضع «ملف PowerPoint» السابق، ولن يظهر كخيار بعد التبديل. يمكنك إضافة PowerPoint داخل «وضع التقديم».'
              : 'سيتوقف العرض التقديمي الحالي على هذه الشاشة.') +
            ` سيتم التبديل إلى «${modeName(confirming.id)}».`
          }
          onClose={cancel}
        >
          <div className="cr-sheet-actions">
            <button type="button" className="cr-btn danger" onClick={proceed}>
              إيقاف العرض والتبديل
            </button>
            <button type="button" className="cr-btn" data-autofocus onClick={cancel}>
              إلغاء
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
