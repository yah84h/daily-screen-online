import type { ReactNode } from 'react';

/*
 * Shared depictions for the public homepage. Pure presentation: no state, storage, requests or
 * app modules. Everything shown is sample content (never school data), with Arabic-Indic digits
 * as on the TV output. The studio sandbox imports this file, so it must stay dependency-free.
 */

export type Message = { sub: string; title: string; body: string };

export const SCREEN = 'شاشة الممر الرئيسي';
export const TEACHER = 'أ. محمد';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const arabicDigits = (value: string | number) =>
  String(value).replace(/\d/g, (d) => AR_DIGITS[+d]);

/** «٧:٠٥» and «ص» from minutes since midnight (sample clock). */
export function clockParts(minutes: number): [time: string, period: string] {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = String(minutes % 60).padStart(2, '0');
  return [arabicDigits(`${h24 % 12 || 12}:${m}`), h24 < 12 ? 'ص' : 'م'];
}
export const clockLabel = (minutes: number) => clockParts(minutes).join(' ');

export function TvMessage({ m }: { m: Message }) {
  return (
    <div className="home-tv-msg">
      <small>{m.sub}</small>
      <b>{m.title}</b>
      {m.body && <p>{m.body}</p>}
    </div>
  );
}

export type Shown = { message: Message; time: ReactNode };

/**
 * Illustrated school TV. Every update flips it between black and white: the new message (`n`)
 * opens as a circle over the previous one. `overlay` sits above both (e.g. a paused badge).
 */
export function TvSet({
  n = 0,
  now,
  before,
  tally = 'على الهواء',
  tone = 'live',
  overlay,
  className,
}: {
  n?: number;
  now: Shown;
  before?: Shown | null;
  tally?: string;
  tone?: 'live' | 'paused';
  overlay?: ReactNode;
  className?: string;
}) {
  const face = (shown: Shown, count: number, state: string) => (
    <div
      key={count}
      className={'home-tv-face' + (count % 2 ? ' white' : '') + state}
      aria-hidden={state === ' is-before' || undefined}
    >
      <div className="home-tv-top">
        <span>{SCREEN}</span>
        <i className={'home-tally ' + tone}>{tally}</i>
      </div>
      <TvMessage m={shown.message} />
      <div className="home-tv-bottom">
        <span>الأحد</span>
        <span>{shown.time}</span>
      </div>
    </div>
  );
  return (
    <div className={'home-tv' + (className ? ' ' + className : '')}>
      <div className="home-tv-frame">
        <div className="home-tv-screen">
          {before && n > 0 && face(before, n - 1, ' is-before')}
          {face(now, n, n > 0 ? ' is-new' : '')}
          {overlay}
        </div>
      </div>
      <span className="home-tv-stand" />
    </div>
  );
}

/** Phone depiction of the staff app (product UI, chrome font). */
export function Phone({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={'home-phone' + (className ? ' ' + className : '')}>
      <div className="home-phone-bar">
        <span>{title}</span>
        <small>{TEACHER}</small>
      </div>
      <div className="home-phone-body">{children}</div>
    </div>
  );
}
