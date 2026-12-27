import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Blend,
  Eye,
  ImageUp,
  Palette,
  RotateCcw,
  Sparkles,
  Timer,
  TriangleAlert,
  Waves,
} from 'lucide-react';
import { ExamBackdrop } from '@/components/ExamBackdrop';
import { ExamScreen } from '@/components/ExamScreen';
import { examOf, newExamBoard, type ExamBoard } from '@/lib/exam';
import {
  BACKDROPS,
  EXAM_COLORS,
  EXAM_FONTS,
  MOTIONS,
  ROW_STYLES,
  TIMERS,
  examColors,
  examLook,
  examStyles,
  hardToRead,
  isLight,
  withStyle,
  type ExamLook,
} from '@/lib/examLook';
import { loopPalettePresets } from '@/lib/loopAppearance';
import { defaultSchool, riyadhToday, type Content, type Template } from '@/lib/types';
import { useAdmin } from '../store';
import { Card, FoldCard, Switch } from './Card';
import { DesignDock } from './DesignDock';
import { Stage } from './Stage';
import { TvFrame } from './Tv';
import { num } from './words';

/** Times that show every state of the timer at nine o'clock. */
const SAMPLE = [
  ['الرياضيات', '08:12', 120, 25, 2, ['أحمد خالد', 'سعد العتيبي']],
  ['الفيزياء', '07:33', 90, 24, 0, []],
  ['الكيمياء', '09:25', 90, 22, null, []],
  ['اللغة الإنجليزية', '08:00', 60, 27, 1, ['ماجد المالكي']],
] as const;

/** The screen's own committees and subjects, at sample times: exams rarely run while designing. */
function sampleBoard(own: ExamBoard | null): ExamBoard {
  const board = own?.committees.length ? own : newExamBoard(riyadhToday());
  return {
    ...board,
    date: riyadhToday(),
    committees: board.committees.map((committee, index) => {
      const [subject, start, minutes, students, absent, absentees] = SAMPLE[index % SAMPLE.length];
      const taken = committee.absent !== null || committee.absentees.length > 0;
      return {
        ...committee,
        subject: committee.subject || subject,
        start,
        minutes,
        students: committee.students ?? students,
        absent: taken ? committee.absent : absent,
        absentees: taken ? committee.absentees : [...absentees],
      };
    }),
  };
}

/** A clock that starts at nine whenever the page opens, and then runs normally. */
function useSampleClock() {
  const opened = useRef(Date.now());
  const [now, setNow] = useState(opened.current);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return new Date(Date.parse(riyadhToday() + 'T09:00:00+03:00') + now - opened.current);
}

