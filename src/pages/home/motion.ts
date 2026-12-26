import { useEffect, useState, type RefObject } from 'react';

const query = '(prefers-reduced-motion: reduce)';
/** Motion is allowed: the visitor did not ask for less of it and the browser can observe scrolling. */
export const motionAllowed = () =>
  typeof window.IntersectionObserver === 'function' && !window.matchMedia?.(query).matches;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Scroll-linked progress as a CSS variable (--p, 0 → 1) on every [data-progress] element. The
 * styles fall back to the final state, so without this nothing is hidden, tilted or dimmed.
 */
export function useScrollProgress(root: RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const host = root.current;
    if (!host || !on) return;
    const items = [...host.querySelectorAll<HTMLElement>('[data-progress]')];
    let frame = 0;
    const update = () => {
      frame = 0;
      const height = window.innerHeight;
      // Read everything first, then write: one layout per frame.
      const values = items.map((el) => {
        const box = el.getBoundingClientRect();
        if (el.dataset.progress === 'rise') {
          // Flat once it has travelled from where it starts on the page to near the top.
          const start = box.top + window.scrollY - height * 0.16;
          return start <= 0 ? 1 : clamp(window.scrollY / start);
        }
        if (el.dataset.progress === 'covered') {
          const next = el.parentElement?.nextElementSibling?.getBoundingClientRect();
          return next ? clamp(1 - (next.top - box.top) / Math.max(1, box.height)) : 0;
        }
        return clamp((height * 0.86 - box.top) / (height * 0.5)); // «read»
      });
      items.forEach((el, i) => el.style.setProperty('--p', values[i].toFixed(4)));
    };
    const request = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      items.forEach((el) => el.style.removeProperty('--p'));
    };
  }, [root, on]);
}

/** Whether the element is on screen and the tab is in front. */
export function useInView(ref: RefObject<HTMLElement | null>, margin = '0px') {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window.IntersectionObserver !== 'function') return;
    let inside = false;
    const update = () => setSeen(inside && !document.hidden);
    const io = new IntersectionObserver(
      ([entry]) => {
        inside = entry.isIntersecting;
        update();
      },
      { rootMargin: margin },
    );
    io.observe(el);
    document.addEventListener('visibilitychange', update);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [ref, margin]);
  return seen;
}
