import { useSyncExternalStore } from 'react';

/*
 * Light or dark for the web app (.ds-root). It follows the device until someone picks the other
 * one with the button; picking what the device already uses goes back to following it. The TV
 * never uses it. index.html sets the same attribute before the first paint, so nothing flashes.
 */
export type Theme = 'light' | 'dark';
const KEY = 'ezaati-theme';
const BACKGROUND: Record<Theme, string> = { light: '#f5f5f5', dark: '#0a0a0a' };

const device = window.matchMedia?.('(prefers-color-scheme: dark)');
const deviceTheme = (): Theme => (device?.matches ? 'dark' : 'light');
const listeners = new Set<() => void>();

function chosen(): Theme | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}
const current = (): Theme =>
  document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

function apply() {
  const theme = chosen() || deviceTheme();
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BACKGROUND[theme]);
  listeners.forEach((listener) => listener());
}
apply();
device?.addEventListener?.('change', apply);
// Another tab changed it.
window.addEventListener('storage', (event) => event.key === KEY && apply());

export function setTheme(theme: Theme) {
  try {
    if (theme === deviceTheme()) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
    apply();
  } catch {
    // Storage is blocked: the choice still applies until the page is closed.
    document.documentElement.dataset.theme = theme;
    listeners.forEach((listener) => listener());
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useTheme = () => useSyncExternalStore(subscribe, current);
