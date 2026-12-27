// Exam mode, from the panel to the TV: committees, attendance, countdown, a new day, scheduling.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1 and disposable
// per-run accounts and screens. No production data, no network beyond 127.0.0.1.
// The browsers' clock starts at 9:00 in Riyadh today, so every countdown is known.
// Usage: npm run build:local && node tests/exam-browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'exam-mode-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });

const account = (username, permissions) => {
  const password = 'test-' + randomBytes(12).toString('hex'),
    salt = randomBytes(16).toString('hex');
  return {
    login: { username, password },
    record: {
      id: randomUUID(),
      username,
      salt,
      hash: scryptSync(password, salt, 64).toString('hex'),
      permissions,
      active: true,
      mustChangePassword: false,
    },
  };
};
const owner = account('exam.owner', { admin: true, news: true, daily: true });
const teacher = account('exam.teacher', { admin: false, news: false, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'exam-test',
    users: [owner.record, teacher.record],
  }),
  { mode: 0o600 },
);

const day = (offset) =>
  new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
const today = day(0);
// One screen with a paired TV, showing an ordinary message with a background sound.
const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
const screen = seed.screens[0],
  at = new Date(Date.now() - 36e5).toISOString();
screen.template = { ...screen.template, displayMode: 'daily' };
screen.draft = null;
seed.screens = [screen];
seed.posts = [
  {
    ...seed.posts[0],
    id: randomUUID(),
    screen_id: screen.id,
    publish_at: today,
    created_at: at,
    content: {
      ...seed.posts[0].content,
      title: 'رسالة الصباح',
      backgroundAudio: { url: '/sound-test.mp3', enabled: true, volume: 40 },
    },
  },
];
seed.screen_devices = [
  {
    id: randomUUID(),
    token: 'exam-tv',
    code: '424242',
    screen_id: screen.id,
    label: 'تلفاز الاختبار',
    paired_at: at,
    last_seen_at: at,
  },
];
await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));

const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });
let browser, page;
const errors = [];

async function open(options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
    ...options,
  });
  context.setDefaultTimeout(10000);
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === base ? route.fallback() : route.abort(),
  );
  await guideSeen(context);
  await context.clock.install({ time: new Date(today + 'T09:00:00+03:00') });
  const view = await context.newPage();
  view.on('pageerror', (error) => errors.push(error.message));
  return view;
}
async function signIn(view, { username, password }) {
  await view.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await view.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await view.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await view.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await view.waitForURL(base + '/admin');
  await view.locator('.studio-page').waitFor();
}
async function posts(view) {
  const cookie = (await view.context().cookies(base)).map((c) => c.name + '=' + c.value).join('; ');
  const response = await fetch(base + '/local/query', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ table: 'posts', action: 'select' }),
  });
  const { data, error } = await response.json();
  assert(!error, JSON.stringify(error));
  return data;
}
const publishButton = (view) => view.getByRole('button', { name: 'نشر على الشاشة', exact: true });
const hall = (view, number) =>
  view
    .getByRole('group', { name: 'اختر اللجنة' })
    .getByRole('button')
    .nth(number - 1);
const field = (view, name) => view.locator('#exam-halls').getByLabel(name, { exact: true });
const row = (view, number) => view.locator('.ex-row').nth(number - 1);
const step = (name) => console.log('ok - ' + name);

