# Ezaati Player in Rust (Tauri) — trial

The same kiosk player as `desktop/`, rebuilt in Rust for Windows. It shows the website in Windows' own WebView2 instead of shipping a browser, so the installer is much smaller. The website sees the same bridge (`window.ezaatiDesktop`), so nothing changes there.

It installs next to the Electron player as **Ezaati Player Rust**, with its own data folder. Do not run both on one TV: both start at login. For Linux, use the `.deb` from `desktop/`.

- `core/`: downloads, byte ranges, the watchdog and the log. No window code: `cargo test` runs anywhere.
- `app/`: the window, permissions, shortcuts and settings page.

**Recovery:** the page sends a heartbeat every 5 seconds. After 60 seconds of silence (a crash or a freeze) the screen reloads. If the site cannot be opened, a waiting page shows and the site is tried every 15 seconds. If even that page is silent, the app restarts itself.

**Data:** `%APPDATA%\com.ezaati.player.rust` holds `config.json`, `media\` and `player.log`.

Shortcuts are the same: Ctrl+Shift+S settings, Ctrl+Shift+R reload, F11 full screen, Ctrl+Shift+Q quit.

Build on Windows (Rust and Node.js installed): `cd desktop-rust/app && npx @tauri-apps/cli@2 build` → `desktop-rust/target/release/bundle/nsis/`. The **Player builds** workflow does the same on GitHub and attaches the installer.
