import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { TourStatus, TourStep } from './onboarding';

type Rect = { top: number; left: number; width: number; height: number };
type Place = { top?: number; bottom?: number; left: number; width: number };

const GAP = 12;
const MARGIN = 12;
const PAD = 6;
const digits = (n: number) => n.toLocaleString('ar');

const findTarget = (name: string) => {
  const el = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
};

/** Card next to the target: beside it when there is room, else below or above it. */
function placeCard(rect: Rect | null, cardHeight: number): Place {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const width = Math.min(360, vw - MARGIN * 2);
  if (!rect) return { top: Math.max(MARGIN, (vh - cardHeight) / 2), left: (vw - width) / 2, width };
  const clampLeft = (x: number) => Math.min(Math.max(MARGIN, x), vw - width - MARGIN);
  const clampTop = (y: number) => Math.min(Math.max(MARGIN, y), vh - cardHeight - MARGIN);
  if (vw >= 1024 && rect.height > 120) {
    const top = clampTop(rect.top + Math.min(rect.height / 2, 320) - cardHeight / 2);
    const leftOf = rect.left - PAD - GAP - width;
    if (leftOf >= MARGIN) return { top, left: leftOf, width };
    const rightOf = rect.left + rect.width + PAD + GAP;
    if (rightOf + width <= vw - MARGIN) return { top, left: rightOf, width };
  }
  const left = clampLeft(rect.left + rect.width / 2 - width / 2);
  const belowTop = rect.top + rect.height + PAD + GAP;
  return belowTop + cardHeight + MARGIN <= vh
    ? { top: belowTop, left, width }
    : { bottom: Math.min(vh - rect.top + PAD + GAP, vh - cardHeight - MARGIN), left, width };
}

/**
 * Guided tour, opened only on request. It highlights existing controls and never presses them:
 * the rest of the app is inert and a transparent layer swallows pointer input while it is open.
 */
export function GuidedTour({
  steps,
  onClose,
}: {
  steps: () => TourStep[];
  onClose: (status: TourStatus) => void;
}) {
  const [list, setList] = useState<TourStep[] | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const step = list?.[index];

  // Everything else in the app is inert while the tour is open (no clicks, no focus). A layout
  // effect so the cleanup runs during the closing commit, before focus is handed back.
  useLayoutEffect(() => {
    const root = layer.current?.parentElement;
    if (!root) return;
    const others = [...root.children].filter(
      (el): el is HTMLElement => el !== layer.current && el instanceof HTMLElement && !el.inert,
    );
    others.forEach((el) => (el.inert = true));
    return () => others.forEach((el) => (el.inert = false));
  }, []);

  // Mounted on Today (by the shell). After a frame, keep only the steps whose control is
  // actually visible for this account and screen mode (e.g. no publish bar in presentation mode).
  const available = useRef(steps);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const found = available.current().filter((s) => findTarget(s.target));
      if (found.length) setList(found);
      else close.current('done');
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const measure = useCallback(() => {
    const el = step ? findTarget(step.target) : null;
    const r = el?.getBoundingClientRect();
    const cardHeight = card.current?.offsetHeight || 220;
    const next = r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null;
    // A target taller than the screen: light its top part and keep room for the card.
    if (next && document.documentElement.clientWidth < 1024 && next.top < window.innerHeight / 3)
      next.height = Math.min(
        next.height,
        window.innerHeight - next.top - cardHeight - PAD - GAP - MARGIN,
      );
    setRect(next);
    setPlace(placeCard(next, cardHeight));
  }, [step]);

  // New step: bring the target into view, measure, then move focus to the step title.
  useLayoutEffect(() => {
    if (!step) return;
    const el = findTarget(step.target);
    if (el) {
      const r = el.getBoundingClientRect();
      const tall = r.height > window.innerHeight * 0.4;
      if (r.top < 0 || r.bottom > window.innerHeight * (tall ? 0.6 : 1))
        // `start` respects the page's scroll-margin, so the sticky top bar never covers it.
        el.scrollIntoView({ block: tall ? 'start' : 'center', inline: 'nearest' });
    }
    measure();
    title.current?.focus({ preventScroll: true });
  }, [step, measure]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const observer = new ResizeObserver(update);
    if (card.current) observer.observe(card.current);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      observer.disconnect();
    };
  }, [measure]);

  const keydown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose('skipped');
      return;
    }
    if (event.key !== 'Tab' || !card.current) return;
    const focusable = [...card.current.querySelectorAll<HTMLElement>('button')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === title.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const total = list?.length || 0;
  const lastStep = index === total - 1;
  return (
    <div className="tour" ref={layer} onKeyDown={keydown}>
      <div className="tour-blocker" aria-hidden="true" />
      {rect ? (
        <div
          className="tour-spot"
          aria-hidden="true"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        />
      ) : (
        <div className="tour-dim" aria-hidden="true" />
      )}
      {step && (
        <div
          ref={card}
          className="tour-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
          aria-describedby="tour-body"
          dir="rtl"
          // Opacity (not visibility) before the first measurement, so the title can take focus.
          style={place ?? { opacity: 0 }}
        >
          <div className="tour-card-head">
            <p className="tour-progress">{`الخطوة ${digits(index + 1)} من ${digits(total)}`}</p>
            <button
              type="button"
              className="tour-close"
              aria-label="إغلاق الجولة"
              onClick={() => onClose('skipped')}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <h2 id="tour-title" ref={title} tabIndex={-1}>
            {step.title}
          </h2>
          <p id="tour-body">{step.body}</p>
          <div className="tour-actions">
            <button
              type="button"
              className="button primary"
              onClick={() => (lastStep ? onClose('done') : setIndex(index + 1))}
            >
              {lastStep ? 'إنهاء الجولة' : 'التالي'}
            </button>
            {index > 0 && (
              <button type="button" className="button white" onClick={() => setIndex(index - 1)}>
                السابق
              </button>
            )}
            {!lastStep && (
              <button type="button" className="tour-skip" onClick={() => onClose('skipped')}>
                تخطي الجولة
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
