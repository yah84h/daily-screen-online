import { chromium } from 'playwright';
import { createServer } from 'vite';
import { readFile } from 'node:fs/promises';
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import assert from 'node:assert/strict';
import { guideSeen } from './guide-seen.mjs';
const vite = await createServer({ server: { host: '127.0.0.1', port: 0 } });
await vite.listen();
const port = vite.httpServer.address().port,
  base = 'http://127.0.0.1:' + port;
let browser;
try {
  const source = unzipSync(new Uint8Array(await readFile('tests/fixtures/presentation-test.pptx')));
  source['[Content_Types].xml'] = strToU8(
    strFromU8(source['[Content_Types].xml']).replace(
      '</Types>',
      '<Default Extension="png" ContentType="image/png"/></Types>',
    ),
  );
  source['ppt/media/image1.png'] = new Uint8Array(await readFile('public/branding/qudrat-pro.png'));
  source['ppt/slides/_rels/slide1.xml.rels'] = strToU8(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rImage" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>',
  );
  source['ppt/slides/slide1.xml'] = strToU8(
    strFromU8(source['ppt/slides/slide1.xml']).replace(
      '</p:spTree>',
      '<p:pic><p:nvPicPr><p:cNvPr id="3" name="Logo"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rImage"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="914400" y="100000"/><a:ext cx="1500000" cy="1500000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree>',
    ),
  );
  const bytes = Array.from(zipSync(source)),
    uploaded = new Map(),
    errors = [];
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await guideSeen(page.context());
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.pathname === '/__cloud-test')
      return route.fulfill({
        contentType: 'text/html',
        body: '<link rel="stylesheet" href="/fonts.css"><script type="module">import {uploadBrowserPresentation} from "/src/lib/browserPresentation.ts";window.renderDeck=uploadBrowserPresentation;</script>',
      });
    if (url.pathname.includes('/storage/v1/object/')) {
      const prefix = url.pathname.includes('/public/media/')
          ? '/storage/v1/object/public/media/'
          : '/storage/v1/object/media/',
        path = decodeURIComponent(url.pathname.split(prefix)[1] || '');
      if (request.method() === 'POST') {
        let data = request.postDataBuffer();
        if (request.headers()['content-type']?.includes('multipart/form-data')) {
          const form = await new Request(request.url(), {
            method: 'POST',
            headers: { 'Content-Type': request.headers()['content-type'] },
            body: data,
          }).formData();
          const file = Array.from(form.values()).find((value) => typeof value !== 'string');
          data = Buffer.from(await file.arrayBuffer());
        }
        uploaded.set(path, data);
        return route.fulfill({ json: { Key: 'media/' + path, Id: 'test-upload' } });
      }
      if (request.method() === 'GET' && uploaded.has(path))
        return route.fulfill({ body: uploaded.get(path), contentType: 'image/jpeg' });
      return route.fulfill({ status: 404, json: { error: 'not found' } });
    }
    if (url.origin === base) return route.continue();
    return route.abort();
  });
  await page.goto(base + '/__cloud-test');
  await page.waitForFunction(() => typeof window.renderDeck === 'function');
  const deck = await page.evaluate(async (bytes) => {
    window.preparation = [];
    return window.renderDeck(
      new File([new Uint8Array(bytes)], 'browser-deck.pptx'),
      (percent, stage) => window.preparation.push({ percent, stage }),
    );
  }, bytes);
  assert.equal(deck.slides.length, 3);
  assert.equal(uploaded.size, 3);
  for (const data of uploaded.values()) {
    assert.equal(data[0], 255);
    assert.equal(data[1], 216);
  }
  await page.evaluate((deck) => {
    document.body.innerHTML = '';
    for (const url of deck.slides) {
      const img = new Image();
      img.src = url;
      img.style.width = '700px';
      document.body.append(img);
    }
  }, deck);
  await page.waitForFunction(
    () =>
      Array.from(document.images).length === 3 &&
      Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0),
  );
  await page.screenshot({ path: 'work/cloud-powerpoint-preview.png', fullPage: true });
  assert.equal(await page.evaluate(() => window.preparation.at(-1).percent), 100);
  assert.deepEqual(errors, []);
  const external = {
    ...source,
    'ppt/slides/_rels/slide1.xml.rels': strToU8(
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="x" Type="image" TargetMode="External" Target="http://127.0.0.1/private"/></Relationships>',
    ),
  };
  const result = await page.evaluate(
    async (bytes) => {
      try {
        await window.renderDeck(new File([new Uint8Array(bytes)], 'unsafe.pptx'), () => {});
        return 'unexpected';
      } catch (e) {
        return e.message;
      }
    },
    Array.from(zipSync(external)),
  );
  assert(result.includes('الوسائط الخارجية'));
  assert.equal(uploaded.size, 3);
  console.log(
    'PASS serverless browser PPTX: embedded image, 3 JPEG uploads, loadable published images, progress, and external-resource rejection; no Office/local conversion endpoint used.',
  );
} finally {
  await browser?.close();
  await vite.close();
}
