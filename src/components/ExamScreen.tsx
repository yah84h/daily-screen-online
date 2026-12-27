import type { CSSProperties } from 'react';
import {
  attendance,
  countdown,
  examClock,
  examOf,
  startTime,
  timeRange,
  type ExamCommittee,
} from '@/lib/exam';
import type { Content, School, Template } from '@/lib/types';
import '@/exam.css';

const RIYADH = 'Asia/Riyadh';
const num = (value: number | null) => (value === null ? '—' : value.toLocaleString('ar-u-nu-arab'));
/** Up to this many committees share one view; more take turns, a few at a time. */
const VIEW = 5;
const TURN = 4;
const TURN_SECONDS = 15;
const NAMES_SECONDS = 8;
/** By committees in view: text scale, and lines of names that fit in a row. */
const SCALE = [1.5, 1.5, 1.4, 1.2, 1, 0.84];
const LINES = [12, 12, 7, 4, 3, 3];

const isLight = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return !(0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45);
};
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
  const day = board?.date ? new Date(board.date + 'T12:00:00+03:00') : now;
  const logo = board?.logo || content.logo || template.schoolLogo || school.logo_url || '';
  const { shown, page, pages } = turn(
    board?.committees || [],
    (board?.committees.length || 0) > VIEW ? TURN : VIEW,
    TURN_SECONDS,
    now,
  );
  return (
    <div
      className={'screen screen-exam ' + (large ? 'large' : '')}
      data-ground={isLight(template.background) ? 'light' : 'dark'}
      style={
        {
          '--ex-ground': template.background,
          '--ex-ink': template.color,
          '--ex-accent': template.accent,
          '--ex-warn': isLight(template.background) ? '#b93815' : '#ffb454',
          '--ex-rows': Math.max(1, pages > 1 ? TURN : shown.length),
          '--ex-k': SCALE[pages > 1 ? TURN : shown.length],
          fontFamily: `${!template.font || template.font === 'SchoolArabic' ? 'Cairo' : template.font}, 'Noto Sans Arabic', sans-serif`,
        } as CSSProperties
      }
    >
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
            <small>
              {day.toLocaleDateString('ar-SA-u-ca-gregory-nu-arab', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: RIYADH,
              })}
            </small>
          </div>
          <div className="ex-logo end">{logo && <img src={logo} alt="" />}</div>
        </div>
        {shown.length ? (
          <ol className="ex-rows">
            {shown.map((committee) => (
              <Row
                key={committee.id}
                committee={committee}
                date={board!.date}
                names={board!.showNames}
                lines={LINES[pages > 1 ? TURN : shown.length]}
                now={now}
              />
            ))}
          </ol>
        ) : (
          <div className="ex-empty">بانتظار بيانات الاختبارات</div>
        )}
        <div className="ex-foot">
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
  date,
  names,
  lines,
  now,
}: {
  committee: ExamCommittee;
  date: string;
  names: boolean;
  lines: number;
  now: Date;
}) {
  const clock = examClock(committee, date, now);
  const { present, absent } = attendance(committee);
  const list = turn(committee.absentees, lines * 2, NAMES_SECONDS, now);
  const unnamed = (absent ?? 0) - committee.absentees.length;
  const [label, value] = {
    none: ['الوقت', ''],
    waiting: ['يبدأ الساعة', startTime(committee.start)],
    before: ['يبدأ بعد', countdown(clock.seconds)],
    running: ['المتبقي', countdown(clock.seconds)],
    last: ['المتبقي', countdown(clock.seconds)],
    ended: ['الوقت', 'انتهى'],
  }[clock.state];
  const long = committee.name.length;
  return (
    <li
      className={'ex-row' + (names ? '' : ' plain')}
      data-state={clock.state}
      style={{ '--ex-left': clock.left } as CSSProperties}
    >
      <div className={'ex-name' + (long > 10 ? ' long' : long > 3 ? ' word' : '')}>
        <span>لجنة</span>
        <b>{committee.name || '—'}</b>
      </div>
      <div className="ex-exam">
        <span>المادة</span>
        <b className={committee.subject.length > 18 ? 'long' : ''}>{committee.subject || '—'}</b>
        {committee.start && (
          <small>
            <span>الزمن</span> {timeRange(committee)}
          </small>
        )}
      </div>
      <div className="ex-time" role="timer" aria-live="off">
        <span>{label}</span>
        {/^[٠-٩:]+$/.test(value) ? (
          // The seconds keep a fixed width, so the countdown never shivers.
          <b dir="ltr">
            {value.slice(0, -2)}
            <i>{value.slice(-2)}</i>
          </b>
        ) : (
          <b className="word">{value || '—'}</b>
        )}
      </div>
      <div className="ex-count">
        {committee.period && (
          <small>
            <span>الفترة</span> {committee.period}
          </small>
        )}
        <div>
          <span>الحضور</span>
          <b>{num(present)}</b>
        </div>
        <div className={absent ? 'some' : ''}>
          <span>الغياب</span>
          <b>{num(absent)}</b>
        </div>
      </div>
      {names && (
        <div className="ex-names">
          <span>
            الغائبون
            {list.pages > 1 && ` (${num(list.page + 1)} من ${num(list.pages)})`}
            {!!committee.absentees.length && unnamed > 0 && ` · و${num(unnamed)} غيرهم`}
          </span>
          {list.shown.length ? (
            <ol
              className={committee.absentees.length > lines ? 'two' : ''}
              style={{ '--ex-lines': lines } as CSSProperties}
            >
              {list.shown.map((name, index) => (
                <li key={list.from + index}>
                  {num(list.from + index + 1)}- {name}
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
      <span className="ex-bar" aria-hidden="true" />
    </li>
  );
}
