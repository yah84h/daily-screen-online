import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const load = async (path) => {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
};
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
} = await load('../src/lib/exam.ts');
const { contrast, defaultExamLook, examColors, examLook, examStyles, hardToRead, withStyle } =
  await load('../src/lib/examLook.ts');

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

test('the announced last minutes can be longer, or off', () => {
  const state = (time, warn) => examClock(exam(), day, at(time), warn).state;
  assert.equal(state('09:15:00', 15), 'last');
  assert.equal(state('09:14:59', 15), 'running');
  assert.equal(state('09:29:59', 0), 'running');
  assert.equal(state('09:30:00', 0), 'ended');
});

test('a new committee has its own name and no subject, at the time of the one before it', () => {
  const before = exam({ name: 'المسرح', subject: 'الفيزياء', start: '10:15', minutes: 45 });
  const next = newCommittee(5, before);
  assert.deepEqual(
    [next.name, next.subject, next.start, next.minutes, next.students],
    ['٥', '', '10:15', 45, null],
  );
  assert.notEqual(next.id, before.id);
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
  Object.assign(board.committees[0], {
    name: 'معمل الحاسب',
    subject: 'الفيزياء',
    students: 25,
    absent: 2,
  });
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
  assert.equal(next.committees[0].name, 'معمل الحاسب');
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

test('the word above the halls: «لجنة» on older boards, and it can be emptied', () => {
  assert.equal(examOf({ exam: { committees: [] } }).hallWord, 'لجنة');
  assert.equal(examOf({ exam: { committees: [], hallWord: '' } }).hallWord, '');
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

const screen = { background: '#f2f6ff', color: '#254d80', accent: '#4b91f7' };

test('exam look: a screen without one keeps the original look; damaged values fall back', () => {
  assert.deepEqual(examLook(undefined), defaultExamLook);
  const look = examLook({
    background: 'red;x:url(a)',
    text: '#ABCDEF',
    clearRows: 250,
    clearBand: -4,
    strength: 'x',
    backdrop: 'fireworks',
    timer: 'ring',
    font: 'Comic Sans',
    pulse: 'yes',
    other: 1,
  });
  assert.deepEqual(look, {
    ...defaultExamLook,
    text: '#ABCDEF',
    clearRows: 100,
    timer: 'ring',
  });
});

test('exam colours follow the screen until chosen, and the hall names stay readable', () => {
  const colors = examColors(examLook({}), screen);
  assert.deepEqual(
    [colors.background, colors.text, colors.band, colors.bandText, colors.accent],
    ['#f2f6ff', '#254d80', '#254d80', '#f2f6ff', '#4b91f7'],
  );
  assert.equal(examColors(examLook({ background: '#000000' }), screen).background, '#000000');
  for (const band of ['#ffe08a', '#101010', '#7fb4ff', '#8a6426'])
    for (const clearBand of [0, 50, 100]) {
      const look = examLook({ band, clearBand });
      assert(!hardToRead(look, examColors(look, screen)).includes('اسم اللجنة'), band + clearBand);
    }
});

test('colours that cannot be read across a hall are reported', () => {
  const look = examLook({ text: '#eeeeee', row: '#ffffff' });
  assert.deepEqual(hardToRead(look, examColors(look, screen)), [
    'النص على الصفوف',
    'النص في الأعلى',
  ]);
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
});

test('every ready style is readable and keeps what the board shows', () => {
  const now = examLook({ font: 'Amiri', hours: false, warnMinutes: 10, clock: false });
  for (const { id, look } of examStyles) {
    const next = withStyle(now, look);
    assert.deepEqual(examLook(next), next, id);
    assert.deepEqual(hardToRead(next, examColors(next, screen)), [], id);
    assert.deepEqual(
      [next.font, next.hours, next.warnMinutes, next.clock],
      ['Amiri', false, 10, false],
    );
  }
});
