import { useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  Clock3,
  Copy,
  Minus,
  Palette,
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
  nextExamDay,
  timeRange,
  type ExamBoard,
  type ExamCommittee,
} from '@/lib/exam';
import { initialContent, riyadhToday } from '@/lib/types';
import { useAuth } from '@/lib/auth';
import { examSubjects, savedExam } from '../examDraft';
import { useAdmin } from '../store';
import { Card, FoldCard, Switch } from './Card';
import { useRoom } from './context';
import { count, dayNumber, daysFrom, num, shortDate, weekday } from './words';

const minutesWords = ['دقيقة واحدة', 'دقيقتان', 'دقائق', 'دقيقة'] as const;

/** Digits as people type them here, Arabic or Latin. Empty means «not set». */
const toNumber = (text: string, max: number) => {
  const latin = text.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const value = latin.replace(/\D/g, '');
  return value ? Math.min(max, Number(value)) : null;
};

/** Today's tools in exam mode: the day, committees and subjects, times and attendance, header. */
export function ExamCards() {
  const { content, edit, setTab } = useAdmin();
  const { permissions } = useAuth();
  const [chosen, setChosen] = useState('');
  const board = examOf(content);
  if (!board) return null;
  const change = (patch: Partial<ExamBoard>) => edit('exam', { ...board, ...patch });
  return (
    <>
      <DayCard board={board} />
      <NamesCard board={board} change={change} onAdd={setChosen} />
      <CommitteesCard board={board} change={change} chosen={chosen} setChosen={setChosen} />
      <HeaderCard board={board} change={change} />
      {permissions.admin && (
        <button
          type="button"
          className="cr-card cr-onward"
          onClick={() => setTab('تصميم الاختبارات')}
        >
          <Palette size={19} aria-hidden="true" />
          <span>
            <b>تصميم اللوحة</b>
            <small>الألوان والشفافية والخلفية المتحركة وشكل المؤقت</small>
          </span>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
      )}
    </>
  );
}

function DayCard({ board }: { board: ExamBoard }) {
  const { data, content, dirty, edit, setContent } = useAdmin();
  const { ask } = useRoom();
  const today = riyadhToday();
  const saved = (date: string) => savedExam(data, date);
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

/** Every committee's own name, which stays, beside the subject of this day only. */
function NamesCard({
  board,
  change,
  onAdd,
}: {
  board: ExamBoard;
  change: (patch: Partial<ExamBoard>) => void;
  onAdd: (id: string) => void;
}) {
  const committees = board.committees;
  const update = (id: string, patch: Partial<ExamCommittee>) =>
    change({
      committees: committees.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  const add = () => {
    const next = newCommittee(committees.length + 1, committees.at(-1));
    change({ committees: [...committees, next] });
    onAdd(next.id);
  };
  const first = committees.find((committee) => committee.subject.trim())?.subject || '';
  return (
    <Card
      id="exam-names"
      title="اللجان والمواد"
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
      <p className="cr-note">اسم اللجنة يبقى كل يوم، والمادة تُكتب لكل يوم وحده.</p>
      {committees.length ? (
        <div className="cr-names">
          <div className="cr-names-head" aria-hidden="true">
            <span>اسم اللجنة</span>
            <span>مادة {board.date === riyadhToday() ? 'اليوم' : shortDate(board.date)}</span>
          </div>
          {committees.map((committee, index) => (
            <div key={committee.id} role="group" aria-label={`اللجنة ${num(index + 1)}`}>
              <input
                aria-label={`اسم اللجنة ${num(index + 1)}`}
                maxLength={40}
                value={committee.name}
                placeholder="مثال: المسرح"
                onChange={(event) => update(committee.id, { name: event.target.value })}
              />
              <input
                aria-label={`مادة اللجنة ${num(index + 1)}`}
                list="exam-subjects"
                maxLength={80}
                value={committee.subject}
                placeholder="مثال: الفيزياء"
                onChange={(event) => update(committee.id, { subject: event.target.value })}
              />
            </div>
          ))}
          <datalist id="exam-subjects">
            {examSubjects.map((subject) => (
              <option key={subject} value={subject} />
            ))}
          </datalist>
        </div>
      ) : (
        <p className="cr-note">أضف لجنة لتبدأ لوحة الاختبارات.</p>
      )}
      {first && committees.some((committee) => committee.subject !== first) && (
        <button
          type="button"
          className="cr-btn"
          onClick={() =>
            change({ committees: committees.map((item) => ({ ...item, subject: first })) })
          }
        >
          <Copy size={17} aria-hidden="true" />«{first}» لكل اللجان
        </button>
      )}
    </Card>
  );
}

function CommitteesCard({
  board,
  change,
  chosen,
  setChosen,
}: {
  board: ExamBoard;
  change: (patch: Partial<ExamBoard>) => void;
  chosen: string;
  setChosen: (id: string) => void;
}) {
  const { ask } = useRoom();
  const { notify } = useAdmin();
  const committees = board.committees;
  const at = Math.max(
    0,
    committees.findIndex((committee) => committee.id === chosen),
  );
  const current = committees[at];
  // A new day starts from its first committee.
  useEffect(() => setChosen(''), [board.date, setChosen]);
  if (!current) return null;
  const update = (patch: Partial<ExamCommittee>) =>
    change({
      committees: committees.map((item, index) => (index === at ? { ...item, ...patch } : item)),
    });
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
    const { period, start, minutes } = current;
    change({ committees: committees.map((item) => ({ ...item, period, start, minutes })) });
    notify('تم نسخ الوقت والفترة إلى كل اللجان.');
  };
  return (
    <Card id="exam-halls" title="الوقت والحضور" icon={Clock3}>
      <div
        className={
          'cr-halls' + (committees.some(({ name }) => name.trim().length > 3) ? ' named' : '')
        }
        role="group"
        aria-label="اختر اللجنة"
      >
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
        key={board.date + current.id}
        committee={current}
        update={update}
        onCopy={committees.length > 1 ? copy : undefined}
        onRemove={() => void remove()}
      />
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
      <label className="cr-line-field">
        الفترة
        <input
          maxLength={30}
          value={committee.period}
          onChange={(event) => update({ period: event.target.value })}
        />
      </label>
      {onCopy && (
        <button type="button" className="cr-btn" onClick={onCopy}>
          <Copy size={17} aria-hidden="true" />
          نفس الوقت لكل اللجان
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
          الكلمة فوق اسم اللجنة
          <input
            maxLength={20}
            value={board.hallWord}
            placeholder="بلا كلمة"
            onChange={(event) => change({ hallWord: event.target.value })}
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
