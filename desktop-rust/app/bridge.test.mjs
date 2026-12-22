import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('./src/bridge.js', import.meta.url), 'utf8')
  .replace('__SITE__', '"https://ezaati.com"')
  .replace('__VERSION__', '"1.0.0"');
function open(href, answers = {}) {
  const calls = [];
  const events = new EventTarget();
  const window = {
    __TAURI_INTERNALS__: {
      invoke: async (command, args) => (calls.push([command, args]), answers[command]?.(args, events)),
    },
  };
  window.top = window;
  const context = {
    window, location: new URL(href), setTimeout: (fn) => fn(), setInterval() {}, Error, Object, Map, String,
    addEventListener: events.addEventListener.bind(events),
  };
  vm.runInNewContext(source, context);
  return { window, calls };
}
test('only the configured site gets the media bridge, only the built-in page gets settings', () => {
  const site = open('https://ezaati.com/tv');
  assert.ok(site.window.ezaatiDesktop && !site.window.playerSettings);
  assert.equal(site.calls[0][0], 'beat');
  const local = open('https://tauri.localhost/offline.html');
  assert.ok(local.window.playerSettings && !local.window.ezaatiDesktop);
  const other = open('https://example.com/');
  assert.ok(!other.window.ezaatiDesktop && !other.window.playerSettings && !other.calls.length);
});
test('media calls pass progress on and keep the short error code', async () => {
  const { window, calls } = open('https://ezaati.com/tv', {
    prepare_media: ({ id }, events) => {
      events.dispatchEvent(Object.assign(new Event('ezaati-player-progress'), { detail: [id, 5, 10] }));
      return { url: 'saved', size: 10, type: 'video/mp4' };
    },
    clear_media: () => Promise.reject('DOWNLOAD_IN_PROGRESS'),
  });
  const seen = [];
  const saved = await window.ezaatiDesktop.prepareMedia('/a.mp4', { kind: 'video', onProgress: (...p) => seen.push(p) });
  assert.equal(saved.url, 'saved');
  assert.deepEqual(seen, [[5, 10]]);
  await assert.rejects(window.ezaatiDesktop.clearMediaCache(), { code: 'DOWNLOAD_IN_PROGRESS' });
  await window.ezaatiDesktop.forgetMedia('/a.mp4');
  assert.equal(calls.at(-1)[1].explicit, false);
});
