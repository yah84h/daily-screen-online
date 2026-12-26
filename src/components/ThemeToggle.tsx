import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme } from '@/lib/theme';

/** Light/dark button. The new theme opens as a circle from the button where that is supported. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'light' ? 'الوضع الفاتح' : 'الوضع الداكن';
  const change = (button: HTMLElement) => {
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (calm || typeof document.startViewTransition !== 'function') return setTheme(next);
    const root = document.documentElement;
    const box = button.getBoundingClientRect();
    root.style.setProperty('--theme-x', box.left + box.width / 2 + 'px');
    root.style.setProperty('--theme-y', box.top + box.height / 2 + 'px');
    root.dataset.themeSwitch = '';
    const done = () => delete root.dataset.themeSwitch;
    document.startViewTransition(() => flushSync(() => setTheme(next))).finished.then(done, done);
  };
  return (
    <button
      type="button"
      className={'ds-theme' + (className ? ' ' + className : '')}
      aria-label={label}
      title={label}
      onClick={(event) => change(event.currentTarget)}
    >
      {next === 'light' ? (
        <Sun size={20} aria-hidden="true" />
      ) : (
        <Moon size={20} aria-hidden="true" />
      )}
    </button>
  );
}
