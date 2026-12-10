// Regression: optional, locally installed Thmanyah Sans for the shared web chrome only.
// The font must come exclusively from the visitor's device via CSS local(); the product never
// ships, links or downloads the font. TV output and on-air depictions keep their own stacks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const css = await readFile(new URL('../src/web/tokens.css', import.meta.url), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const body = strip(css);
const FALLBACK = "'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif";
const FAMILY = 'Ezaati Thmanyah Local';
const faces = [...body.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
const thmanyahFaces = faces.filter((f) => f.includes(FAMILY));

test('declares local()-only faces with the verified installed names', () => {
  const expected = {
    400: 'thmanyahsans-Regular',
    500: 'thmanyahsans-Medium',
    700: 'thmanyahsans-Bold',
    900: 'thmanyahsans-Black',
  };
  assert.equal(thmanyahFaces.length, 4);
  for (const [weight, name] of Object.entries(expected)) {
    const face = thmanyahFaces.find((f) => new RegExp(`font-weight:\\s*${weight}\\s*;`).test(f));
    assert.ok(face, 'face for weight ' + weight);
    assert.match(face, new RegExp(`src:\\s*local\\('${name}'\\)\\s*;`));
  }
});

test('never references a font file or URL for this font', () => {
  for (const f of thmanyahFaces) assert.doesNotMatch(f, /url\s*\(|format\s*\(/i);
  assert.doesNotMatch(body, /thmanyah[^;{}]*url\s*\(/i);
});

test('chrome stack puts the local font first and keeps the existing fallback', () => {
  const m = body.match(/\.ds-root\s*\{[^}]*--ds-font:\s*([^;]+);/);
  assert.ok(m);
  assert.equal(m[1].trim(), `'${FAMILY}', ${FALLBACK}`);
});

test('every font-family stack touching the local face ends with a generic family', () => {
  const rules = body.replace(/@font-face\s*\{[^}]*\}/g, '');
  const stacks = [...rules.matchAll(/(?:font-family|--ds-font):\s*([^;]+);/g)].map((m) => m[1]);
  const withLocal = stacks.filter((s) => s.includes(FAMILY));
  assert.ok(withLocal.length >= 2);
  for (const s of withLocal) assert.match(s.trim(), /,\s*sans-serif$/, s);
});

test('chrome h1/h2 prepend only the local face to the baseline Manrope fallback', () => {
  const m = body.match(/\.ds-root\s*:where\(h1,\s*h2\)[^{]*\{([^}]*)\}/);
  assert.ok(m, 'heading rule present');
  assert.match(
    m[0],
    /:not\(:where\(\.screen,\s*\.screen-rotation\)\s*\*\)/,
    'skips on-air content',
  );
  const esc = FALLBACK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(m[1], new RegExp(`font-family:\\s*'${FAMILY}',\\s*Manrope,\\s*${esc}\\s*;`));
});

test('on-air depictions inside the chrome fall back to the original stack', () => {
  const m = body.match(/:where\(\.ds-root\s*:is\(\.screen,\s*\.screen-rotation\)\)\s*\{([^}]*)\}/);
  assert.ok(m, 'zero-specificity on-air reset present');
  const esc = FALLBACK.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  assert.match(m[1], new RegExp(`font-family:\\s*${esc}\\s*;`));
  assert.match(m[1], new RegExp(`--ds-font:\\s*${esc}\\s*;`), 'descendants using var() reset');
});

test('TV chrome does not use the local font', async () => {
  const tv = await readFile(new URL('../src/web/tv-chrome.css', import.meta.url), 'utf8');
  assert.doesNotMatch(tv, /thmanyah/i);
});

test('no Thmanyah font binaries are in the source tree', async () => {
  const hits = [];
  const walk = async (dir) => {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else if (
        /thmanyah/i.test(e.name) ||
        (/\.(woff2?|ttf|otf)$/i.test(e.name) && /thmanyah/i.test(p))
      )
        hits.push(p);
    }
  };
  for (const d of ['src', 'public']) await walk(fileURLToPath(new URL('../' + d, import.meta.url)));
  assert.deepEqual(hits, []);
});