/** «التصميم» › «الاختبارات»: how the exam board looks. What it says is written on «اليوم». */
export function ExamDesign() {
  const { data, content, template, setTemplate, saveDesign, chooseImage, busy } = useAdmin();
  const now = useSampleClock();
  const look = examLook(template.examLook);
  const colors = examColors(look, template);
  const change = (patch: Partial<ExamLook>) =>
    setTemplate((t) => ({ ...t, examLook: { ...examLook(t.examLook), ...patch } }));
  const own = examOf(content);
  const sample = useMemo<Content>(() => ({ ...content, exam: sampleBoard(own) }), [content]);
  const hard = hardToRead(look, colors);
  const school = data?.school || defaultSchool;
  const preview = (
    <ExamScreen content={sample} template={template} school={school} now={now} large={false} />
  );
  return (
    <div className="cr-studio">
      <Stage label="معاينة تصميم الاختبارات">
        <TvFrame glow={colors.background}>{preview}</TvFrame>
        <DesignDock
          label="حفظ تصميم الاختبارات"
          preview={preview}
          onSave={() => void saveDesign()}
        />
      </Stage>
      <section className="cr-panel" aria-label="تصميم لوحة الاختبارات">
        <div className="cr-panel-head">
          <h2>تصميم لوحة الاختبارات</h2>
          <p>
            ابدأ بنمط جاهز ثم غيّر ما تريد. يبقى التصميم كما هو كل يوم، والأوقات في المعاينة تجريبية
            لترى المؤقت في كل حالاته.
          </p>
        </div>
        <Card id="exam-styles" title="أنماط جاهزة" icon={Sparkles}>
          <div className="cr-looks" role="group" aria-label="أنماط جاهزة">
            {examStyles.map((style) => {
              const next = withStyle(look, style.look);
              return (
                <button
                  key={style.id}
                  type="button"
                  aria-pressed={JSON.stringify(next) === JSON.stringify(look)}
                  onClick={() => change(next)}
                >
                  <LookPicture look={next} template={template} />
                  <b>{style.name}</b>
                </button>
              );
            })}
          </div>
        </Card>

        <FoldCard id="exam-colors" title="الألوان" icon={Palette} value="لوحات جاهزة ولون لكل جزء">
          <div className="cr-palettes" role="group" aria-label="لوحات الألوان">
            {loopPalettePresets.map(({ id, name, colors: palette }) => (
              <button
                key={id}
                type="button"
                aria-label={'ألوان ' + name}
                title={name}
                style={{ background: palette.background }}
                onClick={() =>
                  change({
                    background: palette.background,
                    text: palette.text,
                    accent: palette.accent,
                    row: palette.widget,
                    band: isLight(palette.background) ? palette.text : palette.accent,
                    bandText: '',
                    warn: '',
                  })
                }
              >
                <i style={{ background: palette.text }} />
                <i style={{ background: palette.accent }} />
                <i style={{ background: palette.widget }} />
              </button>
            ))}
          </div>
          {EXAM_COLORS.map(([key, label]) => (
            <div className="cr-color" key={key}>
              <label>
                {label}
                <input
                  type="color"
                  aria-label={label}
                  value={colors[key]}
                  onChange={(event) => change({ [key]: event.target.value })}
                />
              </label>
              <button
                type="button"
                className="cr-icon"
                aria-label={`${label}: لون تلقائي`}
                title="لون تلقائي"
                disabled={!look[key]}
                onClick={() => change({ [key]: '' })}
              >
                <RotateCcw size={17} aria-hidden="true" />
              </button>
            </div>
          ))}
          {hard.length > 0 && (
            <p className="cr-note warn" role="status">
              <TriangleAlert size={16} aria-hidden="true" /> صعب القراءة من بعيد: {hard.join('، ')}.
              اختر لونًا أغمق أو أفتح.
            </p>
          )}
        </FoldCard>

        <FoldCard
          id="exam-clear"
          title="الشفافية وشكل الصفوف"
          icon={Blend}
          value={look.clearRows ? `شفافية ${num(look.clearRows)}٪` : 'بلا شفافية'}
        >
          <Choices
            label="شكل الصفوف"
            options={ROW_STYLES}
            value={look.rows}
            onChange={(rows) => change({ rows })}
          />
          <Slider
            label="شفافية الصفوف"
            value={look.clearRows}
            max={100}
            onChange={(clearRows) => change({ clearRows })}
          />
          <Slider
            label="شفافية عمود اللجان"
            value={look.clearBand}
            max={100}
            onChange={(clearBand) => change({ clearBand })}
          />
          <Slider
            label="شفافية الأعلى والأسفل"
            value={look.clearHead}
            max={100}
            onChange={(clearHead) => change({ clearHead })}
          />
          {look.backdrop === 'plain' && (
            <p className="cr-note">تظهر الشفافية عندما تختار خلفية متحركة أو صورة.</p>
          )}
        </FoldCard>

        <FoldCard
          id="exam-backdrop"
          title="الخلفية المتحركة"
          icon={Waves}
          value={BACKDROPS.find(([id]) => id === look.backdrop)![1]}
        >
          <div className="cr-backs" role="group" aria-label="نوع الخلفية">
            {BACKDROPS.map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={look.backdrop === id}
                onClick={() => {
                  change({
                    backdrop: id,
                    // On a solid board nothing of it would show: open the way a little.
                    ...(id !== 'plain' && !look.clearRows && !look.clearHead
                      ? { clearRows: 40, clearHead: 100 }
                      : {}),
                  });
                  if (id === 'image' && !look.image) chooseImage('examBackground');
                }}
              >
                <LookPicture
                  look={{ ...look, backdrop: id, strength: 100 }}
                  template={template}
                  bare
                />
                <b>{name}</b>
              </button>
            ))}
          </div>
          {look.backdrop === 'image' && (
            <button
              type="button"
              className="cr-btn"
              disabled={busy}
              onClick={() => chooseImage('examBackground')}
            >
              <ImageUp size={18} aria-hidden="true" />
              {look.image ? 'تغيير الصورة' : 'رفع صورة'}
            </button>
          )}
          {look.backdrop !== 'plain' && (
            <>
              <Choices
                label="سرعة الحركة"
                options={MOTIONS}
                value={look.motion}
                onChange={(motion) => change({ motion })}
              />
              <Slider
                label="وضوح الخلفية"
                value={look.strength}
                min={10}
                max={100}
                onChange={(strength) => change({ strength })}
              />
            </>
          )}
        </FoldCard>

        <FoldCard
          id="exam-timer"
          title="المؤقت"
          icon={Timer}
          value={TIMERS.find(([id]) => id === look.timer)![1]}
        >
          <Choices
            label="شكل المؤقت"
            options={TIMERS}
            value={look.timer}
            onChange={(timer) => change({ timer })}
          />
          <Slider
            label="حجم المؤقت"
            value={look.timerSize}
            min={80}
            max={130}
            onChange={(timerSize) => change({ timerSize })}
          />
          <Slider
            label="تلوين الدقائق الأخيرة"
            value={look.warnMinutes}
            max={30}
            step={1}
            show={(value) => (value ? `آخر ${num(value)} د` : 'بلا تلوين')}
            onChange={(warnMinutes) => change({ warnMinutes })}
          />
          <Switch
            label="نبض في الدقائق الأخيرة"
            checked={look.pulse}
            disabled={!look.warnMinutes}
            onChange={(pulse) => change({ pulse })}
          />
          <Switch
            label="إظهار الثواني"
            hint="تظهر دائمًا في الدقائق الأخيرة."
            checked={look.seconds}
            onChange={(seconds) => change({ seconds })}
          />
          {['digits', 'boxes'].includes(look.timer) && (
            <Switch
              label="خط الوقت أسفل كل لجنة"
              checked={look.timeLine}
              onChange={(timeLine) => change({ timeLine })}
            />
          )}
        </FoldCard>

        <FoldCard
          id="exam-shown"
          title="ما يظهر على اللوحة"
          icon={Eye}
          value="الخط والأعمدة والتواريخ"
        >
          <label className="cr-line-field">
            الخط
            <select
              value={look.font}
              onChange={(event) => change({ font: event.target.value as ExamLook['font'] })}
            >
              {EXAM_FONTS.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {(
            [
              ['hours', 'وقت البداية والنهاية'],
              ['period', 'الفترة'],
              ['attendance', 'عدد الحضور والغياب'],
              ['gregorian', 'التاريخ الميلادي'],
              ['clock', 'الساعة أسفل اللوحة'],
            ] as const
          ).map(([key, label]) => (
            <Switch
              key={key}
              label={label}
              checked={look[key]}
              onChange={(on) => change({ [key]: on })}
            />
          ))}
          <p className="cr-note">أسماء الغائبين والشعارات والعنوان من صفحة «اليوم».</p>
        </FoldCard>
      </section>
    </div>
  );
}

