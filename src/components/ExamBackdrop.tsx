import { memo, type CSSProperties } from 'react';
import type { ExamLook } from '@/lib/examLook';
import '@/exam-backdrop.css';

/** A sine line that repeats every half of its width, so sliding it by 50% never shows a seam. */
const wave = (top: number, height: number) =>
  `M0 ${top} Q150 ${top - height} 300 ${top} ` +
  Array.from({ length: 7 }, (_, index) => `T${600 + index * 300} ${top}`).join(' ') +
  ' V400 H0 Z';
const waves = [wave(120, 90), wave(190, 70), wave(260, 50)];

/** [what, left %, top %, size cqw, seconds]: spread by hand, clear of the middle. */
const symbols = [
  ['+', 6, 16, 7, 17],
  ['π', 22, 64, 9, 23],
  ['÷', 41, 12, 6, 19],
  ['√', 57, 70, 8, 21],
  ['×', 73, 20, 7, 18],
  ['∑', 88, 58, 8, 24],
  ['=', 12, 84, 6, 20],
  ['%', 34, 40, 6, 22],
  ['∞', 66, 44, 8, 26],
  ['−', 92, 86, 6, 16],
] as const;
/** [left %, size cqw, seconds, head start] */
const bubbles = [
  [4, 5, 26, 3],
  [13, 9, 34, 20],
  [23, 4, 22, 11],
  [32, 7, 30, 26],
  [43, 11, 40, 8],
  [54, 5, 25, 17],
  [62, 8, 33, 29],
  [73, 4, 21, 5],
  [81, 10, 38, 22],
  [92, 6, 28, 14],
] as const;

const place = (left: number, top: number, size: number, seconds: number, index: number) =>
  ({
    left: left + '%',
    top: top + '%',
    '--size': size + 'cqw',
    '--time': seconds + 's',
    '--start': -index * 3.7 + 's',
  }) as CSSProperties;

/**
 * The background behind the exam board. Only transform and opacity ever move, so a weak TV can
 * draw it, and it never re-renders with the clock.
 */
export const ExamBackdrop = memo(function ExamBackdrop({
  kind,
  motion,
  image,
}: Pick<ExamLook, 'motion' | 'image'> & { kind: ExamLook['backdrop'] }) {
  if (kind === 'plain' || (kind === 'image' && !image)) return null;
  return (
    <div className="ex-back" data-kind={kind} data-motion={motion} aria-hidden="true">
      {kind === 'waves' &&
        waves.map((path) => (
          <svg key={path} viewBox="0 0 2400 400" preserveAspectRatio="none">
            <path d={path} />
          </svg>
        ))}
      {kind === 'symbols' &&
        symbols.map(([sign, left, top, size, seconds], index) => (
          <i key={sign} style={place(left, top, size, seconds, index)}>
            {sign}
          </i>
        ))}
      {kind === 'bubbles' &&
        bubbles.map(([left, size, seconds, start]) => (
          <i
            key={left}
            style={
              {
                left: left + '%',
                '--size': size + 'cqw',
                '--time': seconds + 's',
                '--start': -start + 's',
                '--rest': start * 1.8,
              } as CSSProperties
            }
          />
        ))}
      {(kind === 'aurora' || kind === 'orbits') && (
        <>
          <i />
          <i />
          <i />
        </>
      )}
      {(kind === 'dots' || kind === 'grid') && <i />}
      {kind === 'image' && <img src={image} alt="" />}
    </div>
  );
});
