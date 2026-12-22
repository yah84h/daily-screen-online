// Starts a built player against a small test site: node smoke.mjs <player data folder> <player> [args]
// The page must see the bridge, save a video to disk, play it from there and seek in it.
// Then it freezes on purpose, and the player has to notice and open it again by itself.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [folder, command, ...args] = process.argv.slice(2);
const video = readFileSync(new URL('../../tests/fixtures/drive-test.webm', import.meta.url));
let downloads = 0;
let finish;
const result = new Promise((resolve) => (finish = resolve));
let visits = 0;
let reopened;
const recovery = new Promise((resolve) => (reopened = resolve));
const page = () => `<!doctype html><title>smoke</title><video muted></video><script type="module">
const wait = (target, name) => new Promise((ok, no) => {
  target.addEventListener(name, ok, { once: true });
  target.addEventListener('error', () => no(Error(name + ' failed: ' + target.error?.message)), { once: true });
  setTimeout(() => no(Error(name + ' timed out')), 15000);
});
let result = 'ok';
try {
  if (!window.ezaatiDesktop) throw Error('the player bridge is missing');
  let progress = 0;
  const saved = await ezaatiDesktop.prepareMedia('/sample.webm', { kind: 'video', onProgress: () => progress++ });
  if (saved.size !== ${video.length}) throw Error('wrong size ' + saved.size);
  await ezaatiDesktop.prepareMedia('/sample.webm', { kind: 'video' });
  const v = document.querySelector('video');
  v.src = saved.url;
  await wait(v, 'loadeddata');
  await v.play();
  const seeked = wait(v, 'seeked');
  v.currentTime = 0.1;
  await seeked;
  if (!progress) throw Error('no download progress');
  let refused = false;
  await ezaatiDesktop.prepareMedia('/missing').catch(() => (refused = true));
  if (!refused) throw Error('a missing file was accepted');
} catch (error) { result = String(error); }
await fetch('/result', { method: 'POST', body: result });
if (${visits} === 1 && result === 'ok') for (;;);
</script>`;
const server = createServer((req, res) => {
  if (req.url === '/tv') {
    if (++visits > 1) reopened('ok');
    return res.setHeader('content-type', 'text/html').end(page());
  }
  if (req.url === '/sample.webm') {
    downloads++;
    return res.setHeader('content-type', 'video/webm').end(video);
  }
  if (req.url === '/result') {
    let body = '';
    req.on('data', (chunk) => (body += chunk)).on('end', () => (res.end(), finish(body)));
    return;
  }
  res.writeHead(404).end();
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/tv`;
mkdirSync(folder, { recursive: true });
const config = join(folder, 'config.json');
if (existsSync(config) && !process.env.CI) throw Error('Refusing to replace ' + config);
writeFileSync(config, JSON.stringify({ url, kiosk: false }));
const player = spawn(command, args.map((a) => a.replace('{url}', url)), { stdio: 'inherit' });
player.on('error', (error) => finish(String(error)));
player.on('exit', (code) => {
  finish('the player closed by itself: ' + code);
  reopened('the player closed instead of reloading: ' + code);
});
const timer = setTimeout(() => finish('no answer from the player within 90 seconds'), 90000);
let outcome = await result;
clearTimeout(timer);
if (outcome === 'ok' && downloads !== 1) outcome = `downloaded ${downloads} times instead of once`;
if (outcome === 'ok') {
  const limit = setTimeout(() => reopened('the frozen page was not reopened within 150 seconds'), 150000);
  outcome = await recovery;
  clearTimeout(limit);
}
const log = join(folder, 'player.log');
console.log('Result:', outcome, existsSync(log) ? '\n' + readFileSync(log, 'utf8') : '');
player.kill();
process.exit(outcome === 'ok' ? 0 : 1);