/** A small still drawing of a look: its background, and (unless `bare`) its rows. */
function LookPicture({
  look,
  template,
  bare,
}: {
  look: ExamLook;
  template: Template;
  bare?: boolean;
}) {
  const colors = examColors(look, template);
  return (
    <span
      className="cr-look"
      data-rows={look.rows}
      aria-hidden="true"
      inert
      style={
        {
          background: colors.background,
          '--ex-accent': colors.accent,
          '--ex-band-fill': colors.band,
          '--ex-strength': look.strength / 100,
          '--row': `color-mix(in srgb, ${colors.row} ${100 - look.clearRows}%, transparent)`,
          '--band': `color-mix(in srgb, ${colors.band} ${100 - look.clearBand}%, transparent)`,
          '--ink': colors.text,
        } as CSSProperties
      }
    >
      <ExamBackdrop kind={look.backdrop} motion="normal" image={look.image} />
      {bare && look.backdrop === 'image' && !look.image && <ImageUp size={20} />}
      {!bare &&
        [1, 2, 3].map((row) => (
          <i key={row}>
            <u />
            <s data-face={look.timer} />
          </i>
        ))}
    </span>
  );
}

function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="cr-choice">
      <b>{label}</b>
      <div className="cr-segments" role="group" aria-label={label}>
        {options.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min = 0,
  max,
  step = 5,
  show = (at) => num(at) + '٪',
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  show?: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="cr-slider">
      <span>
        <b>{label}</b>
        <output>{show(value)}</output>
      </span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={show(value)}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
