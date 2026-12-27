import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Copy,
  Minus,
  PanelTop,
  Plus,
  Trash2,
  Upload,
  UserCheck,
  UsersRound,
} from 'lucide-react';
import {
  EXAM_LIMIT,
  attendance,
  examOf,
  examReady,
  newCommittee,
  newExamBoard,
  nextExamDay,
  timeRange,
  type ExamBoard,
  type ExamCommittee,
} from '@/lib/exam';
import { initialContent, riyadhToday } from '@/lib/types';
import { useAdmin } from '../store';
import { Card, FoldCard, Switch } from './Card';
import { useRoom } from './context';
import { count, dayNumber, daysFrom, num, shortDate, weekday } from './words';

const subjects = [
  'الرياضيات',
  'الفيزياء',
  'الكيمياء',
  'الأحياء',
  'علوم الأرض والفضاء',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'الدراسات الإسلامية',
  'الدراسات الاجتماعية',
  'التقنية الرقمية',
  'التفكير الناقد',
];
const minutesWords = ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'] as const;

/** Digits as people type them here, Arabic or Latin. Empty means «not set». */
const toNumber = (text: string, max: number) => {
  const latin = text.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const value = latin.replace(/\D/g, '');
  return value ? Math.min(max, Number(value)) : null;
};

/** Gives the draft a board as soon as the mode needs one, without counting it as an edit. */
export function useExamDraft(on: boolean) {
  const { data, content, setContent, dirty } = useAdmin();
  useEffect(() => {
    if (!on || !data || examOf(content)) return;
    const last = [data.current, ...data.history].map((post) => examOf(post?.content)).find(Boolean);
    const today = riyadhToday();
    setContent({ ...content, exam: last ? nextExamDay(last, today) : newExamBoard(today) }, dirty);
  });
}

/** Today's tools in exam mode: the day, its committees with attendance, header and signature. */
export function ExamCards() {
  const { content, edit } = useAdmin();
  const board = examOf(content);
  if (!board) return null;
  const change = (patch: Partial<ExamBoard>) => edit('exam', { ...board, ...patch });
  return (
    <>
      <DayCard board={board} />
      {/* A new day starts from its first committee. */}
      <CommitteesCard key={board.date} board={board} change={change} />
      <HeaderCard board={board} change={change} />
    </>
  );
}

