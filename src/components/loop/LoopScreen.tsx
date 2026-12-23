import { ZigzagWallpaper } from './ZigzagWallpaper';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
import { DailyMedia } from '../DailyMedia';
import { fitLoopPosition } from '@/lib/loopPositions';
import { loopLayout } from '@/lib/loopLayouts';
import { LoopExtras } from './LoopExtras';
import { loopAppearance, photoRatios, loopSizing } from '@/lib/loopAppearance';
import { BackgroundSlideshow } from '../BackgroundSlideshow';
import type { Content, School, Template } from '@/lib/types';
import {
  defaultLoopSchoolName,
  timetableFor,
  lessonCountdown,
  periodAt,
  recognitionOf,
} from '@/lib/loop';
import { LoopHtmlBlocks, LoopHtmlWallpaper } from './LoopHtmlBlocks';
import { loopHtmlBaseColor } from '@/lib/loopHtml';
import { NewsTicker } from './NewsTicker';
import NativeBackground from './NativeBackground';
import { RecognitionBoard } from './RecognitionBoard';
import { AnimatedClock, SoftTransition } from './SoftTransition';

export function LoopScreen({
  content,
  now,
  template,
  school,
  logo,
  large,
}: {
  content: Content;
  now: Date;
  template: Template;
  school: School;
  logo?: string;
  large: boolean;
}) {
  const countdown = lessonCountdown(now, timetableFor(template));
  const period = periodAt(now, timetableFor(template), template);
  const animate = template.animateClock !== false;
  const palette = loopAppearance(template.loopAppearance);
  const board = recognitionOf(template);
  const layout = loopLayout(template.loopLayout);
  const chosenShape = ['rounded', 'rectangle', 'circle', 'oval'].includes(
    template.centerPhoto?.shape || '',
  )
    ? template.centerPhoto!.shape
    : 'rounded';
  const shape = layout.mix ? 'rounded' : chosenShape;
  const ratio =
    shape === 'circle'
      ? 1
      : photoRatios[template.centerPhoto?.ratio as keyof typeof photoRatios] || 16 / 9;
  const appearance = Object.fromEntries(
    Object.entries(palette).map(([key, value]) => ['--loop-' + key, value]),
  );
  const boardVisible =
    board.enabled && (board.source === 'qudrat-pro' || board.students.some((s) => s.name.trim()));
  const sizing = loopSizing(template, board.width || 27, boardVisible);
  const hasExtras = !!(
    template.loopExtras?.topic ||
    template.loopExtras?.announcement ||
    (template.loopExtras?.qr && content.qr) ||
    template.loopExtras?.schedule
  );
  const positionStyle = Object.fromEntries(
    Object.entries(template.loopPositions || {}).flatMap(([key, value]) =>
      Object.entries(fitLoopPosition(value)).map(([axis, n]) => [
        '--position-' + key + '-' + axis,
        n + '%',
      ]),
    ),
  );
  const layoutStyle = Object.fromEntries(
    (['clock', 'photo', 'board'] as const).flatMap((key) => {
      const r = layout[key];
      // Extra cards take the space below: mixes shrink around a higher middle, others keep their top.
      const h = Math.min(r.h, 44);
      const cut = key === 'photo' ? r.w - h : 0;
      const fitted = !hasExtras
        ? r
        : layout.mix
          ? { x: r.x + cut / 2, y: 46 - h / 2, w: r.w - cut, h }
          : { ...r, h: 44 };
      return Object.entries(fitted).map(([axis, value]) => [
        '--layout-' + key + '-' + axis,
        value + '%',
      ]);
    }),
  );
  const htmlWallpaper =
    template.loopBackdrop === 'html' ? template.loopWallpaperHtml?.html.trim() || '' : '';
  const schoolName =
    template.loopSchoolName?.trim() ||
    (template.loopBranding === 'school' ? school.name : defaultLoopSchoolName);
  const htmlFields: Record<string, string> =
    template.loopHtml?.length || template.loopBackdrop === 'html'
      ? {
          time: now.toLocaleTimeString('ar-SA', {
            timeZone: 'Asia/Riyadh',
            hour: '2-digit',
            minute: '2-digit',
          }),
          date: now.toLocaleDateString('ar-SA-u-ca-gregory', {
            timeZone: 'Asia/Riyadh',
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }),
          hijri: now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', {
            timeZone: 'Asia/Riyadh',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
          school: schoolName,
          period: period.label,
          periodDetail: period.detail,
          countdown: countdown?.label || '',
        }
      : {};
  return (
    <div
      style={
        {
          ...appearance,
          ...layoutStyle,
          ...positionStyle,
          '--position-school-font':
            Math.max(0.6, Math.min(5, (template.loopPositions?.school?.h || 6) * 0.32)) + 'cqw',
          '--position-clock-font':
            Math.max(2, Math.min(8, (template.loopPositions?.clock?.w || 25) * 0.2)) + 'cqw',
          // HTML wallpaper: its own color from the first frame, never the default wallpaper.
          ...(htmlWallpaper ? { backgroundColor: loopHtmlBaseColor(htmlWallpaper) } : {}),
          backgroundImage: template.backgroundImage
            ? `url(${template.backgroundImage})`
            : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          '--center-ratio': ratio,
          '--center-width': sizing.width + 'cqw',
          '--center-x': sizing.x + '%',
          '--clock-text-scale': Math.max(60, Math.min(180, template.clockTextScale || 100)) / 100,
          '--board-text-scale': Math.max(60, Math.min(180, template.boardTextScale || 100)) / 100,
          '--clock-scale': sizing.clockScale,
          '--board-scale': sizing.boardScale,
          '--brand-filter':
            // Logos sit on the wallpaper's field color (palette text) in the school wallpaper.
            luminance(template.loopBackdrop === 'zigzag' ? palette.text : palette.background) < 0.35
              ? 'brightness(0) invert(1)'
              : 'none',
        } as import('react').CSSProperties
      }
      className={
        'screen screen-loop ' + (large ? 'large' : '') + (boardVisible ? ' has-recognition' : '')
      }
      dir="rtl"
      data-clock-face={!!layout.clockFaceOnly}
      data-custom={!!template.loopPositions}
      data-positions={Object.keys(template.loopPositions || {}).join(' ')}
      data-layout={layout.id}
      data-mix={!!layout.mix}
      data-backdrop={template.loopBackdrop || 'waves'}
      data-extras={
        !!(
          template.loopExtras?.topic ||
          template.loopExtras?.announcement ||
          (template.loopExtras?.qr && content.qr) ||
          template.loopExtras?.schedule
        )
      }
      data-cards={template.loopCardStyle || 'soft'}
      data-hidden={(template.loopHidden || []).join(' ')}
      data-slideshow={
        !!(
          template.backgroundImage ||
          (template.slideshow?.enabled && template.slideshow.images.length)
        )
      }
    >
      <BackgroundSlideshow template={template} />
      <LoopHtmlBlocks blocks={template.loopHtml} layer="back" fields={htmlFields} />
      {!!template.loopTexts?.length && (
        <div className="loop-texts">
          {template.loopTexts.map((t) => (
            <div
              key={t.id}
              data-text-id={t.id}
              dir="auto"
              style={{
                left: t.x + '%',
                top: t.y + '%',
                width: t.width + '%',
                fontFamily: `'${t.font}', 'Cairo', sans-serif`,
                fontSize: t.size + 'cqw',
                fontWeight: t.weight,
                color: t.color,
                textAlign: t.align,
              }}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
      <div className="loop-decoration" aria-hidden="true">
        {template.loopBackdrop === 'zigzag' && <ZigzagWallpaper />}
        {htmlWallpaper && (
          <LoopHtmlWallpaper html={template.loopWallpaperHtml!.html} fields={htmlFields} />
        )}
        {template.loopBackdrop === 'school-video' && (
          <video
            className="school-video-wallpaper"
            src="/transitions/loop.mp4"
            autoPlay
            muted
            loop
            playsInline
          />
        )}
      </div>
      <NativeBackground
        name={schoolName}
        customLogo={logo}
        pairedBranding={template.loopBranding !== 'school'}
        uiScale={Math.max(0.75, Math.min(1.1, (Number(template.loopScale) || 100) / 100))}
      >
        {layout.showClock !== false && (
          <section className="loop-clock-panel" aria-label="الساعة والحصة الحالية">
            <p>الوقت الآن · جدة</p>
            <AnimatedClock now={now} animate={animate} />
            <p className="loop-date">
              {now.toLocaleDateString('ar-SA-u-ca-gregory', {
                timeZone: 'Asia/Riyadh',
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            {template.loopExtras?.hijri && (
              <p className="loop-hijri">
                {now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', {
                  timeZone: 'Asia/Riyadh',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            )}
            {!layout.clockFaceOnly && (
              <div className="loop-period">
                <small>يومنا الدراسي</small>
                <h2>
                  <SoftTransition value={period.label} animate={animate} />
                </h2>
                <p dir={/^\d/.test(period.detail) ? 'ltr' : 'rtl'}>
                  <SoftTransition value={period.detail} animate={animate} />
                </p>
                {countdown && (
                  <div
                    key={period.label + period.detail}
                    className="lesson-countdown"
                    aria-label={'المتبقي من ' + period.label}
                  >
                    <div>
                      <small>المتبقي من {period.label}</small>
                      <span dir="ltr">{countdown.label}</span>
                    </div>
                    <progress
                      aria-label={'تقدم ' + period.label}
                      max={countdown.duration}
                      value={countdown.duration - countdown.remaining}
                    />
                  </div>
                )}
              </div>
            )}
          </section>
        )}
        {layout.showPhoto !== false &&
          !template.loopHidePhoto &&
          template.centerSlideshow?.enabled &&
          template.centerSlideshow.images.length > 0 && (
            <section
              className={'loop-center-slideshow shape-' + shape}
              aria-label="عرض صور وسط الشاشة"
            >
              <BackgroundSlideshow template={{ slideshow: template.centerSlideshow }} />
            </section>
          )}
        {layout.showPhoto !== false &&
          !template.loopHidePhoto &&
          content.image &&
          !(template.centerSlideshow?.enabled && template.centerSlideshow.images.length > 0) && (
            <section
              className={'loop-center-slideshow loop-center-media shape-' + shape}
              aria-label="وسائط خلفية الحصص"
            >
              <DailyMedia
                src={content.image}
                type={content.imageType}
                large={large}
                sound={content.videoSound}
                fit={template.fit}
                crop={content.imageCrop}
              />
            </section>
          )}
        {layout.showBoard !== false && <RecognitionBoard board={recognitionOf(template)} />}
        <LoopExtras template={template} content={content} now={now} />
      </NativeBackground>
      <LoopHtmlBlocks blocks={template.loopHtml} layer="front" fields={htmlFields} />
      <NewsTicker settings={template.news} now={now} />
    </div>
  );
}
