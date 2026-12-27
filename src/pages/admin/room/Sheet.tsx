import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/**
 * The one dialog shape of the panel: centred on wide screens, a bottom sheet on phones. A native
 * modal dialog, so the page behind is inert, focus stays inside and Escape closes it.
 */
export function Sheet({
  title,
  text,
  label,
  size = 'normal',
  role,
  onClose,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  /** Accessible name when it should differ from the visible title. */
  label?: string;
  size?: 'small' | 'normal' | 'wide';
  role?: 'alertdialog';
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    el.showModal();
    (el.querySelector<HTMLElement>('[data-autofocus]') ?? heading.current)?.focus();
    return () => {
      el.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      role={role}
      className={'cr-sheet size-' + size}
      dir="rtl"
      aria-label={label}
      aria-labelledby={label ? undefined : id}
      aria-describedby={text ? id + 'text' : undefined}
      onCancel={(event) => {
        // A file picker inside the dialog also sends a (bubbling) cancel event.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget && !dialog.current?.open) onClose();
      }}
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="cr-sheet-body">
        <header className="cr-sheet-head">
          <div>
            <h2 id={id} ref={heading} tabIndex={-1}>
              {title}
            </h2>
            {text && <p id={id + 'text'}>{text}</p>}
          </div>
          <button type="button" className="cr-icon" aria-label="إغلاق" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
