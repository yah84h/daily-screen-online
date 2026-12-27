// Control-space rebuild ("Operate"): layout invariants and the main flows in their new homes.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1, disposable
// accounts and screens. No production data, no network beyond 127.0.0.1.
// Usage: npm run build:local && node tests/control-space-browser.mjs
// Pass --layout to run only the layout pass (screenshots in work/cs-*.png).
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'control-space-')),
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
const owner = account('operate.owner', { admin: true, news: true, daily: true });
const editor = account('operate.editor', { admin: false, news: false, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'operate-test',
    users: [owner.record, editor.record],
  }),
  { mode: 0o600 },
);
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

const NAV = ['اليوم', 'العروض', 'الشاشة', 'التصميم', 'المزيد'];
const SECOND = 'شاشة اختبار التشغيل';
const layoutOnly = process.argv.includes('--layout');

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
async function posts(page) {
  const rows = await query(page, { table: 'posts', action: 'select' });
  for (const post of rows || []) delete post?.content?.mediaPlayback;
  return rows || [];
}
async function playback(page, screenId) {
  const rows = await query(page, { table: 'posts', action: 'select' });
  return rows.filter((p) => p.screen_id === screenId).map((p) => p.content.mediaPlayback);
}
/** Every write the page sends, in order (query writes, uploads, media commands but plain reads). */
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
const noOverflow = (page) =>
  page.evaluate(
    () =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= innerWidth + 1 &&
      [...document.querySelectorAll('main section, main fieldset, main .studio-page > *')].every(
        (el) => {
          const r = el.getBoundingClientRect();
          return r.width === 0 || (r.left >= -1 && r.right <= innerWidth + 1);
        },
      ),
  );

/** Visible interactive controls in the workspace that are shorter than 44px (phones). */
const smallTargets = (page) =>
  page.evaluate(() => {
    const skip = '.screen, .cr-mini, .touch-canvas, .loop-canvas-viewport';
    return [
      ...document.querySelectorAll(
        'main :is(button, select, summary, a.button, [role="radio"], input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([hidden]))',
      ),
    ]
      .filter((el) => !el.closest(skip))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && r.height < 43.5;
      })
      .map(
        (el) =>
          el.tagName.toLowerCase() +
          '«' +
          (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28) +
          '» ' +
          Math.round(el.getBoundingClientRect().height) +
          'px in .' +
          (el.parentElement?.closest('[class]')?.className?.toString().split(/\s+/)[0] || '?'),
      );
  });

/** Sticky/fixed elements inside main that are currently pinned on screen (phones). */
const pinned = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *')]
      .filter((el) => ['sticky', 'fixed'].includes(getComputedStyle(el).position))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
      })
      .map((el) => el.className.toString().split(/\s+/)[0]),
  );

