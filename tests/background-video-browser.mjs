import { chromium } from 'playwright';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// A video removed from the screen must stay silent: leaving while play() is still pending used to
// restart the removed element, and the next tap or key press turned its sound on.
const harness = `
import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { MediaVideo } from '/src/components/MediaVideo.tsx';
import { ShowVideo } from '/src/components/ShowPlayer.tsx';
const root = createRoot(document.getElementById('root'));
const views = {
  media: (src) => h(MediaVideo, { key: src, src, sound: true, loop: true, controls: false }),
  show: (src, hold = false) =>
    h(ShowVideo, { key: src, src, hold, command: null, onReport() {}, onFinish() {}, lead: 0 }),
};
window.render = (view, ...args) => flushSync(() => root.render(view ? views[view](...args) : null));
`;
const video = await readFile('tests/fixtures/drive-test.webm');
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'harness',
      resolveId: (id) => (id === '/harness.js' ? id : undefined),
      load: (id) => (id === '/harness.js' ? harness : undefined),
      configureServer(vite) {
        vite.middlewares.use('/player-test', async (_req, res) => {
          res.setHeader('content-type', 'text/html');
          res.end(
            await vite.transformIndexHtml(
              '/player-test',
              '<div id="root"></div><script type="module" src="/harness.js"></script>',
            ),
          );
        });
        // Slow enough that play() is still pending when the screen changes.
        vite.middlewares.use('/slow', (_req, res) => {
          setTimeout(() => {
            res.setHeader('content-type', 'video/webm');
            res.end(video);
          }, 400);
        });
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  const base = 'http://127.0.0.1:' + server.httpServer.address().port;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const results = {};
  for (const policy of ['no-user-gesture-required', 'document-user-activation-required']) {
    browser = await chromium.launch({ executablePath, args: ['--autoplay-policy=' + policy] });
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.players = new Set();
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        this.loop = true; // the fixture is short; a leaked video must still be heard later
        window.players.add(this);
        return play.call(this);
      };
    });
    await page.goto(base + '/player-test');
    await page.waitForFunction(() => window.render);
    const playing = () =>
      page.evaluate(() => {
        const on = [...window.players].filter((el) => !el.paused);
        return {
          hidden: on.filter((el) => !el.isConnected).length,
          audible: on.filter((el) => !el.isConnected && !el.muted).length,
          visible: on.filter((el) => el.isConnected).length,
        };
      });
    for (const view of ['media', 'show']) {
      // Enter and leave three times, as when going forward and back to standby.
      for (let i = 0; i < 3; i++) {
        await page.evaluate(([v, src]) => window.render(v, src), [view, `/slow/${view}${i}`]);
        await page.waitForTimeout(100);
        await page.evaluate(() => window.render(null));
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(700);
      await page.mouse.click(5, 5); // the tap that unlocks sound
      await page.waitForTimeout(200);
      results[policy + ' ' + view] = await playing();
      await page.evaluate(() => window.players.clear());
      // A video that stays on screen must still play normally.
      await page.evaluate((v) => window.render(v, '/slow/stay-' + v), view);
      await page.waitForTimeout(900);
      results[policy + ' ' + view + ' stays'] = await playing();
      await page.evaluate(() => window.render(null));
      await page.evaluate(() => window.players.clear());
    }
    // A curtain that starts while play() is pending holds the video, then lets it play.
    await page.evaluate(() => window.render('show', '/slow/hold'));
    await page.waitForTimeout(100);
    await page.evaluate(() => window.render('show', '/slow/hold', true));
    await page.waitForTimeout(700);
    results[policy + ' held'] = await playing();
    await page.evaluate(() => window.render('show', '/slow/hold', false));
    await page.waitForTimeout(300);
    results[policy + ' resumed'] = await playing();
    await browser.close();
  }
  console.table(results);
  for (const [name, state] of Object.entries(results)) {
    assert.equal(state.hidden, 0, name + ': a removed video is still playing');
    assert.equal(state.visible, / (stays|resumed)$/.test(name) ? 1 : 0, name + ': on-screen video');
  }
  console.log('Removed videos stay stopped; visible videos still play.');
} finally {
  await browser?.close();
  await server.close();
}
