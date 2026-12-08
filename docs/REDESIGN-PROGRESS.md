# Dark RTL redesign — progress log

Newest first. Only results actually observed are recorded here. Nothing has been pushed or deployed.
Contract: `docs/FEATURES-AND-CONTROLS.md`. Fixtures: disposable copies of `dist-local` with a fresh
`data/` folder and `DAILY_SCREEN_LOCAL_ONLY=1`.

## 2026-12-08 — Opus Medium (took over from High)

Note: `../executive-handoff.md` is outside this worktree and could not be read from this session
(access was blocked); work continued from the saved code and the brief.

### Priority change (user): redesign only, no QA pass

After slice 1 the user asked for redesign work only: no browser suites, end-to-end workflows or
broad audits, with a single compile/build smoke check at the end. So slices 2–4 below were
**not browser-verified**. Presentations workspace, backend and on-air rendering were left as is.

### Slice 4 — Opt-in deployment maintenance — DONE (not browser-verified)

- New `src/pages/Maintenance.tsx`: dark notice ("نجري تحديثًا قصيرًا"), retry button, note that
  screens keep showing the last published content. Styles appended to `src/web/public.css`.
- `src/main.tsx`: off by default. Only a build with `VITE_MAINTENANCE=1` swaps `/`, `/admin`,
  `/login`, `/password`, `/users`, `/news` and the catch-all redirect for the notice. You can set
  the text with `VITE_MAINTENANCE_MESSAGE`. `/tv`, `/display` and numbered `/tvN`/`/displayN`
  routes are never wrapped, and the TV-only service worker registration is unchanged, so a
  playing cached TV is not interrupted.
- No deploy config was changed. Turning it on is a deliberate build-time choice.

### Slice 3 — TV setup and control chrome — DONE (not browser-verified)

- New `src/web/tv-chrome.css`, imported by `src/pages/Tv.tsx`. It restyles only app chrome:
  pairing screen (large monospace six-digit code, dark matte), the double-click settings menu
  (dark panel, RTL, danger and armed stop states, focus ring), and the fullscreen button and
  media-cache progress line (flat dark, gradient and blur removed). Positions, z-order (including
  above blackout), idle fading and `data-pointer-ui` hiding still come from the existing CSS.
- `Tv.tsx` markup change: the status `<b>` gets an `online`/`offline` class so the indicator dot
  is green or amber. All handlers, polling, pairing, cache and audio logic are unchanged.
- No tokens or `.ds-root` on the TV root, so the published school screen is untouched.

### Slice 2 — News desk and Users — DONE (not browser-verified)

- New `src/web/staff.css`, scoped to `.ds-root.ds-staff`. It covers the dark header, context bar,
  panels, tabs, announcement cards, feed cards, knowledge library, settings rows, sticky publish
  bar, and the account form and cards. The news ticker preview (`.news-mini-screen`) keeps its
  on-air light look, because it depicts the TV ticker.
- `News.tsx` and `Users.tsx`: changes are limited to root class names, `dir`/`lang` and the
  stylesheet imports, plus a dark loading state. Labels, ARIA names, handlers and permission
  redirects are unchanged.

### Remaining / not done

- No browser verification after slice 1: News, Users, TV chrome and Maintenance were not
  screenshot-checked at 360/390/1440. Expect small spacing issues where legacy
  `reference-ui.css` rules still apply.
- `npm run lint` was not run: the command was blocked by a permission prompt in this session.
  `npm run typecheck` and `npm run build:local` passed.
- `tests/web-redesign-browser.mjs` does not cover `/news`, `/users`, `/tv` pairing or the
  maintenance page yet.
- Presentations, upload/publish and TV flows on disposable fixtures were not re-verified, at the
  user's request.
- The Admin "More" list may still link to `/news` and `/users` as separate pages, not in-shell
  tabs. I left that as is.

### Slice 1 — Design / Schedule / Assistant contrast and stray light surfaces — DONE

- Baseline at takeover: `npm run build:local` + `node tests/web-redesign-browser.mjs` already
  PASSED at 360/390/1440, so the low-contrast items Sol reported were fixed by High's saved code.
  Screenshots of Design (modes, template), Schedule and Assistant at 390 confirmed dark surfaces.
- Desktop viewport screenshots found defects the audit missed, all from legacy `src/style.css` /
  `src/loop.css` rules leaking into the dark shell on the class-screen editor (الخلفية والساعة):
  - `nav button { width: 100% }` made the active design sub-tab fill the bar and pushed the other
    two tabs out of view at 1440px. Fixed in `.ds-subnav button`.
  - `nav button:hover/.active` pale fill (#f1f5f2) and accent bar on the section index
    (أدوات الخلفية). Added a dark `.editor-section-nav` style (horizontal scroller on phones,
    vertical list from 1000px) and disabled the legacy `::before` bar outside `.ds-nav`.
  - `.loop-settings .field-hint { margin: -8px }` overlapped hints with headings. Reset after
    headings.
- Audit extended: sub-tabs must sit inside their bar; hovering the section index must stay dark.
- Result: `node tests/web-redesign-browser.mjs` PASS at 360, 390, 1440.

## 2026-12-08 · Retire standalone PowerPoint mode (small patch)

- Scope: `src/pages/admin/DisplayModes.tsx`, `src/pages/admin/PresentationsTab.tsx` only.
- «ملف PowerPoint» is no longer a selectable new mode in Design or Presentations. PowerPoint stays
  available as a deck item inside «وضع التقديم» (verified: `ShowEditor` accepts `.pptx`).
- Legacy `presentation` mode untouched in enum, player, backend and assets; no migration. A screen
  already in it shows the card labelled «ملف PowerPoint (وضع سابق)» with its existing
  PresentationEditor / audio / PublishBar until the user explicitly switches away.
- `window.confirm` when leaving an applied show / legacy PowerPoint replaced by an in-app
  `alertdialog` (existing `.modal` classes, Arabic copy, Cancel focused first, Escape cancels,
  focus restored, Tab trapped). Proceed applies only if the selected screen ID still matches.
  Other mode changes and entering وضع التقديم still apply instantly.
- Verified: `npm run typecheck` PASS. No browser QA, no dependency or theme changes, not deployed.
