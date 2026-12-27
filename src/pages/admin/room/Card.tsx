import { useState, type ReactNode } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';

/** One task in the tools panel: a plain heading and its controls, never a box inside a box. */
export function Card({
  id,
  title,
  icon: Icon,
  aside,
  children,
  className,
  tour,
}: {
  id?: string;
  title: string;
  icon?: LucideIcon;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  tour?: string;
}) {
  const heading = (id || title) + '-title';
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      data-tour={tour}
      className={'cr-card' + (className ? ' ' + className : '')}
      aria-labelledby={heading}
    >
      <header className="cr-card-head">
        {Icon && <Icon size={19} aria-hidden="true" />}
        <h2 id={heading}>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** A card that stays closed until wanted; its summary always says what is currently set. */
export function FoldCard({
  id,
  title,
  icon: Icon,
  value,
  defaultOpen = false,
  children,
}: {
  id?: string;
  title: string;
  icon: LucideIcon;
  value: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [used, setUsed] = useState(defaultOpen);
  return (
    <details
      id={id}
      tabIndex={id ? -1 : undefined}
      className="cr-card cr-fold"
      open={defaultOpen || undefined}
      onToggle={(event) => event.currentTarget.open && setUsed(true)}
    >
      <summary>
        <Icon size={19} aria-hidden="true" />
        <b>{title}</b>
        <small>{value}</small>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {used && <div className="cr-fold-body">{children}</div>}
    </details>
  );
}

export function Switch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="cr-switch-row">
      <span>
        <b>{label}</b>
        {hint && <small>{hint}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
