// Web redesign: every admin workspace at 360px, 390px and desktop, in the dark and the light
// theme, on a disposable local fixture. Checks: no horizontal overflow, no page errors, black and
// white surfaces of the right theme without gradients,
// readable text contrast outside rendered school screens, one navigation bar, and the published
// preview at the physical left on phones. Saves screenshots to work/ for review.
// Usage: node tests/web-redesign-browser.mjs [--widths=390,1440] [--themes=dark] [--report]
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { seedStaff } from './staff-fixture.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
const widths = (arg('widths') || '360,390,1440').split(',').map(Number);
const themes = (arg('themes') || 'dark,light').split(',');
const reportOnly = process.argv.includes('--report');
const folder = await mkdtemp(join(tmpdir(), 'web-redesign-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });
const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
seed.posts = [{ ...seed.posts[0], screen_id: seed.screens[0].id, publish_at: day }];
seed.screen_devices = [
  { id: 'test-tv', token: 'test-tv-token', screen_id: seed.screens[0].id, label: 'Test TV' },
];
await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));
const staff = await seedStaff(join(folder, 'data'));
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});

// Rendered school content and miniature TV layout depictions keep the school's own palette.
const DEPICTIONS =
  '.screen, .screen-rotation, .ds-tv-thumb-screen, .preview-card, .layout-mini, ' +
  '.loop-layout-thumbnail, .slide-thumb, .media-thumb, .studio-selected-media, iframe, svg';

/** Text elements whose colour is too close to the background behind them. */
const lowContrast = (skip) =>
  // eslint-disable-next-line no-undef
  [...document.querySelectorAll('.ds-app *')]
    .filter((el) => {
      if (el.closest(skip)) return false;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) return false; // visually hidden (sr-only)
      const style = getComputedStyle(el);
      return style.visibility !== 'hidden' && Number(style.opacity) > 0.6;
    })
    .map((el) => {
      const rgb = (value) => (value.match(/[\d.]+/g) || []).map(Number);
      const lum = ([r, g, b]) => {
        const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      let bg = null;
      for (let node = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.backgroundImage !== 'none' && !style.backgroundImage.startsWith('url'))
          return null; // gradients are checked separately
        if (style.backgroundImage.startsWith('url')) return null; // photos: not measurable
        const c = rgb(style.backgroundColor);
        if (c.length >= 3 && (c[3] === undefined || c[3] > 0.85)) {
          bg = c;
          break;
        }
      }
      const fg = rgb(getComputedStyle(el).color);
      if (!bg || fg.length < 3) return null;
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      return ratio < 3
        ? {
            ratio: Math.round(ratio * 100) / 100,
            text: el.textContent.trim().slice(0, 40),
            in: el.closest('[class]')?.className?.toString().slice(0, 60),
          }
        : null;
    })
    .filter(Boolean);

/**
 * Surfaces of the other theme, tinted surfaces or gradients in the app chrome (outside rendered
 * screens). Filled controls (publish, the selected choice) are meant to be the opposite colour.
 */
const wrongSurfaces = ([skip, theme]) =>
  // eslint-disable-next-line no-undef
  [...document.querySelectorAll('.ds-app *')]
    .filter((el) => !el.closest(skip))
    .filter((el) => {
      const box = el.getBoundingClientRect();
      if (box.width < 24 || box.height < 16) return false;
      const style = getComputedStyle(el);
      if (style.backgroundImage.includes('gradient')) return true;
      const c = (style.backgroundColor.match(/[\d.]+/g) || []).map(Number);
      if (c.length < 3 || (c[3] !== undefined && c[3] < 0.5)) return false;
      const status = '.ds-notice, .remote-online, .show-status, .danger, [class*="ok"]';
      if (Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3)) > 6) return !el.closest(status);
      const filled = getComputedStyle(document.querySelector('.ds-app'))
        .getPropertyValue('--ds-accent')
        .trim();
      const hex =
        '#' +
        c
          .slice(0, 3)
          .map((n) => n.toString(16).padStart(2, '0'))
          .join('');
      if (hex === filled) return false;
      const average = (c[0] + c[1] + c[2]) / 3;
      return theme === 'dark' ? average > 85 : average < 170;
    })
    .map(
      (el) =>
        el.tagName.toLowerCase() +
        (el.className?.toString() ? '.' + el.className.toString().trim().split(/\s+/)[0] : '') +
        ' in ' +
        (el.parentElement?.closest('[class]')?.className?.toString().split(/\s+/)[0] || '?'),
    )
    .filter((item, index, all) => all.indexOf(item) === index);

