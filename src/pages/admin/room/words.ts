/** Arabic wording helpers: one digit style and correct plurals across the whole panel. */
const RIYADH = 'Asia/Riyadh';
const LOCALE = 'ar-SA-u-ca-gregory-nu-arab';

export const num = (value: number) => value.toLocaleString('ar-u-nu-arab');

/** جهاز واحد، جهازان، ٣ أجهزة، ١١ جهازًا */
export function count(
  value: number,
  [one, two, few, many]: readonly [one: string, two: string, few: string, many: string],
) {
  if (value === 1) return one;
  if (value === 2) return two;
  const rest = value % 100;
  return num(value) + ' ' + (rest >= 3 && rest <= 10 ? few : many);
}
export const devicesOnline = (value: number) =>
  count(value, ['جهاز واحد متصل', 'جهازان متصلان', 'أجهزة متصلة', 'جهازًا متصلًا']);
export const appointments = (value: number) =>
  count(value, ['موعد واحد', 'موعدان', 'مواعيد', 'موعدًا']);

const riyadhDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: RIYADH });
const at = (ymd: string) => new Date(ymd + 'T12:00:00+03:00');

/** Calendar days as YYYY-MM-DD, starting `offset` days from today in Riyadh. */
export function daysFrom(offset: number, length: number) {
  const start = at(riyadhDay(new Date())).getTime();
  return Array.from({ length }, (_, index) =>
    riyadhDay(new Date(start + (offset + index) * 864e5)),
  );
}
const part = (ymd: string, options: Intl.DateTimeFormatOptions) =>
  at(ymd).toLocaleDateString(LOCALE, { ...options, timeZone: RIYADH });
export const weekday = (ymd: string) => part(ymd, { weekday: 'long' });
export const dayNumber = (ymd: string) => part(ymd, { day: 'numeric' });
export const monthName = (ymd: string) => part(ymd, { month: 'long' });
export const shortDate = (ymd: string) =>
  part(ymd, { weekday: 'long', day: 'numeric', month: 'long' });

/** «منذ ٥ دقائق», «أمس»… for anything that already happened. */
export function ago(iso: string, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (seconds < 60) return 'الآن';
  const format = new Intl.RelativeTimeFormat('ar-u-nu-arab', { numeric: 'auto' });
  if (seconds < 3600) return format.format(-Math.floor(seconds / 60), 'minute');
  if (seconds < 86400) return format.format(-Math.floor(seconds / 3600), 'hour');
  if (seconds < 86400 * 14) return format.format(-Math.floor(seconds / 86400), 'day');
  return new Date(iso).toLocaleDateString(LOCALE, {
    day: 'numeric',
    month: 'long',
    timeZone: RIYADH,
  });
}
