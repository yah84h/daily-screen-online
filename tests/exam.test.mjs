import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/exam.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const {
  attendance,
  countdown,
  examClock,
  examOf,
  examReady,
  hijriYear,
  newCommittee,
  newExamBoard,
  nextExamDay,
  postTitle,
  timeRange,
} = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));

const day = '2026-12-27';
const at = (time) => new Date(`${day}T${time}+03:00`);
const exam = (patch = {}) => ({ ...newCommittee(1), start: '08:00', minutes: 90, ...patch });

test('exam countdown: before, running, last minutes, ended', () => {
  const state = (time, patch) => examClock(exam(patch), day, at(time));
  assert.equal(state('04:00:00').state, 'waiting');
  assert.deepEqual(state('07:59:30'), { state: 'before', seconds: 30, left: 1 });
  assert.deepEqual(state('08:00:00'), { state: 'running', seconds: 5400, left: 1 });
  assert.deepEqual(state('08:45:00'), { state: 'running', seconds: 2700, left: 0.5 });
  assert.equal(state('09:24:59').state, 'running');
  assert.equal(state('09:25:00').state, 'last');
  assert.deepEqual(state('09:30:00'), { state: 'ended', seconds: 0, left: 0 });
  assert.equal(state('09:00:00', { minutes: null }).state, 'none');
  assert.equal(state('09:00:00', { start: '' }).state, 'none');
});

test('exam countdown only runs on its own day', () => {
  assert.equal(examClock(exam(), '2026-12-26', at('08:10:00')).state, 'ended');
  assert.equal(examClock(exam(), '2026-12-28', at('08:10:00')).state, 'waiting');
});

test('attendance: unknown until taken, names count, never below zero', () => {
  assert.deepEqual(attendance(exam({ students: 25 })), { absent: null, present: null });
  assert.deepEqual(attendance(exam({ students: 25, absent: 0 })), { absent: 0, present: 25 });
  assert.deepEqual(attendance(exam({ students: 25, absent: 1, absentees: ['أ', 'ب'] })), {
    absent: 2,
    present: 23,
  });
  assert.deepEqual(attendance(exam({ absent: 3 })), { absent: 3, present: null });
  assert.deepEqual(attendance(exam({ students: 2, absent: 5 })), { absent: 5, present: 0 });
});

test('a new day keeps halls and times, and clears subjects and attendance', () => {
  const board = newExamBoard(day);
  assert.equal(board.committees.length, 4);
  Object.assign(board.committees[0], { subject: 'الفيزياء', students: 25, absent: 2 });
  board.committees[0].absentees = ['أحمد'];
  const next = nextExamDay(board, '2026-12-28');
  assert.equal(next.date, '2026-12-28');
  assert.deepEqual(next.committees[0], {
    ...board.committees[0],
    subject: '',
    absent: null,
    absentees: [],
  });
  assert.equal(next.committees[0].students, 25);
  assert.equal(board.committees[0].subject, 'الفيزياء', 'The old day is not changed');
});

test('times and digits read as Arabic', () => {
  assert.equal(countdown(3909), '١:٠٥:٠٩');
  assert.equal(countdown(309), '٠٥:٠٩');
  assert.equal(timeRange({ start: '08:00', minutes: 90 }), '٨:٠٠ – ٩:٣٠ ص');
  assert.equal(timeRange({ start: '11:00', minutes: 120 }), '١١:٠٠ ص – ١:٠٠ م');
  assert.equal(hijriYear(day), '١٤٤٨هـ');
});

test('damaged or missing data never breaks the board', () => {
  assert.equal(examOf({}), null);
  assert.equal(examOf({ exam: { committees: 'x' } }), null);
  const board = examOf({
    exam: { date: 'soon', committees: [null, { minutes: -5, absentees: 'x' }] },
  });
  assert.equal(board.date, '');
  assert.equal(board.committees[1].minutes, null);
  assert.deepEqual(board.committees[1].absentees, []);
});

test('ready and titles follow the subjects', () => {
  const board = newExamBoard(day);
  assert.equal(examReady({ exam: board }), false);
  board.committees[0].subject = 'الفيزياء';
  board.committees[1].subject = 'الفيزياء';
  board.committees[2].subject = 'الأحياء';
  assert.equal(examReady({ exam: board }), true);
  assert.equal(postTitle({ title: 'رسالة', exam: board }, 'exam'), 'الفيزياء، الأحياء');
  assert.equal(postTitle({ title: 'رسالة', exam: board }, 'daily'), 'رسالة');
});
