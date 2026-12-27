import type { CSSProperties, ReactNode } from 'react';
import {
  attendance,
  countdown,
  examClock,
  examOf,
  startTime,
  timeRange,
  type ExamClock,
  type ExamCommittee,
} from '@/lib/exam';
import { examColors, examLook, isLight, mix, type ExamLook } from '@/lib/examLook';
import type { Content, School, Template } from '@/lib/types';
import { ExamBackdrop } from './ExamBackdrop';
import '@/exam.css';

const RIYADH = 'Asia/Riyadh';
const digits = (value: number, pad = 1) =>
  value.toLocaleString('ar-u-nu-arab', { minimumIntegerDigits: pad, useGrouping: false });
const num = (value: number | null) => (value === null ? '—' : digits(value));
/** Up to this many committees share one view; more take turns, a few at a time. */
const VIEW = 5;
const TURN = 4;
const TURN_SECONDS = 15;
const NAMES_SECONDS = 8;
/** By committees in view: text scale, and lines of names that fit in a row. */
const SCALE = [1.5, 1.5, 1.4, 1.2, 1, 0.84];
const LINES = [12, 12, 7, 4, 3, 3];
/** Height left for the committees, and the gap between two cards, in cqw. */
const ROOM = 40;
const GAP = 0.7;

/** Which slice of `size` items is on at this moment, when they do not all fit. */
const turn = <T,>(items: T[], size: number, seconds: number, now: Date) => {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.floor(now.getTime() / 1000 / seconds) % pages;
  return { shown: items.slice(page * size, page * size + size), page, pages, from: page * size };
};

