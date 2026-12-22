// Runs before every page in the player window. main.rs fills in the site and version.
(() => {
  if (window.top !== window) return;
  const site = location.origin === __SITE__;
  const local = location.hostname === 'tauri.localhost' || location.protocol === 'tauri:';
  if (!site && !local) return;
  const invoke = (command, args) => window.__TAURI_INTERNALS__.invoke(command, args);
  const quiet = (command, args) => {
    try {
      invoke(command, args).catch(() => {});
    } catch {}
  };

  // Proof of life: when this stops, the player reloads the screen by itself.
  setTimeout(() => quiet('beat'), 0);
  setInterval(() => quiet('beat'), 5000);

  if (local) {
    window.playerSettings = {
      get: () => invoke('get_settings'),
      save: (next) => invoke('save_settings', { url: String(next.url), kiosk: !!next.kiosk }),
      retry: () => invoke('retry'),
    };
    return;
  }

  let reports = 0;
  const report = (message) => {
    if (++reports <= 50) quiet('report_error', { message: String(message).slice(0, 1000) });
  };
  addEventListener('error', (e) => {
    if (e.message) report(`${e.message} @ ${e.filename}:${e.lineno}`);
  });
  addEventListener('unhandledrejection', (e) =>
    report('Unhandled: ' + (e.reason?.stack || e.reason?.message || e.reason)),
  );

  const listeners = new Map();
  let next = 0;
  addEventListener('ezaati-player-progress', (e) => {
    const [id, loaded, total] = e.detail;
    listeners.get(id)?.(loaded, total);
  });
  // The website reads a short code from errors, such as DRIVE_NOT_PUBLIC.
  const call = (command, args) =>
    invoke(command, args).catch((code) => {
      throw Object.assign(new Error(String(code)), { code: String(code) });
    });
  // Same bridge as the Electron player (src/lib/desktop.ts).
  window.ezaatiDesktop = Object.freeze({
    version: __VERSION__,
    async prepareMedia(url, options = {}) {
      const id = ++next;
      if (typeof options.onProgress === 'function') listeners.set(id, options.onProgress);
      try {
        return await call('prepare_media', { url: String(url), kind: options.kind ?? null, id });
      } finally {
        listeners.delete(id);
      }
    },
    forgetMedia: (url, options = {}) =>
      call('forget_media', { url: String(url), explicit: options.explicit === true }),
    clearMediaCache: () => call('clear_media'),
  });
})();
