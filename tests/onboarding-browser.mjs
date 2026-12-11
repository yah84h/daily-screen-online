// Signed-in welcome, quick shortcuts, optional guided tour, makers placeholder and wordmark.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1 and disposable
// per-run accounts (owner/admin, daily-only, news-only, pending password change).
// Usage: npm run build:local && node tests/onboarding-browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';

const WORDMARK = 'إِذَاعَتِي';
const MAKERS = 'عن صنّاع إِذَاعَتِي (placeholder)';
const FORBIDDEN =
  /سعر|أسعار|باقة|اشتراك|اشترك|ريال|الدفع|ادفع|سجّل الآن|إنشاء حساب|اطلب عرض|المبيعات|جرّب مجانًا|pricing|checkout|subscribe|sign up|signup/i;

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
const tourKey = (id) => `ezaati:tour:v1:${id}`;
const dialog = (page) => page.getByRole('dialog');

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
      near(geo.s.bottom, geo.t.bottom + 6),
    `Spotlight wraps ${target}: ${JSON.stringify(geo)}`,
  );
  assert(
    geo.c.left >= 0 && geo.c.right <= geo.vw + 1 && geo.c.top >= 0 && geo.c.bottom <= geo.vh + 1,
    `Card inside viewport on ${target}: ${JSON.stringify(geo)}`,
  );
  // Card does not cover the highlighted control.
  const overlap =
    geo.c.left < geo.t.right &&
    geo.c.right > geo.t.left &&
    geo.c.top < geo.t.bottom &&
    geo.c.bottom > geo.t.top;
  assert(!overlap, `Card does not cover ${target}`);
}

