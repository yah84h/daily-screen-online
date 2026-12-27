import { useEffect, useRef } from 'react';

const names: Record<string, string> = {
  daily: 'المحتوى اليومي',
  media: 'صورة / فيديو فقط',
  slideshow: 'عرض شرائح الصور',
  show: 'وضع التقديم',
  // Legacy: only for a screen that is already in this mode.
  presentation: 'ملف PowerPoint (وضع سابق)',
  loop: 'خلفية الحصص',
  exam: 'وضع الاختبارات',
};
/** PowerPoint and the show/presenter flow both drive a live presentation. */
export const isPresentationMode = (mode: string) => mode === 'show' || mode === 'presentation';
export const modeName = (id: string) => names[id] || '';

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
