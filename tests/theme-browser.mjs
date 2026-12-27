// Light and dark: every web page follows the device by default, before the first paint; the button
// at the top changes it, the choice is kept, and choosing the device's own theme follows it again.
// The TV page is never affected. Disposable copy of dist-local and account; only 127.0.0.1.
// Usage: npm run build:local && node tests/theme-browser.mjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chromium.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { seedStaff } from './staff-fixture.mjs';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'theme-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
seed.screen_devices = [
  { id: 'theme-tv', token: 'theme-tv-token', screen_id: seed.screens[0].id, label: 'TV' },
];
await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));
const staff = await seedStaff(join(folder, 'data'));
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});

const LIGHT = 'rgb(245, 245, 245)',
  DARK = 'rgb(10, 10, 10)';
const background = (page) =>
  page.evaluate(() => [
    getComputedStyle(document.documentElement).backgroundColor,
    getComputedStyle(document.querySelector('.ds-root')).backgroundColor,
  ]);
const saved = (page) => page.evaluate(() => localStorage.getItem('ezaati-theme'));
const isolate = async (context) => {
  context.setDefaultTimeout(8000);
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === base ? route.fallback() : route.abort(),
  );
};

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
  const errors = [];

  // The device decides, already before the app's own code has run.
  for (const [colorScheme, expected] of [
    ['light', LIGHT],
    ['dark', DARK],
  ]) {
    const context = await browser.newContext({ colorScheme });
    await guideSeen(context);
    await isolate(context);
    const page = await context.newPage();
    await page.route('**/assets/*.js', (route) => route.abort());
    await page.goto(base + '/');
    assert.equal(await page.locator('html').getAttribute('data-theme'), colorScheme, 'No flash');
    await page.unroute('**/assets/*.js');
    for (const path of ['/', '/login', '/install']) {
      await page.goto(base + path);
      await page.locator('.ds-root h1').waitFor();
      assert.deepEqual(await background(page), [expected, expected], path + ' ' + colorScheme);
    }
    assert.equal(await saved(page), null, 'Following the device stores nothing');
    await context.close();
  }

  // One choice for every page, on a phone.
  const context = await browser.newContext({
    colorScheme: 'light',
    viewport: { width: 360, height: 780 },
  });
  await guideSeen(context);
  await isolate(context);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const toDark = page.getByRole('button', { name: 'الوضع الداكن', exact: true });
  const toLight = page.getByRole('button', { name: 'الوضع الفاتح', exact: true });
  const settled = (theme) =>
    page.waitForFunction(
      (t) =>
        document.documentElement.dataset.theme === t &&
        !('themeSwitch' in document.documentElement.dataset),
      theme,
    );
  const reachable = async (button, name) => {
    const box = await button.boundingBox();
    assert(box && box.width >= 44 && box.height >= 44, name + ': comfortable button');
    assert(box.x >= 0 && box.x + box.width <= 360, name + ': on the page');
    assert(box.y < 420, name + ': near the top (' + box.y + ')');
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      name + ': fits 360px',
    );
  };
  await page.goto(base + '/');
  await reachable(toDark, 'Home page');
  await toDark.click();
  await settled('dark');
  assert.deepEqual(await background(page), [DARK, DARK]);
  assert.equal(await saved(page), 'dark');
  assert.equal(await page.locator('meta[name=theme-color]').getAttribute('content'), '#0a0a0a');
  await page.reload();
  await toLight.waitFor();
  assert.deepEqual(await background(page), [DARK, DARK], 'Kept after a reload');

  await page.goto(base + '/login');
  await reachable(toLight, 'Sign in');
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(staff.username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(staff.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  for (const path of ['/admin', '/simple', '/news', '/users']) {
    await page.goto(base + path);
    await toLight.waitFor();
    await reachable(toLight, path);
    assert.deepEqual(await background(page), [DARK, DARK], path);
  }

  // A second tab follows the change at once, and the draft on the page is untouched.
  await page.goto(base + '/simple');
  const name = page.getByLabel('الاسم', { exact: true });
  await name.fill('يوم المعلم');
  const other = await context.newPage();
  await other.goto(base + '/users');
  await other.getByRole('button', { name: 'الوضع الفاتح', exact: true }).waitFor();
  await toLight.click();
  await settled('light');
  assert.equal(await name.inputValue(), 'يوم المعلم', 'The draft stays');
  await other.getByRole('button', { name: 'الوضع الداكن', exact: true }).waitFor();
  assert.deepEqual(await background(other), [LIGHT, LIGHT], 'Other tab');
  // Back on the device's own theme: follow the device again.
  assert.equal(await saved(page), null);
  await page.emulateMedia({ colorScheme: 'dark' });
  await settled('dark');
  assert.deepEqual(await background(page), [DARK, DARK], 'Follows the device while open');
  await context.close();

  // The TV looks the same whatever the device or the choice says.
  const tvs = [];
  for (const colorScheme of ['light', 'dark']) {
    const tvContext = await browser.newContext({ colorScheme, reducedMotion: 'reduce' });
    await guideSeen(tvContext);
    await isolate(tvContext);
    const tv = await tvContext.newPage();
    await tv.goto(base + '/display?token=theme-tv-token');
    await tv.locator('.screen').first().waitFor();
    await tv.waitForTimeout(500);
    tvs.push(
      await tv.evaluate(() =>
        [
          document.documentElement,
          document.body,
          ...document.querySelectorAll('.screen, .screen *'),
        ]
          .map((el) => getComputedStyle(el))
          .map((s) => [s.color, s.backgroundColor, s.colorScheme].join())
          .join('\n'),
      ),
    );
    await tvContext.close();
  }
  assert.equal(tvs[0], tvs[1], 'The TV has no theme');
  assert.deepEqual(errors, []);
  console.log(
    'PASS: theme follows the device, button, saved choice, all pages, tabs, TV untouched.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
