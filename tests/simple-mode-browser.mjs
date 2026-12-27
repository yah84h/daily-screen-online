// «الوضع البسيط» (/simple): one page to change the photo, the name and the view, then publish.
// Runs against a disposable copy of dist-local with disposable accounts; nothing leaves 127.0.0.1.
// Checks: entry from «المزيد» and the account menu; edits stay a draft until publish; one photo
// follows the view; the draft survives switching modes; the choice is remembered; stopping a live
// presentation asks first; non-admins get no view or rename controls; phones do not overflow.
// Usage: npm run build:local && node tests/simple-mode-browser.mjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chromium.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'simple-mode-')),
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
const owner = account('simple.owner', { admin: true, news: true, daily: true });
const editor = account('simple.editor', { admin: false, news: false, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'simple-test',
    users: [owner.record, editor.record],
  }),
  { mode: 0o600 },
);
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

// 1×1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

async function isolate(context) {
  context.setDefaultTimeout(8000);
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === base ? route.fallback() : route.abort(),
  );
}

async function signIn(page, { username, password }) {
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  await page.locator('.studio-page, .sm-app .screen').first().waitFor();
}

async function query(page, body) {
  const cookie = (await page.context().cookies(base)).map((c) => c.name + '=' + c.value).join('; ');
  const response = await fetch(base + '/local/query', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  assert(!json.error, JSON.stringify(json.error));
  return json.data;
}
const screenRow = async (page) => (await query(page, { table: 'screens', action: 'select' }))[0];
const posts = (page) => query(page, { table: 'posts', action: 'select' });
const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });

  for (const width of [360, 390, 1280]) {
    const mobile = width < 600;
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 780 : 900 },
      ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    });
    await guideSeen(context);
    await isolate(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, owner.login);
    const publish = page.getByRole('button', { name: 'نشر على الشاشة', exact: true });
    const name = page.getByLabel('الاسم', { exact: true });
    const view = (label) => page.getByRole('button', { name: label, exact: true });

    // Start from daily content, with an unsaved draft made in the full mode.
    const start = await screenRow(page);
    await query(page, {
      table: 'screens',
      action: 'update',
      values: { template: { ...start.template, displayMode: 'daily' }, draft: null },
      filters: [['id', 'eq', start.id]],
    });
    await page.reload();
    await page.locator('#daily-title').fill('مسودة من الوضع الكامل');
    if (width === 390) {
      await page.locator('.cr-account summary').click();
      await page.locator('.cr-account').getByRole('link', { name: 'الوضع البسيط' }).click();
    } else {
      await page
        .getByRole('navigation', { name: 'التنقل الرئيسي' })
        .getByRole('button', { name: 'المزيد' })
        .click();
      await page
        .locator('.cr-hub')
        .getByRole('link', { name: /الوضع البسيط/ })
        .click();
    }
    await page.waitForURL(base + '/simple');
    await name.waitFor();
    assert.equal(await name.inputValue(), 'مسودة من الوضع الكامل', 'Draft follows into simple');
    assert(await noOverflow(page), width + 'px: no horizontal scroll');

    // Photo + name + view: only a draft until «نشر».
    const before = JSON.stringify(await posts(page));
    await name.fill('يوم المعلم ' + width);
    await page.getByLabel('سطر تحت الاسم').fill('شكرًا لكم');
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: /تغيير الصورة|اختيار صورة/ }).click(),
    ]);
    await chooser.setFiles({ name: 'simple.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('status').filter({ hasText: 'الصورة جاهزة' }).waitFor();
    await page.screenshot({ path: `work/simple-mode-${width}.png`, fullPage: true });
    await view('صورة فقط').click();
    assert.equal(await view('صورة فقط').getAttribute('aria-pressed'), 'true');
    await page.locator('.sm-preview .screen-media img').waitFor();
    assert.equal(JSON.stringify(await posts(page)), before, 'Nothing published yet');
    assert.equal((await screenRow(page)).template.displayMode, 'daily', 'View not applied yet');

    await publish.click();
    await page.locator('.sm-pill.done', { hasText: 'منشور' }).waitFor();
    let saved = await screenRow(page);
    assert.equal(saved.template.displayMode, 'media', 'Publishing applies the view');
    const known = new Set(JSON.parse(before).map((post) => post.id));
    const added = (await posts(page)).filter((post) => !known.has(post.id));
    assert.equal(added.length, 1, 'Exactly one publish');
    assert.equal(added[0].content.title, 'يوم المعلم ' + width);
    assert.equal(added[0].content.subtitle, 'شكرًا لكم');
    assert(added[0].content.image && added[0].content.image === added[0].content.fullMedia);

    // Screen name is saved on its own.
    await page.getByRole('button', { name: 'تغيير اسم الشاشة' }).click();
    await page.getByLabel('اسم الشاشة', { exact: true }).fill('شاشة المدخل ' + width);
    await page.getByRole('button', { name: 'حفظ اسم الشاشة' }).click();
    await page.getByRole('heading', { name: 'شاشة المدخل ' + width }).waitFor();
    assert.equal((await screenRow(page)).name, 'شاشة المدخل ' + width);

    // Remembered on this device; «الوضع الكامل» keeps the draft and clears the choice.
    await page.goto(base + '/admin');
    await page.waitForURL(base + '/simple');
    await name.fill('مسودة من الوضع البسيط');
    await page.getByRole('button', { name: 'الوضع الكامل' }).click();
    await page.waitForURL(base + '/admin');
    assert.equal(await page.locator('#daily-title').inputValue(), 'مسودة من الوضع البسيط');
    await page.reload();
    await page.locator('#daily-title').waitFor();
    assert.equal(new URL(page.url()).pathname, '/admin', 'Full mode stays chosen');

    // A live presentation: publishing another view asks first; cancel changes nothing.
    saved = await screenRow(page);
    await query(page, {
      table: 'screens',
      action: 'update',
      values: { template: { ...saved.template, displayMode: 'show' } },
      filters: [['id', 'eq', saved.id]],
    });
    await page.goto(base + '/simple');
    await page.getByText('الشاشة تعرض عرضًا تقديميًا الآن').waitFor();
    assert.equal(await publish.count(), 0, 'No publish during a presentation');
    await view('صورة ونص').click();
    await publish.click();
    const confirm = page.getByRole('alertdialog', { name: 'إيقاف العرض التقديمي؟' });
    await confirm.getByRole('button', { name: 'إلغاء' }).click();
    assert.equal((await screenRow(page)).template.displayMode, 'show', 'Cancel keeps it running');
    await publish.click();
    await confirm.getByRole('button', { name: 'إيقاف العرض والتبديل' }).click();
    await page.locator('.sm-pill.done', { hasText: 'منشور' }).waitFor();
    assert.equal((await screenRow(page)).template.displayMode, 'daily');
    assert.deepEqual(errors, []);
    await context.close();
  }

  // Small phone and landscape, with a long screen name.
  for (const [width, height] of [
    [320, 568],
    [780, 360],
  ]) {
    const phone = await browser.newContext({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
    });
    await guideSeen(phone);
    await isolate(phone);
    const small = await phone.newPage();
    await signIn(small, owner.login);
    await query(small, {
      table: 'screens',
      action: 'update',
      values: { name: 'شاشة المدخل الرئيسي للمدرسة الثانوية' },
      filters: [['id', 'eq', (await screenRow(small)).id]],
    });
    await small.goto(base + '/simple');
    await small.locator('.sm-views').waitFor();
    assert(await noOverflow(small), width + 'px: no horizontal scroll');
    await small.evaluate(() => document.fonts.ready.then(() => undefined));
    await small.waitForTimeout(500);
    const layout = await small.evaluate(() => ({
      title: document.querySelector('.sm-title h1').getBoundingClientRect().height,
      dock: getComputedStyle(document.querySelector('.sm-dock')).position,
      tiny: [...document.querySelectorAll('.sm-main :is(button, select, input, textarea)')]
        .map((el) => el.getBoundingClientRect())
        .filter((box) => box.width < 44 || box.height < 44).length,
    }));
    assert(layout.title < 90, 'Long name takes two lines at most');
    assert.equal(layout.dock, height < 480 ? 'static' : 'fixed');
    assert.equal(layout.tiny, 0, 'Touch targets are at least 44px');
    await small.screenshot({ path: `work/simple-mode-${width}.png` });
    await phone.close();
  }

  // Daily-only editor: photo, name and publish, without the admin controls.
  const context = await browser.newContext({ viewport: { width: 390, height: 780 } });
  await guideSeen(context);
  await isolate(context);
  const page = await context.newPage();
  await signIn(page, editor.login);
  await page.goto(base + '/simple');
  await page.getByLabel('الاسم', { exact: true }).fill('من محرر المحتوى');
  assert.equal(await page.locator('.sm-views').count(), 0, 'No view chooser');
  assert.equal(await page.getByRole('button', { name: 'تغيير اسم الشاشة' }).count(), 0);
  await page.getByRole('button', { name: 'نشر على الشاشة', exact: true }).click();
  await page.locator('.sm-pill.done', { hasText: 'منشور' }).waitFor();
  assert((await posts(page)).some((post) => post.content.title === 'من محرر المحتوى'));
  await context.close();
  console.log('simple-mode-browser: ok');
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