/** The exam board on the TV: header, one row per committee, and the head's name. */
export function ExamScreen({
  content,
  template,
  school,
  now,
  large,
}: {
  content: Content;
  template: Template;
  school: School;
  now: Date;
  large: boolean;
}) {
  const board = examOf(content);
  const look = examLook(template.examLook);
  const colors = examColors(look, template);
  const day = board?.date ? new Date(board.date + 'T12:00:00+03:00') : now;
  const logo = board?.logo || content.logo || template.schoolLogo || school.logo_url || '';
  const committees = board?.committees || [];
  const { shown, page, pages } = turn(
    committees,
    committees.length > VIEW ? TURN : VIEW,
    TURN_SECONDS,
    now,
  );
  const rows = Math.max(1, pages > 1 ? TURN : shown.length);
  const cards = look.rows === 'cards';
  const scale = SCALE[rows] * (cards ? 0.93 : 1);
  const height = cards ? (ROOM - GAP * (rows + 1)) / rows : ROOM / rows;
  const fit = Math.min(scale, 1.25);
  const size = look.timerSize / 100;
  const ring = Math.min(height - 1.2, 10.4 * size);
  // As large as chosen, while the timer still fits in its row.
  const tallest = {
    digits: (height - 2.9) / 4.55,
    boxes: (height - 3) / 5.1,
    bar: (height - 3.7) / 4.55,
  };
  const face = Math.min(fit * size, tallest[look.timer as 'bar'] ?? 2);
  // A picture has no colour of its own: logos keep their white paper on it, as on dark ground.
  const paper =
    !isLight(colors.background) ||
    (look.backdrop === 'image' && !!look.image && look.clearHead > 30);
  const names = !!board?.showNames;
  const counts = look.attendance || look.period;
  const flexible = 'minmax(0, 1fr)';
  const columns = [
    names ? '21cqw' : flexible,
    (look.timer === 'ring' ? ring + 7 : 16 * face) + 'cqw',
    counts && (names ? 12.5 * fit : 20) + 'cqw',
    names && flexible,
  ].filter(Boolean);
  // Names of a word or two need a wider column than numbers.
  const wide = committees.some((committee) => committee.name.trim().length > 3);
  const font =
    look.font || (!template.font || template.font === 'SchoolArabic' ? 'Cairo' : template.font);
  return (
    <div
      className={'screen screen-exam ' + (large ? 'large' : '')}
      data-rows={look.rows}
      data-paper={paper || undefined}
      style={
        {
          '--ex-ground': colors.background,
          '--ex-ink': colors.text,
          '--ex-accent': colors.accent,
          '--ex-warn': colors.warn,
          '--ex-row-fill': colors.row,
          '--ex-row-show': 100 - look.clearRows + '%',
          '--ex-band-fill': colors.band,
          '--ex-band-ink': colors.bandText,
          '--ex-band-show': 100 - look.clearBand + '%',
          '--ex-head-show': 100 - look.clearHead + '%',
          // Quiet text is mixed with what is really behind it.
          '--ex-under': mix(colors.row, colors.background, 1 - look.clearRows / 100),
          '--ex-strength': look.strength / 100,
          '--ex-rows': rows,
          '--ex-k': scale,
          '--ex-t': fit,
          '--ex-face': face,
          '--ex-ring': ring + 'cqw',
          '--ex-band': (wide ? 14 : 10.5) + 'cqw',
          '--ex-columns': columns.join(' '),
          fontFamily: `${font.includes(' ') ? `'${font}'` : font}, Cairo, 'Noto Sans Arabic', sans-serif`,
        } as CSSProperties
      }
    >
      <ExamBackdrop kind={look.backdrop} motion={look.motion} image={look.image} />
      <div className="ex-board">
        <div className="ex-head">
          <div className="ex-logo">
            {board?.ministry !== false && (
              <img src="/branding/ministry-of-education.svg" alt="وزارة التعليم" />
            )}
          </div>
          <div className="ex-fact">
            <span>اليوم</span>
            <b>{day.toLocaleDateString('ar-SA', { weekday: 'long', timeZone: RIYADH })}</b>
          </div>
          <div className="ex-title">
            <b>{board?.title || 'الاختبارات'}</b>
            {board?.year && <span>{board.year}</span>}
          </div>
          <div className="ex-fact">
            <span>التاريخ</span>
            <b>
              {day.toLocaleDateString('ar-SA-u-ca-islamic-umalqura-nu-arab', {
                day: 'numeric',
                month: 'long',
                timeZone: RIYADH,
              })}
            </b>
            {look.gregorian && (
              <small>
                {day.toLocaleDateString('ar-SA-u-ca-gregory-nu-arab', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: RIYADH,
                })}
              </small>
            )}
          </div>
          <div className="ex-logo end">{logo && <img src={logo} alt="" />}</div>
        </div>
        {shown.length ? (
          <ol className="ex-rows">
            {shown.map((committee) => (
              <Row
                key={committee.id}
                committee={committee}
                word={board!.hallWord}
                date={board!.date}
                names={names}
                lines={LINES[rows]}
                look={look}
                now={now}
              />
            ))}
          </ol>
        ) : (
          <div className="ex-empty">بانتظار بيانات الاختبارات</div>
        )}
        <div className="ex-foot">
          {look.clock && (
            <span className="ex-now">
              الساعة الآن{' '}
              <b>
                {now.toLocaleTimeString('ar-SA-u-nu-arab', {
                  hour: 'numeric',
                  minute: '2-digit',
                  timeZone: RIYADH,
                })}
              </b>
            </span>
          )}
          {pages > 1 && (
            <span className="ex-pages">
              اللجان {num(page + 1)} من {num(pages)}
            </span>
          )}
          {(board?.head || board?.headRole) && (
            <span className="ex-sign">
              {/* The space keeps the last letter from joining the name. */}
              {board.headRole} {board.head && <b>{board.head}</b>}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({
  committee,
  word,
  date,
  names,
  lines,
  look,
  now,
}: {
  committee: ExamCommittee;
  word: string;
  date: string;
  names: boolean;
  lines: number;
  look: ExamLook;
  now: Date;
}) {
  const clock = examClock(committee, date, now, look.warnMinutes);
  const { present, absent } = attendance(committee);
  const list = turn(committee.absentees, lines * 2, NAMES_SECONDS, now);
  const unnamed = (absent ?? 0) - committee.absentees.length;
  const name = committee.name.trim();
  const long = name.length;
  return (
    <li
      className="ex-row"
      data-state={clock.state}
      style={{ '--ex-left': clock.left } as CSSProperties}
    >
      <div className={'ex-name' + (long > 12 ? ' long' : long > 3 ? ' word' : '')}>
        {/* «لجنة ٣» already says what it is. */}
        {word && !name.startsWith(word) && <span>{word}</span>}
        <b>{name || '—'}</b>
      </div>
      <div className="ex-exam">
        <span>المادة</span>
        <b className={committee.subject.length > 18 ? 'long' : ''}>{committee.subject || '—'}</b>
        {look.hours && committee.start && (
          <small>
            <span>الزمن</span> {timeRange(committee)}
          </small>
        )}
      </div>
      <Timer clock={clock} committee={committee} look={look} />
      {(look.attendance || look.period) && (
        <div className="ex-count">
          {look.period && committee.period && (
            <small>
              <span>الفترة</span> {committee.period}
            </small>
          )}
          {look.attendance && (
            <>
              <div>
                <span>الحضور</span>
                <b>{num(present)}</b>
              </div>
              <div className={absent ? 'some' : ''}>
                <span>الغياب</span>
                <b>{num(absent)}</b>
              </div>
            </>
          )}
        </div>
      )}
      {names && (
        <div className="ex-names">
          <span>
            الغائبون
            {list.pages > 1 && ` (${num(list.page + 1)} من ${num(list.pages)})`}
            {!!committee.absentees.length && unnamed > 0 && ` · و${num(unnamed)} غيرهم`}
          </span>
          {list.shown.length ? (
            <ol
              className={
                committee.absentees.length > lines
                  ? 'two'
                  : committee.absentees.length * 2 <= lines
                    ? 'ex-wrap'
                    : ''
              }
              style={{ '--ex-lines': lines } as CSSProperties}
            >
              {list.shown.map((absentee, index) => (
                <li key={list.from + index}>
                  {num(list.from + index + 1)}- {absentee}
                </li>
              ))}
            </ol>
          ) : (
            <em>
              {absent === null ? 'لم يُسجَّل الحضور بعد' : absent ? '' : 'لا غياب، الجميع حاضرون'}
            </em>
          )}
        </div>
      )}
      {look.timeLine && look.timer !== 'bar' && look.timer !== 'ring' && (
        <span className="ex-bar" aria-hidden="true" />
      )}
    </li>
  );
}

/** The countdown, in the shape chosen in the design. */
function Timer({
  clock,
  committee,
  look,
}: {
  clock: ExamClock;
  committee: ExamCommittee;
  look: ExamLook;
}) {
  const { state, seconds } = clock;
  const label = {
    none: 'الوقت',
    waiting: 'يبدأ الساعة',
    before: 'يبدأ بعد',
    running: 'المتبقي',
    last: 'المتبقي',
    ended: 'الوقت',
  }[state];
  const word = { none: '—', waiting: startTime(committee.start), ended: 'انتهى' }[state as 'none'];
  // The last minutes always count in seconds, even when the rest of the exam does not.
  const exact = look.seconds || state === 'last';
  const minutes = exact ? Math.floor(seconds / 60) : Math.ceil(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const text = countdown(seconds);

  let face: ReactNode;
  if (word) face = <b className="word">{word}</b>;
  else if (look.timer === 'boxes')
    face = (
      <b className="ex-boxes" dir="ltr">
        {(
          [
            hours > 0 && ['ساعة', digits(hours)],
            ['دقيقة', digits(minutes % 60, 2)],
            exact && ['ثانية', digits(seconds % 60, 2)],
          ] as const
        ).map(
          (part) =>
            part && (
              <i key={part[0]}>
                {part[1]}
                <small>{part[0]}</small>
              </i>
            ),
        )}
      </b>
    );
  else if (!exact)
    face = (
      <b className="ex-minutes">
        {digits(minutes)} <small>دقيقة</small>
      </b>
    );
  else if (look.timer === 'ring' && hours)
    // The seconds go under the hours and minutes: one line would be too small to read.
    face = (
      <b className="ex-stack" dir="ltr">
        {text.slice(0, -3)}
        <small>{text.slice(-2)}</small>
      </b>
    );
  else
    face = (
      // The seconds keep a fixed width, so the countdown never shivers.
      <b dir="ltr">
        {text.slice(0, -2)}
        <i>{text.slice(-2)}</i>
      </b>
    );

  const end = committee.start && committee.minutes ? timeRange(committee).split(' – ')[1] : '';
  return (
    <div
      className={'ex-time' + (look.pulse && state === 'last' ? ' ex-pulse' : '')}
      data-face={look.timer}
      role="timer"
      aria-live="off"
    >
      {look.timer === 'ring' ? (
        <>
          <div className="ex-ring">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="45.5" />
              {(state === 'running' || state === 'last') && (
                <circle
                  className="ex-arc"
                  cx="50"
                  cy="50"
                  r="45.5"
                  pathLength={1}
                  strokeDasharray={`${clock.left} 1`}
                />
              )}
            </svg>
            {face}
          </div>
          <div>
            <span>{label}</span>
            {(state === 'running' || state === 'last') && end && <small>حتى {end}</small>}
          </div>
        </>
      ) : (
        <>
          <span>{label}</span>
          {face}
          {look.timer === 'bar' && <span className="ex-thick" aria-hidden="true" />}
        </>
      )}
    </div>
  );
}
