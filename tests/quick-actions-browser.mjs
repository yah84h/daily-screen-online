// Page help focus styling, phone reading/touch sizing, and Today's quick actions.
// Runs against a disposable copy of dist-local with DAILY_SCREEN_LOCAL_ONLY=1 and disposable
// per-run accounts and screens. No production data, no network beyond 127.0.0.1.
// Usage: npm run build:local && node tests/quick-actions-browser.mjs
import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const folder = await mkdtemp(join(tmpdir(), 'quick-actions-')),
  port = 32000 + Math.floor(Math.random() * 15000),
  base = 'http://127.0.0.1:' + port;
await cp('dist-local', folder, { recursive: true });
await rm(join(folder, 'data'), { recursive: true, force: true });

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
const owner = account('quick.owner', { admin: true, news: true, daily: true });
await mkdir(join(folder, 'data'), { recursive: true });
await writeFile(
  join(folder, 'data', 'staff.json'),
  JSON.stringify({ ownerId: owner.record.id, ownerVersion: 'quick-test', users: [owner.record] }),
  { mode: 0o600 },
);
const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
  env: { ...process.env, PORT: String(port), DAILY_SCREEN_LOCAL_ONLY: '1' },
  stdio: 'ignore',
});
await mkdir('work', { recursive: true });

// The focus ring token (--ds-focus) paints #8db2ff.
const RING = /rgb\(141, 178, 255\)/;
// 1×1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const help = (page) => page.locator('dialog.ds-help');
const quick = (page) => page.getByRole('group', { name: 'إجراءات سريعة' });
const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const style = (locator, prop) =>
  locator.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);

// Fixtures are loopback-only: abort every cross-origin request (e.g. external fonts) so
// navigation never waits on outside network. Every context signs in before navigating.
const isolated = new WeakSet();
async function isolate(context) {
  if (isolated.has(context)) return;
  isolated.add(context);
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === base ? route.fallback() : route.abort(),
  );
}

