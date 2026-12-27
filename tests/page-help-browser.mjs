// Page help («تعرّف على هذه الصفحة») and sandboxed practice demos.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1 and disposable
// per-run accounts. No production data, no network beyond 127.0.0.1.
// Checks that practice never writes: no non-GET requests, no new endpoints, storage unchanged,
// the server's data folder byte-identical, and the published state unchanged.
// Usage: npm run build:local && node tests/page-help-browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideSeen } from './guide-seen.mjs';

// ---------- Static guard: practice code cannot reach the store, API, auth or storage ----------
{
  const source = await readFile('src/pages/admin/PracticeDemos.tsx', 'utf8');
  const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual(
    [...new Set(imports)].sort(),
    ['./pageHelpTopics', 'lucide-react', 'react'],
    'Practice demos import only React, icons and help types',
  );
  assert.doesNotMatch(
    source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''),
    /\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|sendBeacon|WebSocket|EventSource|supabase|FormData/,
    'Practice demos never touch network or storage APIs',
  );
  const help = await readFile('src/pages/admin/PageHelp.tsx', 'utf8');
  assert.match(help, /import type \{ Tab \} from '\.\/store'/, 'PageHelp uses store types only');
  assert.doesNotMatch(help, /@\/lib\/api|useAdmin|fetch\s*\(|localStorage/);
}

const folder = await mkdtemp(join(tmpdir(), 'page-help-')),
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
const owner = account('help.owner', { admin: true, news: true, daily: true });
const daily = account('help.daily', { admin: false, news: false, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'help-test',
    users: [owner.record, daily.record],
  }),
  { mode: 0o600 },
);

const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

/** Per-file sha256 of everything under the server's data folder. */
async function dataHash() {
  const files = {};
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else
        files[path.slice(folder.length)] = createHash('sha256')
          .update(await readFile(path))
          .digest('hex');
    }
  };
  await walk(join(folder, 'data'));
  return files;
}

const TABLES = ['school_settings', 'screens', 'students', 'posts', 'presets', 'screen_devices'];
/** Live server records, fetched from Node with the page's session cookie. */
/** Drop only the Screen keep-alive bookkeeping (mediaPlayback.revision/watchUntil). */
function normalize(recs) {
  const copy = structuredClone(recs);
  for (const post of copy.posts || []) {
    const playback = post?.content?.mediaPlayback;
    if (playback) {
      delete playback.revision;
      delete playback.watchUntil;
    }
  }
  return copy;
}

async function records(page) {
  const cookie = (await page.context().cookies(base)).map((c) => c.name + '=' + c.value).join('; ');
  const out = {};
  for (const table of TABLES) {
    const response = await fetch(base + '/local/query', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ table, action: 'select' }),
    });
    out[table] = (await response.json()).data;
  }
  return out;
}

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const nav = (page, name) =>
  page
    .getByRole('navigation', { name: 'التنقل الرئيسي' })
    .getByRole('button', { name: new RegExp('^\\S*\\s*' + name + '$') });
/** Title on the always-visible on-air monitor: the really published content, never the draft. */
const onAir = (page) => page.locator('.cr-onair-glass').locator('h1, h2, h3').first().innerText();
const help = (page) => page.locator('dialog.ds-help');
const helpTitle = (page) => help(page).locator('#ds-help-title');
const storage = (page) =>
  page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));

async function signIn(page, { username, password }) {
  await page.goto(base + '/login');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  await page.locator('.studio-page').waitFor();
}

async function openHelp(page, expectedTitle) {
  // Let the page's own loads and polling register in the baseline first.
  await page.waitForTimeout(1200);
  if (watcher) watcher.recording = true;
  await page.getByRole('button', { name: 'تعرّف على هذه الصفحة', exact: true }).click();
  await help(page).waitFor({ state: 'visible' });
  assert.equal(await helpTitle(page).innerText(), expectedTitle);
  await page.waitForFunction(() => document.activeElement?.id === 'ds-help-title');
}

async function closed(page) {
  await help(page).waitFor({ state: 'hidden' });
  if (watcher) watcher.recording = false;
}

