const test = require('node:test');
const assert = require('node:assert/strict');
const { createWatchdog, TICK_MS } = require('../watchdog.cjs');
function setup() {
  let time = 1_000_000;
  let silent = 0;
  const dog = createWatchdog({ onSilent: (times) => (silent = times), now: () => time });
  const run = (seconds, beating) => {
    for (let t = 0; t < seconds * 1000; t += TICK_MS) {
      time += TICK_MS;
      if (beating) dog.beat();
      dog.tick();
    }
    return silent;
  };
  return { dog, run, sleep: (ms) => (time += ms) };
}
test('a healthy page is left alone and a frozen one is reported, again if it stays frozen', () => {
  const { dog, run } = setup();
  dog.expect();
  assert.equal(run(3600, true), 0);
  assert.equal(run(60, false), 0);
  assert.equal(run(5, false), 1);
  dog.expect(); // reopening the page is not yet a sign of life
  assert.equal(run(65, false), 2);
  run(10, true);
  assert.equal(run(65, false), 1);
});
test('settings, the waiting page and computer sleep are not freezes', () => {
  const { dog, run, sleep } = setup();
  dog.expect();
  dog.pause();
  dog.beat(); // a late report from the page that was just left
  assert.equal(run(600, false), 0);
  dog.expect();
  sleep(8 * 3600_000);
  assert.equal(run(30, false), 0);
});
