// Public welcome at /, form-only sign in at /login, protected /admin, untouched TV routes.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { seedStaff } from './staff-fixture.mjs';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'public-routes-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
const staff = await seedStaff(join(folder, 'data'));
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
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
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await guideSeen(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  // Welcome page is public and does not redirect.
  await page.goto(base + '/');
  await page.getByRole('heading', { level: 1, name: 'من جوالك إلى شاشات مدرستك.' }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await page.locator('form').count(), 0, 'Welcome page has no sign-in form');
  const bg = await page.locator('.ds-root').evaluate((el) => getComputedStyle(el).backgroundImage);
  assert.equal(bg, 'none', 'No decorative gradients');
  for (const width of [1280, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await noOverflow(page), 'Welcome fits ' + width + 'px');
  }
  await page.screenshot({
    path: 'work/welcome-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({
    path: 'work/welcome-desktop.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('link', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/login');

  // Sign-in page holds the form only.
  await page.getByRole('heading', { level: 1, name: 'تسجيل الدخول' }).waitFor();
  assert.equal(await page.locator('form').count(), 1);
  assert.equal(await page.locator('.login-story, .login-scene').count(), 0, 'No marketing panel');
  assert.equal(await page.getByRole('heading').count(), 1, 'Only the form heading');
  const password = page.getByLabel('كلمة المرور', { exact: true });
  await password.fill('secret');
  await page.getByRole('button', { name: 'إظهار كلمة المرور', exact: true }).click();
  assert.equal(await password.getAttribute('type'), 'text');
  assert.equal(await password.inputValue(), 'secret', 'Show/hide keeps the value');
  await page.getByRole('button', { name: 'إخفاء كلمة المرور', exact: true }).click();
  assert.equal(await password.getAttribute('type'), 'password');
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert(await noOverflow(page), 'Login fits ' + width + 'px');
  }
  await page.screenshot({ path: 'work/login-mobile.png', fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: 'work/login-desktop.png', fullPage: true, animations: 'disabled' });

  // Wrong password shows an error and stays on /login.
  await page.getByLabel('اسم المستخدم', { exact: true }).fill('Archo');
  await password.fill('wrong-password');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.getByRole('alert').waitFor();
  assert.equal(new URL(page.url()).pathname, '/login');

  // Admin is protected before sign in.
  const guest = await browser.newPage();
  await guideSeen(guest.context());
  await guest.goto(base + '/admin');
  await guest.waitForURL(base + '/login');
  await guest.close();

  // TV routes stay public, unchanged, and outside the web chrome.
  for (const path of ['/tv', '/display', '/display2', '/tv3']) {
    const tv = await browser.newPage();
    await guideSeen(tv.context());
    await tv.goto(base + path);
    await tv.waitForTimeout(800);
    assert.equal(new URL(tv.url()).pathname, path, path + ' is not redirected');
    assert.equal(await tv.locator('.ds-root').count(), 0, path + ' does not use the web chrome');
    await tv.close();
  }

  // Successful sign in lands in the protected workspace.
  await password.fill(staff.password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  await page.goto(base + '/');
  await page.getByRole('link', { name: 'متابعة إلى لوحة التحكم' }).waitFor();
  await page.goto(base + '/login');
  await page.waitForURL(base + '/admin');
  assert.deepEqual(errors, []);
  console.log('PASS: public welcome, form-only login, protected admin, TV routes unchanged.');
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
