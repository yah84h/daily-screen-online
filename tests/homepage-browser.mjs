// Public homepage (/), black and white. Runs against a disposable copy of dist-local with
// DAILY_SCREEN_LOCAL_ONLY=1. Checks: hero with the moving phone and TV, «إيقاف الحركة», only
// greys in both themes, stacking panels, the sandboxed studio demo (draft vs explicit
// publish, presets, typing, empty title, reset, keyboard, no requests and no storage writes), no
// sales/pricing/signup paths, one «نسخة تجريبية» note, three chapters, desktop/mobile layout at
// 1440/390/360, once-only reveals, reduced motion, no-observer fallback, protected routes,
// signed-in routing and the TV setup link. Saves review screenshots to work/home-*.png.
// Usage: npm run build:local && node tests/homepage-browser.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { seedStaff } from './staff-fixture.mjs';

const folder = await mkdtemp(join(tmpdir(), 'homepage-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
const staff = await seedStaff(join(folder, 'data'));
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

const HERO = 'من جوالك إلى شاشات مدرستك.';
const ON_AIR = 'احترام الوقت';
const FORBIDDEN =
  /سعر|أسعار|الأسعار|باقة|باقات|اشتراك|اشترك|ريال|شهريًا|شهري|الدفع|ادفع|سجّل الآن|سجل الآن|إنشاء حساب|أنشئ حساب|اطلب عرض|طلب عرض|احجز عرض|تواصل مع المبيعات|المبيعات|جرّب مجانًا|جرب مجانا|ابدأ مجانًا|عميل|عملاء|مدرسة تستخدم|\d+\s*%|[٠-٩]+\s*٪|pricing|checkout|subscribe|sign up|signup|request a demo/i;
const ALLOWED_LINKS = new Set(['/', '/login', '/admin', '/news', '#how', '#studio', '/tv']);

const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const hrefs = (page) =>
  page.locator('.ds-root a[href]').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
const revealState = (page) =>
  page.locator('[data-reveal]').evaluateAll((els) =>
    els.map((el) => ({
      in: el.classList.contains('is-in'),
      opacity: +getComputedStyle(el).opacity,
    })),
  );
const box = async (locator) => {
  const b = await locator.boundingBox();
  assert(b, 'Element has a box');
  return b;
};
const tvTitle = (page) => page.locator('.home-program .home-tv-face:not(.is-before) b').innerText();
/** Which TV face is seen at the corner the new one reaches last. */
const covered = (studio) =>
  studio.locator('.home-tv-screen').evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const face = document.elementFromPoint(r.left + 12, r.top + 12).closest('.home-tv-face');
    return ['is-new', 'is-before'].find((name) => face.classList.contains(name));
  });
const opacity = (locator) => locator.evaluate((el) => +getComputedStyle(el).opacity);
const revealAll = async (page) => {
  for (const el of await page.locator('[data-reveal]').all()) {
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(160);
  }
  await page.waitForTimeout(900);
};
const storage = (page) =>
  page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]),
  );