let browser;
const problems = [];
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();

  // ---------- Layout pass: every workspace at 360, 390 and 1440 ----------
  for (const width of [360, 390, 1440]) {
    const mobile = width < 700;
    const height = mobile ? 800 : 960;
    const context = await browser.newContext({
      viewport: { width, height },
      ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    });
    await guideSeen(context);
    await isolate(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, owner.login);
    // Two screens so the target bar has something to switch.
    if (!(await screens(page)).some((s) => s.name === SECOND)) {
      const first = (await screens(page))[0];
      await query(page, {
        table: 'screens',
        action: 'insert',
        values: { name: SECOND, template: { ...first.template, displayMode: 'daily' } },
      });
      await page.reload();
      await page.locator('.studio-page').waitFor();
    }
    const nav = page.getByRole('navigation', { name: 'التنقل الرئيسي' });
    assert.deepEqual(await nav.getByRole('button').allInnerTexts(), NAV, 'Five destinations');
    assert.equal(await page.locator('.cr-welcome, .tour').count(), 0, 'No guide');
    assert.equal(await page.getByRole('tablist').count(), 0, 'No tab rows on Today');
    const go = async (label) => {
      await nav.getByRole('button', { name: label, exact: true }).click();
      await page.locator('.studio-page').waitFor();
      await page.waitForTimeout(350);
    };
    const check = async (name, heading) => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);
      if (heading)
        assert.equal(
          await page.locator('.cr-head h1').innerText(),
          heading,
          `${width}px ${name}: workspace header`,
        );
      // The selected screen is the operated target on every workspace.
      const target = page.getByRole('region', { name: 'الشاشة المحددة' });
      await target.waitFor();
      const picker = await page.getByRole('combobox', { name: 'الشاشة المحددة' }).boundingBox();
      const thumb = await page
        .getByRole('button', { name: 'معاينة المحتوى المنشور', exact: true })
        .boundingBox();
      if (!(thumb && picker && thumb.x + thumb.width <= picker.x + 1))
        problems.push(`${width}px ${name}: published thumbnail not at the physical left`);
      if (!(await noOverflow(page))) problems.push(`${width}px ${name}: horizontal overflow`);
      if (mobile) {
        const bar = await nav.boundingBox();
        if (!bar || Math.abs(bar.y + bar.height - height) > 2)
          problems.push(`${width}px ${name}: navigation is not the bottom bar`);
        for (const item of await smallTargets(page))
          problems.push(`${width}px ${name}: small target ${item}`);
        // Scroll halfway: at most one pinned control besides the navigation.
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
        await page.waitForTimeout(150);
        const stuck = await pinned(page);
        if (stuck.length > 1) problems.push(`${width}px ${name}: pinned ${stuck.join(', ')}`);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      await page.screenshot({ path: `work/cs-${name}-${width}.png`, fullPage: true });
    };
    await check('today', 'اليوم');
    await go('العروض');
    await check('presentations', 'العروض');
    await go('الشاشة');
    await page.getByRole('region', { name: 'التحكم عن بعد بالشاشة' }).waitFor();
    await check('screen', 'الشاشة');
    await go('التصميم');
    await page.getByRole('radiogroup', { name: 'نوع العرض' }).waitFor();
    const canvases = page.getByRole('group', { name: 'لوحة التصميم' });
    assert.deepEqual(await canvases.getByRole('button').allInnerTexts(), [
      'نوع العرض',
      'تصميم اليومي',
      'الخلفية والساعة',
      'الاختبارات',
      'المناسبات',
    ]);
    await check('design-mode', 'التصميم');
    await canvases.getByRole('button', { name: 'تصميم اليومي', exact: true }).click();
    await page.getByRole('group', { name: 'عناصر القالب' }).waitFor();
    await check('design-daily', 'التصميم');
    await canvases.getByRole('button', { name: 'الخلفية والساعة', exact: true }).click();
    await page.getByRole('group', { name: 'أدوات الخلفية' }).waitFor();
    await check('design-loop', 'التصميم');
    await canvases.getByRole('button', { name: 'الاختبارات', exact: true }).click();
    await page.getByRole('group', { name: 'أنماط جاهزة' }).waitFor();
    await check('design-exam', 'التصميم');
    await canvases.getByRole('button', { name: 'المناسبات', exact: true }).click();
    await page.getByRole('region', { name: 'تصاميم المناسبات' }).waitFor();
    await check('design-days', 'التصميم');
    await go('المزيد');
    await check('more', 'المزيد');
    for (const [item, name, heading] of [
      ['المواعيد القادمة', 'publishing', 'النشر والسجل'],
      ['الشاشات وهوية المدرسة', 'settings', 'الشاشات والإعدادات'],
    ]) {
      await go('المزيد');
      await page.getByRole('button', { name: new RegExp(item) }).click();
      await page.waitForTimeout(300);
      await check(name, heading);
    }
    assert.deepEqual(errors, [], `${width}px: no page errors`);
    await context.close();
  }
  if (problems.length) console.log(problems.join('\n'));
  assert.deepEqual(problems, [], 'Layout invariants');
  console.log('layout: ok');
  if (layoutOnly) process.exit(0);
  console.log('control-space-browser: ok');
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
