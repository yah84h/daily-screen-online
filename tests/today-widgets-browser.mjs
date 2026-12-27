// Today's inline editor and screen-scoped live volume on «الشاشة».
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1 and disposable
// per-run accounts and screens. No production data, no network beyond 127.0.0.1.
// Checks: real controls render inline; browsing mode options never writes; unsaved drafts
// survive workspace switches; the mode chooser preserves its leave-presentation
// confirmation (cancel = nothing changes, proceed = only the mode changes, never a publish);
// a live presentation offers a draft-only editor and save bar; non-admins get a
// read-only mode; the selected screen and published preview stay put; RTL, 360/390px phones.
// Usage: npm run build:local && node tests/today-widgets-browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'today-widgets-')),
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
const owner = account('widgets.owner', { admin: true, news: true, daily: true });
const editor = account('widgets.editor', { admin: false, news: false, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'widgets-test',
    users: [owner.record, editor.record],
  }),
  { mode: 0o600 },
);
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

const SHOW = 'شاشة اختبار العرض';
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
// 1×1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const modeButton = (page) => page.getByRole('button', { name: /^نوع العرض: / });
const panel = (page) => page.locator('.cr-today');
const go = (page, name) =>
  page
    .getByRole('navigation', { name: 'التنقل الرئيسي' })
    .getByRole('button', { name, exact: true })
    .click();

async function isolate(context) {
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
  await page.locator('.studio-page').waitFor();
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
const screens = (page) => query(page, { table: 'screens', action: 'select' });
/**
 * Published posts without the live playback state (remote volume/pause live there, outside
 * the published content).
 */
async function posts(page) {
  const rows = await query(page, { table: 'posts', action: 'select' });
  for (const post of rows || []) delete post?.content?.mediaPlayback;
  return JSON.stringify(rows);
}
/** Live playback state of a screen's current post (volume set by «صوت الشاشة»). */
async function playback(page, screenId) {
  const rows = await query(page, { table: 'posts', action: 'select' });
  return rows
    .filter((post) => post.screen_id === screenId)
    .map((post) => post.content.mediaPlayback);
}

/**
 * Every write the page sends (query insert/update/delete, uploads, and media-control commands
 * other than a plain state read), in order. A `watch` read counts as a command.
 */
function watchWrites(page) {
  const writes = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/local/upload')) writes.push('upload');
    if (path === '/local/media-control') {
      let body = {};
      try {
        body = request.postDataJSON() || {};
      } catch {}
      if (body.action !== 'state' || body.watch)
        writes.push('media:' + (body.watch ? 'watch' : body.action) + ':' + body.screen);
      return;
    }
    if (path !== '/local/query' || request.method() !== 'POST') return;
    try {
      const body = request.postDataJSON();
      if (body?.action && body.action !== 'select') writes.push(body.table + ':' + body.action);
    } catch {}
  });
  return writes;
}