let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();

  // ---------- Review screenshots: first viewport, full page, studio after publishing ----------
  const review = async ([width, height]) => {
    const shot = await browser.newPage({ viewport: { width, height }, isMobile: width < 600 });
    await shot.goto(base + '/');
    await shot.getByRole('heading', { level: 1, name: HERO }).waitFor();
    await shot.waitForTimeout(300);
    await shot.screenshot({ path: `work/home-${width}-fold.png` });
    await revealAll(shot);
    await shot.evaluate(() => scrollTo(0, 0));
    await shot.screenshot({ path: `work/home-${width}-full.png`, fullPage: true });
    await shot.getByRole('button', { name: 'المختبر' }).click();
    await shot.getByRole('button', { name: 'نشر على الشاشة' }).click();
    await shot.waitForTimeout(2900);
    await shot.locator('#studio').screenshot({
      path: `work/home-${width}-studio-published.png`,
      animations: 'disabled', // finite cues are fast-forwarded to their (invisible) end state
    });
    await shot.close();
  };
  await Promise.all(
    [
      [1440, 900],
      [390, 844],
      [360, 780],
    ].map(review),
  );

  // ---------- Desktop, guest ----------
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + '/');
  await page.getByRole('heading', { level: 1, name: HERO }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/', 'Homepage is public, no redirect');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');

  // CTA set: studio + story jumps and authorised sign in. No forms, no sales paths.
  const how = page.getByRole('link', { name: 'شاهد كيف تعمل' });
  assert.equal(await how.count(), 1, 'Exactly one «شاهد كيف تعمل»');
  assert.equal(await how.getAttribute('href'), '#how');
  const tryIt = page.getByRole('link', { name: 'جرّب الاستوديو' });
  assert.equal(await tryIt.count(), 1, 'Exactly one «جرّب الاستوديو»');
  assert.equal(await tryIt.getAttribute('href'), '#studio');
  assert.equal(await page.locator('form, select').count(), 0, 'No forms or selects');
  assert.equal(
    await page.locator('input, textarea').count(),
    await page.locator('.home-studio input, .home-studio textarea').count(),
    'Text fields exist only inside the studio sandbox',
  );
  const text = await page.locator('.ds-root').innerText();
  assert.doesNotMatch(text, FORBIDDEN, 'No pricing, payment, signup, sales copy or fake metrics');
  for (const href of await hrefs(page))
    assert(ALLOWED_LINKS.has(href), 'Unexpected link on homepage: ' + href);
  const signIn = page.getByRole('link', { name: 'تسجيل الدخول' });
  assert.equal(await signIn.count(), 1, 'Sign in');
  assert.equal(await signIn.getAttribute('href'), '/login');

  // One understated availability note; no repeated demo/legal disclaimers or example badges.
  assert.equal((text.match(/نسخة تجريبية/g) || []).length, 1, 'One «نسخة تجريبية» note');
  assert.equal(await page.locator('.home-note').getByText('نسخة تجريبية').count(), 1);
  assert.equal((text.match(/لا تتصل بأي شاشة/g) || []).length, 1, 'One short sandbox line');
  for (const clutter of [
    /محتوى توضيحي/,
    /ليس بيانات مدرسة حقيقية/,
    /الأسماء والرسائل أمثلة/,
    /لا تعرض بيانات حقيقية/,
    /معاينة تجريبية/,
    /غير متاحة? للاستخدام العام/,
  ])
    assert.doesNotMatch(text, clutter, 'No disclaimer clutter: ' + clutter);
  assert.equal(
    await page.evaluate(
      () =>
        [...document.querySelectorAll('.ds-root *')].filter((el) =>
          /مثال/.test(getComputedStyle(el, '::before').content),
        ).length,
    ),
    0,
    'No «مثال» example badges',
  );

  // Desktop composition: a two-line headline, then the phone (right) and the TV (left), both in
  // the first screenful; further down the studio editor right, its TV left.
  const headline = await page
    .locator('#home-title')
    .evaluate((el) => el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight));
  assert.equal(Math.round(headline), 2, 'Headline on two lines');
  const heroTv = await box(page.locator('.home-stage .home-tv'));
  const phone = await box(page.locator('.home-writer'));
  assert(phone.x > heroTv.x + heroTv.width * 0.9, 'Phone right of the TV, not over its message');
  assert(phone.y + phone.height <= 900, 'The phone is in the first screenful');
  assert(heroTv.y < 640, 'The TV starts in the first screenful (' + heroTv.y + ')');
  const consoleBox = await box(page.locator('.home-console'));
  const program = await box(page.locator('.home-program'));
  assert(consoleBox.x >= program.x + program.width - 1, 'Editor right, TV left on desktop');

  // Black and white: no colour, gradient, glass or blur anywhere, in either theme.
  const colours = () =>
    [...document.querySelectorAll('.ds-root, .ds-root *')].flatMap((el) => {
      const s = getComputedStyle(el);
      const bad = ['color', 'backgroundColor', 'borderTopColor', 'fill', 'stroke'].filter((key) => {
        const c = (s[key].match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        return s[key].startsWith('rgb') && Math.max(...c) - Math.min(...c) > 2;
      });
      if (s.backgroundImage.includes('gradient')) bad.push('gradient');
      if (s.backdropFilter && s.backdropFilter !== 'none') bad.push('glass');
      if (s.filter !== 'none') bad.push('filter');
      return bad.map((key) => key + ' on ' + (el.getAttribute('class') || el.tagName));
    });
  assert.deepEqual(await page.evaluate(colours), [], 'Light: black and white only');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(colours), [], 'Dark: black and white only');
  await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await page.locator('canvas.home-field').getAttribute('aria-hidden'), 'true');

  // The hero moves by itself: the phone writes, publishes, and the TV flips colour.
  const heroFace = page.locator('.home-stage .home-tv-face:not(.is-before)');
  const heroState = async () => ({
    title: await heroFace.locator('b').innerText(),
    colour: await heroFace.evaluate((el) => getComputedStyle(el).backgroundColor),
  });
  const firstHero = await heroState();
  await page.waitForFunction(
    (t) => document.querySelector('.home-stage .home-tv-face:not(.is-before) b').textContent !== t,
    firstHero.title,
    { timeout: 9000 },
  );
  const secondHero = await heroState();
  assert.notEqual(secondHero.colour, firstHero.colour, 'Publishing flips black and white');
  await page.locator('.home-writer.is-typing').waitFor();
  // «إيقاف الحركة» stops everything that repeats, and starts it again.
  await page.getByRole('button', { name: 'إيقاف الحركة' }).click();
  await page.locator('.home.is-paused').waitFor();
  await page.waitForTimeout(150);
  const field = page.locator('.home-writer-field');
  const written = await field.innerText();
  const ticker = () =>
    page.locator('.home-ticker-track').evaluate((el) => getComputedStyle(el).transform);
  const tickerAt = await ticker();
  await page.waitForTimeout(900);
  assert.equal(await field.innerText(), written, 'Paused: the phone stops writing');
  assert.equal(await ticker(), tickerAt, 'Paused: the ticker stops');
  await page.getByRole('button', { name: 'تشغيل الحركة' }).click();
  await page.waitForTimeout(700);
  assert.notEqual(await ticker(), tickerAt, 'The ticker moves again');

  // ---------- Studio sandbox: draft vs explicit publish, with no requests and no storage ----------
  const requests = [];
  const sockets = [];
  // Typing new glyphs may lazily fetch a subset of the already-bundled same-origin fonts; that
  // is the only traffic allowed. Thmanyah is never fetched (local() only).
  const bundledFont = (r) =>
    r.method() === 'GET' &&
    r.url().startsWith(base + '/') &&
    /^\/[\w.-]+\.woff2$/.test(new URL(r.url()).pathname) &&
    !/thmanyah/i.test(r.url());
  page.on('request', (r) => bundledFont(r) || requests.push(r.method() + ' ' + r.url()));
  page.on('websocket', (ws) => sockets.push(ws.url()));
  const storageBefore = await storage(page);
  const studio = page.locator('#studio');
  await studio.scrollIntoViewIfNeeded();
  const send = studio.getByRole('button', { name: 'نشر على الشاشة' });
  const title = studio.getByLabel('عنوان اليوم');
  const body = studio.getByLabel(/الرسالة الرئيسية/);
  const status = studio.locator('.home-status');
  const log = studio.locator('.home-log li');
  assert.equal(await tvTitle(page), ON_AIR, 'TV starts on yesterday’s message');
  assert.equal(await title.inputValue(), 'القراءة تصنع الفرق', 'Draft starts from a preset');
  assert.equal(await status.innerText(), 'مسودة لم تُنشر بعد');
  assert.equal(await send.getAttribute('aria-disabled'), 'false');
  assert.match(await log.first().innerText(), /لم تنشر شيئًا بعد/);
  assert.equal(await title.getAttribute('maxlength'), '34');

  // Typing changes the draft preview only; the TV waits for «نشر على الشاشة».
  await title.fill('يوم النشاط المفتوح');
  await body.fill('نلتقي في الساحة بعد الحصة الثالثة.');
  await page.waitForTimeout(300);
  assert.equal(await tvTitle(page), ON_AIR, 'Typing never updates the TV');
  assert.match(await studio.locator('.home-mini-preview').innerText(), /يوم النشاط المفتوح/);
  assert.equal(
    await studio.getByRole('button', { name: 'القراءة' }).getAttribute('aria-pressed'),
    'false',
    'Editing leaves the preset',
  );
  await send.click();
  assert.equal(await tvTitle(page), 'يوم النشاط المفتوح', 'Publishing updates the TV');
  await page.waitForTimeout(1300);
  assert.equal(await covered(studio), 'is-new', 'The new message covers the previous one');
  assert.equal(await opacity(studio.locator('.home-wire-pulse')), 0, 'The travelling dot is gone');
  assert.equal(await status.innerText(), 'منشور على الشاشة');
  assert.equal(await send.getAttribute('aria-disabled'), 'true', 'Nothing new to publish');
  assert.match(await log.first().innerText(), /٧:٠٥ ص\s*يوم النشاط المفتوح/);
  assert.match(await studio.getByRole('status').innerText(), /تم النشر على شاشة الممر الرئيسي/);
  await send.click({ force: true }); // aria-disabled: a no-op while nothing changed
  assert.equal(await log.count(), 1, 'Re-pressing without changes publishes nothing');

  // Choosing a ready message, then publishing it.
  const lab = studio.getByRole('button', { name: 'المختبر' });
  await lab.click();
  assert.equal(await lab.getAttribute('aria-pressed'), 'true');
  assert.equal(await title.inputValue(), 'سلامتك في المختبر');
  assert.equal(await tvTitle(page), 'يوم النشاط المفتوح', 'Choosing a preset is still a draft');
  await send.click();
  assert.equal(await tvTitle(page), 'سلامتك في المختبر');
  assert.equal(await log.count(), 2);
  assert.match(await log.first().innerText(), /٧:٠٦ ص/);

  // An empty title cannot be published.
  await title.fill('   ');
  assert.equal(await status.innerText(), 'اكتب عنوانًا أولًا');
  assert.equal(await send.getAttribute('aria-disabled'), 'true');
  await send.click({ force: true });
  assert.equal(await tvTitle(page), 'سلامتك في المختبر', 'Empty title is not published');

  // Reset returns the whole sandbox to its start.
  await studio.getByRole('button', { name: 'إعادة التجربة' }).click();
  assert.equal(await tvTitle(page), ON_AIR);
  assert.equal(await title.inputValue(), 'القراءة تصنع الفرق');
  assert.match(await log.first().innerText(), /لم تنشر شيئًا بعد/);

  // Keyboard only: preset → publish with Enter; focus stays on the button afterwards.
  await studio.getByRole('button', { name: 'التكريم' }).focus();
  await page.keyboard.press('Space');
  assert.equal(await title.inputValue(), 'تكريم المتميزين');
  await send.focus();
  await page.keyboard.press('Enter');
  assert.equal(await tvTitle(page), 'تكريم المتميزين', 'Keyboard publish');
  assert(
    await send.evaluate((el) => el === document.activeElement),
    'Focus stays on «نشر على الشاشة» after publishing',
  );
  assert.notEqual(
    await send.evaluate((el) => getComputedStyle(el).boxShadow),
    'none',
    'Visible focus ring on the publish button',
  );

  // Sandbox: the demo made no requests at all, opened no sockets and wrote no storage/cookies.
  await page.waitForTimeout(400);
  assert.deepEqual(requests, [], 'Studio demo makes no network requests');
  assert.deepEqual(sockets, [], 'Studio demo opens no sockets');
  assert.equal(await storage(page), storageBefore, 'Studio demo writes no storage or cookies');

  // ---------- The day: three chapters with distinct compositions ----------
  const story = page.locator('#how');
  const chapters = story.locator('.home-chapter');
  assert.equal(await chapters.count(), 3, 'Three chapters');
  const chapterText = await chapters.allInnerTexts();
  assert.match(
    await page.locator('#studio').innerText(),
    /أ\. محمد/,
    'Sample teacher in the studio',
  );
  assert.match(chapterText[0], /يوقف/, 'Control: masculine sample copy');
  assert.match(chapterText[0], /إيقاف مؤقت/);
  assert.match(chapterText[0], /الشاشة متصلة/);
  assert.match(chapterText[1], /PowerPoint/, 'Presentations');
  assert.match(chapterText[1], /التالي/);
  assert.match(chapterText[1], /شاشة سوداء/);
  assert.match(chapterText[2], /جدولة المحتوى/, 'Scheduling');
  assert.match(chapterText[2], /منتصف الليل بتوقيت الرياض/);
  for (const [i, art] of ['.home-art-control', '.home-art-stage', '.home-art-rundown'].entries())
    assert.equal(await chapters.nth(i).locator(art).count(), 1, 'Distinct composition ' + art);
  assert.equal(await page.locator('.home-chapter [role="img"][aria-label]').count(), 3);
  const headings = await page
    .locator('main :is(h1, h2, h3)')
    .evaluateAll((hs) => hs.map((h) => h.tagName));
  assert.deepEqual(
    headings,
    ['H1', 'H2', 'H2', 'H3', 'H3', 'H3', 'H2', 'H2'],
    'Heading outline: hero, studio, day (three chapters), closing, makers',
  );

  // Reveals are armed (hidden) before reaching them, run once, and never re-hide.
  await page.evaluate(() => scrollTo(0, 0));
  const before = await revealState(page);
  assert(before.length >= 4, 'Chapters and closing are revealable');
  await how.click();
  await page.waitForFunction(() => location.hash === '#how');
  const storyTop = await story.evaluate((el) => el.getBoundingClientRect().top);
  assert(Math.abs(storyTop) < 120, '«شاهد كيف تعمل» jumps to the day (top ' + storyTop + ')');
  await revealAll(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  assert(
    (await revealState(page)).every((r) => r.in && r.opacity === 1),
    'Once revealed, stays revealed',
  );
  assert(await noOverflow(page), 'Desktop fits');

  // The day's panels alternate colours and stack: the next one slides over the one before.
  const panels = page.locator('.home-panel');
  const fills = await panels.evaluateAll((els) =>
    els.map((el) => getComputedStyle(el).backgroundColor),
  );
  assert(fills[0] !== fills[1] && fills[0] === fills[2], 'Alternating panels: ' + fills);
  await panels.nth(1).evaluate((el) => {
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo(0, top - innerHeight * 0.4);
  });
  await page.waitForTimeout(400);
  const [under, over] = [await box(panels.nth(0)), await box(panels.nth(1))];
  assert(under.y > 0 && over.y < under.y + under.height - 100, 'The second panel covers the first');
  assert(under.width < over.width, 'The covered panel steps back');

  // Keyboard: Tab reaches the hero CTAs; Enter moves focus into the studio / the story.
  for (const [name, section] of [
    ['جرّب الاستوديو', '#studio'],
    ['شاهد كيف تعمل', '#how'],
  ]) {
    const kb = await context.newPage();
    await kb.goto(base + '/');
    await kb.getByRole('heading', { level: 1, name: HERO }).waitFor();
    let reached = false;
    for (let i = 0; i < 10 && !reached; i++) {
      await kb.keyboard.press('Tab');
      reached = await kb.evaluate(
        (n) =>
          document.activeElement?.closest('.home-hero') &&
          document.activeElement.textContent.includes(n),
        name,
      );
    }
    assert(reached, 'Keyboard reaches «' + name + '» within a few Tabs');
    assert.notEqual(
      await kb.evaluate(() => getComputedStyle(document.activeElement).boxShadow),
      'none',
      'Visible focus ring',
    );
    await kb.keyboard.press('Enter');
    await kb.waitForFunction((s) => location.hash === s, section);
    assert(
      await kb.evaluate((s) => !!document.activeElement?.closest(s), section),
      'Focus moves into ' + section,
    );
    await kb.close();
  }

  // ---------- Mobile ----------
  for (const width of [360, 390]) {
    const mobile = await browser.newPage({
      viewport: { width, height: 800 },
      isMobile: true,
      hasTouch: true,
    });
    await mobile.goto(base + '/');
    await mobile.getByRole('heading', { level: 1, name: HERO }).waitFor();
    assert(await noOverflow(mobile), 'Homepage fits ' + width + 'px');
    const c = await box(mobile.locator('#home-title'));
    const a = await box(mobile.locator('.home-hero-foot'));
    assert(a.y >= c.y + c.height - 1, 'Mobile: lead and actions stack under the headline');
    const cta = await box(mobile.getByRole('link', { name: 'جرّب الاستوديو' }));
    assert(cta.y + cta.height <= 800, 'Mobile: primary CTA above the fold');
    assert(cta.height >= 44, 'Mobile: CTA is a comfortable tap target');
    const ed = await box(mobile.locator('.home-console'));
    const tv = await box(mobile.locator('.home-program'));
    assert(tv.y >= ed.y + ed.height - 1, 'Mobile: TV follows the editor');
    for (const b of await mobile.locator('.home-preset, .home-send').all())
      assert((await box(b)).height >= 44, 'Mobile: studio buttons are ≥44px');
    await mobile.locator('#studio').scrollIntoViewIfNeeded();
    await mobile.getByRole('button', { name: 'المختبر' }).tap();
    await mobile.getByRole('button', { name: 'نشر على الشاشة' }).tap();
    await mobile.waitForTimeout(1200);
    assert.equal(await tvTitle(mobile), 'سلامتك في المختبر');
    const screen = await box(mobile.locator('.home-program .home-tv'));
    assert(
      screen.y >= -1 && screen.y + screen.height <= 801,
      'Mobile: the TV is brought into view after publishing',
    );
    await revealAll(mobile);
    assert(await noOverflow(mobile), 'Whole page fits ' + width + 'px');
    await mobile.close();
  }

  // ---------- Reduced motion: final states at once, nothing animates, publish is instant ----------
  const calm = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const still = await calm.newPage();
  await still.goto(base + '/');
  await still.getByRole('heading', { level: 1, name: HERO }).waitFor();
  await still.waitForTimeout(200);
  assert(
    (await revealState(still)).every((r) => r.opacity === 1),
    'Reduced motion: all content visible at once',
  );
  const running = () =>
    still.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  assert.equal(await running(), 0, 'Reduced motion: no running animations');
  await still.getByRole('button', { name: 'نشر على الشاشة' }).click();
  assert.equal(await running(), 0, 'Reduced motion: publishing does not animate');
  assert.equal(await covered(still.locator('#studio')), 'is-new', 'Instant update');
  assert.equal(await still.locator('.home-writer.is-sent').count(), 1, 'Hero shows the result');
  assert.equal(await still.getByRole('button', { name: 'إيقاف الحركة' }).count(), 0);
  assert(
    await still
      .locator('#close-title span')
      .evaluateAll((els) => els.every((el) => getComputedStyle(el).opacity === '1')),
    'Reduced motion: the closing words are fully readable',
  );
  await calm.close();

  // ---------- Observer unavailable (script failure): content must not stay hidden ----------
  const bare = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await bare.addInitScript(() => {
    delete window.IntersectionObserver;
  });
  const noIo = await bare.newPage();
  const noIoErrors = [];
  noIo.on('pageerror', (e) => noIoErrors.push(e.message));
  await noIo.goto(base + '/');
  await noIo.getByRole('heading', { level: 1, name: HERO }).waitFor();
  await noIo.waitForTimeout(200);
  assert(
    (await revealState(noIo)).every((r) => r.opacity === 1),
    'No observer: all visible',
  );
  assert.deepEqual(noIoErrors, []);
  await bare.close();

  // ---------- Protected routes and TV access ----------
  for (const path of ['/admin', '/users']) {
    const guest = await browser.newPage();
    await guest.goto(base + path);
    await guest.waitForURL(base + '/login');
    await guest.close();
  }
  const setup = page.getByRole('link', { name: /إعداد شاشة عرض/ });
  assert.equal(await setup.count(), 1, 'Discreet TV setup link');
  assert.equal(await setup.getAttribute('href'), '/tv');
  const tvPage = await browser.newPage();
  await tvPage.goto(base + '/tv');
  await tvPage.waitForTimeout(800);
  assert.equal(new URL(tvPage.url()).pathname, '/tv', '/tv stays public');
  assert.equal(await tvPage.locator('.ds-root').count(), 0, '/tv keeps its own chrome');
  await tvPage.close();

  // ---------- Signed in: role routing from the homepage ----------
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByRole('link', { name: 'تسجيل الدخول' }).click();
  await page.waitForURL(base + '/login');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(staff.username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(staff.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  await page.goto(base + '/');
  await page.getByRole('heading', { level: 1, name: HERO }).waitFor();
  const cont = page.getByRole('link', { name: 'متابعة إلى لوحة التحكم' });
  await cont.waitFor();
  assert.equal(await cont.getAttribute('href'), '/admin');
  assert.equal(
    await page
      .locator('.home-header')
      .getByRole('link', { name: 'لوحة التحكم' })
      .getAttribute('href'),
    '/admin',
  );
  assert.equal(await page.getByRole('link', { name: 'تسجيل الدخول' }).count(), 0);
  assert.doesNotMatch(await page.locator('.ds-root').innerText(), FORBIDDEN);
  for (const href of await hrefs(page))
    assert(ALLOWED_LINKS.has(href), 'Unexpected link when signed in: ' + href);
  // Signed in, the sandbox is still a sandbox: publishing there calls nothing.
  const signedRequests = [];
  page.on('request', (r) => bundledFont(r) || signedRequests.push(r.method() + ' ' + r.url()));
  await page.locator('#studio').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'نشر على الشاشة' }).click();
  await page.waitForTimeout(500);
  assert.deepEqual(signedRequests, [], 'Signed-in studio demo makes no requests');

  assert.deepEqual(errors, []);
  console.log(
    'PASS: homepage hero, black and white in both themes, pause, stacking panels, sandboxed studio (draft/publish/presets/empty/reset/keyboard, no requests or ' +
      'storage), no sales paths, one test note, 3 chapters, 1440/390/360 layout, reveals once, ' +
      'reduced motion, no-observer fallback, protected routes, signed-in routing, TV setup link.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
