/**
 * Exam board («لوحة الاختبارات»): committees, today's exam, its countdown and who is absent.
 * It lives in the post's content, so drafts, publishing and scheduling work as for any message.
 */
import type { Content } from './types';

export type ExamCommittee = {
  id: string;
  /** What the hall calls it: «١», «معمل الحاسب»… */
  name: string;
  subject: string;
  period: string;
  /** Riyadh time, HH:MM (24-hour). */
  start: string;
  minutes: number | null;
  /** Registered students. Stays from one exam day to the next. */
  students: number | null;
  /** null until attendance is taken: the board then says so instead of «0 absent». */
  absent: number | null;
  absentees: string[];
};
export type ExamBoard = {
  /** The exam day (YYYY-MM-DD). Countdowns only run on this day. */
  date: string;
  title: string;
  year: string;
  /** The small word above every committee's name: «لجنة», «قاعة»… */
  hallWord: string;
  headRole: string;
  head: string;
  ministry: boolean;
  /** Second logo, at the physical left. Falls back to the school's own logo. */
  logo: string;
  showNames: boolean;
  committees: ExamCommittee[];
};

export const EXAM_LIMIT = 12;
/** Further away than this, the start time says more than a long countdown. */
const COUNTDOWN_SECONDS = 3 * 3600;

const digits = (value: number, pad = 1) =>
  value.toLocaleString('ar-u-nu-arab', { minimumIntegerDigits: pad, useGrouping: false });
const id = () => Math.random().toString(36).slice(2, 10);

export const hijriYear = (date: string) =>
  new Date(date + 'T12:00:00+03:00')
    .toLocaleDateString('ar-SA-u-ca-islamic-umalqura-nu-arab', {
      year: 'numeric',
      timeZone: 'Asia/Riyadh',
    })
    .replace(/\s/g, '');

/** A new committee starts at the time of the one before it; name, subject and attendance are its own. */
export const newCommittee = (number: number, like?: ExamCommittee): ExamCommittee => ({
  id: id(),
  name: digits(number),
  subject: '',
  period: like?.period ?? 'الأولى',
  start: like?.start ?? '08:00',
  minutes: like ? like.minutes : 90,
  students: null,
  absent: null,
  absentees: [],
});

export const newExamBoard = (date: string): ExamBoard => ({
  date,
  title: 'اختبارات الفترة الأولى',
  year: hijriYear(date),
  hallWord: 'لجنة',
  headRole: 'رئيس لجنة التحصيل والاختبارات',
  head: '',
  ministry: true,
  logo: '',
  showNames: true,
  committees: [1, 2, 3, 4].map((number) => newCommittee(number)),
});

/** Another exam day: halls, times and student counts stay; subjects and attendance start empty. */
export const nextExamDay = (board: ExamBoard, date: string): ExamBoard => ({
  ...board,
  date,
  committees: board.committees.map((committee) => ({
    ...committee,
    subject: '',
    absent: null,
    absentees: [],
  })),
});

const text = (value: unknown, limit: number, fallback = '') =>
  typeof value === 'string' ? value.slice(0, limit) : fallback;
const whole = (value: unknown, max: number) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.min(max, Math.round(value))
    : null;

/** The content's board with every field safe to draw, or null when it has none. */
export function examOf(content?: Partial<Content> | null): ExamBoard | null {
  const raw = content?.exam as Partial<ExamBoard> | undefined;
  if (!raw || !Array.isArray(raw.committees)) return null;
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(raw.date || '') ? raw.date! : '',
    title: text(raw.title, 80),
    year: text(raw.year, 30),
    hallWord: text(raw.hallWord, 20, 'لجنة'),
    headRole: text(raw.headRole, 80),
    head: text(raw.head, 80),
    ministry: raw.ministry !== false,
    logo: text(raw.logo, 4000),
    showNames: raw.showNames !== false,
    committees: raw.committees.slice(0, EXAM_LIMIT).map((committee, index) => ({
      id: text(committee?.id, 40) || String(index),
      name: text(committee?.name, 40),
      subject: text(committee?.subject, 80),
      period: text(committee?.period, 30),
      start: /^\d{2}:\d{2}$/.test(committee?.start || '') ? committee.start : '',
      minutes: whole(committee?.minutes, 600),
      students: whole(committee?.students, 999),
      absent: whole(committee?.absent, 999),
      absentees: Array.isArray(committee?.absentees)
        ? committee.absentees.filter((name) => typeof name === 'string' && name.trim())
        : [],
    })),
  };
}