let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();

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
    page.on('dialog', (d) => {
      errors.push('Unexpected native dialog: ' + d.message());
      void d.dismiss();
    });
    const writes = watchWrites(page);
    const press = (locator) => (mobile ? locator.tap() : locator.click());
    await signIn(page, owner.login);

    // Disposable second screen showing a live presentation («وضع التقديم»).
    let all = await screens(page);
    if (!all.some((s) => s.name === SHOW)) {
      await query(page, {
        table: 'screens',
        action: 'insert',
        values: { name: SHOW, template: { ...all[0].template, displayMode: 'show' } },
      });
      all = await screens(page);
    }
    const daily = all.find((s) => s.name !== SHOW),
      show = all.find((s) => s.name === SHOW);
    await query(page, {
      table: 'screens',
      action: 'update',
      values: { template: { ...daily.template, displayMode: 'daily' }, draft: null },
      filters: [['id', 'eq', daily.id]],
    });
    await query(page, {
      table: 'screens',
      action: 'update',
      values: { template: { ...show.template, displayMode: 'show' }, draft: null },
      filters: [['id', 'eq', show.id]],
    });
    // The live volume path needs something published on the daily screen (disposable post).
    const existing = await query(page, { table: 'posts', action: 'select' });
    if (!existing.some((post) => post.screen_id === daily.id))
      await query(page, {
        table: 'posts',
        action: 'insert',
        values: {
          screen_id: daily.id,
          publish_at: today,
          content: {
            title: 'منشور اختبار الويدجت',
            subtitle: '',
            body: '',
            badge: '',
            footer: '',
            image: '',
            secondary: '',
            qr: '',
            logo: '',
            autoDate: true,
            date: '',
            showSubtitle: false,
            showFooter: false,
            showBadge: false,
            showSecondary: false,
            showQR: false,
          },
        },
      });
    await page.evaluate((id) => localStorage.setItem('admin-screen', id), daily.id);
    await page.reload();
    await page.locator('#daily-title').waitFor();
    const select = page.getByRole('combobox', { name: 'الشاشة المحددة' });
    assert.equal(await select.inputValue(), daily.id);

    assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
    assert.equal(await page.getByRole('tablist', { name: 'أدوات التعديل' }).count(), 0);
    assert(await noOverflow(page), `${width}px: no horizontal scroll`);
    const published = await posts(page);
    const before = JSON.stringify(await screens(page));
    let mark = writes.length;
    await press(modeButton(page));
    // In the mode chooser, arrows only move focus: nothing is applied.
    const modes = page.getByRole('radiogroup', { name: 'نوع العرض' });
    await modes.waitFor();
    assert.match(await modes.getByRole('radio', { checked: true }).innerText(), /^المحتوى اليومي/);
    await modes.getByRole('radio', { checked: true }).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(300);
    assert.deepEqual(writes.slice(mark), [], 'Browsing mode options sends no writes');
    assert.equal(JSON.stringify(await screens(page)), before, 'Screens unchanged');
    assert.equal(await posts(page), published, 'Nothing published');
    await page.keyboard.press('Escape');
    await modes.waitFor({ state: 'detached' });

    // ---------- Topic and media edit the same draft ----------
    const title = page.getByLabel('عنوان اليوم', { exact: true });
    await title.fill('موضوع الويدجت ' + width);
    await page.locator('.cr-dock.changed').waitFor();
    const upload = panel(page).getByRole('button', {
      name: /اختر صورة أو فيديو|استبدال الصورة أو الفيديو/,
    });
    await upload.waitFor();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), upload.click()]);
    await chooser.setFiles({ name: 'widget.png', mimeType: 'image/png', buffer: PNG });
    await page.locator('.cr-toast').filter({ hasText: 'الصورة جاهزة' }).waitFor();
    await panel(page).locator('#today-media img').first().waitFor();
    assert.equal(await title.inputValue(), 'موضوع الويدجت ' + width, 'Upload keeps the title');
    assert.equal(await posts(page), published, 'Editing and uploading never publish');
    assert.equal(await select.inputValue(), daily.id, 'Still on the selected screen');
    // The draft preview shows the edit; publishing stays an explicit, separate action.
    assert.match(
      await page.locator('.cr-stage .cr-tv .screen').innerText(),
      new RegExp('موضوع الويدجت ' + width),
    );
    await page.getByRole('button', { name: 'نشر على الشاشة', exact: true }).waitFor();
    assert.match(await page.locator('.cr-dock').textContent(), /تعديلات غير منشورة/);

    // ---------- «صوت الشاشة»: live remote volume, separate from the draft ----------
    const showRow = () =>
      screens(page).then((rows) => JSON.stringify(rows.find((s) => s.id === show.id)));
    const showBefore = await showRow();
    const showPlayback = JSON.stringify(await playback(page, show.id));
    const playbackBefore = await playback(page, daily.id);
    mark = writes.length;
    await go(page, 'الشاشة');
    const volume = page.getByRole('slider', { name: 'مستوى صوت الشاشة عن بعد' });
    await volume.waitFor();
    await page.waitForTimeout(400);
    assert(
      writes.slice(mark).every((w) => w === 'media:watch:' + daily.id),
      'Opening Screen sends no playback command',
    );
    assert.equal((await playback(page, daily.id))[0]?.volume, playbackBefore[0]?.volume ?? 1);
    mark = writes.length;
    // A different level per viewport, so every run really changes the volume.
    const level = { 360: 0.35, 390: 0.45, 1280: 0.55 }[width];
    await volume.fill(String(level));
    for (let i = 0; i < 40; i++) {
      if ((await playback(page, daily.id))[0]?.volume === level) break;
      await page.waitForTimeout(100);
    }
    assert.equal((await playback(page, daily.id))[0]?.volume, level, 'Live volume applied');
    assert.deepEqual(writes.slice(mark), ['media:set:' + daily.id], 'Only one live volume command');
    assert.equal(await posts(page), published, 'Volume never publishes');
    assert.equal(JSON.stringify(await screens(page)), before, 'Volume never saves the draft');
    assert.equal(await showRow(), showBefore, 'Other screen unchanged');
    assert.equal(
      JSON.stringify(await playback(page, show.id)),
      showPlayback,
      'Other screen silent',
    );
    await go(page, 'اليوم');
    await page.locator('.cr-dock.changed').waitFor();
    assert.equal(await select.inputValue(), daily.id, 'Volume: still on the selected screen');
    assert(await noOverflow(page), width + 'px: screen volume control fits');
    await page.screenshot({ path: `work/today-widgets-volume-${width}.png` });

    // ---------- Saving the draft keeps the photo as a draft: nothing published ----------
    mark = writes.length;
    await press(page.getByRole('button', { name: 'حفظ المسودة', exact: true }));
    await page.locator('.cr-toast').filter({ hasText: 'تم حفظ المسودة' }).waitFor();
    const savedDaily = (await screens(page)).find((s) => s.id === daily.id);
    assert.equal(savedDaily.draft?.title, 'موضوع الويدجت ' + width, 'Draft title saved');
    assert(savedDaily.draft?.image, 'Draft main photo saved');
    assert.equal(savedDaily.template.displayMode, 'daily', 'Saving keeps the mode');
    assert.equal(await posts(page), published, 'Saving the draft never publishes');
    assert.equal(await showRow(), showBefore, 'Saving: other screen unchanged');
    assert(
      writes.slice(mark).every((w) => !w.startsWith('media:') && !w.startsWith('posts:')),
      'Saving sends no screen command and no post',
    );
    // Keep an unsaved edit so leaving the screen still asks first.
    await title.fill('موضوع الويدجت ' + width + ' ٢');

    // ---------- Live presentation: draft only, no automatic mode switch ----------
    const leave = page.getByRole('alertdialog');
    await select.selectOption(show.id);
    await leave.waitFor();
    await leave.getByRole('button', { name: 'إلغاء', exact: true }).click();
    await leave.waitFor({ state: 'detached' });
    assert.equal(await select.inputValue(), daily.id, 'Cancel stays on the unsaved draft');
    await select.selectOption(show.id);
    await leave.getByRole('button', { name: 'تجاهل وانتقل', exact: true }).click();
    const choice = () => panel(page).locator('.cr-callout');
    await choice().waitFor();
    assert.match(await choice().innerText(), /الشاشة تعرض عرضًا تقديميًا الآن/);
    await choice().getByRole('button', { name: 'فتح العروض' }).waitFor();
    assert.equal(await page.locator('#daily-title').count(), 0, 'Draft closed until chosen');
    assert.equal(await page.getByRole('button', { name: 'نشر على الشاشة' }).count(), 0);
    // Mode chooser: leaving the presentation asks first; cancel changes nothing.
    mark = writes.length;
    await press(modeButton(page));
    const showModes = page.getByRole('radiogroup', { name: 'نوع العرض' });
    await press(showModes.getByRole('radio', { name: /^المحتوى اليومي/ }));
    const confirm = page.getByRole('alertdialog', { name: 'إيقاف العرض التقديمي؟' });
    await confirm.waitFor();
    await confirm.getByRole('button', { name: 'إلغاء' }).click();
    await confirm.waitFor({ state: 'hidden' });
    await page.waitForTimeout(300);
    assert.deepEqual(writes.slice(mark), [], 'Cancel: no writes');
    assert.equal(
      (await screens(page)).find((s) => s.id === show.id).template.displayMode,
      'show',
      'Cancel: presentation keeps running',
    );
    await page.keyboard.press('Escape');
    await showModes.waitFor({ state: 'detached' });
    await press(choice().getByRole('button', { name: 'تحرير المسودة' }));
    await choice().filter({ hasText: 'مسودة فقط' }).waitFor();
    await title.fill('مسودة أثناء العرض');
    assert.equal(await page.getByRole('button', { name: 'نشر على الشاشة' }).count(), 0);
    assert.equal(await title.inputValue(), 'مسودة أثناء العرض');
    await press(page.getByRole('button', { name: 'حفظ المسودة', exact: true }));
    await page.locator('.cr-toast').filter({ hasText: 'تم حفظ المسودة' }).waitFor();
    let saved = (await screens(page)).find((s) => s.id === show.id);
    assert.equal(saved.draft?.title, 'مسودة أثناء العرض', 'Draft saved');
    assert.equal(saved.template.displayMode, 'show', 'Saving the draft keeps the presentation');
    assert.equal(await posts(page), published, 'Still nothing published');
    assert.equal(await select.inputValue(), show.id, 'Still on the selected screen');

    // Proceed: only the mode changes (after confirmation). The draft stays, nothing publishes.
    if (!mobile || width === 390) {
      await title.fill('مسودة بعد العرض');
      await press(modeButton(page));
      await press(showModes.getByRole('radio', { name: /^المحتوى اليومي/ }));
      await confirm.getByRole('button', { name: 'إيقاف العرض والتبديل' }).click();
      await page.getByRole('button', { name: 'نوع العرض: المحتوى اليومي' }).waitFor();
      saved = (await screens(page)).find((s) => s.id === show.id);
      assert.equal(saved.template.displayMode, 'daily', 'Mode applied after confirmation');
      assert.equal(await posts(page), published, 'Changing the mode never publishes');
      assert.equal(await title.inputValue(), 'مسودة بعد العرض', 'Unsaved draft kept');
      await page.getByRole('button', { name: 'نشر على الشاشة', exact: true }).waitFor();
    }
    // Back to the daily screen for the next viewport (discard the disposable draft).
    await select.selectOption(daily.id);
    // Asks only where the last step left unsaved text.
    if (!mobile || width === 390)
      await leave.getByRole('button', { name: 'تجاهل وانتقل', exact: true }).click();
    await page.locator('#daily-title').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ---------- Daily-only editor: the display mode is read-only ----------
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    await guideSeen(context);
    await isolate(context);
    const page = await context.newPage();
    const writes = watchWrites(page);
    await signIn(page, editor.login);
    assert.equal(await modeButton(page).count(), 0, 'No mode chooser');
    await panel(page).getByTitle('يغيّره مسؤول الحساب').waitFor();
    await panel(page)
      .getByRole('button', { name: /اختر صورة أو فيديو|استبدال الصورة أو الفيديو/ })
      .waitFor();
    await go(page, 'الشاشة');
    await page.getByRole('slider', { name: 'مستوى صوت الشاشة عن بعد' }).waitFor();
    assert(
      writes.every((w) => w.startsWith('media:watch:')),
      'Browsing sends no edits or commands',
    );
    await context.close();
  }

  // ---------- Slideshow: the main photo is the first photo; choosing it only reorders ----------
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    await guideSeen(context);
    await isolate(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const writes = watchWrites(page);
    await signIn(page, owner.login);
    const all = await screens(page);
    const daily = all.find((s) => s.name !== SHOW),
      show = all.find((s) => s.name === SHOW);
    await query(page, {
      table: 'screens',
      action: 'update',
      values: {
        template: { ...daily.template, displayMode: 'daily', mediaSlideshow: undefined },
        draft: null,
      },
      filters: [['id', 'eq', daily.id]],
    });
    await page.evaluate((id) => localStorage.setItem('admin-screen', id), daily.id);
    await page.reload();
    await page.locator('#daily-title').waitFor();
    const published = await posts(page);
    const showBefore = JSON.stringify((await screens(page)).find((s) => s.id === show.id));
    // Choose slideshow mode directly from Today (applies the mode only).
    await modeButton(page).tap();
    await page.getByRole('radio', { name: /^عرض شرائح الصور/ }).tap();
    await page.getByRole('button', { name: 'نوع العرض: عرض شرائح الصور' }).waitFor();
    assert.equal(await posts(page), published, 'Choosing slideshow never publishes');
    const chooser = page.waitForEvent('filechooser');
    await panel(page).getByRole('button', { name: 'إضافة صور متعددة' }).tap();
    await (
      await chooser
    ).setFiles([
      { name: 'first.png', mimeType: 'image/png', buffer: PNG },
      { name: 'second.png', mimeType: 'image/png', buffer: PNG },
    ]);
    const photos = panel(page).getByRole('radiogroup', { name: 'الصورة الرئيسية للعرض' });
    await photos.getByRole('radio').nth(1).waitFor();
    assert.match(
      await photos.getByRole('radio', { checked: true }).getAttribute('aria-label'),
      /first\.png/,
    );
    const savedBefore = JSON.stringify(await screens(page));
    const mark = writes.length;
    await photos.getByRole('radio', { name: /second\.png/ }).tap();
    assert.match(
      await photos.getByRole('radio', { checked: true }).getAttribute('aria-label'),
      /second\.png · الأولى/,
    );
    assert.match(
      await panel(page).locator('.background-slide-editor summary').first().innerText(),
      /second\.png/,
      'The slideshow order itself changed (no new storage)',
    );
    await page.locator('.cr-dock.changed').waitFor();
    await page.waitForTimeout(300);
    assert.deepEqual(writes.slice(mark), [], 'Choosing the main photo writes nothing');
    assert.equal(JSON.stringify(await screens(page)), savedBefore, 'Not saved until asked');
    assert.equal(await posts(page), published, 'Not published');
    assert.equal(
      JSON.stringify((await screens(page)).find((s) => s.id === show.id)),
      showBefore,
      'Other screen unchanged',
    );
    assert(await noOverflow(page), '390px: main photo picker fits');
    await page.screenshot({ path: 'work/today-widgets-slideshow-390.png', fullPage: true });
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('today-widgets-browser: ok');
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
