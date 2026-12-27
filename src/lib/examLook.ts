/**
 * The look of the exam board («تصميم الاختبارات»): colours, transparency, background and timer.
 * It is part of the screen's design (`template.examLook`), so it stays from one exam day to the
 * next. Every colour may be empty: it then follows the screen's own colours.
 */
import type { Template } from './types';

export const BACKDROPS = [
  ['plain', 'لون ثابت'],
  ['waves', 'أمواج'],
  ['aurora', 'أضواء'],
  ['symbols', 'رموز علمية'],
  ['bubbles', 'فقاعات'],
  ['orbits', 'مدارات'],
  ['dots', 'نقاط'],
  ['grid', 'شبكة'],
  ['image', 'صورة'],
] as const;
export const MOTIONS = [
  ['still', 'ثابتة'],
  ['slow', 'هادئة'],
  ['normal', 'عادية'],
  ['fast', 'سريعة'],
] as const;
export const TIMERS = [
  ['digits', 'أرقام'],
  ['boxes', 'مربعات'],
  ['ring', 'دائرة'],
  ['bar', 'شريط'],
] as const;
export const ROW_STYLES = [
  ['lines', 'صفوف متصلة'],
  ['cards', 'بطاقات منفصلة'],
] as const;
export const EXAM_FONTS = [
  ['', 'مثل بقية الشاشة'],
  ['Cairo', 'القاهرة'],
  ['Tajawal', 'تجوال'],
  ['Changa', 'تشانغا'],
  ['Noto Sans Arabic', 'نوتو'],
  ['Reem Kufi', 'ريم كوفي'],
  ['Amiri', 'أميري'],
] as const;
export const EXAM_COLORS = [
  ['background', 'خلفية الشاشة'],
  ['text', 'النص'],
  ['band', 'عمود اللجان'],
  ['bandText', 'اسم اللجنة'],
  ['row', 'خلفية الصفوف'],
  ['accent', 'الوقت المتبقي'],
  ['warn', 'الدقائق الأخيرة والغياب'],
] as const;

type Id<T extends readonly (readonly [string, string])[]> = T[number][0];
export type ExamColor = Id<typeof EXAM_COLORS>;
export type ExamLook = Record<ExamColor, string> & {
  rows: Id<typeof ROW_STYLES>;
  /** Transparency in %: how much of the background shows through. */
  clearRows: number;
  clearBand: number;
  clearHead: number;
  backdrop: Id<typeof BACKDROPS>;
  motion: Id<typeof MOTIONS>;
  /** How visible the moving background or the picture is, in %. */
  strength: number;
  image: string;
  font: string;
  timer: Id<typeof TIMERS>;
  timerSize: number;
  seconds: boolean;
  /** The last minutes get the warning colour. 0 = never. */
  warnMinutes: number;
  pulse: boolean;
  /** The remaining time as a line under each committee. */
  timeLine: boolean;
  hours: boolean;
  period: boolean;
  attendance: boolean;
  gregorian: boolean;
  clock: boolean;
};

export const defaultExamLook: ExamLook = {
  background: '',
  text: '',
  band: '',
  bandText: '',
  row: '',
  accent: '',
  warn: '',
  rows: 'lines',
  clearRows: 0,
  clearBand: 0,
  clearHead: 0,
  backdrop: 'plain',
  motion: 'normal',
  strength: 60,
  image: '',
  font: '',
  timer: 'digits',
  timerSize: 100,
  seconds: true,
  warnMinutes: 5,
  pulse: false,
  timeLine: true,
  hours: true,
  period: true,
  attendance: true,
  gregorian: true,
  clock: true,
};

const HEX = /^#[0-9a-f]{6}$/i;
const ranges: Partial<Record<keyof ExamLook, [min: number, max: number]>> = {
  clearRows: [0, 100],
  clearBand: [0, 100],
  clearHead: [0, 100],
  strength: [10, 100],
  timerSize: [80, 130],
  warnMinutes: [0, 30],
};
const choices: Partial<Record<keyof ExamLook, readonly (readonly [string, string])[]>> = {
  rows: ROW_STYLES,
  backdrop: BACKDROPS,
  motion: MOTIONS,
  timer: TIMERS,
  font: EXAM_FONTS,
};
const colorKeys: string[] = EXAM_COLORS.map(([key]) => key);

