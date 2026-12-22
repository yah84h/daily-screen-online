/**
 * Simple mode («الوضع البسيط») preference: per user + device, in localStorage only.
 * The key holds the opaque staff id, never a username or session data.
 */
export const SIMPLE_PATH = '/simple';
const keyFor = (staffId: string) => 'ezaati:simple-mode:' + staffId;

export function prefersSimple(staffId?: string): boolean {
  try {
    return !!staffId && localStorage.getItem(keyFor(staffId)) === '1';
  } catch {
    return false;
  }
}

export function rememberSimple(staffId: string | undefined, simple: boolean) {
  if (!staffId) return;
  try {
    if (simple) localStorage.setItem(keyFor(staffId), '1');
    else localStorage.removeItem(keyFor(staffId));
  } catch {}
}