function DayCard({ board }: { board: ExamBoard }) {
  const { data, content, dirty, edit, setContent } = useAdmin();
  const { ask } = useRoom();
  const today = riyadhToday();
  /** The newest published or scheduled post holding that day's board. */
  const saved = (date: string) =>
    [data?.current, ...(data?.schedule || []), ...(data?.history || [])]
      .filter((post) => examOf(post?.content)?.date === date)
      .sort((a, b) => b!.created_at.localeCompare(a!.created_at))[0];
  const open = async (date: string) => {
    if (!date || date === board.date) return;
    const here = JSON.stringify(examOf(saved(board.date)?.content));
    if (
      dirty &&
      examReady(content) &&
      here !== JSON.stringify(board) &&
      !(await ask({
        title: `تعديلات ${shortDate(board.date)} لم تُنشر`,
        text: 'انشرها أو جدولها أولًا لتجدها عند العودة. الانتقال إلى يوم آخر الآن سيتجاهلها.',
        action: 'تجاهل وانتقل',
        danger: true,
      }))
    )
      return;
    const post = saved(date);
    if (post) setContent({ ...initialContent, ...post.content }, false);
    else edit('exam', nextExamDay(board, date));
  };
  // Today, then the coming school days (Friday and Saturday are off).
  const days = daysFrom(0, 8)
    .filter((day, index) => !index || ![5, 6].includes(new Date(day + 'T12:00:00Z').getUTCDay()))
    .slice(0, 5);
  return (
    <Card id="exam-day" title="يوم الاختبار" icon={CalendarDays}>
      {board.date < today && (
        <div className="cr-callout">
          <CalendarDays size={22} aria-hidden="true" />
          <div>
            <b>هذه لوحة يوم {shortDate(board.date)}</b>
            <p>
              ابدأ يومًا جديدًا: تبقى اللجان والأوقات وأعداد الطلاب، وتُكتب المواد والغياب من جديد.
            </p>
          </div>
          <div className="cr-callout-actions">
            <button type="button" className="cr-btn primary" onClick={() => void open(today)}>
              ابدأ لوحة اليوم
            </button>
          </div>
        </div>
      )}
      <div className="cr-quick-days" role="group" aria-label="أيام الاختبارات">
        {days.map((day, index) => (
          <button
            key={day}
            type="button"
            aria-pressed={board.date === day}
            aria-label={shortDate(day) + (saved(day) ? '، لها لوحة محفوظة' : '')}
            onClick={() => void open(day)}
          >
            <small>{index ? weekday(day) : 'اليوم'}</small>
            <b>{dayNumber(day)}</b>
            {saved(day) && <i aria-hidden="true" />}
          </button>
        ))}
      </div>
      <label className="cr-line-field">
        أو تاريخ آخر
        <input
          type="date"
          aria-label="تاريخ الاختبار"
          value={board.date}
          onChange={(event) => void open(event.target.value)}
        />
      </label>
      {board.date > today && (
        <p className="cr-note">
          تجهّز الآن لوحة {shortDate(board.date)}. اضغط «جدولة» لتظهر وحدها في يومها.
        </p>
      )}
    </Card>
  );
}

function CommitteesCard({
  board,
  change,
}: {
  board: ExamBoard;
  change: (patch: Partial<ExamBoard>) => void;
}) {
  const { ask } = useRoom();
  const { notify } = useAdmin();
  const [chosen, setChosen] = useState('');
  const committees = board.committees;
  const at = Math.max(
    0,
    committees.findIndex((committee) => committee.id === chosen),
  );
  const current = committees[at];
  const update = (patch: Partial<ExamCommittee>) =>
    change({
      committees: committees.map((item, index) => (index === at ? { ...item, ...patch } : item)),
    });
  const add = () => {
    const next = newCommittee(committees.length + 1, committees.at(-1));
    change({ committees: [...committees, next] });
    setChosen(next.id);
  };
  const remove = async () => {
    const { present, absent } = attendance(current);
    if (
      (current.subject || present !== null || absent !== null) &&
      !(await ask({
        title: `حذف لجنة ${current.name}؟`,
        text: 'تُحذف مادتها وحضورها من هذه اللوحة، ولا يتغير التلفاز حتى تنشر.',
        action: 'حذف اللجنة',
        danger: true,
      }))
    )
      return;
    change({ committees: committees.filter((item) => item.id !== current.id) });
    setChosen('');
  };
  const copy = () => {
    const { subject, period, start, minutes } = current;
    change({
      committees: committees.map((item) => ({ ...item, subject, period, start, minutes })),
    });
    notify('تم نسخ المادة والوقت إلى كل اللجان.');
  };
  return (
    <Card
      id="exam-halls"
      title="اللجان"
      icon={UsersRound}
      tour="editor"
      aside={
        <button
          type="button"
          className="cr-btn compact"
          disabled={committees.length >= EXAM_LIMIT}
          onClick={add}
        >
          <Plus size={17} aria-hidden="true" />
          لجنة
        </button>
      }
    >
      {current ? (
        <>
          <div className="cr-halls" role="group" aria-label="اختر اللجنة">
            {committees.map((committee, index) => {
              const { absent } = attendance(committee);
              return (
                <button
                  key={committee.id}
                  type="button"
                  aria-pressed={index === at}
                  onClick={() => setChosen(committee.id)}
                >
                  <b>{committee.name || num(index + 1)}</b>
                  <small>{absent === null ? 'لم يُسجَّل' : `غياب ${num(absent)}`}</small>
                </button>
              );
            })}
          </div>
          <Committee
            key={current.id}
            committee={current}
            update={update}
            onCopy={committees.length > 1 ? copy : undefined}
            onRemove={() => void remove()}
          />
        </>
      ) : (
        <p className="cr-note">أضف لجنة لتبدأ لوحة الاختبارات.</p>
      )}
    </Card>
  );
}

