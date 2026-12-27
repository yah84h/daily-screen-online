// First-visit guide of /admin: the welcome that opens by itself, its practice studio, the guided
// tour and the setup list; plus the makers placeholder, wordmarks and the shell's layout.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1 and disposable
// per-run accounts (owner/admin, daily-only, news-only, pending password change).
// Usage: npm run build:local && node tests/onboarding-browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';

const WORDMARK = 'إِذَاعَتِي';
const MAKERS = 'عن صنّاع إِذَاعَتِي (placeholder)';
const FORBIDDEN =
  /سعر|أسعار|باقة|اشتراك|اشترك|ريال|الدفع|ادفع|سجّل الآن|إنشاء حساب|اطلب عرض|المبيعات|جرّب مجانًا|pricing|checkout|subscribe|sign up|signup/i;

// ---------- Static guard: the practice studio cannot reach the store, API, auth or storage ----------
for (const [file, allowed] of [
  ['PracticeStudio', ['lucide-react', 'react']],
  ['Welcome', ['../onboarding', './PracticeStudio', 'lucide-react', 'react']],
]) {
  const source = await readFile(`src/pages/admin/guide/${file}.tsx`, 'utf8');
  const imports = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(imports)].sort(), allowed, file + ' imports nothing that writes');
  assert.doesNotMatch(
    source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''),
    /\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|sendBeacon|WebSocket|supabase/,
    file + ' never touches network or storage APIs',
  );
}

const folder = await mkdtemp(join(tmpdir(), 'onboarding-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });

// Disposable accounts with random per-run passwords.
const account = (username, permissions, extra = {}) => {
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
      ...extra,
    },
  };
};
const owner = account('Archo', { admin: true, news: true, daily: true });
const daily = account('teacher.daily', { admin: false, news: false, daily: true });
const news = account('news.only', { admin: false, news: true, daily: false });
const pending = account(
  'pending.pw',
  { admin: false, news: false, daily: true },
  { mustChangePassword: true },
);
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'archo-2027',
    users: [owner.record, daily.record, news.record, pending.record],
  }),
  { mode: 0o600 },
);

const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

/** Font families Chromium actually used to draw the first element matching `selector`. */
async function renderedFonts(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts.map((f) => f.familyName);
  } finally {
    await cdp.detach();
  }
}

/** Chrome typography: Cairo wordmark lockup (when `brand` is given), untracked Arabic headings. */
async function assertTypography(page, brand) {
  await page.evaluate(() => document.fonts.ready);
  if (brand) {
    const fonts = await renderedFonts(page, brand + ' .ds-wordmark');
    assert(fonts.length && fonts.every((f) => /^Cairo/.test(f)), 'Wordmark in Cairo: ' + fonts);
    const wm = await page.locator(brand + ' .ds-wordmark').evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        weight: s.fontWeight,
        spacing: s.letterSpacing,
        oneLine: el.getBoundingClientRect().height < parseFloat(s.fontSize) * 2.2,
        dot: getComputedStyle(el, '::after').content,
      };
    });
    assert.equal(wm.weight, '800');
    assert(['normal', '0px'].includes(wm.spacing), 'Wordmark untracked');
    assert(wm.oneLine, 'Wordmark on one line');
    assert.equal(wm.dot, '""', 'Brand lockup has the accent dot');
  }
  const headings = await page.evaluate(() =>
    [...document.querySelectorAll('.ds-root :is(h1, h2, h3)')]
      .filter((h) => !h.closest('.screen, .screen-rotation') && h.getClientRects().length)
      .map((h) => {
        const c = getComputedStyle(h);
        return {
          text: h.textContent.trim().slice(0, 24),
          spacing: c.letterSpacing,
          leading: parseFloat(c.lineHeight) / parseFloat(c.fontSize),
        };
      }),
  );
  assert(headings.length > 0, 'Headings present');
  for (const h of headings) {
    assert(['normal', '0px'].includes(h.spacing), 'Heading untracked: ' + JSON.stringify(h));
    assert(!(h.leading < 1.25), 'Heading leading fits Arabic: ' + JSON.stringify(h));
  }
}
const tourKey = (id) => `ezaati:tour:v2:${id}`;
const status = (page, account) =>
  page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) || 'null')?.status ?? null,
    tourKey(account.record.id),
  );
