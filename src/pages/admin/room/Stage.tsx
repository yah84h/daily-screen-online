import { useEffect, useRef, type ReactNode } from 'react';

/**
 * The page's main area: the monitor and what belongs right under it. On wide screens it stays in
 * view while the tools beside it scroll; when it is taller than the window it first scrolls to
 * its own end, so nothing in it is ever out of reach.
 */
export function Stage({ label, children }: { label: string; children: ReactNode }) {
  const stage = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = stage.current!;
    const place = () => {
      const top = document.querySelector('.cr-top')?.clientHeight || 0;
      el.style.setProperty(
        '--cr-stick',
        Math.min(top + 8, window.innerHeight - el.offsetHeight - 16) + 'px',
      );
    };
    const observer = new ResizeObserver(place);
    observer.observe(el);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
    };
  }, []);
  return (
    <section className="cr-stage" ref={stage} aria-label={label}>
      {children}
    </section>
  );
}
