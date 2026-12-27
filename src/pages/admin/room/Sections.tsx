import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export type SectionItem = { id: string; title: string; hint?: string };

/**
 * A deep editor's settings as one list: every section is always in sight, and one is open at a
 * time in place, so the list never turns into tabs that hide what else can be changed.
 */
export function Sections({
  label,
  items,
  active,
  onChange,
  children,
}: {
  label: string;
  items: SectionItem[];
  active: string;
  onChange: (id: string) => void;
  /** The open section's controls. */
  children: ReactNode;
}) {
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // Opening a section closes the one above it, which can push the new one off the screen.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const open = list.current?.querySelector<HTMLElement>('[aria-expanded="true"]');
    if (!open) return;
    const { top, bottom } = open.getBoundingClientRect();
    if (top < 90 || bottom > window.innerHeight * 0.7) open.scrollIntoView({ block: 'start' });
  }, [active]);
  return (
    <div className="cr-sections" ref={list} role="group" aria-label={label}>
      {items.map((item, index) => {
        const open = item.id === active;
        return (
          <section key={item.id} className={open ? 'open' : ''}>
            <h3>
              <button
                type="button"
                aria-label={item.title}
                aria-describedby={item.hint ? id + index : undefined}
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                onClick={() => onChange(open ? '' : item.id)}
              >
                <span>
                  <b>{item.title}</b>
                  {item.hint && <small id={id + index}>{item.hint}</small>}
                </span>
                <ChevronDown size={18} aria-hidden="true" />
              </button>
            </h3>
            {open && (
              <div className="cr-section-body" id={id} role="region" aria-label={item.title}>
                {children}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