/** Start from the inline first-use invitation (never a pop-up). */
async function startFromInvite(page) {
  const invite = page.locator('.ds-tour-invite');
  await invite.waitFor();
  assert.equal(await dialog(page).count(), 0, 'No pop-up before the user asks for the tour');
  await invite.getByRole('button', { name: 'ابدأ الجولة' }).click();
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
    await page.waitForTimeout(350);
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

  // ---------- Owner/admin, desktop: welcome, quick actions, full tour lifecycle ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');
    assert.equal(await page.locator('.ds-brand .ds-wordmark').innerText(), WORDMARK);
    await assertTypography(page, '.ds-brand');

    // First use: an inline invitation; the app stays fully usable until the user opts in.
    await page.locator('.ds-tour-invite').waitFor();
    assert.equal(await page.evaluate(() => document.querySelector('.ds-rail').inert), false);
    await page.screenshot({ path: 'work/welcome-desktop.png', animations: 'disabled' });

    // No mutations while touring: no non-GET requests from the start to the end of the tour.
    const writes = [];
    const onRequest = (r) => {
      if (r.method() !== 'GET' && !/\/local\/(status|auth\/session)/.test(r.url()))
        writes.push(r.method() + ' ' + new URL(r.url()).pathname);
    };
    page.on('request', onRequest);
    await startFromInvite(page);
    await dialog(page).waitFor();
    assert.equal(await dialog(page).getAttribute('aria-modal'), 'true');
    await page.waitForFunction(() => document.activeElement?.id === 'tour-title');
    assert(
      await page.evaluate(
        () => document.querySelector('.ds-rail').inert && document.querySelector('.ds-main').inert,
      ),
      'App behind the tour is inert',
    );
    // Focus trap: Tab cycles inside the dialog.
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      assert(
        await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')),
        'Tab stays in the dialog',
      );
    }
    // Pointer input cannot reach the highlighted control (nothing is pressed for the user).
    const hit = await page.evaluate(() => {
      const r = document.querySelector('[data-tour="nav-today"]').getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.className;
    });
    assert.match(String(hit), /tour-/, 'Clicks land on the tour layer, not the app');
    const titles = await walkTour(page, { shots: 'work/tour-desktop' });
    page.off('request', onRequest);
    assert.deepEqual(
      titles,
      ['اليوم', 'النشر على الشاشة', 'العروض', 'الشاشة', 'المزيد', 'حسابك والمساعدة'],
      'Tour teaches Today/publish, Presentations, Screen, More and account help',
    );
    assert.deepEqual(writes, [], 'Tour made no write requests');
    assert(
      await page.evaluate(() => !document.querySelector('.ds-rail').inert),
      'App is interactive again',
    );

    // Completion is versioned per user id, and stores no name, password or token.
    const stored = await page.evaluate(
      (key) => localStorage.getItem(key),
      tourKey(owner.record.id),
    );
    assert(stored, 'Completion stored under the versioned per-user key');
    const parsed = JSON.parse(stored);
    assert.equal(parsed.status, 'done');
    assert.deepEqual(Object.keys(parsed).sort(), ['at', 'status']);
    const allStorage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert(!allStorage.includes(owner.login.password), 'No password in storage');
    assert(
      !Object.keys(JSON.parse(allStorage)).some(
        (k) => k.startsWith('ezaati:tour') && /Archo/.test(k),
      ),
      'Tour key uses the opaque id, not the username',
    );

    // Not offered again after completion.
    await page.reload();
    await page.getByRole('heading', { level: 2, name: 'أهلًا، Archo' }).waitFor();
    await page.waitForTimeout(800);
    assert.equal(await dialog(page).count(), 0, 'Completed tour is not opened again');
    assert.equal(await page.locator('.ds-tour-invite').count(), 0, 'Nor invited again');

    // Welcome greeting uses the actual username; shortcuts are collapsed and clearly labelled.
    const welcome = page.locator('.ds-welcome');
    assert.equal(await welcome.locator('h2').innerText(), 'أهلًا، Archo');
    const quick = welcome.locator('details.ds-quick');
    assert.equal(await quick.evaluate((d) => d.open), false, 'Shortcuts start collapsed');
    await quick.locator('summary', { hasText: 'اختصارات سريعة' }).click();
    const labels = await quick.locator('.ds-quick-list li').allInnerTexts();
    assert.deepEqual(labels, [
      'اكتب محتوى اليوم',
      'فتح العروض',
      'التحكم بالشاشة',
      'الجدولة وسجل النشر',
      'الأخبار والمعرفة',
      'الجولة التعريفية',
    ]);
    await quick.getByRole('button', { name: 'فتح العروض' }).click();
    assert.equal(
      await page.locator('[data-tour="nav-presentations"]').getAttribute('aria-current'),
      'page',
      'Shortcut navigates only',
    );

    // Replay from the account menu; Escape ends and focus returns to the account button.
    await page.locator('summary[aria-label="الحساب"]').click();
    const menu = page.locator('.ds-account-menu');
    assert.equal(
      await menu.getByRole('link', { name: 'تغيير كلمة المرور' }).getAttribute('href'),
      '/password',
    );
    await menu.getByRole('button', { name: 'الجولة التعريفية' }).click();
    await dialog(page).waitFor();
    await page.waitForFunction(() => document.activeElement?.id === 'tour-title');
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    await page.waitForTimeout(100);
    const focused = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80));
    assert.match(focused, /^<summary aria-label="الحساب"/, 'Focus returns to the account button');
    assert.equal(
      JSON.parse(await page.evaluate((k) => localStorage.getItem(k), tourKey(owner.record.id)))
        .status,
      'skipped',
    );

    // Replay from More (help), start, then skip mid-way.
    await page.locator('[data-tour="nav-more"]').click();
    await page
      .locator('.ds-more')
      .getByRole('button', { name: /الجولة التعريفية/ })
      .click();
    await dialog(page).getByRole('button', { name: 'التالي' }).click();
    assert.equal(await dialog(page).locator('#tour-title').innerText(), 'النشر على الشاشة');
    assert.equal(
      await page.locator('[data-tour="nav-today"]').getAttribute('aria-current'),
      'page',
      'Tour brings the user to Today for the publish step',
    );
    await dialog(page).getByRole('button', { name: 'تخطي الجولة' }).click();
    await dialog(page).waitFor({ state: 'detached' });

    // Direct routes and role guards are unchanged for the owner.
    await page.goto(base + '/users');
    await page.waitForTimeout(500);
    assert.equal(new URL(page.url()).pathname, '/users');
    await page.goto(base + '/news');
    await page.waitForTimeout(500);
    assert.equal(new URL(page.url()).pathname, '/news');
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ---------- Mobile 360/390 (fresh device): tour fits and highlights the bottom bar ----------
  for (const width of [360, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');
    await page.locator('.ds-tour-invite').waitFor(); // per device: invited again on a new one
    assert(await noOverflow(page), 'Invitation fits ' + width + 'px');
    await page.screenshot({ path: `work/invite-${width}.png`, animations: 'disabled' });
    await startFromInvite(page);
    const titles = await walkTour(page, { shots: `work/tour-${width}` });
    assert.equal(titles.length, 6);
    assert(await noOverflow(page), 'Admin fits ' + width + 'px after the tour');
    const welcome = await page.locator('.ds-welcome h2').boundingBox();
    assert(welcome && welcome.x >= 0 && welcome.x + welcome.width <= width, 'Greeting fits');
    await page.locator('.ds-quick summary').click();
    assert(await noOverflow(page), 'Open shortcuts fit ' + width + 'px');
    await page.screenshot({ path: `work/welcome-${width}.png`, animations: 'disabled' });
    await assertTypography(page);
    for (const route of ['/news', '/users']) {
      await page.goto(base + route);
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      await assertTypography(page);
      assert(await noOverflow(page), route + ' fits ' + width + 'px');
      await page.screenshot({ path: `work/type-${route.slice(1)}-${width}.png` });
    }
    await context.close();
  }

  // ---------- Reduced motion: no spotlight transitions ----------
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 780 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await page.waitForURL(base + '/admin');
    await startFromInvite(page);
    const duration = await page
      .locator('.tour-spot')
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    assert.match(duration, /^0s(, 0s)*$/, 'Reduced motion: spotlight does not animate');
    await page.keyboard.press('Escape');
    await context.close();
  }

  // ---------- Daily-only: permitted steps only, no design destination ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await signIn(page, daily.login);
    await page.waitForURL(base + '/admin');
    assert.equal(await page.locator('[data-tour="nav-design"]').count(), 0);
    // «ليس الآن» declines for this user on this device, and survives a reload.
    await page.locator('.ds-tour-invite').getByRole('button', { name: 'ليس الآن' }).click();
    assert.equal(await page.locator('.ds-tour-invite').count(), 0);
    await page.reload();
    await page.locator('.ds-welcome').waitFor();
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.ds-tour-invite').count(), 0, 'Declined invite stays gone');
    // Still available on demand from the shortcuts.
    await page.locator('.ds-quick summary').click();
    await page.locator('.ds-quick').getByRole('button', { name: 'الجولة التعريفية' }).click();
    for (let i = 0; i < 4; i++) await dialog(page).getByRole('button', { name: 'التالي' }).click();
    assert.equal(await dialog(page).locator('#tour-title').innerText(), 'المزيد');
    assert.doesNotMatch(
      await dialog(page).locator('#tour-body').innerText(),
      /إعدادات الأجهزة/,
      'Daily-only users are not told about admin settings',
    );
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    assert.equal(await page.locator('.ds-welcome h2').innerText(), 'أهلًا، teacher.daily');
    // Shortcuts hide news for an account without news permission.
    if (!(await page.locator('.ds-quick').evaluate((d) => d.open)))
      await page.locator('.ds-quick summary').click();
    assert.equal(await page.locator('.ds-quick-list a[href="/news"]').count(), 0);
    // Separate per-user completion on the same device.
    assert(await page.evaluate((k) => localStorage.getItem(k), tourKey(daily.record.id)));
    assert.equal(
      await page.evaluate((k) => localStorage.getItem(k), tourKey(owner.record.id)),
      null,
    );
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
    assert.equal(await dialog(page).count(), 0, 'No tour on the news destination');
    assert.equal(await page.locator('.ds-tour-invite, .ds-welcome').count(), 0);
    await context.close();
  }

  // ---------- Pending password change: no auto tour; password page still reachable ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await signIn(page, pending.login);
    await page.waitForURL(base + '/admin');
    await page.locator('.ds-welcome').waitFor();
    await page.waitForTimeout(800);
    assert.equal(await dialog(page).count(), 0, 'No tour while a password change is pending');
    assert.equal(await page.locator('.ds-tour-invite').count(), 0, 'No invite either');
    await page.goto(base + '/password');
    await page.getByRole('heading', { level: 1, name: 'تغيير كلمة المرور' }).waitFor();
    await context.close();
  }

  // ---------- Shell layout survives refresh with the tokens.css reset cascading LAST ----------
  // Regression: `.ds-root :where(header, main, footer, nav, aside)` (0,1,0, sets inset:auto,
  // padding, border, background) used to tie with `.ds-nav`; lazy stylesheet order after a
  // refresh let it win, so the mobile nav lost `bottom: 0` and sat over the top bar.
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
        const nav = document.querySelector('.ds-nav');
        return {
          forced: document.head.lastElementChild?.id === 'force-tokens-last',
          nav: box('.ds-nav'),
          rail: box('.ds-rail'),
          brand: box('.ds-brand'),
          position: getComputedStyle(nav).position,
          bottom: getComputedStyle(nav).bottom,
          paddingBottom: parseFloat(getComputedStyle(nav).paddingBottom),
          main: box('.ds-main'),
          mainPadding: parseFloat(getComputedStyle(document.querySelector('.ds-main')).paddingTop),
          vh: innerHeight,
          vw: innerWidth,
        };
      });
    for (const round of ['first load', 'refresh 1', 'refresh 2']) {
      if (round !== 'first load') await page.reload();
      await page.locator('.ds-nav').waitFor();
      await page.waitForFunction(() => document.head.lastElementChild?.id === 'force-tokens-last');
      const s = await shell();
      const at = (msg) => `${msg} (${round}): ${JSON.stringify(s)}`;
      assert(s.forced, at('tokens reset forced last'));
      assert.equal(s.position, 'fixed', at('mobile nav fixed'));
      assert.equal(s.bottom, '0px', at('mobile nav pinned to bottom'));
      assert(Math.abs(s.nav.bottom - s.vh) <= 1, at('nav touches viewport bottom'));
      assert(s.nav.left >= -1 && s.nav.right <= s.vw + 1, at('nav within width'));
      assert(s.paddingBottom >= 6, at('nav keeps safe-area padding'));
      assert(s.nav.top >= s.rail.bottom, at('nav below top bar'));
      assert(s.nav.top > s.brand.bottom, at('nav does not cover brand'));
      assert(s.mainPadding >= 12, at('main keeps padding'));
    }
    await page.screenshot({ path: 'work/shell-forced-tokens-390.png' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.locator('.ds-nav').waitFor();
    await page.waitForFunction(() => document.head.lastElementChild?.id === 'force-tokens-last');
    const d = await shell();
    assert.equal(d.position, 'static', 'Desktop nav static: ' + JSON.stringify(d));
    assert(d.rail.left > d.main.right - 1 || d.rail.right < d.main.left + 1, 'Sidebar beside main');
    assert(d.rail.height >= d.vh - 1, 'Sidebar full height: ' + JSON.stringify(d));
    assert(d.nav.top > d.brand.bottom, 'Desktop nav below brand in sidebar');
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
    'PASS: makers placeholder + wordmarks, no font files, welcome + shortcuts, tour lifecycle ' +
      '(invite, inert, focus trap, highlights, no writes, done/skip, replay account/More, Escape), ' +
      'per-user/device storage, 360/390/desktop, reduced motion, daily/news/pending-password roles, TV.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
