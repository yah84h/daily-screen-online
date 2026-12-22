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

/** «٧:٠٥ ص» from minutes since midnight (sample clock). */
export function clockLabel(minutes: number) {
  const h24 = Math.floor(minutes / 60) % 24;
  const h = h24 % 12 || 12;
  const m = String(minutes % 60).padStart(2, '0');
  return arabicDigits(`${h}:${m}`) + (h24 < 12 ? ' ص' : ' م');
}

export function TvMessage({ m, className }: { m: Message; className?: string }) {
  return (
    <div className={'home-tv-msg' + (className ? ' ' + className : '')}>
      <small>{m.sub}</small>
      <b>{m.title}</b>
      {m.body && <p>{m.body}</p>}
    </div>
  );
}

/**
 * Illustrated school TV. `tally` is the small on-air lamp in the top bar; `overlay` sits above
 * the message (e.g. a paused badge); `flash` is a decorative layer animated on each update.
 */
export function TvSet({
  screen = SCREEN,
  tally = 'على الهواء',
  tone = 'live',
  day = 'الأحد',
  time,
  children,
  overlay,
  flash,
  className,
}: {
  screen?: string;
  tally?: ReactNode;
  tone?: 'live' | 'paused' | 'idle';
  day?: string;
  time: ReactNode;
  children: ReactNode;
  overlay?: ReactNode;
  flash?: ReactNode;
  className?: string;
}) {
  return (
    <div className={'home-tv' + (className ? ' ' + className : '')}>
      <div className="home-tv-frame">
        <div className="home-tv-screen">
          {flash}
          <div className="home-tv-top">
            <span>{screen}</span>
            <i className={'home-tally ' + tone}>{tally}</i>
          </div>
          <div className="home-tv-stage">{children}</div>
          <div className="home-tv-bottom">
            <span>{day}</span>
            <span>{time}</span>
          </div>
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
