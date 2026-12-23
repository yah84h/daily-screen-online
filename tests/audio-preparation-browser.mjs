import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtemp, cp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
const fixture = await readFile('tests/fixtures/direct-link.mp3');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
// The TV recovers by itself: the network is not ready at boot, then a damaged copy was saved.
async function recovers() {
  const url = 'https://audio.example/recover.mp3';
  const { base, stop } = await startServer({ url, name: 'Recovering audio' });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    let requests = 0;
    await context.route('https://audio.example/**', (route) => {
      requests++;
      if (requests === 1) return route.abort();
      return route.fulfill({
        contentType: 'audio/mpeg',
        headers: { 'access-control-allow-origin': '*' },
        body: requests === 2 ? Buffer.alloc(fixture.length, 7) : fixture,
      });
    });
    const page = await context.newPage();
    await page.goto(base + '/display');
    await page.waitForFunction(
      () => document.querySelector('audio[data-background-audio]')?.currentTime > 0,
      undefined,
      { timeout: 30000 },
    );
    assert.equal(requests, 3, 'Offline, damaged, then a good copy');
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector('audio[data-background-audio]')?.currentTime > 0,
    );
    assert.equal(requests, 3, 'The good copy replaced the damaged one');
    console.log('PASS recovery: retries offline downloads and replaces a damaged saved sound.');
  } finally {
    await context.close();
    await stop();
  }
}
// The TV app (Windows/Debian) keeps the sound on its disk and returns only an address and a size.
async function playsInTheTvApp() {
  const { base, stop } = await startServer({ url: 'https://audio.example/app.mp3', name: 'App' });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    let direct = 0;
    await context.route('https://audio.example/**', (route) => {
      direct++;
      return route.abort();
    });
    await context.addInitScript((sound) => {
      const bytes = Uint8Array.from(atob(sound), (c) => c.charCodeAt(0));
      window.ezaatiDesktop = {
        version: 'test',
        prepareMedia: async () => ({
          url: URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })),
          size: bytes.length,
          type: 'audio/mpeg',
        }),
        forgetMedia: async () => {},
      };
    }, fixture.toString('base64'));
    const page = await context.newPage();
    await page.goto(base + '/display');
    await page.waitForFunction(
      () => document.querySelector('audio[data-background-audio]')?.currentTime > 0,
      undefined,
      { timeout: 10000 },
    );
    assert.equal(direct, 0, 'Played from the TV app, not downloaded again');
    console.log('PASS TV app: plays the sound saved on its disk.');
  } finally {
    await context.close();
    await stop();
  }
}
// A file that can never play must not be downloaded over and over.
async function givesUp() {
  const { base, stop } = await startServer({ url: 'https://audio.example/bad.mp3', name: 'Bad' });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    let requests = 0;
    await context.route('https://audio.example/**', (route) => {
      requests++;
      return route.fulfill({
        contentType: 'audio/mpeg',
        headers: { 'access-control-allow-origin': '*' },
        body: Buffer.alloc(4096, 7),
      });
    });
    const page = await context.newPage();
    await page.clock.install();
    await page.goto(base + '/display');
    for (let i = 0; i < 40; i++) {
      await page.clock.runFor(10_000);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert(requests > 1 && requests <= 4, 'Bounded downloads, got ' + requests);
    console.log('PASS unplayable file: downloads stop after ' + requests + ' tries.');
  } finally {
    await context.close();
    await stop();
  }
}
async function startServer(backgroundAudio) {
  const folder = await mkdtemp(join(tmpdir(), 'audio-preparation-')),
    port = 34000 + Math.floor(Math.random() * 15000),
    base = 'http://127.0.0.1:' + port;
  await cp('dist-local', folder, { recursive: true });
  await rm(join(folder, 'data'), { recursive: true, force: true });
  const seed = JSON.parse(await readFile(join(folder, 'seed.json'), 'utf8'));
  seed.screens[0].template = {
    ...seed.screens[0].template,
    displayMode: 'daily',
    rotation: { enabled: false },
  };
  seed.posts[0].publish_at = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' });
  seed.posts[0].content.backgroundAudio = backgroundAudio;
  await writeFile(join(folder, 'seed.json'), JSON.stringify(seed));
  const server = spawn(process.execPath, [join(folder, 'server.mjs'), '--localhost'], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + '/local/status')).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  return {
    base,
    stop: async () => {
      server.kill();
      await rm(folder, { recursive: true, force: true });
    },
  };
}
try {
  await Promise.all([recovers(), givesUp(), playsInTheTvApp()]);
  for (const drive of [false, true]) {
    const { base, stop } = await startServer({
      url: drive
        ? 'https://drive.google.com/file/d/audio_test_123456789/view'
        : 'https://audio.example/test.mp3',
      name: 'Test audio',
    });
    const context = await browser.newContext({ serviceWorkers: 'block' });
    try {
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      let started;
      const requestStarted = new Promise((resolve) => {
        started = resolve;
      });
      let requests = 0;
      await context.route(
        drive ? '**/api/drive-video?*' : 'https://audio.example/**',
        async (route) => {
          requests++;
          started();
          await gate;
          // Force several bounded responses to prove the whole Drive file is assembled.
          const offset = drive
              ? Number(/bytes=(\d+)/.exec(route.request().headers().range || '')?.[1] || 0)
              : 0,
            end = drive ? Math.min(offset + 399, fixture.length - 1) : fixture.length - 1;
          await route.fulfill({
            status: drive ? 206 : 200,
            contentType: 'audio/mpeg',
            headers: drive ? { 'Content-Range': `bytes ${offset}-${end}/${fixture.length}` } : {},
            body: fixture.subarray(offset, end + 1),
          });
        },
      );
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(base + '/display');
      await requestStarted;
      const audio = page.locator('audio[data-background-audio]');
      await audio.waitFor({ state: 'attached' });
      assert.equal(
        await audio.getAttribute('src'),
        null,
        'No playable source until the complete download finishes',
      );
      assert(await audio.evaluate((el) => el.paused));
      release();
      await page.waitForFunction(() =>
        document
          .querySelector('audio[data-background-audio]')
          ?.getAttribute('src')
          ?.startsWith('blob:'),
      );
      await audio.evaluate((el) => el.play());
      await page.waitForFunction(
        () => document.querySelector('audio[data-background-audio]')?.currentTime > 0,
      );
      assert(await audio.evaluate((el) => el.loop));
      assert.equal(drive ? requests > 1 : requests === 1, true);
      const preparedRequests = requests;
      await page.waitForTimeout(2400);
      assert.equal(requests, preparedRequests, 'Loop playback reuses downloaded bytes');
      assert.deepEqual(errors, []);
      console.log(
        'PASS ' +
          (drive ? 'chunked Drive' : 'direct MP3') +
          ': waits for full download, plays a Blob URL, and loops without refetching.',
      );
    } finally {
      await context.close();
      await stop();
    }
  }
} finally {
  await browser.close();
}