async function closeWithEscape(page) {
  await page.keyboard.press('Escape');
  await closed(page);
  await page.waitForFunction(() => document.activeElement?.classList.contains('ds-help-trigger'));
}

/** Practice section is present and clearly labelled as practice. */
async function assertPractice(page, kind) {
  const practice = help(page).locator(`.ds-practice[data-practice="${kind}"]`);
  await practice.waitFor();
  assert.match(await practice.locator('.ds-practice-label').innerText(), /وضع التدريب/);
  assert.match(
    await practice.locator('.ds-practice-note').first().innerText(),
    /لا يُحفظ أو يُنشر/,
  );
  return practice;
}

/**
 * Request watcher. While the help is open (between openHelp and its close), any non-GET request,
 * any request to another origin, and any GET to an endpoint the page had not already requested
 * before is recorded as a violation. Static /assets/ chunks (the lazy practice code) and
 * same-origin font GETs are allowed.
 */
/**
 * Classify a same-origin non-GET request by its payload, per local-test/server.mjs:
 *  - 'read': POST /local/query {action:'select'}; POST /local/media-control {action:'state'}
 *    without `watch`/`token` (server replies playbackState(), no save()).
 *  - 'keepalive': /local/media-control {action:'state', watch:true} from a signed-in page. The
 *    server rewrites it to 'watch' and saves mediaPlayback.revision/watchUntil. The Screen page
 *    sends it on mount and every 20 s. Presentations also broadcasts a read-only `hello` for
 *    device status. Both are ordinary page traffic, tolerated only outside the help window.
 *    POST /local/rpc {name:'current_staff'} (returns the session's staff, no save()).
 *  - 'write': everything else (never allowed).
 */
function classify(r) {
  const path = new URL(r.url()).pathname;
  let input;
  try {
    input = r.postDataJSON() || {};
  } catch {
    return 'write';
  }
  if (path === '/local/query' && input.action === 'select') return 'read';
  // current_staff only returns the session's staff record (local-test/server.mjs rpc(): no save()).
  if (path === '/local/rpc' && input.name === 'current_staff') return 'read';
  if (path === '/local/media-control' && input.action === 'state' && !input.token)
    return input.watch ? 'keepalive' : 'read';
  if (
    path === '/local/signal' &&
    input.event === 'msg' &&
    typeof input.topic === 'string' &&
    input.topic.startsWith('show:') &&
    input.payload?.t === 'hello'
  )
    return 'keepalive';
  if (
    path === '/local/signal' &&
    input.event === 'command' &&
    typeof input.topic === 'string' &&
    input.topic.startsWith('screen:') &&
    input.payload?.name === 'ping' &&
    input.payload?.target === 'all'
  )
    return 'keepalive';
  return 'write';
}

