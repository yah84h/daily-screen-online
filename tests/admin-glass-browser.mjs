import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { guideSeen } from './guide-seen.mjs';
const folder = await mkdtemp(join(tmpdir(), 'remote-media-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
const original = seed.screens[0],
  day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
seed.screens = [
  {
    ...original,
    template: {
      ...original.template,
      displayMode: 'loop',
      rotation: { enabled: false },
      news: { enabled: false },
      recognition: {
        enabled: true,
        source: 'qudrat-pro',
        title: '',
        subtitle: '',
        pageSeconds: 10,
        students: [],
        qudratPro: { refreshSeconds: 30 },
      },
    },
  },
];
seed.posts = [{ ...seed.posts[0], screen_id: original.id, publish_at: day }];
seed.screen_devices = [
  { id: 'test-tv', token: 'test-tv-token', screen_id: original.id, label: 'Test TV' },
];
await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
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
  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await guideSeen(context);
  const page = await context.newPage();
  await page.goto(base + '/login');
  await page.screenshot({ path: 'work/login-desktop.png', fullPage: true, animations: 'disabled' });
  await page.getByLabel('كلمة المرور', { exact: true }).fill('test');
  await page.getByRole('button', { name: 'إظهار كلمة المرور', exact: true }).click();
  assert.equal(await page.getByLabel('كلمة المرور', { exact: true }).getAttribute('type'), 'text');
  await page.getByRole('button', { name: 'إخفاء كلمة المرور', exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.screenshot({ path: 'work/login-mobile.png', fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByLabel('اسم المستخدم', { exact: true }).fill('Archo');
  await page.getByLabel('كلمة المرور', { exact: true }).fill('Arc@2027');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const nav = page.getByRole('navigation', { name: 'التنقل الرئيسي' });
  await page.getByRole('heading', { level: 1, name: 'اليوم', exact: true }).waitFor();
  assert.equal(await nav.getByRole('button').count(), 5);
  await page.screenshot({
    path: 'work/studio-desktop.png',
    fullPage: true,
    animations: 'disabled',
  });
  assert.equal(await page.locator('.cr-remote').count(), 0);
  const updated = await page.request.post(base + '/local/query', {
    data: {
      table: 'posts',
      action: 'update',
      filters: [['id', 'eq', seed.posts[0].id]],
      values: { content: { ...seed.posts[0].content, title: 'محتوى يوم جديد متزامن' } },
    },
  });
  assert(updated.ok());
  await page.waitForFunction(
    () => document.querySelector('#daily-title')?.value === 'محتوى يوم جديد متزامن',
    null,
    { timeout: 25000 },
  );

  await page.getByLabel('عنوان اليوم', { exact: true }).fill('رسالة تجريبية للتصميم الجديد');
  await page.getByText('استخدام رابط بدل ملف', { exact: true }).click();
  await page.getByLabel('رابط وسائط الشاشة اليومية').waitFor({ timeout: 3000 });
  assert.equal(await page.getByRole('navigation', { name: 'تحرير المحتوى' }).count(), 0);
  for (const width of [360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const thumbnail = page.getByRole('button', { name: 'معاينة المحتوى المنشور', exact: true });
    const box = await thumbnail.boundingBox();
    const picker = await page.getByRole('combobox', { name: 'الشاشة المحددة' }).boundingBox();
    assert(box && picker && box.x + box.width <= picker.x, 'TV preview sits on the physical left');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await thumbnail.click();
    const preview = page.getByRole('dialog', { name: 'معاينة المحتوى المنشور' });
    await preview.waitFor({ timeout: 3000 });
    assert(!(await preview.innerText()).includes('رسالة تجريبية للتصميم الجديد'));
    await page.keyboard.press('Escape');
    await preview.waitFor({ state: 'hidden' });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  assert.equal(
    await page.getByLabel('عنوان اليوم', { exact: true }).inputValue(),
    'رسالة تجريبية للتصميم الجديد',
  );
  const audioLink = page.getByLabel('رابط صوت مباشر أو Drive');
  assert(!(await audioLink.isVisible()), 'Rarely used cards start closed');
  await page.locator('summary').filter({ hasText: 'صوت الخلفية' }).click();
  await audioLink.waitFor();
  await nav.getByRole('button', { name: 'الشاشة', exact: true }).click();
  await page.getByRole('region', { name: 'التحكم عن بعد بالشاشة' }).waitFor();
  await page.locator('summary').filter({ hasText: 'تقارير التشغيل' }).click();
  await page.getByRole('region', { name: 'مراقبة أجهزة العرض' }).waitFor();
  await page.getByRole('button', { name: 'ربط تلفاز', exact: true }).waitFor();
  await nav.getByRole('button', { name: 'المزيد', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: /ربط تلفاز/ }).count(), 0);
  assert.equal(await page.getByRole('link', { name: /تغيير كلمة المرور/ }).count(), 0);
  await page.screenshot({
    path: 'work/studio-live-controls.png',
    fullPage: true,
    animations: 'disabled',
  });
  await nav.getByRole('button', { name: 'التصميم', exact: true }).click();
  await page.getByRole('radio', { name: /^وضع التقديم/ }).waitFor();
  assert.equal(await page.locator('summary').filter({ hasText: 'طريقة العرض' }).count(), 0);
  await page.screenshot({
    path: 'work/studio-display-modes.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'الخلفية والساعة', exact: true }).click();
  await page
    .getByRole('group', { name: 'أدوات الخلفية' })
    .getByRole('button', { name: /حجم الكتابة/ })
    .click();
  await page.getByLabel('حجم نص الساعة والحصة', { exact: true }).fill('140');
  await page.screenshot({
    path: 'work/studio-background.png',
    fullPage: true,
    animations: 'disabled',
  });
  await nav.getByRole('button', { name: 'المزيد', exact: true }).click();
  const assistantRequests = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/local/assistant') assistantRequests.push(request);
  });
  await page.getByRole('button', { name: /المساعد الذكي/ }).click();
  await page.getByRole('heading', { name: '-COMING SOON !-', exact: true }).waitFor();
  assert.equal(await page.getByLabel('طلبك للمساعد').count(), 0, 'Assistant is not enabled');

  const plannedDate = new Date(Date.now() + 3 * 86400000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Riyadh',
  });
  const planned = await page.request.post(base + '/local/query', {
    data: {
      table: 'posts',
      action: 'insert',
      values: {
        screen_id: original.id,
        publish_at: plannedDate,
        content: { title: 'إذاعة التعاون', body: 'إعداد الصف الأول' },
      },
    },
  });
  assert(planned.ok(), 'Scheduled fixture inserted');
  await nav.getByRole('button', { name: 'المزيد', exact: true }).click();
  await page.getByRole('button', { name: /^المواعيد القادمة/ }).click();
  await page
    .locator('#publishing-upcoming')
    .getByText('إذاعة التعاون', { exact: true })
    .first()
    .waitFor();
  await nav.getByRole('button', { name: 'اليوم', exact: true }).click();
  await page.locator('#today-date > summary').click();
  await page.getByLabel('استخدام تاريخ اليوم تلقائيًا', { exact: true }).uncheck();
  const scheduledDate = new Date(Date.now() + 3 * 86400000).toLocaleDateString('en-CA', {
    timeZone: 'Asia/Riyadh',
  });
  await page.getByLabel('تاريخ المحتوى والمعاينة').fill(scheduledDate);
  await page
    .getByText(
      'تم تحميل محتوى ' + scheduledDate + ' في المحرر والمعاينة. لم يُنشر شيء على الشاشة.',
      { exact: true },
    )
    .waitFor();
  assert.equal(await page.getByLabel('عنوان اليوم', { exact: true }).inputValue(), 'إذاعة التعاون');
  assert.equal(
    await page.getByLabel('الرسالة الرئيسية', { exact: true }).inputValue(),
    'إعداد الصف الأول',
  );
  assert.equal(
    await page.getByLabel('العنوان الفرعي', { exact: true }).inputValue(),
    '',
    'Unspecified weekly subtitle must not inherit an old topic',
  );
  await nav.getByRole('button', { name: 'المزيد', exact: true }).click();
  await page.getByRole('button', { name: /^سجل النشر/ }).click();
  await page.getByRole('heading', { name: 'ما نُشر سابقًا' }).waitFor();
  await nav.getByRole('button', { name: 'المزيد', exact: true }).click();
  await page.getByRole('button', { name: /^الشاشات وهوية المدرسة/ }).click();
  await page.getByRole('heading', { level: 1, name: 'الشاشات والإعدادات', exact: true }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await nav.getByRole('button', { name: 'اليوم', exact: true }).click();
  assert.equal(await nav.getByRole('button').count(), 5);
  for (const button of await nav.getByRole('button').all()) assert(await button.isVisible());
  await nav.getByRole('button', { name: 'الشاشة', exact: true }).click();
  await page.getByRole('region', { name: 'التحكم عن بعد بالشاشة' }).waitFor();
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Live controls fit a phone',
  );
  await page.screenshot({
    path: 'work/studio-live-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  await nav.getByRole('button', { name: 'اليوم', exact: true }).click();
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'No mobile horizontal overflow',
  );
  await page.screenshot({ path: 'work/studio-mobile.png', fullPage: true, animations: 'disabled' });
  const publish = page.getByRole('button', { name: 'نشر على الشاشة', exact: true });
  await publish.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'work/studio-mobile-editor.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'تكبير المعاينة', exact: true }).click();
  await page.getByRole('dialog', { name: 'معاينة الشاشة' }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  assert.equal(
    await page
      .getByRole('button', { name: 'تكبير المعاينة', exact: true })
      .evaluate((element) => element === document.activeElement),
    true,
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await page
      .locator('.studio-page')
      .evaluate((element) => getComputedStyle(element).animationName),
    'none',
  );
  await page.goto(base + '/news');
  await page.getByRole('tab', { name: 'الومضات والاقتباسات', exact: true }).click();
  await page.getByLabel('بحث الومضات والاقتباسات').fill('البرمجة');
  await page.getByRole('button', { name: 'إضافة كإعلان', exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'إضافة كإعلان', exact: true }).first().click();
  await page.getByRole('tab', { name: /إعلانات المدرسة/ }).waitFor();
  assert.deepEqual(assistantRequests, [], 'Opening the placeholder never contacts the assistant');
  assert.deepEqual(errors, []);
  console.log(
    'PASS: five visible destinations, field persistence, all workspaces, phone navigation, no overflow, dialog focus and reduced motion.',
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
