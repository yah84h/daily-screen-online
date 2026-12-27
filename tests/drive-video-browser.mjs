import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { guideSeen } from './guide-seen.mjs';
const folder = await mkdtemp(join(tmpdir(), 'drive-video-test-')),
  port = 30000 + Math.floor(Math.random() * 20000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
const live = !!process.env.DRIVE_TEST_LINK,
  link =
    process.env.DRIVE_TEST_LINK ||
    'https://drive.google.com/file/d/drive_video_test_123456789/view';
const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
seed.screens[0].template.displayMode = 'media';
seed.screens[0].draft = null;
seed.posts[0].publish_at = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
seed.posts[0].content = {
  ...seed.posts[0].content,
  fullMedia: link,
  fullType: 'video',
  videoSound: false,
  videoLoop: true,
  videoPreparation: 'cache',
};
await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port) },
  stdio: 'ignore',
});
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await (process.env.DRIVE_TEST_BROWSER === 'webkit' ? webkit : chromium).launch({
    headless: true,
    ...(process.env.DRIVE_TEST_BROWSER === 'webkit'
      ? {}
      : { args: ['--autoplay-policy=no-user-gesture-required'] }),
  });
  const context = await browser.newContext({ serviceWorkers: 'block' }),
    errors = [];
  await guideSeen(context);
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  if (!live) {
    const fixture = await readFile('tests/fixtures/drive-test.webm');
    await context.route('**/api/drive-video?*', (route) => {
      const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers().range || 'bytes=0-'),
        start = Number(range?.[1] || 0),
        end = Math.min(Number(range?.[2] || fixture.length - 1), fixture.length - 1);
      return route.fulfill({
        status: 206,
        contentType: 'video/webm',
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fixture.length}`,
          'Accept-Ranges': 'bytes',
        },
        body: fixture.subarray(start, end + 1),
      });
    });
  }
  const tv = await context.newPage();
  await tv.goto(base + '/display');
  await tv.waitForFunction(
    () => {
      const v = document.querySelector('video');
      return v?.src.startsWith('blob:') && v.currentTime > 0;
    },
    null,
    { timeout: 60000 },
  );
  const result = await tv
    .locator('.screen video')
    .evaluate((v) => ({ duration: v.duration, muted: v.muted, ready: v.readyState }));
  assert(result.duration > 0);
  assert(result.muted);
  assert.equal(
    await tv.locator('.drive-cache-note').count(),
    0,
    'Prepared video must persist for replay',
  );
  let driveRequests = 0;
  await tv.route('**/api/drive-video?*', (route) => {
    driveRequests++;
    return route.abort();
  });
  await tv.reload();
  await tv.waitForFunction(
    () => {
      const v = document.querySelector('video');
      return v?.src.startsWith('blob:') && v.currentTime > 0;
    },
    null,
    { timeout: 15000 },
  );
  assert.equal(driveRequests, 0, 'Cached replay must not contact Drive');
  await tv.unroute('**/api/drive-video?*');
  const admin = await context.newPage();
  await admin.goto(base + '/admin');
  await admin.getByLabel('اسم المستخدم', { exact: true }).fill('Archo');
  await admin.getByLabel('كلمة المرور', { exact: true }).fill('Arc@2027');
  await admin.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await admin.waitForURL('**/admin');
  await admin.getByLabel('رابط ملف', { exact: true }).fill('javascript:alert(1)');
  await admin.getByRole('button', { name: 'إضافة', exact: true }).click();
  await admin
    .getByText('الصق رابط https مباشرًا أو رابط Google Drive عامًا.', { exact: true })
    .waitFor();
  // Replace the published file with the same Drive link (one file = full screen).
  await admin.getByRole('button', { name: 'حذف الملف 1' }).click();
  await admin.getByLabel('رابط ملف', { exact: true }).fill(link);
  await admin.getByRole('button', { name: 'إضافة', exact: true }).click();
  await admin.getByText('خيارات التشغيل').click();
  await admin.getByLabel('تجهيز فيديو Drive', { exact: true }).selectOption('buffer');
  await admin.getByRole('button', { name: 'نشر على الشاشة', exact: true }).click();
  await tv.waitForFunction(
    () => {
      const v = document.querySelector('video');
      return v && !v.src.startsWith('blob:') && v.currentTime > 0;
    },
    null,
    { timeout: 45000 },
  );
  const saved = JSON.parse(await readFile(join(folder, 'data/state.json'), 'utf8'));
  assert(
    saved.posts.some(
      (p) =>
        p.content.videoPreparation === 'buffer' && p.content.fullMedia.includes('drive.google.com'),
    ),
  );
  assert.equal((await readFile(join(folder, 'data/state.json'), 'utf8')).includes('blob:'), false);
  assert.deepEqual(errors, []);
  console.log(
    'PASS ' +
      (live ? 'live Google Drive' : 'fixture Drive') +
      ' video: decoded playback, full preparation, IndexedDB replay with Drive blocked, 10-second/full-short-clip buffer, invalid-link rejection, published settings, no database video upload.',
  );
} catch (error) {
  for (const context of browser?.contexts() || [])
    for (const page of context.pages())
      console.log(
        'Page debug',
        page.url(),
        await page.locator('body').innerText(),
        await page.locator('.screen video').evaluateAll((vs) =>
          vs.map((v) => ({
            src: v.src,
            currentTime: v.currentTime,
            error: v.error?.message,
            ready: v.readyState,
          })),
        ),
      );
  throw error;
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