let watcher = null;
function watchRequests(page) {
  const baseline = new Set();
  const seen = [];
  const self = {
    enabled: false,
    recording: false,
    keepalives: [],
    start: () => (self.enabled = true),
    stop: () => {
      self.enabled = false;
      return seen;
    },
  };
  page.on('request', (r) => {
    const url = new URL(r.url());
    const kind = r.method() !== 'GET' && url.origin === base ? classify(r) : null;
    let rpcName = '';
    if (kind && url.pathname === '/local/rpc') {
      try {
        rpcName = ' ' + String(r.postDataJSON()?.name);
      } catch {}
    }
    if (url.pathname === '/local/signal') {
      const input = r.postDataJSON();
      rpcName = ` ${input.topic?.split(':')[0]}/${input.event}/${input.payload?.t ?? '(no type)'}`;
    }
    const key = r.method() + ' ' + url.pathname + rpcName + (kind ? ' [' + kind + ']' : '');
    // Mutations are never baseline: any unclassified write after start() is a violation.
    if (self.enabled && kind === 'write') return seen.push(key);
    if (!(self.enabled && self.recording)) {
      // Outside the help window: the Screen page's keep-alive is logged, reads join the baseline.
      if (kind === 'keepalive') return void (self.enabled && self.keepalives.push(key));
      return baseline.add(key);
    }
    if (url.origin !== base) return seen.push('EXTERNAL ' + r.url());
    if (url.pathname.startsWith('/assets/')) return;
    // Same-origin static font files (e.g. /arabic-0.woff2) are not API traffic.
    if (r.method() === 'GET' && r.resourceType() === 'font') return;
    // Inside the help window even the keep-alive is a violation; reads must be known endpoints.
    if (kind === 'keepalive' || !baseline.has(key)) seen.push(key);
  });
  watcher = self;
  return self;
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

  // ---------- Owner, desktop: every page has help; full practice walkthrough writes nothing ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await guideSeen(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const requests = watchRequests(page);
    await signIn(page, owner.login);
    // Let initial loads and polling settle, so the baseline knows the page's own GETs.
    await page.waitForTimeout(2500);
    // Prewarm Screen: its first media read materializes posts[].content.mediaPlayback defaults
    // on the server. Do it before the baseline so the records snapshot already includes them.
    const mediaRead = page.waitForResponse(
      (r) => new URL(r.url()).pathname === '/local/media-control' && r.ok(),
    );
    await nav(page, 'الشاشة').click();
    await page.locator('.studio-page').waitFor();
    await mediaRead;
    await page.waitForLoadState('networkidle');
    await nav(page, 'اليوم').click();
    await page.locator('.studio-page').waitFor();
    await page.waitForTimeout(1200);
    const published = await onAir(page);
    // Baseline once the data folder is quiet (two identical snapshots 500 ms apart).
    let data = await dataHash();
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(500);
      const next = await dataHash();
      if (JSON.stringify(next) === JSON.stringify(data)) break;
      data = next;
    }
    const before = { storage: await storage(page), data, records: await records(page) };
    requests.start();

    // Today: edit + preview + practice publish.
    await openHelp(page, 'صفحة اليوم');
    assert.equal(await help(page).evaluate((d) => d.open && d.matches(':modal')), true);
    assert.equal(
      await page.evaluate(() =>
        document.querySelector('.cr-rail').contains(document.activeElement),
      ),
      false,
    );
    let practice = await assertPractice(page, 'editor');
    await practice.getByLabel('عنوان اليوم').fill('تجربة: لا تُنشر');
    assert.match(
      await practice.locator('.ds-practice-mini').first().innerText(),
      /تجربة: لا تُنشر/,
      'Draft preview follows the practice field',
    );
    await practice.getByRole('button', { name: 'نشر (تدريب)' }).click();
    assert.match(await practice.locator('.ds-practice-feedback').innerText(), /لم تتغير/);
    assert.match(
      await practice.locator('.ds-practice-mini').nth(1).innerText(),
      /تجربة: لا تُنشر/,
      'Practice screen shows the practice publish',
    );
    await practice.getByRole('button', { name: 'حفظ المسودة (تدريب)' }).click();
    await page.screenshot({ path: 'work/help-today-desktop.png', animations: 'disabled' });
    await closeWithEscape(page);
    // The real editor was not touched by the practice.
    assert.notEqual(await page.locator('#daily-title').inputValue(), 'تجربة: لا تُنشر');

    // Presentations: the interactive test presentation.
    await nav(page, 'العروض').click();
    await openHelp(page, 'العروض التقديمية');
    practice = await assertPractice(page, 'presentation');
    const next = practice.getByRole('button', { name: 'التالي', exact: true });
    const prev = practice.getByRole('button', { name: 'السابق', exact: true });
    const slideTitle = () => practice.locator('.ds-practice-slide h4').innerText();
    assert(await next.isDisabled(), 'Waiting screen first: nothing to step through yet');
    assert.match(await practice.locator('.ds-practice-stage').innerText(), /شاشة الانتظار/);
    await practice.getByRole('button', { name: 'ابدأ العرض' }).click();
    assert.equal(await slideTitle(), 'الإذاعة الصباحية');
    assert(await prev.isDisabled());
    await next.click();
    assert.equal(await slideTitle(), 'فقرات اليوم');
    assert.match(await practice.locator('[role="status"]').innerText(), /الشريحة ٢ من ٤/);
    // Keyboard on the stage (right-to-left: ← forward, → back, End, B).
    await practice.locator('.ds-practice-stage').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await slideTitle(), 'هل تعلم؟');
    await page.keyboard.press('ArrowRight');
    assert.equal(await slideTitle(), 'فقرات اليوم');
    await page.keyboard.press('End');
    assert.equal(await slideTitle(), 'شكرًا لكم');
    assert(await next.isDisabled(), 'Last slide: next is disabled');
    await page.keyboard.press('b');
    assert.equal(await practice.locator('.ds-practice-black').count(), 1);
    assert.equal(
      await practice.getByRole('button', { name: 'إظهار الشاشة' }).getAttribute('aria-pressed'),
      'true',
    );
    await practice.getByRole('button', { name: 'إظهار الشاشة' }).click();
    // Thumbnail numbers are decorative (aria-hidden), so the name is the slide title.
    await practice
      .locator('.ds-practice-thumbs')
      .getByRole('button', { name: 'الإذاعة الصباحية', exact: true })
      .click();
    assert.equal(await slideTitle(), 'الإذاعة الصباحية');
    await practice.getByRole('button', { name: 'ملاحظات المقدّم' }).click();
    assert.match(await practice.locator('.ds-practice-notes').innerText(), /التالي: فقرات اليوم/);
    await page.screenshot({ path: 'work/help-presentation-desktop.png', animations: 'disabled' });
    await practice.getByRole('button', { name: 'إنهاء العرض' }).click();
    assert.match(await practice.locator('.ds-practice-stage').innerText(), /شاشة الانتظار/);

    // Topic switcher lists every topic the owner may open.
    const topics = help(page).locator('.ds-help-topics li button');
    assert.deepEqual(await topics.allInnerTexts(), [
      'اليوم',
      'العروض',
      'الشاشة',
      'الجدولة والنشر',
      'التصميم',
      'الإعدادات',
      'المزيد',
    ]);
    assert.equal(await topics.nth(1).getAttribute('aria-current'), 'true');

    // Screen: playback practice.
    await topics.filter({ hasText: 'الشاشة' }).click();
    assert.equal(await helpTitle(page).innerText(), 'التحكم بالشاشة');
    await page.waitForFunction(() => document.activeElement?.id === 'ds-help-title');
    practice = await assertPractice(page, 'playback');
    await practice.getByRole('button', { name: 'إيقاف مؤقت' }).click();
    await practice.getByRole('button', { name: 'تشغيل / متابعة' }).waitFor();
    await practice.getByRole('button', { name: 'التالي في القائمة' }).click();
    assert.match(await practice.locator('.ds-practice-tv').innerText(), /جدول الاختبارات/);
    await practice.getByRole('slider').focus();
    await page.keyboard.press('Home');
    assert.match(await practice.locator('[role="status"]').innerText(), /الصوت ٠٪/);
    await practice.getByRole('checkbox').check();
    assert.match(await practice.locator('.ds-practice-tv').innerText(), /بانتظار جهاز العرض/);
    assert(await practice.getByRole('button', { name: 'التالي في القائمة' }).isDisabled());

    // Publishing: schedule, delete, restore — all local.
    await topics.filter({ hasText: 'الجدولة والنشر' }).click();
    assert.equal(await helpTitle(page).innerText(), 'النشر والسجل');
    practice = await assertPractice(page, 'schedule');
    const upcoming = practice.locator('.ds-practice-list').first().locator('li');
    assert.equal(await upcoming.count(), 1);
    await practice.getByRole('button', { name: 'جدولة (تدريب)' }).click();
    assert.equal(await upcoming.count(), 2);
    await practice.getByRole('button', { name: /حذف الموعد التجريبي: يوم الصحة/ }).click();
    assert.equal(await upcoming.count(), 1);
    await practice.getByRole('button', { name: 'استعادة كمسودة' }).first().click();
    assert.match(await practice.locator('[role="status"]').innerText(), /مسودتك الحقيقية لم تتغير/);

    // Design (admin): mode + colour on a practice screen.
    await topics.filter({ hasText: 'التصميم' }).click();
    practice = await assertPractice(page, 'design');
    const apply = practice.getByRole('button', { name: 'تطبيق (تدريب)' });
    assert(await apply.isDisabled());
    await practice.getByRole('radio', { name: 'خلفية الحصص' }).check();
    await practice.getByRole('radio', { name: 'أخضر' }).check();
    await apply.click();
    assert.match(await practice.locator('[role="status"]').innerText(), /لم يتغير/);

    // Settings: explanation only, no practice.
    await topics.filter({ hasText: 'الإعدادات' }).click();
    assert.equal(await helpTitle(page).innerText(), 'الشاشات والإعدادات');
    assert.equal(await help(page).locator('.ds-practice').count(), 0);

    // Backdrop click closes; focus returns to the trigger.
    await page.mouse.click(8, 8);
    await closed(page);
    await page.waitForFunction(() => document.activeElement?.classList.contains('ds-help-trigger'));

    // Every page the owner can open has page-specific help.
    const pages = [
      ['الشاشة', null, 'التحكم بالشاشة'],
      ['التصميم', null, 'نوع العرض والتصميم'],
      ['التصميم', 'تصميم اليومي', 'نوع العرض والتصميم'],
      ['التصميم', 'الخلفية والساعة', 'نوع العرض والتصميم'],
      ['المزيد', null, 'المزيد'],
      ['المزيد', 'المواعيد القادمة', 'النشر والسجل'],
      ['المزيد', 'الشاشات وهوية المدرسة', 'الشاشات والإعدادات'],
      ['اليوم', null, 'صفحة اليوم'],
    ];
    for (const [section, sub, expected] of pages) {
      await nav(page, section).click();
      if (sub)
        await page
          .locator(section === 'المزيد' ? '.cr-hub' : '[aria-label="لوحة التصميم"]')
          .getByRole('button', { name: new RegExp('^' + sub) })
          .click();
      await page.locator('.studio-page').waitFor();
      // Availability check only (no practice): run it outside the isolation window so the
      // page's own loads and keep-alive fall under the navigation rules. Writes still fail.
      const saved = watcher;
      watcher = null;
      await openHelp(page, expected);
      await closeWithEscape(page);
      watcher = saved;
    }

    // Nothing was written by any practice.
    await page.waitForTimeout(500);
    assert.deepEqual(requests.stop(), [], 'Practice made no write or new requests');
    assert.equal(await storage(page), before.storage, 'Local/session storage unchanged');
    // Business records (live server state, read outside the page so the watcher ignores it).
    const comparable = (r) => (requests.keepalives.length ? normalize(r) : r);
    assert.deepEqual(
      comparable(await records(page)),
      comparable(before.records),
      'Business records unchanged',
    );
    {
      const after = await dataHash();
      const changed = [...new Set([...Object.keys(before.data), ...Object.keys(after)])]
        .filter((f) => before.data[f] !== after[f])
        .sort();
      // state.json is the server's serialised copy of the same records; save() rewrites the
      // whole file, so compare what it persists, not its bytes.
      const state = '/data/state.json';
      if (changed.includes(state)) {
        const persisted = JSON.parse(await readFile(join(folder, state), 'utf8'));
        assert.deepEqual(
          comparable(
            Object.fromEntries(
              TABLES.map((t) => [t, before.records[t] === null ? null : (persisted[t] ?? [])]),
            ),
          ),
          comparable(before.records),
          'Persisted records unchanged',
        );
        console.log(
          'state.json rewritten; normalized records equal. Keep-alives:',
          requests.keepalives,
        );
      }
      assert.deepEqual(
        changed.filter((f) => f !== state),
        [],
        'No other server data file changed',
      );
    }
    assert.equal(await onAir(page), published);

    // Help links to the existing tour (and closes itself first).
    await openHelp(page, 'صفحة اليوم');
    await help(page).getByRole('button', { name: 'الجولة التعريفية' }).click();
    await closed(page);
    await page.locator('.tour-card[role="dialog"]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.tour-card').waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ---------- Mobile 360/390: sheet fits, practice controls usable by touch ----------
  for (const width of [360, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 760 },
      isMobile: true,
      hasTouch: true,
    });
    await guideSeen(context);
    const page = await context.newPage();
    const requests = watchRequests(page);
    await signIn(page, owner.login);
    await page.waitForTimeout(2000);
    requests.start();
    assert(await noOverflow(page), 'Admin with help button fits ' + width + 'px');
    await nav(page, 'العروض').tap();
    await openHelp(page, 'العروض التقديمية');
    const practice = await assertPractice(page, 'presentation');
    await practice.getByRole('button', { name: 'ابدأ العرض' }).tap();
    await practice.getByRole('button', { name: 'التالي', exact: true }).tap();
    assert.equal(await practice.locator('.ds-practice-slide h4').innerText(), 'فقرات اليوم');
    const box = await help(page).boundingBox();
    assert(box.x >= 0 && box.x + box.width <= width + 1, 'Sheet fits ' + width + 'px');
    const overflowing = await help(page).evaluate((dialog) =>
      [...dialog.querySelectorAll('button, input, .ds-practice-stage')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width && (r.left < -1 || r.right > innerWidth + 1);
        })
        .map((el) => el.textContent),
    );
    assert.deepEqual(overflowing, [], 'All help controls fit ' + width + 'px');
    const small = await help(page).evaluate((dialog) =>
      [...dialog.querySelectorAll('button')]
        .filter((b) => b.getBoundingClientRect().height < 40)
        .map((b) => b.textContent),
    );
    assert.deepEqual(small, [], 'Touch targets are at least 40px tall');
    await page.screenshot({ path: `work/help-presentation-${width}.png`, animations: 'disabled' });
    await help(page).getByRole('button', { name: 'إغلاق' }).tap();
    await closed(page);
    assert.deepEqual(requests.stop(), [], 'No writes on mobile practice');
    await context.close();
  }

  // ---------- Reduced motion: no dialog or slide animation ----------
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 780 },
      reducedMotion: 'reduce',
    });
    await guideSeen(context);
    const page = await context.newPage();
    watcher = null;
    await signIn(page, owner.login);
    await nav(page, 'العروض').click();
    await openHelp(page, 'العروض التقديمية');
    assert.equal(await help(page).evaluate((d) => getComputedStyle(d).animationName), 'none');
    await help(page).getByRole('button', { name: 'ابدأ العرض' }).click();
    assert.equal(
      await help(page)
        .locator('.ds-practice-slide')
        .evaluate((s) => getComputedStyle(s).animationName),
      'none',
    );
    await context.close();
  }

  // ---------- Daily-only: no admin topics; presentations help points to the admin ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await guideSeen(context);
    const page = await context.newPage();
    const requests = watchRequests(page);
    await signIn(page, daily.login);
    await page.waitForTimeout(2000);
    requests.start();
    await nav(page, 'العروض').click();
    await openHelp(page, 'العروض التقديمية');
    assert.deepEqual(await help(page).locator('.ds-help-topics li button').allInnerTexts(), [
      'اليوم',
      'العروض',
      'الشاشة',
      'الجدولة والنشر',
      'المزيد',
    ]);
    assert.match(await help(page).locator('.ds-help-steps').innerText(), /اطلب من مسؤول الشاشة/);
    await help(page).locator('.ds-help-topics').getByRole('button', { name: 'المزيد' }).click();
    assert.doesNotMatch(await help(page).locator('.ds-help-intro').innerText(), /إعدادات/);
    await closeWithEscape(page);
    assert.deepEqual(requests.stop(), []);
    await context.close();
  }

  console.log(
    'PASS: page help on every admin page, practice presentation (start/next/prev/keys/blackout/' +
      'notes/thumbs/end), editor, playback, schedule, design; permissions; focus/Escape/backdrop; ' +
      'tour link; 360/390/desktop; reduced motion; no writes (requests, storage, data folder).',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