const dialog = (page) => page.getByRole('dialog');
const welcome = (page) => page.locator('dialog.cr-welcome');
const panelReady = (page) => page.locator('#daily-title').waitFor();
const focusedOn = (page, selector) =>
  page.waitForFunction((s) => !!document.activeElement?.matches(s), selector);
const accountButton = 'summary[aria-label="الحساب"]';

/** Requests that change something on the server (reads and status checks are POSTs here too). */
function watchWrites(page) {
  const writes = [];
  page.on('request', (r) => {
    if (r.method() === 'GET') return;
    const path = new URL(r.url()).pathname;
    let input = {};
    try {
      input = r.postDataJSON() || {};
    } catch {}
    const read =
      path === '/local/auth/session' ||
      (path === '/local/query' && input.action === 'select') ||
      (path === '/local/rpc' && input.name === 'current_staff') ||
      (path === '/local/media-control' && input.action === 'state') ||
      (path === '/local/signal' && ['ping', undefined].includes(input.payload?.name));
    if (!read) writes.push(r.method() + ' ' + path);
  });
  return writes;
}

/** The welcome is on screen by itself, as a real modal with focus on its title. */
async function welcomed(page) {
  await welcome(page).waitFor();
  await focusedOn(page, '#cr-welcome-title');
  assert.equal(await welcome(page).evaluate((d) => d.matches(':modal')), true, 'Modal welcome');
}

async function signIn(page, { username, password }) {
  await page.goto(base + '/login');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
}

/** Spotlight surrounds the target and the card stays inside the viewport. */
async function assertHighlights(page, target) {
  const geo = await page.evaluate((name) => {
    const t = document.querySelector(`[data-tour="${name}"]`)?.getBoundingClientRect();
    const s = document.querySelector('.tour-spot')?.getBoundingClientRect();
    const c = document.querySelector('.tour-card')?.getBoundingClientRect();
    return {
      t: t && { top: t.top, left: t.left, right: t.right, bottom: t.bottom },
      s: s && { top: s.top, left: s.left, right: s.right, bottom: s.bottom },
      c: c && { top: c.top, left: c.left, right: c.right, bottom: c.bottom },
      vw: document.documentElement.clientWidth,
      vh: innerHeight,
    };
  }, target);
  assert(geo.t && geo.s && geo.c, 'Target, spotlight and card exist for ' + target);
  const near = (a, b) => Math.abs(a - b) <= 8;
  assert(
    near(geo.s.top, geo.t.top - 6) &&
      near(geo.s.left, geo.t.left - 6) &&
      near(geo.s.right, geo.t.right + 6) &&
      // On small screens the light covers the top of a tall control, leaving room for the card.
      (near(geo.s.bottom, geo.t.bottom + 6) ||
        (geo.vw < 1024 && geo.s.bottom < geo.t.bottom && geo.s.bottom - geo.s.top > 120)),
    `Spotlight wraps ${target}: ${JSON.stringify(geo)}`,
  );
  assert(
    geo.c.left >= 0 && geo.c.right <= geo.vw + 1 && geo.c.top >= 0 && geo.c.bottom <= geo.vh + 1,
    `Card inside viewport on ${target}: ${JSON.stringify(geo)}`,
  );
  // Card does not cover the lit part of the control.
  const overlap =
    geo.c.left < geo.s.right &&
    geo.c.right > geo.s.left &&
    geo.c.top < geo.s.bottom &&
    geo.c.bottom > geo.s.top;
  assert(!overlap, `Card does not cover ${target}`);
}

/** Skip straight from the welcome to the tour (the welcome's own steps are tested once). */
async function startTour(page) {
  await welcomed(page);
  await welcome(page).getByRole('button', { name: 'جرّب النشر' }).click();
  await welcome(page).getByRole('button', { name: 'التالي' }).click();
  await welcome(page).getByRole('button', { name: 'أرني اللوحة' }).click();
  await page.locator('.tour-card').waitFor();
}