function Committee({
  committee,
  update,
  onCopy,
  onRemove,
}: {
  committee: ExamCommittee;
  update: (patch: Partial<ExamCommittee>) => void;
  onCopy?: () => void;
  onRemove: () => void;
}) {
  const [names, setNames] = useState(committee.absentees.join('\n'));
  const { present, absent } = attendance(committee);
  const named = committee.absentees.length;
  const setAbsent = (value: number | null) =>
    update({ absent: value === null ? null : Math.max(named, value) });
  return (
    <div className="cr-hall">
      <div className="cr-field">
        <label htmlFor="exam-subject">المادة</label>
        <input
          id="exam-subject"
          className="cr-title-input"
          list="exam-subjects"
          maxLength={80}
          value={committee.subject}
          placeholder="مثال: الفيزياء"
          onChange={(event) => update({ subject: event.target.value })}
        />
        <datalist id="exam-subjects">
          {subjects.map((subject) => (
            <option key={subject} value={subject} />
          ))}
        </datalist>
      </div>
      <div className="cr-pair">
        <label>
          البداية
          <input
            type="time"
            value={committee.start}
            onChange={(event) => update({ start: event.target.value })}
          />
        </label>
        <label>
          المدة بالدقائق
          <input
            inputMode="numeric"
            value={committee.minutes === null ? '' : num(committee.minutes)}
            onChange={(event) => update({ minutes: toNumber(event.target.value, 600) })}
          />
        </label>
      </div>
      <div className="cr-hall-time">
        <p className="cr-note" role="status">
          {committee.start && committee.minutes
            ? `${timeRange(committee)} · ${count(committee.minutes, minutesWords)}`
            : 'حدّد البداية والمدة ليعمل المؤقت.'}
        </p>
        <button
          type="button"
          className="cr-btn compact"
          disabled={!committee.minutes}
          onClick={() => update({ minutes: Math.min(600, (committee.minutes || 0) + 5) })}
        >
          <Plus size={16} aria-hidden="true" />
          تمديد ٥ دقائق
        </button>
      </div>
      <div className="cr-pair">
        <label>
          الفترة
          <input
            maxLength={30}
            value={committee.period}
            onChange={(event) => update({ period: event.target.value })}
          />
        </label>
        <label>
          اسم اللجنة أو رقمها
          <input
            maxLength={40}
            value={committee.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </label>
      </div>
      {onCopy && (
        <button type="button" className="cr-btn" disabled={!committee.subject} onClick={onCopy}>
          <Copy size={17} aria-hidden="true" />
          نفس المادة والوقت لكل اللجان
        </button>
      )}

      <div className="cr-hall-people" role="group" aria-labelledby="exam-people">
        <header>
          <h3 id="exam-people">الحضور</h3>
          <span role="status">
            {absent === null
              ? 'لم يُسجَّل بعد'
              : present === null
                ? `غياب ${num(absent)}`
                : `حضر ${num(present)} · غاب ${num(absent)}`}
          </span>
        </header>
        <div className="cr-pair">
          <label>
            عدد طلاب اللجنة
            <input
              inputMode="numeric"
              value={committee.students === null ? '' : num(committee.students)}
              placeholder="مثال: ٢٥"
              onChange={(event) => update({ students: toNumber(event.target.value, 999) })}
            />
          </label>
          <div className="cr-step-field">
            <label htmlFor="exam-absent">الغياب</label>
            <div className="cr-stepper">
              <button
                type="button"
                className="cr-icon"
                aria-label="غائب أقل"
                disabled={!absent || absent <= named}
                onClick={() => setAbsent((absent || 0) - 1)}
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <input
                id="exam-absent"
                inputMode="numeric"
                value={absent === null ? '' : num(absent)}
                placeholder="—"
                onChange={(event) => setAbsent(toNumber(event.target.value, 999))}
              />
              <button
                type="button"
                className="cr-icon"
                aria-label="غائب آخر"
                onClick={() => setAbsent((absent || 0) + 1)}
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
        {absent === null && (
          <button type="button" className="cr-btn" onClick={() => setAbsent(0)}>
            <UserCheck size={17} aria-hidden="true" />
            الجميع حاضرون
          </button>
        )}
        <label>
          أسماء الغائبين
          <textarea
            rows={3}
            value={names}
            placeholder={'اسم في كل سطر'}
            onChange={(event) => {
              setNames(event.target.value);
              const absentees = event.target.value
                .split('\n')
                .map((name) => name.trim().slice(0, 60))
                .filter(Boolean);
              // A number that only counted the names keeps following them.
              const follows = committee.absent !== null && committee.absent <= named;
              update({ absentees, ...(follows ? { absent: absentees.length } : {}) });
            }}
          />
        </label>
      </div>
      <button type="button" className="cr-btn danger" onClick={onRemove}>
        <Trash2 size={17} aria-hidden="true" />
        حذف اللجنة
      </button>
    </div>
  );
}

function HeaderCard({
  board,
  change,
}: {
  board: ExamBoard;
  change: (patch: Partial<ExamBoard>) => void;
}) {
  const { chooseImage } = useAdmin();
  return (
    <FoldCard
      id="exam-header"
      title="العنوان والشعارات والتوقيع"
      icon={PanelTop}
      value={board.head || 'اكتب اسم رئيس اللجنة'}
    >
      <div className="cr-form">
        <label>
          عنوان اللوحة
          <input
            maxLength={80}
            value={board.title}
            onChange={(event) => change({ title: event.target.value })}
          />
        </label>
        <label>
          العام
          <input
            maxLength={30}
            value={board.year}
            onChange={(event) => change({ year: event.target.value })}
          />
        </label>
        <label>
          صفة الموقّع
          <input
            maxLength={80}
            value={board.headRole}
            onChange={(event) => change({ headRole: event.target.value })}
          />
        </label>
        <label>
          اسم الموقّع
          <input
            maxLength={80}
            value={board.head}
            placeholder="مثال: د. محمد"
            onChange={(event) => change({ head: event.target.value })}
          />
        </label>
        <div className="cr-logo">
          <span className="cr-logo-view">
            {board.logo ? (
              <img src={board.logo} alt="الشعار الثاني" />
            ) : (
              <Upload size={22} aria-hidden="true" />
            )}
          </span>
          <div>
            <b>الشعار الثاني</b>
            <small>
              {board.logo ? 'يظهر يسار أعلى اللوحة.' : 'يظهر شعار المدرسة مكانه حتى ترفع شعارًا.'}
            </small>
          </div>
          <button type="button" className="cr-btn" onClick={() => chooseImage('examLogo')}>
            {board.logo ? 'تغيير' : 'رفع'}
          </button>
          {board.logo && (
            <button
              type="button"
              className="cr-icon danger"
              aria-label="إزالة الشعار الثاني"
              onClick={() => change({ logo: '' })}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <Switch
        label="شعار وزارة التعليم"
        checked={board.ministry}
        onChange={(ministry) => change({ ministry })}
      />
      <Switch
        label="أسماء الغائبين على الشاشة"
        hint="أوقفه ليظهر العدد فقط."
        checked={board.showNames}
        onChange={(showNames) => change({ showNames })}
      />
    </FoldCard>
  );
}
