// «الوضع البسيط» additions: background sound, clock-view mixes and the simple presenter, checked on
// a connected TV page. Disposable copy of dist-local and account; nothing leaves 127.0.0.1.
// Checks: sound upload/volume/removal; sound from a Google Drive link (played on the TV, and clear
// answers for private or other files); which parts show and where; 16:9 photo; header placement;
// presenting without the advanced settings; 44px targets; no overflow down to 320px.
// Usage: npm run build:local && node tests/simple-extras-browser.mjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chromium.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { driveVideoResponse } from '../local-test/drive-video.mjs';
import { guideSeen } from './guide-seen.mjs';

const folder = await mkdtemp(join(tmpdir(), 'simple-extras-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });

const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
seed.screens = [seed.screens[0]];
seed.screen_devices = [
  { id: 'simple-tv', token: 'simple-tv-token', screen_id: seed.screens[0].id, label: 'TV' },
];
await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));

const account = (username, permissions) => {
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
    },
  };
};
const owner = account('simple.owner', { admin: true, news: true, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({
    ownerId: owner.record.id,
    ownerVersion: 'simple-test',
    users: [owner.record],
  }),
  { mode: 0o600 },
);
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

// 1×1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

async function isolate(context) {
  context.setDefaultTimeout(8000);
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === base ? route.fallback() : route.abort(),
  );
}

async function signIn(page, { username, password }) {
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  await page.locator('.studio-page, .sm-app .screen').first().waitFor();
}