let browser;
const problems = [];
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();
  for (const [width, theme] of widths.flatMap((w) => themes.map((t) => [w, t]))) {
    const page = await browser.newPage({
      viewport: { width, height: width < 700 ? 844 : 1000 },
      colorScheme: theme,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base + '/login');
    await page.getByLabel('اسم المستخدم', { exact: true }).fill(staff.username);
    await page.getByLabel('كلمة المرور', { exact: true }).fill(staff.password);
    await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
    await page.waitForURL(base + '/admin');
    const nav = page.getByRole('navigation', { name: 'التنقل الرئيسي' });
    // Control-space rebuild: the workspace header is the workspace name (no hero tagline).
    await page.getByRole('heading', { level: 1, name: 'اليوم' }).waitFor();
    assert.equal(await page.getByRole('navigation', { name: 'التنقل الرئيسي' }).count(), 1);
    assert.deepEqual(
      await nav.getByRole('button').allInnerTexts(),
      ['اليوم', 'العروض', 'الشاشة', 'التصميم', 'المزيد'],
      'One bar with five destinations, presentations included',
    );
    if (width < 700) {
      const bar = await nav.boundingBox();
      assert(bar && Math.abs(bar.y + bar.height - 844) < 2, 'Navigation is the bottom bar');
      const thumb = await page
        .getByRole('button', { name: 'معاينة المحتوى المنشور', exact: true })
        .boundingBox();
      const picker = await page.getByRole('combobox', { name: 'الشاشة المحددة' }).boundingBox();
      assert(thumb && picker && thumb.x + thumb.width <= picker.x, 'Published preview at left');
      const editor = await page.getByRole('region', { name: 'تحرير محتوى الشاشة' }).boundingBox();
      assert(editor && editor.width >= width - 40, 'Editor uses the full phone width');
    }
    const check = async (name) => {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(350);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (overflow > 1)
        problems.push(`${width}px ${theme} ${name}: horizontal overflow ${overflow}px`);
      for (const item of await page.evaluate(lowContrast, DEPICTIONS))
        problems.push(`${width}px ${theme} ${name}: low contrast ${JSON.stringify(item)}`);
      const wrong = await page.evaluate(wrongSurfaces, [DEPICTIONS, theme]);
      if (wrong.length)
        problems.push(`${width}px ${theme} ${name}: wrong surfaces ${wrong.join(' | ')}`);
      // Legacy `nav button { width: 100% }` once pushed sibling tabs out of the bar.
      const hiddenTabs = await page.evaluate(() =>
        [...document.querySelectorAll('.cs-canvas-switch, .cs-inspector-index')].flatMap((bar) => {
          const outer = bar.getBoundingClientRect();
          return [...bar.querySelectorAll('button')]
            .filter((b) => {
              const r = b.getBoundingClientRect();
              return (
                bar.scrollWidth <= outer.width + 1 &&
                (r.left < outer.left - 1 || r.right > outer.right + 1)
              );
            })
            .map((b) => b.textContent.trim());
        }),
      );
      if (hiddenTabs.length)
        problems.push(`${width}px ${theme} ${name}: sub-tabs outside bar ${hiddenTabs.join(', ')}`);
      await page.screenshot({
        path: `work/ds-${name}-${theme}-${width}.png`,
        fullPage: true,
        animations: 'disabled',
      });
    };
    const go = async (label) => {
      await nav.getByRole('button', { name: label, exact: true }).click();
      await page.waitForTimeout(300);
    };
    await check('today');
    await go('العروض');
    await page.getByRole('region', { name: 'نوع العرض التقديمي' }).waitFor();
    await check('presentations');
    await go('الشاشة');
    await page.getByRole('region', { name: 'التحكم عن بعد بالشاشة' }).waitFor();
    await check('screen');
    await go('التصميم');
    // One Design workspace: the canvas switch replaces the old Design sub-navigation.
    const design = page.getByRole('group', { name: 'لوحة التصميم' });
    await check('design-modes');
    await design.getByRole('button', { name: 'تصميم اليومي' }).click();
    await check('design-template');
    await design.getByRole('button', { name: 'الخلفية والساعة' }).click();
    await check('design-loop');
    const canvas = page.locator('.loop-preview-panel .preview-card');
    const controls = page.locator('.loop-preview-actions');
    assert.equal(await canvas.locator('.loop-move-heading, .loop-preview-actions').count(), 0);
    if (width < 640) {
      const buttons = await controls.getByRole('button').all();
      const [move, reset] = await Promise.all(buttons.map((button) => button.boundingBox()));
      const preview = await canvas.boundingBox();
      assert(preview && move && reset && move.y >= preview.y + preview.height);
      assert(reset.y >= move.y + move.height && move.height >= 44 && reset.height >= 44);
      await buttons[0].click();
      await page.getByRole('slider', { name: 'تكبير مساحة التحريك' }).waitFor();
      await buttons[0].click();
    }
    // Hover on the class-screen section index keeps the theme (style.css had a pale blue hover).
    const sections = page.getByRole('navigation', { name: 'أدوات الخلفية' });
    await sections.getByRole('button').nth(2).hover();
    const hoverBg = await sections
      .getByRole('button')
      .nth(2)
      .evaluate((b) => (getComputedStyle(b).backgroundColor.match(/[\d.]+/g) || []).map(Number));
    const hoverAverage = (hoverBg[0] + hoverBg[1] + hoverBg[2]) / 3;
    if (hoverBg[3] !== 0 && (theme === 'dark' ? hoverAverage > 85 : hoverAverage < 170))
      problems.push(`${width}px ${theme} design-loop: wrong hover on section index`);
    await page.mouse.move(0, 0);
    await go('المزيد');
    await check('more');
    // More is grouped by task; upcoming and history are two sections of one page (no filter).
    for (const [item, name] of [
      ['المواعيد القادمة', 'schedule'],
      ['المساعد الذكي', 'assistant'],
      ['الشاشات وهوية المدرسة', 'settings'],
    ]) {
      await go('المزيد');
      await page.getByRole('button', { name: new RegExp(item) }).click();
      await check(name);
      if (name === 'schedule') {
        await page.getByRole('heading', { name: 'المحتوى القادم' }).waitFor();
        await page.getByRole('heading', { name: 'التحديثات السابقة' }).waitFor();
        await check('history');
      }
    }
    // Assistant is not launched yet: exact coming-soon placeholder and no assistant requests.
    const assistantRequests = [];
    const onRequest = (request) => {
      if (request.url().includes('/local/assistant')) assistantRequests.push(request.url());
    };
    page.on('request', onRequest);
    await go('المزيد');
    await page.getByRole('button', { name: /المساعد الذكي/ }).click();
    const soon = page.locator('section.coming-soon[role=status] h2');
    await soon.waitFor();
    assert.equal(await soon.innerText(), '-COMING SOON !-');
    assert.equal(await page.getByLabel('طلبك للمساعد').count(), 0, 'No assistant composer');
    await check('assistant-coming-soon');
    page.off('request', onRequest);
    if (assistantRequests.length)
      problems.push(
        `${width}px ${theme} assistant requests while coming soon: ${assistantRequests.join(', ')}`,
      );
    await go('اليوم');
    await page.getByRole('button', { name: 'معاينة المحتوى المنشور', exact: true }).click();
    await page.getByRole('dialog', { name: 'معاينة المحتوى المنشور' }).waitFor();
    await page.screenshot({
      path: `work/ds-published-dialog-${theme}-${width}.png`,
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    if (errors.length) problems.push(`${width}px ${theme} page errors: ${errors.join('; ')}`);
    await page.close();
  }
  if (problems.length) console.log(problems.join('\n'));
  if (!reportOnly) assert.deepEqual(problems, [], 'Redesign audit');
  console.log(
    `PASS: redesign audit (${themes.join(', ')}) across all workspaces at ${widths.join(', ')}px.`,
  );
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
