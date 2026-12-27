import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { guideSeen } from './guide-seen.mjs';
const temp = await mkdtemp(join(tmpdir(), 'screen-slideshow-'));
await cp(resolve('dist-local'), temp, { recursive: true });
await rm(join(temp, 'data'), { force: true, recursive: true });
const port = 20500 + Math.floor(Math.random() * 300),
  base = `http://127.0.0.1:${port}`,
  server = spawn(process.execPath, [join(temp, 'server.mjs')], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });
let b, a;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  b = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ['--no-sandbox'],
  });
  const ctx = await b.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    }),
    errors = [];
  await guideSeen(ctx);
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  a = await ctx.newPage();
  a.setDefaultTimeout(30000);
  await a.goto(base + '/admin');
  await a.getByLabel('اسم المستخدم', { exact: true }).fill('Archo');
  await a.getByLabel('كلمة المرور', { exact: true }).fill('Arc@2027');
  await a.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  const nav = a.getByRole('navigation', { name: 'التنقل الرئيسي' });
  await nav.getByRole('button', { name: 'التصميم', exact: true }).click();
  await a.getByRole('radio', { name: /المحتوى اليومي/ }).click();
  // Control-space rebuild: Design canvas switch + template inspector (was sub-nav + tabs).
  await a
    .getByRole('group', { name: 'لوحة التصميم' })
    .getByRole('button', { name: 'تصميم اليومي' })
    .click();
  await a
    .getByRole('group', { name: 'عناصر القالب' })
    .getByRole('button', { name: 'الخلفية والمؤثرات', exact: true })
    .click();
  const make = async (color) =>
    Buffer.from(
      await a.evaluate((color) => {
        const c = document.createElement('canvas');
        c.width = 640;
        c.height = 360;
        c.getContext('2d').fillStyle = color;
        c.getContext('2d').fillRect(0, 0, 640, 360);
        return c.toDataURL().split(',')[1];
      }, color),
      'base64',
    );
  const files = [
    { name: 'red.png', mimeType: 'image/png', buffer: await make('#dd6677') },
    { name: 'blue.png', mimeType: 'image/png', buffer: await make('#5577dd') },
  ];
  const chooser = a.waitForEvent('filechooser');
  await a.getByRole('button', { name: 'إضافة صور متعددة', exact: true }).click();
  await (await chooser).setFiles(files);
  await a.waitForFunction(() => document.querySelectorAll('.background-slide-editor').length === 2);
  await a.getByLabel('مدة كل صورة', { exact: true }).fill('2');
  await a.getByLabel('مؤثر الانتقال', { exact: true }).selectOption('slide');
  await a.getByLabel('قوة طبقة القراءة', { exact: true }).fill('20');
  await a.locator('.background-slide-editor summary').first().click();
  await a.getByLabel('الموضع الأفقي 1', { exact: true }).fill('80');
  await a.getByLabel('تكبير الصورة 1', { exact: true }).fill('120');
  await a.getByRole('button', { name: 'حفظ القالب', exact: true }).click();
  const tv = await ctx.newPage();
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.goto(base + '/display');
  await tv.waitForSelector('.background-slide.incoming');
  await tv.waitForSelector('.screen-copy');
  const id = await tv.locator('.incoming').getAttribute('data-slide-id');
  await tv.waitForFunction(
    (old) => document.querySelector('.incoming')?.dataset.slideId !== old,
    id,
  );
  assert.equal(
    await tv.locator('.background-slide-overlay').evaluate((e) => e.style.opacity),
    '0.2',
  );
  console.log(
    'PASS multi-upload, saved fit/focal point/zoom, cycling and overlay behind daily content.',
  );
  await a.bringToFront();
  await a.getByLabel('تبديل الصور تلقائيًا', { exact: true }).uncheck();
  await a.getByRole('button', { name: 'حفظ القالب', exact: true }).click();
  await tv.waitForTimeout(1000);
  const paused = await tv.locator('.incoming').getAttribute('data-slide-id');
  await tv.waitForTimeout(2600);
  assert.equal(await tv.locator('.incoming').getAttribute('data-slide-id'), paused);
  assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await a.getByRole('button', { name: 'تأخير الصورة 1', exact: true }).click();
  await a.getByRole('button', { name: 'حفظ القالب', exact: true }).click();
  await a.waitForTimeout(300);
  let db = JSON.parse(await readFile(join(temp, 'data/state.json'), 'utf8'));
  assert.equal(db.screens[0].template.slideshow.images[0].name, 'blue.png');
  assert.equal(db.screens[0].template.slideshow.images[1].x, 80);
  assert.equal(db.screens[0].template.slideshow.images[1].zoom, 120);
  await tv.waitForFunction(
    async () =>
      await new Promise((resolve) => {
        const r = indexedDB.open('daily-screen-offline', 1);
        r.onsuccess = () => {
          const db = r.result,
            req = db.transaction('screen').objectStore('screen').get('tv-token:/display');
          req.onsuccess = () =>
            resolve(
              req.result?.screen.template.slideshow.images.every((i) => i.url.startsWith('data:')),
            );
        };
      }),
  );
  await a.getByLabel('تفعيل عرض الشرائح', { exact: true }).uncheck();
  await a.getByRole('button', { name: 'حفظ القالب', exact: true }).click();
  await tv.waitForSelector('.background-slideshow', { state: 'detached' });
  await a.reload();
  await nav.getByRole('button', { name: 'التصميم', exact: true }).click();
  // Control-space rebuild: Design canvas switch + template inspector (was sub-nav + tabs).
  await a
    .getByRole('group', { name: 'لوحة التصميم' })
    .getByRole('button', { name: 'تصميم اليومي' })
    .click();
  await a
    .getByRole('group', { name: 'عناصر القالب' })
    .getByRole('button', { name: 'الخلفية والمؤثرات', exact: true })
    .click();
  assert.equal(await a.locator('.background-slide-editor').count(), 2);
  assert.equal(await a.getByLabel('تفعيل عرض الشرائح', { exact: true }).isChecked(), false);
  assert.deepEqual(errors, []);
  console.log(
    'PASS pause, reorder, hiding without data loss, reload persistence, mobile width, all slideshow images cached offline, no JS errors.',
  );
} catch (e) {
  await a?.screenshot({ path: join(tmpdir(), 'slideshow-failure.png'), fullPage: true });
  throw e;
} finally {
  await b?.close();
  server.kill();
  await new Promise((r) => (server.exitCode !== null ? r() : server.once('exit', r)));
  await rm(temp, { force: true, recursive: true });
}