try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch();
  page = await open();
  const tv = await open({ viewport: { width: 1920, height: 1080 } });
  await signIn(page, owner.login);
  await tv.goto(base + '/tv?token=exam-tv');
  await tv.getByText('رسالة الصباح').first().waitFor();

  // Choosing the mode opens an empty board for today and publishes nothing.
  const before = JSON.stringify((await posts(page)).map((post) => post.id));
  await page.getByRole('button', { name: /^نوع العرض: / }).click();
  await page.getByRole('radio', { name: /وضع الاختبارات/ }).click();
  await page.locator('#exam-halls').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(
    await page.getByRole('group', { name: 'اختر اللجنة' }).getByRole('button').count(),
    4,
  );
  assert.equal(JSON.stringify((await posts(page)).map((post) => post.id)), before);
  assert(await publishButton(page).isDisabled(), 'Nothing to publish without a subject');
  await tv
    .locator('.ex-empty')
    .or(tv.locator('.ex-row').first())
    .first()
    .waitFor({ timeout: 40000 });
  assert.equal(await tv.locator('audio').count(), 0, 'Exam halls stay quiet');
  step('choosing the mode');

  // Committee 1 is running, 2 is in its last minutes, 3 has not started, 4 has finished.
  const fill = async (number, subject, start, minutes) => {
    await hall(page, number).click();
    await field(page, 'المادة').fill(subject);
    await field(page, 'البداية').fill(start);
    await field(page, 'المدة بالدقائق').fill(minutes);
  };
  await fill(1, 'الفيزياء', '08:30', '٩٠');
  await field(page, 'عدد طلاب اللجنة').fill('25');
  await field(page, 'أسماء الغائبين').fill('أحمد خالد\nسعد العتيبي');
  assert.equal(await field(page, 'الغياب').inputValue(), '٢', 'Names count as absent');
  await page.getByRole('button', { name: 'غائب آخر' }).click();
  await page.getByText('حضر ٢٢ · غاب ٣').waitFor();
  await fill(2, 'الرياضيات', '08:03', '60');
  await field(page, 'عدد طلاب اللجنة').fill('٢٠');
  await page.getByRole('button', { name: 'الجميع حاضرون' }).click();
  await fill(3, 'الكيمياء', '09:30', '60');
  await fill(4, 'الأحياء', '07:00', '60');
  assert.deepEqual(await page.locator('.cr-halls small').allTextContents(), [
    'غياب ٣',
    'غياب ٠',
    'لم يُسجَّل',
    'لم يُسجَّل',
  ]);
  await page.locator('#exam-header summary').click();
  await page.locator('#exam-header').getByLabel('اسم الموقّع').fill('د. محمد');
  await publishButton(page).click();
  await tv.getByText('الفيزياء').waitFor({ timeout: 40000 });
  step('filling and publishing the board');

  // The TV: header, countdowns, attendance, absent names, signature.
  await tv.getByAltText('وزارة التعليم').waitFor();
  assert.match(await tv.locator('.ex-title').textContent(), /اختبارات الفترة الأولى/);
  assert.match(
    await tv.locator('.ex-sign').textContent(),
    /رئيس لجنة التحصيل والاختبارات د\. محمد/,
  );
  assert.deepEqual(
    await tv.locator('.ex-row').evaluateAll((rows) => rows.map((item) => item.dataset.state)),
    ['running', 'last', 'before', 'ended'],
  );
  const left = () => row(tv, 1).locator('.ex-time b').textContent();
  const first = await left();
  assert.match(first, /^(٥٩|٥٨):[٠-٩]{2}$/);
  await tv.waitForFunction(
    (old) => document.querySelector('.ex-row .ex-time b').textContent !== old,
    first,
  );
  assert.match(await row(tv, 1).locator('.ex-count').textContent(), /الحضور٢٢الغياب٣/);
  assert.match(await row(tv, 1).locator('.ex-names').textContent(), /أحمد خالد.*سعد العتيبي/);
  assert.match(await row(tv, 1).locator('.ex-names').textContent(), /و١ غيرهم/);
  assert.match(await row(tv, 2).textContent(), /الجميع حاضرون/);
  assert.match(await row(tv, 3).textContent(), /يبدأ بعد/);
  assert.match(await row(tv, 4).textContent(), /انتهى/);
  // Nothing is drawn outside its row or over its neighbour.
  assert.deepEqual(
    await tv.locator('.ex-row').evaluateAll((rows) =>
      rows.flatMap((item) => {
        const box = item.getBoundingClientRect();
        return [...item.querySelectorAll(':scope > div:not(.ex-name)')]
          .filter((part) => {
            const own = part.getBoundingClientRect();
            return own.top < box.top || own.bottom > box.bottom || own.left < box.left;
          })
          .map((part) => part.className);
      }),
    ),
    [],
  );
  await tv.screenshot({ path: 'work/exam-tv.png' });
  step('the board on the TV');

  // The preview is the TV's picture: same places, as a share of the width.
  const places = (view) =>
    view.locator('.screen-exam').evaluateAll((all) => {
      const board = all.sort((a, b) => b.clientWidth - a.clientWidth)[0];
      const frame = board.getBoundingClientRect();
      return [...board.querySelectorAll('.ex-head, .ex-row, .ex-foot')].map(
        (part) => (part.getBoundingClientRect().top - frame.top) / frame.width,
      );
    });
  const [shown, preview] = [await places(tv), await places(page)];
  shown.forEach((top, index) => assert(Math.abs(top - preview[index]) < 0.004, 'Preview = TV'));
  step('the preview matches the TV');

  // «تمديد» gives more time after publishing.
  await hall(page, 2).click();
  await page.getByRole('button', { name: 'تمديد ٥ دقائق' }).click();
  assert.equal(await field(page, 'المدة بالدقائق').inputValue(), '٦٥');
  await publishButton(page).click();
  await tv.locator('.ex-row:nth-child(2)[data-state="running"]').waitFor({ timeout: 40000 });
  step('extending a running exam');

  // Another day keeps halls and times but not subjects or attendance; «جدولة» lands on it.
  const other = page.locator('#exam-day').getByRole('group').getByRole('button').nth(1);
  await other.click();
  assert.equal(await field(page, 'المادة').inputValue(), '');
  assert.equal(await field(page, 'البداية').inputValue(), '08:30');
  assert.equal(await field(page, 'عدد طلاب اللجنة').inputValue(), '٢٥');
  assert.equal(await field(page, 'أسماء الغائبين').inputValue(), '');
  const next = await page.getByLabel('تاريخ الاختبار').inputValue();
  assert(next > today);
  await field(page, 'المادة').fill('اللغة العربية');
  // Publishing it now would replace today's board: that is asked first.
  await publishButton(page).click();
  const ask = page.getByRole('alertdialog');
  await ask.waitFor();
  await ask.getByRole('button', { name: 'إلغاء' }).click();
  // Leaving it unpublished is asked too.
  await page.locator('#exam-day').getByRole('group').getByRole('button').first().click();
  await ask.waitFor();
  await ask.getByRole('button', { name: 'إلغاء' }).click();
  assert.equal(await field(page, 'المادة').inputValue(), 'اللغة العربية');
  await page.getByRole('button', { name: 'جدولة المحتوى', exact: true }).click();
  assert.equal(await page.getByLabel('تاريخ النشر').inputValue(), next);
  await page.getByRole('button', { name: 'حفظ الموعد' }).click();
  await page.getByLabel('تاريخ النشر').waitFor({ state: 'detached' });
  const planned = (await posts(page)).find((post) => post.publish_at === next);
  assert.equal(planned.content.exam.date, next);
  assert.equal(planned.content.exam.committees[0].subject, 'اللغة العربية');
  assert.match(
    await tv.locator('.ex-row').first().textContent(),
    /الفيزياء/,
    'Today stays on the TV',
  );
  // Going back finds today's published board.
  await page.locator('#exam-day').getByRole('group').getByRole('button').first().click();
  await page.waitForFunction(() => document.querySelector('#exam-subject')?.value === 'الفيزياء');
  step('a new day and scheduling');

  // Daily staff keep the board up to date, but do not choose the mode. On a phone, too.
  const phone = await open({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });
  await signIn(phone, teacher.login);
  await phone.locator('#exam-halls').waitFor();
  assert.equal(await phone.getByRole('button', { name: /^نوع العرض: / }).count(), 0);
  await hall(phone, 3).tap();
  await field(phone, 'عدد طلاب اللجنة').fill('18');
  await phone.getByRole('button', { name: 'غائب آخر' }).tap();
  await publishButton(phone).tap();
  await row(tv, 3).getByText('١٧').waitFor({ timeout: 40000 });
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const small = await phone
    .locator('#exam-day, #exam-halls')
    .locator('button, input, textarea')
    .evaluateAll((all) =>
      all
        .map((item) => [item.textContent || item.id, item.getBoundingClientRect()])
        .filter(([, box]) => box.width && (box.width < 43.5 || box.height < 43.5))
        .map(([name]) => name),
    );
  assert.deepEqual(small, [], '44px touch targets');
  await phone.screenshot({ path: 'work/exam-phone.png', fullPage: true });
  step('daily staff on a phone');

  assert.deepEqual(errors, []);
  console.log('Exam mode browser checks passed.');
} catch (error) {
  await page?.screenshot({ path: 'work/exam-failed.png' }).catch(() => {});
  throw error;
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