/** Walk an opened tour to the end; returns the step titles seen. */
async function walkTour(page, { shots } = {}) {
  const titles = [];
  let previous = '';
  for (let i = 0; i < 12; i++) {
    // Wait for the next step to render, then for the spotlight's short glide to settle.
    await page.waitForFunction((prev) => {
      const text = document.querySelector('.tour-progress')?.textContent;
      return text && text !== prev && document.querySelector('.tour-spot');
    }, previous);
    await page.waitForTimeout(100);
    await page.waitForFunction(() =>
      document
        .querySelector('.tour-spot')
        .getAnimations()
        .every((glide) => glide.playState === 'finished'),
    );
    const progress = await dialog(page).locator('.tour-progress').innerText();
    previous = progress;
    const m = progress.match(/الخطوة (\S+) من (\S+)/);
    assert(m, 'Progress label: ' + progress);
    titles.push(await dialog(page).locator('#tour-title').innerText());
    const target = await page.evaluate(() => {
      const spot = document.querySelector('.tour-spot')?.getBoundingClientRect();
      if (!spot) return null;
      return [...document.querySelectorAll('[data-tour]')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return Math.abs(r.top - 6 - spot.top) < 9 && Math.abs(r.left - 6 - spot.left) < 9;
        })
        .map((el) => el.getAttribute('data-tour'))[0];
    });
    if (!target)
      assert.fail(
        'A real control is highlighted at step ' +
          (i + 1) +
          ': ' +
          JSON.stringify(
            await page.evaluate(() => ({
              spot: document.querySelector('.tour-spot')?.getBoundingClientRect().toJSON(),
              targets: [...document.querySelectorAll('[data-tour]')].map((e) => [
                e.dataset.tour,
                e.getBoundingClientRect().toJSON(),
              ]),
            })),
          ),
      );
    await assertHighlights(page, target);
    assert(
      await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')),
      'Focus is inside the tour dialog',
    );
    if (shots) await page.screenshot({ path: `${shots}-${i + 1}.png`, animations: 'disabled' });
    const finish = dialog(page).getByRole('button', { name: 'إنهاء الجولة', exact: true });
    if (await finish.count()) {
      await finish.click();
      break;
    }
    await dialog(page).getByRole('button', { name: 'التالي' }).click();
  }
  await dialog(page).waitFor({ state: 'detached' });
  return titles;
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

  // ---------- Public homepage: makers placeholder, wordmark, no commerce, no font files ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const fonts = [];
    page.on('request', (r) => {
      // The app's existing bundled fonts are same-origin; Thmanyah must never be fetched and no
      // font may come from another host (PR #59: local() only, fallback otherwise).
      const font = /\.(woff2?|ttf|otf)(\?|$)/i.test(r.url());
      if (/thmanyah/i.test(r.url()) || (font && !r.url().startsWith(base))) fonts.push(r.url());
    });
    await page.goto(base + '/');
    await page.getByRole('heading', { level: 1 }).waitFor();
    assert.equal(await page.locator('.pub-brand .ds-wordmark').innerText(), WORDMARK);
    assert.match(await page.locator('.home-footer').innerText(), new RegExp(WORDMARK));
    const makers = page.getByRole('heading', { level: 2, name: MAKERS, exact: true });
    assert.equal(await makers.count(), 1, 'Makers heading, exact text');
    const cards = page.locator('.home-makers .home-maker');
    assert.deepEqual(await cards.allInnerTexts(), ['يحيى', 'Archo'], 'Exactly two name-only cards');
    assert.equal(
      await page.locator('.home-makers a, .home-makers img, .home-makers p').count(),
      0,
      'No links, photos or bios in the makers placeholder',
    );
    assert(
      await page.evaluate(() => {
        const main = document.querySelector('.ds-root main');
        return main?.lastElementChild?.classList.contains('home-makers');
      }),
      'Makers section is the last section of the page content',
    );
    // Content copy keeps the plain spelling; only wordmarks are vocalised.
    assert.match(await page.locator('#how-title').innerText(), /إذاعتي/);
    assert.doesNotMatch(await page.locator('.ds-root').innerText(), FORBIDDEN);
    // Typography: wordmarks in running text use the mark face but not the lockup dot; the
    // on-air TV depiction keeps its original stack.
    const makersFonts = await renderedFonts(page, '#makers-title .ds-wordmark');
    assert(makersFonts.length && makersFonts.every((f) => /^Cairo/.test(f)), String(makersFonts));
    const footerMark = page.locator('.home-footer .ds-wordmark');
    const footerDot = await footerMark.evaluate((el) => getComputedStyle(el, '::after').content);
    assert.equal(footerDot, 'none', 'No lockup dot in running text');
    const tvScreen = page.locator('.home-tv-screen').first();
    const tvFont = await tvScreen.evaluate((el) => getComputedStyle(el).fontFamily);
    assert.match(tvFont, /^"Noto Sans Arabic"/, 'On-air depiction keeps its stack');
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => scrollTo(0, 0));
      await assertTypography(page, '.pub-brand');
      await makers.scrollIntoViewIfNeeded();
      assert(await noOverflow(page), 'Homepage fits ' + width + 'px');
      const [a, b] = await cards.evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().toJSON()),
      );
      assert(a.right <= width && b.left >= 0, 'Maker cards fit ' + width + 'px');
      await page.screenshot({ path: `work/makers-${width}.png`, fullPage: false });
    }
    assert.deepEqual(fonts, [], 'No font binaries or hosted Thmanyah requested');
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(base + '/login');
    assert.equal(await page.locator('.pub-brand .ds-wordmark').innerText(), WORDMARK);
    await page.getByRole('heading', { level: 1 }).waitFor();
    await assertTypography(page, '.pub-brand');
    assert(await noOverflow(page), 'Sign-in fits 360px');
    await page.screenshot({ path: 'work/type-login-360.png' });
    await context.close();
  }

  // ---------- Owner/admin, desktop: welcome, practice, tour, setup list, replays ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const writes = watchWrites(page);
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');

    // First visit: the welcome opens by itself, greets by name, and holds the keyboard.
    await welcomed(page);
    writes.length = 0;
    assert.match(await welcome(page).innerText(), /أهلًا Archo/);
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      assert(
        await page.evaluate(
          () =>
            document.activeElement === document.body ||
            !!document.activeElement?.closest('.cr-welcome'),
        ),
        'Tab never reaches the panel behind the welcome',
      );
    }
    await page.screenshot({ path: 'work/welcome-desktop.png', animations: 'disabled' });

    // Practice: the draft follows every letter, the pretend TV only follows «نشر».
    await welcome(page).getByRole('button', { name: 'جرّب النشر' }).click();
    await focusedOn(page, '#cr-welcome-title');
    const draft = welcome(page).locator('.cr-try-draft .cr-demo p').first();
    const air = welcome(page).locator('.cr-try-air .cr-demo p');
    const send = welcome(page).locator('.cr-publish');
    assert.equal(await air.innerText(), 'أهلًا بكم');
    assert(await send.isDisabled(), 'Nothing to publish before a message is written');
    await welcome(page).getByLabel('رسالتك').fill('رسالة تدريب');
    assert.equal(await draft.innerText(), 'رسالة تدريب');
    assert.equal(await air.innerText(), 'أهلًا بكم', 'Writing does not change the practice TV');
    await welcome(page).getByRole('button', { name: 'فضاء' }).click();
    await page.screenshot({ path: 'work/welcome-practice-desktop.png', animations: 'disabled' });
    await send.click();
    await page.waitForFunction(
      () => document.querySelector('.cr-try-air .cr-demo p')?.textContent === 'رسالة تدريب',
    );
    assert.match(await welcome(page).getByRole('status').innerText(), /وصلت/);
    assert.equal(
      await welcome(page).locator('.cr-try .ghost').count(),
      0,
      'The flying copy is gone',
    );
    await welcome(page).getByRole('button', { name: 'رائع، التالي' }).click();
    assert.equal(await page.locator('#cr-welcome-title').innerText(), 'عرفت أهم ما في اللوحة');

    // The tour of the real panel: everything behind it is inert, and nothing is pressed.
    await welcome(page).getByRole('button', { name: 'أرني اللوحة' }).click();
    await welcome(page).waitFor({ state: 'detached' });
    await focusedOn(page, '#tour-title');
    assert.equal(await dialog(page).getAttribute('aria-modal'), 'true');
    assert(
      await page.evaluate(() =>
        ['.cr-rail', '.cr-top', '.cr-main'].every((s) => document.querySelector(s).inert),
      ),
      'The panel behind the tour is inert',
    );
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      assert(
        await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')),
        'Tab stays in the tour card',
      );
    }
    const hit = await page.evaluate(() => {
      const r = document.querySelector('[data-tour="publish"]').getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.className;
    });
    assert.match(String(hit), /tour-/, 'Clicks land on the tour layer, not the panel');
    const titles = await walkTour(page, { shots: 'work/tour-desktop' });
    assert.deepEqual(
      titles,
      [
        'مسودتك على شاشة كبيرة',
        'اكتب هنا',
        'ثم انشر',
        'ما على التلفاز الآن',
        'بقية الأدوات',
        'لا تجد شيئًا؟ ابحث عنه',
      ],
      'Tour: draft, editor, publish, on air, pages, search',
    );
    assert.deepEqual(writes, [], 'Neither the practice nor the tour wrote anything');
    assert(
      await page.evaluate(() => !document.querySelector('.cr-main').inert),
      'The panel is interactive again',
    );
    await focusedOn(page, 'h1');

    // Completion: versioned per user id; no name, password or token.
    const stored = await page.evaluate((k) => localStorage.getItem(k), tourKey(owner.record.id));
    assert(stored, 'Completion stored under the versioned per-user key');
    assert.equal(JSON.parse(stored).status, 'done');
    assert.deepEqual(Object.keys(JSON.parse(stored)).sort(), ['at', 'status']);
    const allStorage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert(!allStorage.includes(owner.login.password), 'No password in storage');
    assert(
      !Object.keys(JSON.parse(allStorage)).some(
        (k) => /^ezaati:(tour|setup)/.test(k) && /Archo/.test(k),
      ),
      'Guide keys use the opaque id, not the username',
    );

    // It never comes back by itself.
    await page.reload();
    await panelReady(page);
    await page.waitForTimeout(800);
    assert.equal(await dialog(page).count(), 0, 'A finished guide does not open again');
    assert.equal(await page.locator('.cr-brand .ds-wordmark').innerText(), WORDMARK);
    await assertTypography(page, '.cr-brand');

    // Setup list: real steps that open the real thing, and tick from real data.
    const setup = page.locator('.cr-setup');
    await setup.getByRole('heading', { name: 'جهّز شاشتك' }).waitFor();
    await setup.getByRole('button', { name: 'إضافة: أضف اسم المدرسة وشعارها' }).click();
    await dialog(page).waitFor();
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    await setup.getByRole('button', { name: 'ربط: اربط تلفازًا بهذه الشاشة' }).click();
    await dialog(page).waitFor();
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    const left = await setup.locator('li:not(.done)').count();
    const write = setup.getByRole('button', { name: 'اكتب: اكتب رسالة وانشرها' });
    if (await write.count()) {
      await write.click();
      await focusedOn(page, '#daily-title');
      await page.locator('#daily-title').fill('أول رسالة');
      await page.getByRole('button', { name: 'نشر على الشاشة', exact: true }).click();
      await page.waitForFunction(
        (n) => document.querySelectorAll('.cr-setup li:not(.done)').length === n - 1,
        left,
      );
    }
    await setup.getByRole('button', { name: 'إخفاء قائمة التجهيز' }).click();
    assert.equal(await setup.count(), 0);
    await page.reload();
    await panelReady(page);
    assert.equal(await setup.count(), 0, 'A closed setup list stays closed');

    // Replay from the account menu; Escape ends and focus returns to the account button.
    await page.locator(accountButton).click();
    const menu = page.locator('.cr-account-menu');
    assert.equal(
      await menu.getByRole('link', { name: 'تغيير كلمة المرور' }).getAttribute('href'),
      '/password',
    );
    await menu.getByRole('button', { name: 'الجولة التعريفية' }).click();
    await focusedOn(page, '#tour-title');
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    await focusedOn(page, accountButton);
    assert.equal(await status(page, owner), 'skipped');
    await page.locator(accountButton).click();
    await menu.getByRole('button', { name: 'البداية والتدريب' }).click();
    await welcomed(page);
    await page.keyboard.press('Escape');
    await welcome(page).waitFor({ state: 'detached' });
    await focusedOn(page, accountButton);

    // Replay from «المزيد»: the tour brings the user to «اليوم», where its controls are.
    const nav = page.getByRole('navigation', { name: 'التنقل الرئيسي' });
    await nav.getByRole('button', { name: 'المزيد' }).click();
    await page
      .locator('.cr-hub')
      .getByRole('button', { name: /الجولة التعريفية/ })
      .click();
    await dialog(page).getByRole('button', { name: 'التالي' }).click();
    assert.equal(await dialog(page).locator('#tour-title').innerText(), 'اكتب هنا');
    assert.equal(
      await nav.getByRole('button', { name: 'اليوم' }).getAttribute('aria-current'),
      'page',
    );
    await dialog(page).getByRole('button', { name: 'تخطي الجولة' }).click();
    await dialog(page).waitFor({ state: 'detached' });

    // Direct routes and role guards are unchanged for the owner.
    for (const route of ['/users', '/news']) {
      await page.goto(base + route);
      await page.waitForTimeout(500);
      assert.equal(new URL(page.url()).pathname, route);
    }
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ---------- Phones (each a new device): everything fits, big targets, skip is final ----------
  for (const width of [360, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');
    await welcomed(page); // per device: welcomed again on a new one
    for (const [step, next] of [
      ['hello', 'جرّب النشر'],
      ['practice', 'التالي'],
      ['ready', 'أرني اللوحة'],
    ]) {
      await welcome(page).evaluate((d) =>
        Promise.all(
          d
            .getAnimations({ subtree: true })
            .filter((a) => a.effect.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      const bad = await welcome(page).evaluate((d) =>
        [...d.querySelectorAll('button, input')]
          .map((el) => [el.textContent || el.id, el.getBoundingClientRect()])
          .filter(([, r]) => r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth)
          .map(([name, r]) => `${name} ${Math.round(r.width)}×${Math.round(r.height)}`),
      );
      assert.deepEqual(bad, [], `Welcome «${step}» fits ${width}px with 44px targets`);
      assert(await noOverflow(page), `Welcome «${step}» fits ${width}px`);
      await page.screenshot({ path: `work/welcome-${step}-${width}.png`, animations: 'disabled' });
      await welcome(page).getByRole('button', { name: next }).tap();
    }
    await page.locator('.tour-card').waitFor();
    const titles = await walkTour(page, { shots: `work/tour-${width}` });
    assert.equal(titles.length, 6);
    assert(await noOverflow(page), 'Panel fits ' + width + 'px after the tour');
    await assertTypography(page);
    await page.screenshot({ path: `work/panel-${width}.png`, animations: 'disabled' });
    for (const route of ['/news', '/users']) {
      await page.goto(base + route);
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      await assertTypography(page);
      assert(await noOverflow(page), route + ' fits ' + width + 'px');
      await page.screenshot({ path: `work/type-${route.slice(1)}-${width}.png` });
    }
    await context.close();
  }

  // ---------- Reduced motion: publishing in the practice and the spotlight do not animate ----------
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 780 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');
    await welcomed(page);
    await welcome(page).getByRole('button', { name: 'جرّب النشر' }).click();
    await welcome(page).getByRole('button', { name: 'صباح الخير يا أبطال' }).click();
    const flew = await welcome(page).evaluate((d) => {
      d.querySelector('.cr-publish').click();
      return d.querySelectorAll('.cr-try .ghost').length;
    });
    assert.equal(flew, 0, 'Reduced motion: nothing flies');
    await welcome(page).getByRole('button', { name: 'رائع، التالي' }).click();
    await welcome(page).getByRole('button', { name: 'أرني اللوحة' }).click();
    const duration = await page
      .locator('.tour-spot')
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    assert.match(duration, /^0s(, 0s)*$/, 'Reduced motion: spotlight does not animate');
    await page.keyboard.press('Escape');
    await context.close();
  }

  // ---------- Storage blocked: the welcome would return on every visit, so it never opens ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addInitScript(() => {
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (String(key).startsWith('ezaati:tour:')) throw new Error('blocked');
        return read.call(this, key);
      };
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await panelReady(page);
    await page.waitForTimeout(800);
    assert.equal(await dialog(page).count(), 0, 'No welcome without storage');
    await context.close();
  }

  // ---------- Daily-only: permitted steps only, no design page ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await signIn(page, daily.login);
    await page.waitForURL(base + '/admin');
    // «تخطَّ» is final for this user on this device, and survives a reload.
    await welcomed(page);
    assert.match(await welcome(page).innerText(), /أهلًا teacher\.daily/);
    await welcome(page).getByRole('button', { name: 'تخطَّ' }).click();
    await welcome(page).waitFor({ state: 'detached' });
    assert.equal(await status(page, daily), 'skipped');
    await page.reload();
    await panelReady(page);
    await page.waitForTimeout(500);
    assert.equal(await dialog(page).count(), 0, 'A skipped welcome stays gone');
    const nav = page.getByRole('navigation', { name: 'التنقل الرئيسي' });
    assert.equal(await nav.getByRole('button').count(), 4);
    assert.equal(await nav.getByRole('button', { name: 'التصميم' }).count(), 0);
    assert.equal(
      await page
        .locator('.cr-setup')
        .getByText(/شعار|تلفازًا/)
        .count(),
      0,
      'No setup steps they cannot do',
    );
    // Still available on demand from the account menu.
    await page.locator(accountButton).click();
    await page
      .locator('.cr-account-menu')
      .getByRole('button', { name: 'الجولة التعريفية' })
      .click();
    for (let i = 0; i < 4; i++) await dialog(page).getByRole('button', { name: 'التالي' }).click();
    assert.equal(await dialog(page).locator('#tour-title').innerText(), 'بقية الأدوات');
    assert.doesNotMatch(
      await dialog(page).locator('#tour-body').innerText(),
      /التصميم/,
      'Daily-only users are not told about pages they do not have',
    );
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    await nav.getByRole('button', { name: 'المزيد' }).click();
    await page.locator('.cr-hub').waitFor();
    assert.equal(await page.locator('.cr-hub a[href="/news"]').count(), 0);
    assert.equal(await status(page, owner), null, 'Each user has their own completion');
    await page.goto(base + '/users');
    await page.waitForURL(base + '/admin');
    await context.close();
  }

  // ---------- News-only: still lands on /news, never sees the tour ----------
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 780 } });
    const page = await context.newPage();
    await signIn(page, news.login);
    await page.waitForURL(base + '/news');
    await page.goto(base + '/admin');
    await page.waitForURL(base + '/news');
    await page.waitForTimeout(600);
    assert.equal(await dialog(page).count(), 0, 'No guide on the news destination');
    assert.equal(await page.locator('.cr-app').count(), 0);
    await context.close();
  }

  // ---------- Pending password change: no welcome; password page still reachable ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await signIn(page, pending.login);
    await page.waitForURL(base + '/admin');
    await panelReady(page);
    await page.waitForTimeout(800);
    assert.equal(await dialog(page).count(), 0, 'No guide while a password change is pending');
    await page.goto(base + '/password');
    await page.getByRole('heading', { level: 1, name: 'تغيير كلمة المرور' }).waitFor();
    await context.close();
  }

  // ---------- Shell layout survives refresh with the tokens.css reset cascading LAST ----------
  // Regression: `.ds-root :where(header, main, footer, nav, aside)` (0,1,0, sets inset:auto,
  // padding, border, background) ties with a single class; lazy stylesheet order after a
  // refresh could let it win, so the mobile bar lost `bottom: 0` and sat over the top bar.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(() => {
      // Copy the reset rule from the live CSSOM into a <style> that is kept last in <head>.
      const find = () => {
        for (const sheet of document.styleSheets) {
          let rules;
          try {
            rules = sheet.cssRules;
          } catch {
            continue;
          }
          for (const rule of rules)
            if (rule.selectorText?.includes(':where(header, main, footer, nav, aside)'))
              return rule.cssText;
        }
      };
      const keepLast = () => {
        let style = document.getElementById('force-tokens-last');
        if (!style) {
          const text = find();
          if (!text) return;
          style = document.createElement('style');
          style.id = 'force-tokens-last';
          style.textContent = text;
        }
        if (document.head.lastElementChild !== style) document.head.append(style);
      };
      new MutationObserver(keepLast).observe(document, { childList: true, subtree: true });
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');
    const shell = () =>
      page.evaluate(() => {
        const box = (s) => document.querySelector(s).getBoundingClientRect().toJSON();
        const rail = getComputedStyle(document.querySelector('.cr-rail'));
        const main = getComputedStyle(document.querySelector('.cr-main'));
        return {
          forced: document.head.lastElementChild?.id === 'force-tokens-last',
          nav: box('.cr-nav'),
          rail: box('.cr-rail'),
          top: box('.cr-top'),
          brand: box('.cr-brand'),
          position: rail.position,
          bottom: rail.bottom,
          main: box('.cr-main'),
          mainPadding: parseFloat(main.paddingInlineStart),
          // Free space under the page's last line, at the very end of the scroll.
          below:
            document.documentElement.scrollHeight -
            scrollY -
            document.querySelector('.cr-main > .studio-page').getBoundingClientRect().bottom,
          vh: innerHeight,
          vw: innerWidth,
        };
      });
    for (const round of ['first load', 'refresh 1', 'refresh 2']) {
      if (round !== 'first load') await page.reload();
      await panelReady(page);
      await page.waitForFunction(() => document.head.lastElementChild?.id === 'force-tokens-last');
      const s = await shell();
      const at = (msg) => `${msg} (${round}): ${JSON.stringify(s)}`;
      assert(s.forced, at('tokens reset forced last'));
      assert.equal(s.position, 'fixed', at('mobile bar fixed'));
      assert.equal(s.bottom, '0px', at('mobile bar pinned to bottom'));
      assert(Math.abs(s.rail.bottom - s.vh) <= 1, at('bar touches viewport bottom'));
      assert(s.nav.left >= -1 && s.nav.right <= s.vw + 1, at('nav within width'));
      assert(s.rail.top > s.top.bottom, at('bar does not cover the top bar'));
      assert(s.mainPadding >= 12, at('main keeps its side padding'));
      assert(s.below >= s.rail.height, at('the end of the page clears the bar'));
    }
    await page.screenshot({ path: 'work/shell-forced-tokens-390.png' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.locator('.cr-nav').waitFor();
    await page.waitForFunction(() => document.head.lastElementChild?.id === 'force-tokens-last');
    const d = await shell();
    assert.equal(d.position, 'sticky', 'Desktop rail stays in place: ' + JSON.stringify(d));
    assert(d.rail.left > d.main.right - 1, 'Rail beside the page, on the right');
    assert(d.rail.height >= d.vh - 1, 'Rail full height: ' + JSON.stringify(d));
    assert(d.nav.top > d.brand.bottom, 'Pages below the brand in the rail');
    await context.close();
  }

  // ---------- TV pairing keeps its chrome; wordmark only ----------
  {
    const page = await browser.newPage();
    await page.goto(base + '/tv');
    await page.waitForTimeout(1200);
    assert.equal(new URL(page.url()).pathname, '/tv');
    assert.equal(await page.locator('.ds-root').count(), 0, '/tv keeps its own chrome');
    if (await page.locator('.tv-pairing h1').count())
      assert.equal(await page.locator('.tv-pairing h1').innerText(), WORDMARK);
    await page.close();
  }

  console.log(
    'PASS: makers placeholder + wordmarks, no font files; welcome opens by itself once, practice ' +
      'studio, tour (inert, focus trap, highlights, no writes), setup list, replays, Escape/skip, ' +
      'per-user/device storage, blocked storage, 360/390/desktop, reduced motion, ' +
      'daily/news/pending-password roles, shell layout, TV.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
