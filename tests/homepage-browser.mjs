// Public homepage (/) — test-preview story page. Runs against a disposable copy of dist-local
// with DAILY_SCREEN_LOCAL_ONLY=1. Checks: hero copy and the in-page «شاهد كيف تعمل» jump, no
// sales/pricing/signup paths, one «نسخة تجريبية» note without disclaimer clutter, three story beats, desktop/mobile
// layout, once-only reveals, the TV update, reduced motion, content visible without
// IntersectionObserver, keyboard use, protected routes, signed-in routing and the TV setup link.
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
const FORBIDDEN =
  /سعر|أسعار|الأسعار|باقة|باقات|اشتراك|اشترك|ريال|شهريًا|شهري|الدفع|ادفع|سجّل الآن|سجل الآن|إنشاء حساب|أنشئ حساب|اطلب عرض|طلب عرض|احجز عرض|تواصل مع المبيعات|المبيعات|جرّب مجانًا|جرب مجانا|ابدأ مجانًا|pricing|checkout|subscribe|sign up|signup|request a demo/i;
const ALLOWED_LINKS = new Set(['/', '/login', '/admin', '/news', '#how', '/tv']);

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

let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();

  // ---------- Desktop, guest ----------
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + '/');
  await page.getByRole('heading', { level: 1, name: HERO }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/', 'Homepage is public, no redirect');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');

  // CTA set: only the story jump and authorised sign in. No forms, no sales paths.
  const how = page.getByRole('link', { name: 'شاهد كيف تعمل' });
  assert.equal(await how.count(), 1, 'Exactly one «شاهد كيف تعمل»');
  assert.equal(await how.getAttribute('href'), '#how');
  assert.equal(await page.locator('form, input, select, textarea').count(), 0, 'No forms');
  const text = await page.locator('.ds-root').innerText();
  assert.doesNotMatch(text, FORBIDDEN, 'No pricing, payment, signup or sales copy');
  for (const href of await hrefs(page))
    assert(ALLOWED_LINKS.has(href), 'Unexpected link on homepage: ' + href);
  assert.equal(await page.getByRole('link', { name: 'تسجيل الدخول' }).count(), 1, 'Sign in');
  assert.equal(
    await page.getByRole('link', { name: 'تسجيل الدخول' }).getAttribute('href'),
    '/login',
  );

  // One understated availability note; no repeated demo/legal disclaimers or example badges.
  assert.equal((text.match(/نسخة تجريبية/g) || []).length, 1, 'One «نسخة تجريبية» note');
  assert.equal(await page.locator('.home-note').getByText('نسخة تجريبية').count(), 1);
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

  // Desktop: copy on the right, illustrated demo on the left.
  const copy = await page.locator('.home-hero-copy').boundingBox();
  const demo = await page.locator('.home-hero-demo').boundingBox();
  assert(copy && demo && copy.x > demo.x + demo.width - 1, 'Copy right, demo left on desktop');

  // One soft light, only behind the hero TV. No gradients or glass anywhere.
  const surfaces = await page.evaluate(() =>
    [...document.querySelectorAll('.ds-root, .ds-root *')].reduce(
      (acc, el) => {
        const s = getComputedStyle(el);
        if (s.backgroundImage.includes('gradient')) acc.gradients.push(el.className);
        if (s.backdropFilter && s.backdropFilter !== 'none') acc.glass.push(el.className);
        if (s.filter.includes('blur')) acc.blurs.push(el.closest('.home-tv') ? 'tv' : el.className);
        return acc;
      },
      { gradients: [], glass: [], blurs: [] },
    ),
  );
  assert.deepEqual(surfaces.gradients, [], 'No gradients');
  assert.deepEqual(surfaces.glass, [], 'No glassmorphism');
  assert.deepEqual(surfaces.blurs, ['tv'], 'Exactly one blurred light, behind the TV');

  // Story: three beats — prepare, publish explicitly, control/schedule.
  const story = page.locator('#how');
  assert.equal(await story.count(), 1);
  const beats = story.locator('.home-beat');
  assert.equal(await beats.count(), 3, 'Three story beats');
  const beatText = await beats.allInnerTexts();
  assert.match(beatText[0], /يُ?جهّز|يُ?حضّر/, 'Beat 1: preparing (masculine sample copy)');
  assert.match(beatText[0], /أ\. محمد/, 'Beat 1: sample teacher name أ. محمد');
  assert.match(beatText[1], /ينشرها بنفسه/, 'Beat 2: masculine sample copy');
  assert.match(beatText[2], /يتحكم|يوقف/, 'Beat 3: masculine sample copy');
  assert.match(beatText[0], /إذاعة الصباح|الإذاعة الصباحية/);
  assert.match(beatText[1], /نشر على الشاشة/, 'Beat 2: explicit publish action');
  assert.match(beatText[2], /جدول|جدولة/, 'Beat 3: scheduling');
  assert.match(beatText[2], /إيقاف مؤقت|التحكم/, 'Beat 3: control');

  // Reveals are armed (hidden) before reaching them, run once, and never re-hide.
  const before = await revealState(page);
  assert(before.length >= 3, 'Story beats are revealable');
  await how.click();
  await page.waitForFunction(() => location.hash === '#how');
  const storyTop = await story.evaluate((el) => el.getBoundingClientRect().top);
  assert(Math.abs(storyTop) < 120, '«شاهد كيف تعمل» jumps to the story (top ' + storyTop + ')');
  for (const n of [0, 1, 2]) {
    await beats.nth(n).scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(900);
  // The TV in the publish beat switches from yesterday's message to the newly published one.
  const tv = beats.nth(1).locator('.home-tv');
  await page.waitForTimeout(2600);
  assert.equal(
    await tv.locator('.home-tv-next').evaluate((el) => +getComputedStyle(el).opacity),
    1,
    'New message is on the TV after publishing',
  );
  assert.equal(
    await tv.locator('.home-tv-prev').evaluate((el) => +getComputedStyle(el).opacity),
    0,
    'Previous message has left the TV',
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const after = await revealState(page);
  assert(
    after.every((r) => r.in && r.opacity === 1),
    'Once revealed, stays revealed',
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    true,
  );
  await page.screenshot({ path: 'work/home-desktop.png', fullPage: true, animations: 'disabled' });

  // Keyboard: Tab reaches «شاهد كيف تعمل», Enter moves focus into the story.
  const kb = await context.newPage();
  await kb.goto(base + '/');
  await kb.getByRole('heading', { level: 1, name: HERO }).waitFor();
  let reached = false;
  for (let i = 0; i < 8 && !reached; i++) {
    await kb.keyboard.press('Tab');
    reached = await kb.evaluate(() =>
      document.activeElement?.textContent?.includes('شاهد كيف تعمل'),
    );
  }
  assert(reached, 'Keyboard reaches «شاهد كيف تعمل» within a few Tabs');
  const ring = await kb.evaluate(() => getComputedStyle(document.activeElement).boxShadow);
  assert.notEqual(ring, 'none', 'Visible focus ring');
  await kb.keyboard.press('Enter');
  await kb.waitForFunction(() => location.hash === '#how');
  assert(
    await kb.evaluate(() => !!document.activeElement?.closest('#how')),
    'Focus moves into the story',
  );
  await kb.close();

  // ---------- Mobile ----------
  for (const width of [360, 390]) {
    const mobile = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true });
    await mobile.goto(base + '/');
    await mobile.getByRole('heading', { level: 1, name: HERO }).waitFor();
    assert(await noOverflow(mobile), 'Homepage fits ' + width + 'px');
    const c = await mobile.locator('.home-hero-copy').boundingBox();
    const d = await mobile.locator('.home-hero-demo').boundingBox();
    assert(c && d && d.y >= c.y + c.height - 1, 'Mobile: demo stacks under the copy');
    const cta = await mobile.getByRole('link', { name: 'شاهد كيف تعمل' }).boundingBox();
    assert(cta && cta.y + cta.height <= 844, 'Mobile: CTA above the fold');
    assert(cta.height >= 44, 'Mobile: CTA is a comfortable tap target');
    for (const n of [0, 1, 2]) await mobile.locator('.home-beat').nth(n).scrollIntoViewIfNeeded();
    await mobile.waitForTimeout(600);
    assert(await noOverflow(mobile), 'Story fits ' + width + 'px');
    await mobile.screenshot({
      path: `work/home-mobile-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
    await mobile.close();
  }

  // ---------- Reduced motion: everything final and visible immediately, nothing animates ----------
  const calm = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const still = await calm.newPage();
  await still.goto(base + '/');
  await still.getByRole('heading', { level: 1, name: HERO }).waitFor();
  await still.waitForTimeout(200);
  const calmState = await revealState(still);
  assert(
    calmState.every((r) => r.opacity === 1),
    'Reduced motion: all content visible at once',
  );
  assert.equal(
    await still.evaluate(
      () => document.getAnimations().filter((a) => a.playState === 'running').length,
    ),
    0,
    'Reduced motion: no running animations',
  );
  assert.equal(
    await still
      .locator('.home-beat')
      .nth(1)
      .locator('.home-tv-next')
      .evaluate((el) => +getComputedStyle(el).opacity),
    1,
    'Reduced motion: TV shows the published state',
  );
  await calm.close();

  // ---------- Observer unavailable (script failure): content must not stay hidden ----------
  const bare = await browser.newContext({ viewport: { width: 1280, height: 900 } });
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
  assert.equal(await page.getByRole('link', { name: 'تسجيل الدخول' }).count(), 0);
  assert.doesNotMatch(await page.locator('.ds-root').innerText(), FORBIDDEN);
  for (const href of await hrefs(page))
    assert(ALLOWED_LINKS.has(href), 'Unexpected link when signed in: ' + href);

  assert.deepEqual(errors, []);
  console.log(
    'PASS: homepage hero + story jump, no sales paths, sample/test labels, 3 beats, desktop/mobile, ' +
      'reveals once, TV update, reduced motion, no-observer fallback, keyboard, protected routes, ' +
      'signed-in routing, TV setup link.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