/** A saved look with every setting present and safe to draw. */
export function examLook(value?: Partial<ExamLook> | null): ExamLook {
  return Object.fromEntries(
    Object.entries(defaultExamLook).map(([name, fallback]) => {
      const key = name as keyof ExamLook;
      const raw = value?.[key];
      const range = ranges[key];
      if (range)
        return [
          key,
          typeof raw === 'number' && Number.isFinite(raw)
            ? Math.min(range[1], Math.max(range[0], raw))
            : fallback,
        ];
      if (choices[key]) return [key, choices[key].some(([id]) => id === raw) ? raw : fallback];
      if (colorKeys.includes(key)) return [key, HEX.test(String(raw || '')) ? raw : ''];
      return [key, typeof raw === typeof fallback ? raw : fallback];
    }),
  ) as ExamLook;
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
/** `share` of `top` painted over `under`. */
export const mix = (top: string, under: string, share: number) => {
  const [a, b] = [channels(top), channels(under)];
  return (
    '#' +
    a
      .map((value, index) =>
        Math.round(value * share + b[index] * (1 - share))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};
export const isLight = (hex: string) => luminance(hex) > 0.35;
const readable = (on: string, wanted: string) =>
  contrast(on, wanted) >= 4.5
    ? wanted
    : contrast(on, '#ffffff') > contrast(on, '#101010')
      ? '#ffffff'
      : '#101010';

/** Every colour the board needs: the chosen ones, and the rest worked out from the screen's. */
export function examColors(
  look: ExamLook,
  template: Pick<Template, 'background' | 'color' | 'accent'>,
): Record<ExamColor, string> {
  const own = (value: string | undefined, fallback: string) =>
    HEX.test(value || '') ? value! : fallback;
  const background = look.background || own(template.background, '#f2f6ff');
  const text = look.text || own(template.color, '#254d80');
  const band = look.band || text;
  const row =
    look.row ||
    (look.rows === 'lines'
      ? background
      : isLight(background)
        ? '#ffffff'
        : mix(text, background, 0.1));
  return {
    background,
    text,
    band,
    row,
    bandText:
      look.bandText || readable(mix(band, background, 1 - look.clearBand / 100), background),
    accent: look.accent || own(template.accent, '#4b91f7'),
    warn:
      look.warn ||
      (isLight(mix(row, background, 1 - look.clearRows / 100)) ? '#b93815' : '#ffb454'),
  };
}

/** Text that would be hard to read across an exam hall. Empty when all is well. */
export function hardToRead(look: ExamLook, colors: Record<ExamColor, string>) {
  const row = mix(colors.row, colors.background, 1 - look.clearRows / 100);
  const band = mix(colors.band, colors.background, 1 - look.clearBand / 100);
  return [
    contrast(colors.text, row) < 4.5 && 'النص على الصفوف',
    contrast(colors.text, colors.background) < 4.5 && 'النص في الأعلى',
    contrast(colors.bandText, band) < 4.5 && 'اسم اللجنة',
    contrast(colors.warn, row) < 3 && 'لون الدقائق الأخيرة',
  ].filter((name): name is string => !!name);
}

/** Ready styles: one tap sets colours, rows, background and timer together. */
export const examStyles: { id: string; name: string; look: Partial<ExamLook> }[] = [
  { id: 'original', name: 'الأصلي', look: {} },
  {
    id: 'glass',
    name: 'زجاجي',
    look: {
      background: '#dfe9fb',
      text: '#1f3f73',
      band: '#2b5389',
      row: '#ffffff',
      accent: '#2f77de',
      rows: 'cards',
      clearRows: 35,
      clearBand: 10,
      clearHead: 100,
      backdrop: 'waves',
      strength: 75,
    },
  },
  {
    id: 'night',
    name: 'ليلي',
    look: {
      background: '#0e1a33',
      text: '#f3f7ff',
      band: '#7fb4ff',
      row: '#233a66',
      accent: '#7fb4ff',
      rows: 'cards',
      clearRows: 45,
      clearHead: 100,
      backdrop: 'aurora',
      strength: 80,
      timer: 'ring',
    },
  },
  {
    id: 'science',
    name: 'علمي أخضر',
    look: {
      background: '#0b3530',
      text: '#effff9',
      band: '#6bdbaf',
      row: '#15574c',
      accent: '#6bdbaf',
      rows: 'cards',
      clearRows: 30,
      clearHead: 100,
      backdrop: 'symbols',
      strength: 70,
      timer: 'boxes',
    },
  },
  {
    id: 'sand',
    name: 'رمال وذهب',
    look: {
      background: '#f7efdf',
      text: '#52402a',
      band: '#8a6426',
      row: '#fffdf8',
      accent: '#b98a3a',
      rows: 'cards',
      clearRows: 20,
      clearHead: 100,
      backdrop: 'bubbles',
      strength: 60,
      timer: 'bar',
    },
  },
  {
    id: 'mono',
    name: 'أسود وأبيض',
    look: {
      background: '#0c0c0c',
      text: '#f7f7f7',
      band: '#f7f7f7',
      row: '#1d1d1d',
      accent: '#f7f7f7',
      clearRows: 60,
      clearHead: 100,
      backdrop: 'grid',
      strength: 50,
      timer: 'boxes',
    },
  },
];
/** The style's settings, keeping what the board shows, the font and the uploaded picture. */
export const withStyle = (now: ExamLook, look: Partial<ExamLook>): ExamLook => {
  const { image, font, seconds, warnMinutes, timerSize, hours, period, attendance } = now;
  const kept = { image, font, seconds, warnMinutes, timerSize, hours, period, attendance };
  const { gregorian, clock } = now;
  return { ...defaultExamLook, ...kept, gregorian, clock, ...look };
};