export const examReady = (content?: Partial<Content> | null) =>
  !!examOf(content)?.committees.some((committee) => committee.subject.trim());

/** Written names count even when nobody typed the number. */
export function attendance({ students, absent, absentees }: ExamCommittee) {
  const away =
    absent === null && !absentees.length ? null : Math.max(absent ?? 0, absentees.length);
  return {
    absent: away,
    present: away === null || students === null ? null : Math.max(0, students - away),
  };
}

export type ExamClock = {
  /** `none`: no time set. `waiting`: too far away for a countdown. */
  state: 'none' | 'waiting' | 'before' | 'running' | 'last' | 'ended';
  /** Until the start, or until the end while running. */
  seconds: number;
  /** Share of the exam time still left, 1 → 0. */
  left: number;
};
/** `warnMinutes`: how many last minutes are announced on the board (0 = none). */
export function examClock(
  committee: ExamCommittee,
  date: string,
  now: Date,
  warnMinutes = 5,
): ExamClock {
  const start = Date.parse(`${date}T${committee.start}:00+03:00`);
  if (Number.isNaN(start) || !committee.minutes) return { state: 'none', seconds: 0, left: 1 };
  const length = committee.minutes * 60;
  const until = Math.ceil((start - now.getTime()) / 1000);
  if (until > 0)
    return { state: until > COUNTDOWN_SECONDS ? 'waiting' : 'before', seconds: until, left: 1 };
  const seconds = Math.max(0, until + length);
  return {
    state: !seconds ? 'ended' : seconds <= warnMinutes * 60 ? 'last' : 'running',
    seconds,
    left: seconds / length,
  };
}

/** ١:٠٥:٠٩, or ٠٥:٠٩ under an hour. */
export function countdown(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const rest = digits(Math.floor(seconds / 60) % 60, 2) + ':' + digits(seconds % 60, 2);
  return hours ? digits(hours) + ':' + rest : rest;
}

const clockOf = (total: number) => ({
  time: digits(Math.floor(total / 60) % 12 || 12) + ':' + digits(total % 60, 2),
  half: Math.floor(total / 60) % 24 < 12 ? 'ص' : 'م',
});
const startMinutes = (start: string) => +start.slice(0, 2) * 60 + +start.slice(3);
export function startTime(start: string) {
  if (!start) return '';
  const { time, half } = clockOf(startMinutes(start));
  return `${time} ${half}`;
}
/** «٨:٠٠ – ٩:٣٠ ص» */
export function timeRange({ start, minutes }: Pick<ExamCommittee, 'start' | 'minutes'>) {
  if (!start) return '';
  if (!minutes) return startTime(start);
  const from = clockOf(startMinutes(start));
  const to = clockOf(startMinutes(start) + minutes);
  return `${from.time}${from.half === to.half ? '' : ' ' + from.half} – ${to.time} ${to.half}`;
}

/** What a post is called in lists: its message, or its exams on a screen showing the board. */
export function postTitle(content: Partial<Content>, mode?: string) {
  if (mode !== 'exam') return content.title || '';
  const board = examOf(content);
  if (!board) return content.title ? `بلا لوحة اختبار: ${content.title}` : '';
  const subjects = board.committees.map((committee) => committee.subject.trim()).filter(Boolean);
  return [...new Set(subjects)].join('، ') || board.title;
}
