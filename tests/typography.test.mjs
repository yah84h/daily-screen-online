// Regression: site-wide Arabic typography for the web chrome (public, sign-in, admin, news, users).
// The wordmark uses the already-bundled Cairo; no new font assets; TV/on-air stacks untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (p) => readFile(new URL('../' + p, import.meta.url), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = strip(await read('src/web/tokens.css'));
const rule = (css, selector) => {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
  return css.match(new RegExp(esc + '\\s*\\{([^}]*)\\}'))?.[1];
};

test('wordmark face is bundled Cairo with explicit Arabic fallback, never the local face', () => {
  const m = tokens.match(/\.ds-root\s*\{[^}]*--ds-font-brand:\s*([^;]+);/);
  assert.ok(m, '--ds-font-brand defined on .ds-root');
  assert.equal(m[1].trim(), "Cairo, 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif");
});

test('Cairo 800 (Arabic + Latin subsets) is already self-hosted; nothing new is shipped', async () => {
  const fonts = await read('public/fonts.css');
  const cairo800 = [...fonts.matchAll(/@font-face\s*\{[^}]*'Cairo'[^}]*\}/g)]
    .map((m) => m[0])
    .filter((f) => /font-weight:\s*800/.test(f));
  assert.equal(cairo800.length, 2);
  for (const f of cairo800) assert.match(f, /src:\s*url\(\/cairo-[0-9a-f]+\.woff2\)/);
});

test('wordmark: Cairo ExtraBold, untracked, one line, room for harakat', () => {
  const r = rule(tokens, '.ds-root .ds-wordmark');
  assert.ok(r);
  assert.match(r, /font-family:\s*var\(--ds-font-brand\);/);
  assert.match(r, /font-weight:\s*800;/);
  assert.match(r, /letter-spacing:\s*0;/);
  assert.match(r, /white-space:\s*nowrap;/);
  assert.ok(Number(r.match(/line-height:\s*([\d.]+);/)?.[1]) >= 1.7);
});

test('only brand lockups get the decorative accent dot', () => {
  const r = rule(tokens, '.ds-root :is(.pub-brand, .ds-brand) .ds-wordmark::after');
  assert.ok(r);
  assert.match(r, /content:\s*'';/);
  assert.equal((tokens.match(/\.ds-wordmark::after/g) || []).length, 1);
});

test('chrome headings reset negative Latin tracking, but never inside on-air content', () => {
  const m = tokens.match(/\.ds-root\s*:where\(h1,\s*h2,\s*h3,\s*h4\)([^{]*)\{([^}]*)\}/);
  assert.ok(m);
  assert.match(m[1], /:not\(:where\(\.screen,\s*\.screen-rotation\)\s*\*\)/);
  assert.match(m[2], /letter-spacing:\s*normal;/);
});

test('Arabic body leading and multi-line-safe button leading', () => {
  assert.match(rule(tokens, '.ds-root'), /line-height:\s*1\.7;/);
  assert.match(rule(tokens, '.ds-btn'), /font:\s*600 15px\/1\.35 var\(--ds-font\);/);
});

test('chrome heading leading stays Arabic-safe (>= 1.3)', async () => {
  const checks = [
    ['src/web/home.css', '.home-hero h1'],
    ['src/web/home.css', '.home-sec-head h2'],
    ['src/web/home.css', '.home-chapter h3'],
    ['src/web/home.css', '.home-close h2'],
    ['src/web/public.css', '.pub-form h1'],
    ['src/web/control-space.css', '.cs-app .cs-head h1'],
  ];
  for (const [file, sel] of checks) {
    const r = rule(strip(await read(file)), sel);
    assert.ok(r, sel);
    assert.ok(Number(r.match(/line-height:\s*([\d.]+);/)?.[1]) >= 1.3, sel);
  }
  const staff = strip(await read('src/web/staff.css'));
  assert.doesNotMatch(staff, /font:\s*\d+ \d+px\/1 /, 'no line-height:1 controls in staff pages');
});

test('TV output and on-air depictions keep their stacks', async () => {
  const tv = await read('src/web/tv-chrome.css');
  assert.doesNotMatch(tv, /Cairo|font-brand|ds-wordmark/);
  const home = strip(await read('src/web/home.css'));
  for (const sel of ['.home-tv-screen', '.home-mini-preview', '.home-stage-screen']) {
    const r = rule(home, sel);
    assert.match(r, /font-family:\s*'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif;/, sel);
    assert.match(r, /line-height:\s*1\.6;/, sel + ' keeps the pre-pass leading');
  }
  // Rendered school content inside chrome previews restores the pre-pass inherited values.
  const onAir = tokens.match(
    /:where\(\.ds-root\s*:is\(\.screen,\s*\.screen-rotation\)\)\s*\{([^}]*)\}/,
  );
  assert.ok(onAir);
  assert.match(onAir[1], /line-height:\s*1\.6;/);
  assert.match(onAir[1], /font-kerning:\s*auto;/);
});
