// Notices a frozen screen. The page reports in every few seconds; when that stops, reload it.
const SILENCE_MS = 60_000;
const TICK_MS = 5000;

function createWatchdog({ onSilent, now = Date.now }) {
  let last = 0; // 0 = not watching (waiting page or settings)
  let silences = 0; // in a row, without a sign of life in between
  let ticked = now();
  return {
    /** The TV page is being opened; it has to report in within the limit. */
    expect() {
      last = now();
    },
    beat() {
      if (!last) return;
      last = now();
      silences = 0;
    },
    pause() {
      last = 0;
      silences = 0;
    },
    tick() {
      const time = now();
      // The computer slept: give the page a fresh start instead of blaming it.
      if (last && Math.abs(time - ticked) > TICK_MS * 4) last = time;
      ticked = time;
      if (!last || time - last <= SILENCE_MS) return;
      last = time;
      onSilent(++silences);
    },
  };
}
module.exports = { createWatchdog, SILENCE_MS, TICK_MS };