async function signIn(page, { username, password }) {
  await isolate(page.context());
  await page.goto(base + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('اسم المستخدم', { exact: true }).fill(username);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.waitForURL(base + '/admin');
  await page.locator('.studio-page').waitFor();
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
/** Published posts without the Screen keep-alive bookkeeping. */
async function posts(page) {
  const rows = await query(page, { table: 'posts', action: 'select' });
  for (const post of rows || []) {
    delete post?.content?.mediaPlayback?.revision;
    delete post?.content?.mediaPlayback?.watchUntil;
  }
  return JSON.stringify(rows);
}

/** Open help with a real pointer click and check nothing but controls ever gets the ring. */
async function pointerOpenHasNoRing(page, label) {
  await page.getByRole('button', { name: 'تعرّف على هذه الصفحة', exact: true }).click();
  await help(page).waitFor({ state: 'visible' });
  await page.waitForFunction(() => document.activeElement?.id === 'ds-help-title');
  const dialog = help(page);
  const radius = await style(dialog, 'border-top-left-radius');
  assert.doesNotMatch(await style(dialog, 'box-shadow'), new RegExp(RING), label + ': dialog');
  assert.equal(await style(dialog, 'outline-style'), 'none', label + ': dialog outline');
  const title = dialog.locator('#ds-help-title');
  assert.doesNotMatch(await style(title, 'box-shadow'), new RegExp(RING), label + ': heading');
  assert.equal(await style(title, 'outline-style'), 'none', label + ': heading outline');
  // Click plain text inside the sheet (Safari may then focus the dialog host itself).
  await dialog.locator('.ds-help-intro').click();
  const after = await page.evaluate(() => {
    const el = document.activeElement;
    const visible = document.querySelector(
      'dialog.ds-help :focus-visible, dialog.ds-help:focus-visible',
    );
    return {
      tag: el?.tagName,
      visibleTag: visible?.tagName ?? null,
      shadow: el ? getComputedStyle(el).boxShadow : '',
      outline: el ? getComputedStyle(el).outlineStyle : '',
    };
  });
  if (after.visibleTag)
    assert.match(after.visibleTag, /^(BUTTON|INPUT|SELECT|TEXTAREA|A|SUMMARY|DIALOG|H2)$/);
  if (after.tag === 'DIALOG' || after.tag === 'H2') {
    assert.doesNotMatch(after.shadow, new RegExp(RING), label + ': focused ' + after.tag);
    assert.equal(after.outline, 'none', label + ': focused ' + after.tag + ' outline');
  }
  assert.doesNotMatch(await style(dialog, 'box-shadow'), new RegExp(RING), label + ': after click');
  assert.equal(await style(dialog, 'border-top-left-radius'), radius, label + ': shape kept');
  return radius;
}

let browser;
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch();

  // ---------- Desktop Chromium: pointer open has no ring; keyboard focus still visible ----------
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, owner.login);
    const radius = await pointerOpenHasNoRing(page, 'chromium');

    // Force Safari's state (dialog host and heading matching :focus-visible) through DevTools.
    const cdp = await context.newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    for (const selector of ['dialog.ds-help', '#ds-help-title']) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
      await cdp.send('CSS.forcePseudoState', {
        nodeId,
        forcedPseudoClasses: ['focus', 'focus-visible'],
      });
      const target = page.locator(selector);
      assert.doesNotMatch(
        await style(target, 'box-shadow'),
        new RegExp(RING),
        'forced ' + selector,
      );
      assert.equal(await style(target, 'outline-style'), 'none', 'forced outline ' + selector);
      await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
    }
    assert.equal(await style(help(page), 'border-top-left-radius'), radius, 'Forced: shape kept');
    // Desktop stays a tidy centred panel.
    const box = await help(page).boundingBox();
    assert(box.width <= 641 && Math.abs(box.x + box.width / 2 - 640) < 2, 'Centred panel');

    // Keyboard: Tab reaches a control and that control shows the ring.
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      inside: !!document.activeElement?.closest('dialog.ds-help'),
      visible: document.activeElement?.matches(':focus-visible'),
      shadow: getComputedStyle(document.activeElement).boxShadow,
    }));
    assert.equal(focused.tag, 'BUTTON');
    assert(focused.inside && focused.visible, 'Keyboard focus is visible inside the dialog');
    assert.match(focused.shadow, new RegExp(RING), 'Keyboard focus ring on the control');
    // Focus stays trapped: the page behind never receives focus.
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const escaped = await page.evaluate(() => {
        const el = document.activeElement;
        return !!el && el !== document.body && !el.closest('dialog.ds-help');
      });
      assert(!escaped, 'Focus never leaves the modal');
    }
    // Escape closes and focus returns to the trigger, with a ring because it came by keyboard.
    await page.keyboard.press('Escape');
    await help(page).waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.classList.contains('ds-help-trigger'));
    // Keyboard opening: the heading takes focus without a ring; the trigger keeps its ring.
    // Pressed straight after an Escape close (regression: a late close event emptied it).
    await page.keyboard.press('Enter');
    await help(page).waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.activeElement?.id === 'ds-help-title');
    assert.doesNotMatch(await style(help(page).locator('#ds-help-title'), 'box-shadow'), /141/);
    await page.keyboard.press('Escape');
    await help(page).waitFor({ state: 'hidden' });
    assert.match(
      await page.locator('.ds-help-trigger').evaluate((el) => getComputedStyle(el).boxShadow),
      new RegExp(RING),
      'Trigger shows the ring after keyboard use',
    );
    // Programmatically focused page heading (tabindex=-1) has no ring either.
    await page.locator('[data-tour="nav-presentations"]').click();
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1');
    assert.doesNotMatch(await style(page.locator('.ds-page-heading h1'), 'box-shadow'), /141/);
    assert.deepEqual(errors, []);
    await context.close();
  }

  // ---------- WebKit (Safari engine), when installed ----------
  // Default: in-process setContent CSS regression using the exact source tokens.css and
  // page-help.css (no HTTP navigation; Playwright WebKit HTTP navigation hangs on some Macs).
  // EZAATI_FULL_WEBKIT=1 additionally runs the full signed-in app flow over HTTP.
  {
    let safari;
    try {
      safari = await webkit.launch();
    } catch (error) {
      console.log('SKIP webkit:', error.message.split('\n')[0]);
    }
    if (safari) {
      const css = (
        await Promise.all(
          ['src/web/tokens.css', 'src/web/page-help.css'].map((f) => readFile(f, 'utf8')),
        )
      ).join('\n');
      // Same rules with :focus/:focus-visible also matching data attributes, so Safari's
      // "dialog host / heading matches :focus-visible" state can be injected deterministically.
      const injectable = css
        .replace(/:focus-visible/g, ':is(:focus-visible, [data-fv])')
        .replace(/:focus(?![-\w])/g, ':is(:focus, [data-f])');
      for (const viewport of [
        { width: 1280, height: 900 },
        { width: 390, height: 780 },
      ]) {
        const label = 'webkit setContent ' + viewport.width;
        const context = await safari.newContext({
          viewport,
          ...(viewport.width < 600 ? { isMobile: true, hasTouch: true } : {}),
        });
        await context.route('**/*', (route) => route.abort());
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.setContent(
          `<!doctype html><html lang="ar" dir="rtl"><head><style>${injectable}</style></head>
          <body><div class="ds-root">
            <button type="button" class="ds-help-trigger">تعرّف على هذه الصفحة</button>
            <dialog class="ds-help" dir="rtl" aria-labelledby="ds-help-title">
              <div class="ds-help-body">
                <header class="ds-help-head"><div>
                  <p class="ds-help-eyebrow">تعرّف على هذه الصفحة</p>
                  <h2 id="ds-help-title" tabindex="-1">عنوان</h2>
                </div><button type="button" class="ds-help-close" aria-label="إغلاق">×</button></header>
                <p class="ds-help-intro">نص تعريفي</p>
              </div>
            </dialog>
          </div></body></html>`,
          { waitUntil: 'domcontentloaded' },
        );
        const dialog = help(page),
          title = page.locator('#ds-help-title');
        // Native showModal() opened by a real pointer click, then focus the heading as the app does.
        await page.evaluate(() => {
          const t = document.querySelector('.ds-help-trigger');
          t.addEventListener('click', () => {
            document.querySelector('dialog.ds-help').showModal();
            document.getElementById('ds-help-title').focus();
          });
        });
        await page.locator('.ds-help-trigger').click();
        await dialog.waitFor({ state: 'visible' });
        assert.equal(await dialog.evaluate((d) => d.open && d.matches(':modal')), true, label);
        const radius = await style(dialog, 'border-top-left-radius');
        const noShell = async (what) => {
          for (const [name, loc] of [
            ['dialog', dialog],
            ['heading', title],
          ]) {
            assert.doesNotMatch(await style(loc, 'box-shadow'), RING, `${label} ${what}: ${name}`);
            assert.equal(
              await style(loc, 'outline-style'),
              'none',
              `${label} ${what}: ${name} outline`,
            );
          }
          assert.equal(
            await style(dialog, 'border-top-left-radius'),
            radius,
            `${label}: shape kept`,
          );
        };
        await noShell('pointer open');
        await dialog.locator('.ds-help-intro').click();
        await noShell('text click');
        // Inject Safari's state: host and heading both matching :focus and :focus-visible.
        for (const sel of ['dialog.ds-help', '#ds-help-title'])
          await page.locator(sel).evaluate((el) => {
            el.setAttribute('data-f', '');
            el.setAttribute('data-fv', '');
          });
        await noShell('injected focus-visible');
        for (const sel of ['dialog.ds-help', '#ds-help-title'])
          await page.locator(sel).evaluate((el) => {
            el.removeAttribute('data-f');
            el.removeAttribute('data-fv');
          });
        // Close button ring, CSS only. Real Tab navigation is NOT asserted here: WebKit's
        // native Tab skips buttons by default on macOS (Safari "Press Tab to highlight each
        // item" is off), so it is environment-dependent. The full Chromium flow above
        // asserts actual keyboard Tab reaches/rings a dialog button. Here we focus the
        // button programmatically, then inject the keyboard state ([data-fv]) to check
        // that page-help.css paints the ring on it.
        const close = page.locator('.ds-help-close');
        await close.focus();
        assert.equal(
          await page.evaluate(() => document.activeElement?.className),
          'ds-help-close',
          label + ': close button focused programmatically',
        );
        await close.evaluate((el) => el.setAttribute('data-fv', ''));
        assert.match(await style(close, 'box-shadow'), RING, label + ': injected keyboard ring');
        assert.deepEqual(errors, []);
        await context.close();
        console.log(`ok ${label} (in-process CSS regression, not full app)`);
      }
    }
    if (safari && process.env.EZAATI_FULL_WEBKIT !== '1')
      console.log('SKIP full webkit app flow (set EZAATI_FULL_WEBKIT=1 to run over HTTP)');
    if (safari && process.env.EZAATI_FULL_WEBKIT === '1') {
      console.log('webkit: running full app flow over HTTP (EZAATI_FULL_WEBKIT=1)');
      for (const viewport of [
        { width: 1280, height: 900 },
        { width: 390, height: 780 },
      ]) {
        const context = await safari.newContext({
          viewport,
          ...(viewport.width < 600 ? { isMobile: true, hasTouch: true } : {}),
        });
        const page = await context.newPage();
        await signIn(page, owner.login);
        await pointerOpenHasNoRing(page, 'webkit ' + viewport.width);
        await page.screenshot({ path: `work/help-webkit-${viewport.width}.png` });
        await context.close();
      }
      console.log('ok webkit full app flow');
    }
    await safari?.close();
  }

  // ---------- Phones: readable help and practice, 44px controls, nothing clipped ----------
  for (const width of [360, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    await signIn(page, owner.login);
    await page.getByRole('button', { name: 'تعرّف على هذه الصفحة', exact: true }).tap();
    await help(page).waitFor({ state: 'visible' });
    assert.doesNotMatch(await style(help(page), 'box-shadow'), new RegExp(RING), 'Tap: no ring');
    assert.equal(
      await style(help(page), '-webkit-tap-highlight-color'),
      'rgba(0, 0, 0, 0)',
      'No system tap halo over the sheet',
    );
    const topics = await help(page).locator('.ds-help-topics li button').allInnerTexts();
    for (const topic of topics) {
      await help(page).locator('.ds-help-topics li button', { hasText: topic }).tap();
      await page.waitForTimeout(250);
      await help(page).locator('.ds-practice, .ds-help-intro').first().waitFor();
      const report = await help(page).evaluate((dialog) => {
        const visible = (el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
        };
        const small = [];
        const controls = dialog.querySelectorAll(
          'button, .button, select, textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"], [hidden]), label:has(> input:is([type="checkbox"], [type="radio"]))',
        );
        for (const el of controls) {
          if (!visible(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.height < 43.5 || r.width < 43.5)
            small.push(
              `${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 20)}" ${Math.round(r.width)}×${Math.round(r.height)}`,
            );
        }
        const text = [];
        for (const el of dialog.querySelectorAll(
          '.ds-help-intro, .ds-help-steps li, .ds-practice-note, .ds-practice-feedback, .ds-practice-notes, .ds-practice-fields label',
        )) {
          if (!visible(el)) continue;
          const s = getComputedStyle(el);
          const size = parseFloat(s.fontSize),
            line = parseFloat(s.lineHeight) / size;
          if (size < 14 || line < 1.6)
            text.push(`${el.className || el.tagName} ${size}px × ${line.toFixed(2)}`);
        }
        const h2 = getComputedStyle(dialog.querySelector('#ds-help-title'));
        const clipped = [...dialog.querySelectorAll('*')].filter((el) => {
          if (
            !visible(el) ||
            el.closest(
              '.ds-practice-stage, .ds-practice-mini-screen, .ds-practice-design-screen, .ds-practice-tv',
            )
          )
            return false;
          const r = el.getBoundingClientRect();
          return r.left < -1 || r.right > innerWidth + 1;
        });
        return {
          small,
          text,
          h2: [parseFloat(h2.fontSize), parseFloat(h2.lineHeight) / parseFloat(h2.fontSize)],
          overflowX: dialog.scrollWidth - dialog.clientWidth,
          clipped: clipped.map((el) => el.tagName + '.' + el.className).slice(0, 5),
          right: dialog.getBoundingClientRect().right,
        };
      });
      const where = `${width}px «${topic}»`;
      assert.deepEqual(report.small, [], where + ': touch targets ≥ 44px');
      assert.deepEqual(report.text, [], where + ': readable Arabic body text');
      assert(report.h2[0] >= 19 && report.h2[1] >= 1.5, where + ': heading ' + report.h2);
      assert(report.overflowX <= 1, where + ': no horizontal scroll in the sheet');
      assert.deepEqual(report.clipped, [], where + ': nothing clipped at the sides');
      assert(report.right <= width + 1, where + ': sheet within the viewport');
      assert(await noOverflow(page), where + ': page has no horizontal scroll');
    }
    await page.screenshot({ path: `work/help-mobile-${width}.png` });
    await page.keyboard.press('Escape');
    await help(page).waitFor({ state: 'hidden' });
    await context.close();
  }

  // ---------- Today quick actions: route to the real editor, selector and photo picker ----------
  for (const width of [360, 390, 1280]) {
    const mobile = width < 600;
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 780 : 900 },
      ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, owner.login);
    const screens = await query(page, { table: 'screens', action: 'select' });
    if (screens.length === 1) {
      // One screen: nothing to switch to, so no switch action.
      assert.deepEqual(await quick(page).getByRole('button').allInnerTexts(), [
        'تعديل سريع',
        'إضافة صورة',
      ]);
      // Disposable second screen in presentation mode (photo does not apply there).
      await query(page, {
        table: 'screens',
        action: 'insert',
        values: {
          name: 'شاشة اختبار العروض',
          template: { ...screens[0].template, displayMode: 'presentation' },
        },
      });
      await page.reload();
      await page.locator('.studio-page').waitFor();
    }
    const select = page.getByRole('combobox', { name: 'الشاشة المحددة' });
    const first = (await query(page, { table: 'screens', action: 'select' })).find(
      (s) => s.name !== 'شاشة اختبار العروض',
    );
    if ((await select.inputValue()) !== first.id) {
      await select.selectOption(first.id);
      await page.locator('#daily-title').waitFor();
    }
    const buttons = quick(page).getByRole('button');
    assert.deepEqual(await buttons.allInnerTexts(), ['تعديل سريع', 'تبديل الشاشة', 'إضافة صورة']);
    for (const box of await buttons.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().toJSON()),
    ))
      assert(
        box.height >= 44 && box.width >= 44 && box.left >= 0 && box.right <= width,
        `${width}px: quick action fits and is ≥ 44px`,
      );
    assert(await noOverflow(page), width + 'px: no horizontal scroll');
    // The old shortcut list is still there, still collapsed, without a duplicate «write» entry.
    assert.equal(await page.locator('details.ds-quick').evaluate((d) => d.open), false);
    await page.screenshot({ path: `work/quick-actions-${width}.png` });

    const published = await posts(page);
    const press = (name) =>
      mobile
        ? quick(page).getByRole('button', { name }).tap()
        : quick(page).getByRole('button', { name }).click();

    // Quick edit focuses the existing first draft field.
    await press('تعديل سريع');
    await page.waitForFunction(() => document.activeElement?.id === 'daily-title');
    await page.keyboard.type(' سريع');
    await page.locator('.studio-draft-tag.changed').waitFor();

    // Quick add photo opens the existing picker and fills the draft; nothing is published.
    const inputs = await page.locator('input[type="file"]').count();
    const chooser = page.waitForEvent('filechooser');
    await press('إضافة صورة');
    await (await chooser).setFiles({ name: 'quick.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('status').filter({ hasText: 'الصورة جاهزة' }).waitFor();
    await page.locator('.studio-selected-media').waitFor();
    assert.equal(await page.locator('input[type="file"]').count(), inputs, 'No new upload input');
    assert.equal(await posts(page), published, 'Quick actions never publish');

    // Quick switch focuses and highlights the real selector; unsaved edits are still guarded.
    await press('تبديل الشاشة');
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('aria-label') === 'الشاشة المحددة',
    );
    assert.equal(
      await page.locator('.ds-screen-picker').getAttribute('data-attention'),
      '',
      'Selector is highlighted',
    );
    await page.keyboard.press('Escape'); // close a native picker if one opened
    const other = (await query(page, { table: 'screens', action: 'select' })).find(
      (s) => s.id !== first.id,
    );
    let asked = '';
    page.once('dialog', (d) => ((asked = d.message()), d.dismiss()));
    await select.selectOption(other.id);
    await page.waitForTimeout(300);
    assert.match(asked, /تعديلات غير محفوظة/, 'Switching with a draft asks first');
    assert.equal(await page.locator('#daily-title').count(), 1, 'Dismissed: same screen');
    page.once('dialog', (d) => d.accept());
    await select.selectOption(other.id);
    await page.locator('.ds-redirect-card').waitFor();
    // Presentation screen: no photo action; quick edit leads to the presentations step.
    assert.deepEqual(await quick(page).getByRole('button').allInnerTexts(), [
      'تعديل سريع',
      'تبديل الشاشة',
    ]);
    await press('تعديل سريع');
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'فتح العروض');
    assert.equal(await posts(page), published, 'Still nothing published');

    // Keyboard users see the ring on quick actions.
    if (!mobile) {
      await quick(page).getByRole('button', { name: 'تبديل الشاشة' }).focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      assert.match(
        await quick(page)
          .getByRole('button', { name: 'تبديل الشاشة' })
          .evaluate((el) => getComputedStyle(el).boxShadow),
        new RegExp(RING),
      );
    }
    // Leave the first screen selected for the next viewport.
    await select.selectOption(first.id);
    await page.locator('#daily-title').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
  }
  console.log('quick-actions-browser: ok');
} finally {
  await browser?.close();
  server.kill();
  await rm(folder, { recursive: true, force: true });
}
