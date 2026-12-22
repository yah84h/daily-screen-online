import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
const folder = await mkdtemp(join(tmpdir(), 'pptx-screen-test-')),
  port = 35000 + Math.floor(Math.random() * 10000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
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
  assert.equal(
    (await fetch(base + '/local/presentations?name=test.pptx', { method: 'POST', body: 'invalid' }))
      .status,
    401,
  );
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'block',
    }),
    errors = [];
  context.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  const phone = await context.newPage();
  await phone.goto(base + '/admin');
  await phone.getByLabel('اسم المستخدم', { exact: true }).fill('Archo');
  await phone.getByLabel('كلمة المرور', { exact: true }).fill('Arc@2027');
  await phone.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await phone.waitForURL('**/admin');
  const nav = phone.getByRole('navigation', { name: 'التنقل الرئيسي' });
  // Presentations have their own destination; choosing the kind there only changes the draft.
  await nav.getByRole('button', { name: 'العروض', exact: true }).click();
  await phone
    .getByRole('radiogroup', { name: 'طريقة العرض التقديمي' })
    .getByRole('radio', { name: /ملف PowerPoint/ })
    .click();
  const chooser = phone.waitForEvent('filechooser');
  await phone.getByRole('button', { name: 'رفع ملف PowerPoint', exact: true }).click();
  await (await chooser).setFiles(resolve('tests/fixtures/presentation-test.pptx'));
  await phone
    .getByText('العرض جاهز. انشره على الشاشة، ثم استخدم أزرار التحكم.', { exact: true })
    .waitFor({ timeout: 120000 });
  assert(
    await phone
      .locator('.presentation-remote')
      .getByRole('button', { name: 'الشريحة التالية', exact: true })
      .isDisabled(),
  );
  await phone.getByRole('button', { name: 'نشر على الشاشة', exact: true }).click();
  await phone.getByRole('button', { name: 'الشريحة التالية', exact: true }).isEnabled();
  const tv = await context.newPage();
  await tv.setViewportSize({ width: 1440, height: 900 });
  // The audience must never see preparation: no progress screen, no progress pill.
  await tv.addInitScript(() => {
    window.__leaked = [];
    new MutationObserver(() => {
      for (const selector of ['.presentation-preparation', '.cache-status-line'])
        if (document.querySelector(selector)) window.__leaked.push(selector);
    }).observe(document, { childList: true, subtree: true });
  });
  await tv.goto(base + '/display');
  const player = tv.locator('.presentation-player');
  await player.waitFor();
  await tv.getByAltText('الشريحة 1', { exact: true }).waitFor();
  assert.deepEqual(await tv.evaluate(() => [...new Set(window.__leaked)]), []);
  await phone.getByText('كل الشرائح جاهزة على التلفزيون.').waitFor();
  assert(
    await tv
      .locator('.presentation-player>img')
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  );
  await phone.getByRole('button', { name: 'الشريحة التالية', exact: true }).click();
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-slide') === '1',
  );
  await tv.keyboard.press('PageDown');
  await tv.waitForFunction(
    () => getComputedStyle(document.querySelector('.display-controls')).opacity === '0',
  );
  assert.equal(
    await tv
      .locator('.presentation-display-controls')
      .evaluate((el) => getComputedStyle(el).opacity),
    '0',
  );
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-slide') === '2',
  );
  await phone.getByRole('status').filter({ hasText: 'الشريحة 3 من 3' }).waitFor();
  await tv.keyboard.press('PageDown');
  assert.equal(await player.getAttribute('data-slide'), '2');
  await tv.keyboard.press('Home');
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-slide') === '0',
  );
  await tv.keyboard.press('b');
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-black') === 'true',
  );
  await phone.getByRole('button', { name: 'إظهار العرض', exact: true }).click();
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-black') === 'false',
  );
  await phone.getByRole('button', { name: 'انتقل إلى الشريحة 2', exact: true }).click();
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-slide') === '1',
  );
  await phone.getByRole('button', { name: 'الأولى', exact: true }).click();
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-slide') === '0',
  );
  await tv.route('**/local/presentation-control', async (route) => {
    if (route.request().method() === 'POST')
      await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  await tv.keyboard.press('PageDown');
  await tv.keyboard.press('PageDown');
  await tv.waitForFunction(
    () => document.querySelector('.presentation-player')?.getAttribute('data-slide') === '2',
    null,
    { timeout: 200 },
  );
  assert.equal(await player.getAttribute('data-sync-pending'), 'true');
  await tv.waitForTimeout(800);
  assert.equal(await player.getAttribute('data-slide'), '2');
  await tv.waitForFunction(
    () =>
      document.querySelector('.presentation-player')?.getAttribute('data-sync-pending') === 'false',
  );
  await tv.unroute('**/local/presentation-control');
  const wav = Buffer.alloc(44 + 400000);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(400000, 40);
  const audioFile = join(folder, 'tone.wav');
  await writeFile(audioFile, wav);
  await phone.locator('summary').filter({ hasText: 'صوت الخلفية' }).click();
  const audioChooser = phone.waitForEvent('filechooser');
  await phone.getByRole('button', { name: 'رفع ملف صوت من الجوال', exact: true }).click();
  await (await audioChooser).setFiles(audioFile);
  await phone
    .getByText('الصوت جاهز. انشر المحتوى ليعمل على التلفزيون تلقائيًا.', { exact: true })
    .waitFor();
  await phone.getByRole('button', { name: 'نشر على الشاشة', exact: true }).click();
  await tv.locator('audio[data-background-audio]').waitFor({ state: 'attached' });
  await tv.keyboard.press('s');
  await tv.getByRole('button', { name: 'تشغيل / متابعة الصوت', exact: true }).click();
  await tv.waitForFunction(() => {
    const a = document.querySelector('audio');
    return a && !a.paused && a.loop;
  });
  await tv.waitForTimeout(1300);
  assert(await tv.locator('audio').evaluate((a) => !a.paused && a.loop), 'Audio continues looping');
  const second = await context.newPage();
  await second.goto(base + '/display?device=second');
  await second.locator('audio').waitFor({ state: 'attached' });
  const separate = await browser.newContext({ serviceWorkers: 'block' });
  const device = await separate.newPage();
  await device.goto(base + '/display');
  await device.locator('audio').waitFor({ state: 'attached' });
  // Since admin remote control, every display of a screen follows the screen's shared
  // play/pause state (see remote-media-browser), so another device plays along.
  await device.waitForFunction(() => {
    const audio = document.querySelector('audio');
    return audio && !audio.paused;
  });
  await separate.close();
  await tv.getByRole('button', { name: 'إيقاف مؤقت', exact: true }).click();
  assert(await tv.locator('audio').evaluate((a) => a.paused));
  await tv.getByRole('button', { name: 'تقديم ١٠ ثوانٍ', exact: true }).click();
  assert(await tv.locator('audio').evaluate((a) => a.currentTime > 10 && a.paused));
  await tv.getByRole('button', { name: 'رجوع ١٠ ثوانٍ', exact: true }).click();
  assert(await tv.locator('audio').evaluate((a) => a.currentTime < 3));
  const volume = tv.getByLabel('مستوى صوت الخلفية', { exact: true });
  await volume.focus();
  await volume.press('Home');
  await tv.waitForFunction(() => document.querySelector('audio').volume === 0);
  await volume.press('End');
  await tv.waitForFunction(() => document.querySelector('audio').volume === 1);
  await tv.getByRole('button', { name: 'تشغيل / متابعة الصوت', exact: true }).click();
  await tv.locator('audio').evaluate((a) => {
    a.currentTime = a.duration - 0.2;
  });
  await tv.waitForFunction(() => {
    const a = document.querySelector('audio');
    return a.currentTime < 2 && !a.paused;
  });
  await tv.keyboard.press('s');
  await tv.mouse.move(120, 120);
  await tv.waitForFunction(
    () => getComputedStyle(document.querySelector('.display-controls')).opacity === '1',
  );
  await tv.keyboard.press('ArrowRight');
  await tv.waitForFunction(
    () => getComputedStyle(document.querySelector('.display-controls')).opacity === '0',
  );
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tv.screenshot({ path: 'work/pptx-test-display.png' });
  assert.deepEqual(errors, []);
  console.log(
    'PASS mouse-only display controls, looping uploaded device audio, other devices following the shared screen playback; real PPTX conversion: 3 rendered slides, authenticated upload, phone next/goto/blackout, presenter PageDown/Home/B, synchronized status, bounds, mobile fit.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
