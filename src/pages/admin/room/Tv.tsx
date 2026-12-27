import type { CSSProperties, ReactNode } from 'react';
import { Screen } from '@/components/Screen';
import { defaultTemplate, type Content, type School, type Template } from '@/lib/types';

/**
 * A television: matte bezel around whatever is shown. The room light behind it takes the
 * content's own background colour (one flat colour, blurred), like a real screen in a dark room.
 */
export function TvFrame({
  glow,
  flight,
  tour,
  className,
  children,
}: {
  glow?: string;
  tour?: string;
  /** This frame is where a publish flight starts. */
  flight?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={'cr-tv' + (className ? ' ' + className : '')}
      data-tour={tour}
      style={glow ? ({ '--cr-glow': glow } as CSSProperties) : undefined}
    >
      <div className="cr-tv-glass" data-fly-from={flight ? '' : undefined}>
        {children}
      </div>
    </div>
  );
}

/** A small, silent, non-interactive picture of a post on a screen. */
export function MiniTv({
  content,
  template,
  school,
}: {
  content: Content;
  template: Partial<Template>;
  school?: School;
}) {
  return (
    <span className="cr-mini" aria-hidden="true" inert>
      <Screen content={content} template={{ ...defaultTemplate, ...template }} school={school} />
    </span>
  );
}