async function query(page, body) {
  const cookie = (await page.context().cookies(base)).map((c) => c.name + '=' + c.value).join('; ');
  const response = await fetch(base + '/local/query', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  assert(!json.error, JSON.stringify(json.error));
  return json.data;
}
const screenRow = async (page) => (await query(page, { table: 'screens', action: 'select' }))[0];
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
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await guideSeen(context);
  await isolate(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signIn(page, owner.login);
  const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await guideSeen(tvContext);
  await isolate(tvContext);
  const tv = await tvContext.newPage();
  tv.on('pageerror', (e) => errors.push('TV: ' + e.message));
  const start = await screenRow(page);
  const setTemplate = (values) =>
    query(page, {
      table: 'screens',
      action: 'update',
      values: { template: { ...start.template, ...values }, draft: null },
      filters: [['id', 'eq', start.id]],
    });
  await setTemplate({ displayMode: 'daily', loopLayout: undefined, rotation: { enabled: false } });
  await tv.goto(base + '/display?token=simple-tv-token');
  await page.goto(base + '/simple');

  const button = (name) => page.getByRole('button', { name, exact: true });
  const publish = async () => {
    await button('نشر على الشاشة').click();
    await page.locator('.sm-pill.done', { hasText: 'منشور' }).waitFor();
  };
  const tiny = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.sm-main :is(button, select, input, textarea)')]
        .filter((el) => el.checkVisibility() && el.type !== 'file')
        .map((el) => [el.ariaLabel || el.textContent, el.getBoundingClientRect()])
        .filter(([, box]) => box.width < 44 || box.height < 44)
        .map(([label, box]) => label + ' ' + Math.round(box.width) + '×' + Math.round(box.height)),
    );

  // Sound: refused type, upload, volume, publish, heard on the TV, removed.
  await page.getByLabel('ملف الصوت').setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('x'),
  });
  await page.getByText(/اختر ملف صوت MP3/).waitFor();
  await page.getByLabel('ملف الصوت').setInputFiles({
    name: 'calm.mp3',
    mimeType: 'audio/mpeg',
    buffer: await readFile('tests/fixtures/direct-link.mp3'),
  });
  await page.getByText('الصوت جاهز').waitFor();
  await page.getByLabel('مستوى الصوت').fill('30');
  await publish();
  await tv.waitForFunction(() => {
    const audio = document.querySelector('audio[data-background-audio]');
    return audio?.currentTime > 0 && Math.abs(audio.volume - 0.3) < 0.01;
  });
  await page.getByRole('button', { name: 'إزالة الصوت' }).click();
  await publish();
  await tv.locator('audio[data-background-audio]').waitFor({ state: 'detached' });

  // Sound from Google Drive: the site's own route, with Google's answers replayed here.
  const mp3 = await readFile('tests/fixtures/direct-link.mp3');
  const google = async (target, { headers }) => {
    const id = target.searchParams.get('id');
    if (id.startsWith('private'))
      return new Response('<html>sign in</html>', { headers: { 'Content-Type': 'text/html' } });
    const [from, to] = headers.Range.match(/\d+/g).map(Number);
    const body = mp3.subarray(from, to + 1);
    return new Response(body, {
      status: 206,
      headers: {
        'Content-Type': id.startsWith('film') ? 'video/mp4' : 'audio/mpeg',
        'Content-Range': `bytes ${from}-${from + body.length - 1}/${mp3.length}`,
        'Content-Disposition': `attachment; filename="x.mp3"; filename*=UTF-8''${encodeURIComponent('نشيد الصباح.mp3')}`,
      },
    });
  };
  for (const target of [context, tvContext])
    await target.route('**/api/drive-video?**', async (route) => {
      try {
        const answer = await driveVideoResponse(
          new Request(route.request().url(), { headers: await route.request().allHeaders() }),
          { fetcher: google },
        );
        await route.fulfill({
          status: answer.status,
          headers: Object.fromEntries(answer.headers),
          body: Buffer.from(await answer.arrayBuffer()),
        });
      } catch (error) {
        await route.fulfill({ status: error.status || 502, json: { error: error.code } });
      }
    });
  const link = page.getByLabel('رابط الصوت من Google Drive');
  const useLink = async (value) => {
    await link.fill(value);
    await button('استخدام').click();
  };
  assert.equal(await button('استخدام').count(), 0, 'No button before there is a link');
  await useLink('https://drive.google.com/drive/folders/some_folder_123456');
  await page.getByText(/الصق رابط ملف من Google Drive/).waitFor();
  await useLink('https://drive.google.com/file/d/private_sound_123456/view');
  await page.getByText(/أي شخص لديه الرابط/).waitFor();
  await useLink('https://drive.google.com/file/d/film_sound_12345678/view');
  await page.getByText(/ليس ملف صوت/).waitFor();
  assert.equal(await page.getByRole('button', { name: 'إزالة الصوت' }).count(), 0);
  assert.deepEqual(await tiny(), [], 'Touch targets with a link typed in');
  await useLink('https://drive.google.com/file/u/1/d/public_sound_123456/view?usp=sharing');
  await page.getByText('نشيد الصباح.mp3').waitFor();
  assert.equal(await link.inputValue(), '', 'The link field is ready for another one');
  await publish();
  await tv.waitForFunction(
    () => document.querySelector('audio[data-background-audio]')?.currentTime > 0,
  );
  await page.getByRole('button', { name: 'إزالة الصوت' }).click();
  await publish();
  await tv.locator('audio[data-background-audio]').waitFor({ state: 'detached' });

  // Clock view: a square photo is still shown 16:9, and every mix is balanced on the TV.
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 600;
    const g = canvas.getContext('2d');
    g.fillStyle = '#386';
    g.fillRect(0, 0, 600, 600);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByRole('button', { name: /تغيير الصورة|اختيار صورة/ }).click(),
  ]);
  await chooser.setFiles({
    name: 'square.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  });
  await page.getByText('الصورة جاهزة').waitFor();
  await button('الساعة والحصص').click();
  const names = { photo: 'الصورة', clock: 'الوقت', board: 'المتصدرون' };
  const parts = page.getByRole('group', { name: 'ماذا يظهر؟' });
  const places = page.getByRole('group', { name: 'المكان' });
  const choose = async (order) => {
    // Turn the wanted parts on first: the last visible part cannot be turned off.
    for (const on of [true, false])
      for (const key of Object.keys(names)) {
        const toggle = parts.getByRole('button', { name: names[key] });
        if (order.includes(key) === on && (await toggle.getAttribute('aria-pressed')) !== '' + on)
          await toggle.click();
      }
    if (order.length > 1) {
      assert.equal(await places.getByRole('button').count(), order.length === 3 ? 6 : 2);
      const place = places.getByRole('button', {
        name: 'من اليسار: ' + order.map((key) => names[key]).join('، ثم '),
        exact: true,
      });
      await place.click();
      assert.equal(await place.getAttribute('aria-pressed'), 'true');
    } else {
      assert.equal(await places.count(), 0, 'Nothing to arrange');
      assert(await parts.getByRole('button', { name: names[order[0]] }).isDisabled());
    }
  };
  const measure = () =>
    tv.evaluate(() => {
      const box = (selector) => {
        const r = document.querySelector(selector)?.getBoundingClientRect();
        return r && { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom };
      };
      const clock = document.querySelector('.loop-clock-panel');
      return {
        photo: box('.loop-center-slideshow'),
        clock: box('.loop-clock-panel'),
        board: box('.recognition-board'),
        logos: [...document.querySelectorAll('.native-brand-pair img')].map((img) => {
          const r = img.getBoundingClientRect();
          return { y: r.y, b: r.bottom };
        }),
        name: box('.native-school-name'),
        news: box('.news-ticker, .news-ribbon'),
        clipped: !!clock && clock.scrollWidth > clock.clientWidth + 1,
      };
    });
  const check = async (order, label) => {
    await tv.locator(`.screen-loop[data-layout='mix-${order.join('-')}']`).waitFor();
    // Only the final frame counts, after the view change has finished moving.
    let m, last;
    for (let i = 0; i < 30; i++) {
      m = await measure();
      if (last && JSON.stringify(m) === last && order.every((key) => m[key])) break;
      last = JSON.stringify(m);
      await tv.waitForTimeout(150);
    }
    const size = tv.viewportSize();
    for (const key of Object.keys(names))
      assert.equal(!!m[key], order.includes(key), `${label}: ${key} visibility`);
    const cards = order.map((key) => m[key]);
    for (let i = 1; i < cards.length; i++)
      assert(cards[i].x >= cards[i - 1].r, `${label}: chosen order without overlap`);
    const left = cards[0].x,
      right = size.width - cards.at(-1).r;
    assert(Math.abs(left - right) < size.width * 0.01, `${label}: centred (${left} / ${right})`);
    if (m.photo) assert(Math.abs(m.photo.w / m.photo.h - 16 / 9) < 0.02, `${label}: 16:9 photo`);
    const top = Math.min(...cards.map((card) => card.y));
    for (const item of [...m.logos, m.name].filter(Boolean)) {
      assert(item.y > size.height * 0.04, `${label}: header is not at the very top`);
      assert(item.b < top, `${label}: header stays above the content`);
    }
    assert(!m.clipped, `${label}: clock fits`);
    await tv.screenshot({ path: `work/simple-tv-${label}.png` });
  };
  // An empty leaderboard shows nothing on the TV, so the page says how to fill it.
  await setTemplate({
    displayMode: 'loop',
    loopLayout: 'mix-clock-board',
    loopHidePhoto: true,
    recognition: { ...start.template.recognition, enabled: true, students: [] },
  });
  await page.goto(base + '/simple');
  await page.getByText(/لا يوجد طلاب/).waitFor();
  await setTemplate({ displayMode: 'loop', loopLayout: 'photo-focus' });
  await page.goto(base + '/simple');
  await parts.waitFor();
  assert.equal(await page.locator('.sm-pill.changed').count(), 0, 'Opening changes nothing');
  const publishedPhoto = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /تغيير الصورة|اختيار صورة/ }).click();
  await (
    await publishedPhoto
  ).setFiles({ name: 'square.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByText('الصورة جاهزة').waitFor();
  for (const order of [
    ['photo'],
    ['clock'],
    ['board'],
    ['photo', 'clock'],
    ['clock', 'photo'],
    ['clock', 'board'],
    ['photo', 'board'],
    ['board', 'photo', 'clock'],
    ['photo', 'clock', 'board'],
  ]) {
    await choose(order);
    await publish();
    await check(order, order.join('-'));
  }
  assert.deepEqual(await tiny(), [], 'Touch targets are at least 44px');
  assert(await noOverflow(page));
  await page.screenshot({ path: 'work/simple-extras-loop.png', fullPage: true });

  // The same mix with the other header, with the extra cards below, and on another TV shape.
  const mix = (await screenRow(page)).template;
  const order = ['photo', 'clock', 'board'];
  await setTemplate({ ...mix, loopBranding: 'school' });
  await tv.locator('.native-brand-pair').waitFor({ state: 'detached' });
  await check(order, 'school-header');
  await setTemplate({
    ...mix,
    loopExtras: { announcement: true, announcementTitle: 'إعلان', announcementText: 'نص' },
  });
  await tv.locator(".screen-loop[data-extras='true']").waitFor();
  await check(order, 'extras');
  await setTemplate(mix);
  await tv.locator(".screen-loop[data-extras='true']").waitFor({ state: 'detached' });
  await tv.setViewportSize({ width: 1024, height: 768 });
  await check(order, '4x3');
  await tv.setViewportSize({ width: 1280, height: 720 });

  // Presenting: apply, send a file, start, move, end; none of the advanced settings.
  await page.goto(base + '/simple');
  await button('عرض تقديمي').click();
  assert.equal(await page.locator('#daily-title, #sm-sound').count(), 0, 'Only the presenter');
  await page.getByRole('button', { name: 'تطبيق على الشاشة' }).click();
  await tv.locator('.show-standby').waitFor();
  await page.getByText('التلفزيون متصل. أضف ملفات العرض').waitFor();
  await page.locator('.show-add input[type=file]').setInputFiles([
    { name: 'one.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') },
    { name: 'two.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') },
  ]);
  await page.getByText('كل شيء محفوظ على التلفزيون. جاهز للعرض').waitFor();
  assert.equal(await page.locator('.show-link, .show-settings, .show-background').count(), 0);
  assert.equal(await page.getByLabel(/^بعد انتهاء/).count(), 0);
  assert(await noOverflow(page));
  assert.deepEqual(await tiny(), [], 'Presenter preparation: touch targets');
  await page.screenshot({ path: 'work/simple-extras-show-ready.png', fullPage: true });
  await page.getByRole('button', { name: 'ابدأ العرض' }).click();
  await tv.locator('.show-layer img').waitFor();
  await page.getByText('1 / 2').waitFor();
  await page.getByRole('button', { name: 'التالي', exact: true }).click();
  await page.getByText('2 / 2').waitFor();
  assert(await noOverflow(page));
  assert.deepEqual(await tiny(), [], 'Presenter remote: touch targets');
  const lightText = await page.locator('.show-now b').evaluate((el) =>
    getComputedStyle(el)
      .color.match(/\d+/g)
      .every((c) => Number(c) > 200),
  );
  assert(lightText, 'File name is readable on black');
  await page.screenshot({ path: 'work/simple-extras-show-live.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 640 });
  assert(await noOverflow(page), '320px: no horizontal scroll while presenting');
  await page.screenshot({ path: 'work/simple-extras-show-320.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  assert(await noOverflow(page));
  await page.screenshot({ path: 'work/simple-extras-show-1280.png', fullPage: true });
  await page.getByRole('button', { name: 'إنهاء العرض' }).click();
  await tv.locator('.show-standby').waitFor();

  // Back to an everyday view at the smallest width.
  await page.setViewportSize({ width: 320, height: 640 });
  await button('الساعة والحصص').click();
  await parts.waitFor();
  assert(await noOverflow(page), '320px: no horizontal scroll');
  const clipped = await parts
    .getByRole('button')
    .evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth).length);
  assert.equal(clipped, 0, '320px: part names fit');
  await page.screenshot({ path: 'work/simple-extras-320.png', fullPage: true });
  assert.deepEqual(errors, []);
  console.log('simple-extras-browser: ok');
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
