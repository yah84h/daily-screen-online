import { useRef } from 'react';
import { CalendarDays, ChevronLeft, Copy, Minus, Plus, Signature, UsersRound } from 'lucide-react';
import {
  EXAM_LIMIT,
  examOf,
  newCommittee,
  nextExamDay,
  type ExamBoard,
  type ExamCommittee,
} from '@/lib/exam';
import { initialContent, riyadhToday, type Content } from '@/lib/types';
import { examSubjects, savedExam } from '../admin/examDraft';
import { num, shortDate } from '../admin/room/words';
import { useAdmin } from '../admin/store';

/**
 * Why the board in the draft cannot go to the TV from here, or ''. Another day's board would take
 * the place of today's; scheduling one belongs to the full control space.
 */
export function examDayHint(content: Content, onAir?: Partial<Content> | null) {
  const date = examOf(content)?.date;
  const today = riyadhToday();
  if (!date || date === today) return '';
  if (date < today) return 'ابدأ لوحة اليوم أولًا.';
  return examOf(onAir)?.date === date ? '' : 'هذه لوحة يوم قادم. جدولها من الوضع الكامل.';
}

/** Exam boards in simple mode: the names on the board, nothing else. */
export function ExamNames({ admin, onFullMode }: { admin: boolean; onFullMode: () => void }) {
  const { data, content, edit, setContent, busy } = useAdmin();
  const board = examOf(content);
  if (!data || !board) return null;
  const change = (patch: Partial<ExamBoard>) => edit('exam', { ...board, ...patch });
  const today = riyadhToday();
  const startToday = () => {
    const post = savedExam(data, today);
    if (post) setContent({ ...initialContent, ...post.content }, false);
    else edit('exam', nextExamDay(board, today));
  };

  if (board.date < today)
    return (
      <section className="sm-card" aria-labelledby="sm-exam-day">
        <div className="sm-card-head">
          <h2 id="sm-exam-day">
            <CalendarDays size={19} aria-hidden="true" />
            يوم الاختبار
          </h2>
        </div>
        <p className="sm-exam-old">
          <b>هذه لوحة {board.date ? shortDate(board.date) : 'يوم سابق'}</b>
          تبقى أسماء اللجان وأوقاتها، وتُكتب المواد من جديد.
        </p>
        <button type="button" className="sm-pill action" disabled={busy} onClick={startToday}>
          ابدأ لوحة اليوم
        </button>
      </section>
    );

  return (
    <>
      <Committees key={data.screen.id + board.date} board={board} change={change} busy={busy} />
      <section className="sm-card" aria-labelledby="sm-exam-title">
        <div className="sm-card-head">
          <h2 id="sm-exam-title">
            <Signature size={19} aria-hidden="true" />
            العنوان والتوقيع
          </h2>
        </div>
        <label className="sm-field">
          عنوان اللوحة
          <input
            maxLength={80}
            value={board.title}
            disabled={busy}
            placeholder="مثال: اختبارات الفترة الأولى"
            onChange={(event) => change({ title: event.target.value })}
          />
        </label>
        <label className="sm-field">
          {board.headRole || 'اسم الموقّع'}
          <input
            maxLength={80}
            value={board.head}
            disabled={busy}
            placeholder="مثال: د. محمد"
            onChange={(event) => change({ head: event.target.value })}
          />
        </label>
      </section>
      <button type="button" className="sm-card sm-more" onClick={onFullMode}>
        <span>
          <b>{admin ? 'الوقت والحضور والألوان' : 'الوقت والحضور'}</b>
          <small>في الوضع الكامل</small>
        </span>
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
    </>
  );
}

function Committees({
  board,
  change,
  busy,
}: {
  board: ExamBoard;
  change: (patch: Partial<ExamBoard>) => void;
  busy: boolean;
}) {
  /** Committees taken off with «−», so «+» brings them back as they were. */
  const removed = useRef<ExamCommittee[]>([]);
  const { committees } = board;
  const update = (id: string, patch: Partial<ExamCommittee>) =>
    change({
      committees: committees.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  const add = () =>
    change({
      committees: [
        ...committees,
        removed.current.pop() ?? newCommittee(committees.length + 1, committees.at(-1)),
      ],
    });
  const remove = () => {
    removed.current.push(committees[committees.length - 1]);
    change({ committees: committees.slice(0, -1) });
  };
  const first = committees.find((committee) => committee.subject.trim())?.subject || '';
  const today = board.date === riyadhToday();
  return (
    <section className="sm-card" aria-labelledby="sm-exam">
      <div className="sm-card-head">
        <h2 id="sm-exam">
          <UsersRound size={19} aria-hidden="true" />
          اللجان والمواد
        </h2>
        <div className="sm-count" role="group" aria-label="عدد اللجان">
          <button
            type="button"
            className="sm-round"
            aria-label="لجنة أقل"
            disabled={busy || committees.length < 2}
            onClick={remove}
          >
            <Minus size={19} aria-hidden="true" />
          </button>
          <b role="status">{num(committees.length)}</b>
          <button
            type="button"
            className="sm-round"
            aria-label="لجنة أخرى"
            disabled={busy || committees.length >= EXAM_LIMIT}
            onClick={add}
          >
            <Plus size={19} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="sm-names">
        <div className="sm-names-head" aria-hidden="true">
          <span>اسم اللجنة</span>
          <span>مادة {today ? 'اليوم' : shortDate(board.date)}</span>
        </div>
        {committees.map((committee, index) => (
          <div key={committee.id} role="group" aria-label={`اللجنة ${num(index + 1)}`}>
            <input
              aria-label={`اسم اللجنة ${num(index + 1)}`}
              maxLength={40}
              value={committee.name}
              disabled={busy}
              placeholder="مثال: المسرح"
              onChange={(event) => update(committee.id, { name: event.target.value })}
            />
            <input
              aria-label={`مادة اللجنة ${num(index + 1)}`}
              list="sm-subjects"
              maxLength={80}
              value={committee.subject}
              disabled={busy}
              placeholder="مثال: الفيزياء"
              onChange={(event) => update(committee.id, { subject: event.target.value })}
            />
          </div>
        ))}
        <datalist id="sm-subjects">
          {examSubjects.map((subject) => (
            <option key={subject} value={subject} />
          ))}
        </datalist>
      </div>
      {first && committees.some((committee) => committee.subject !== first) && (
        <button
          type="button"
          className="sm-same"
          disabled={busy}
          onClick={() =>
            change({ committees: committees.map((item) => ({ ...item, subject: first })) })
          }
        >
          <Copy size={17} aria-hidden="true" />
          <span>«{first}» لكل اللجان</span>
        </button>
      )}
      <p className="sm-hint">اسم اللجنة يبقى كل يوم، والمادة تُكتب لكل يوم وحده.</p>
    </section>
  );
}
