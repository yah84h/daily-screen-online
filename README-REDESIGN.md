# Ezaati layout redesign — Linux handoff

**Work in progress.** This branch combines the two partial Opus worktrees, recovered from successful edits in their local session records after the scratch worktrees expired. It starts at production commit `571f5ac` (PR #64), not the current tip of `main`. Review newer changes on `origin/main` before integrating; this branch is not a release.

## Continue on Linux

```bash
git clone --branch redesign/linux-handoff https://github.com/yah84h/daily-screen-online.git
cd daily-screen-online
nvm install   # or install the Node version in .nvmrc separately
npm ci
npm run typecheck
npm run build:local
DAILY_SCREEN_LOCAL_ONLY=1 PORT=8080 node dist-local/server.mjs
```

Open `http://127.0.0.1:8080/` for the public page, `/login` for sign-in and `/admin` for the control space. Use disposable local data; do not copy production credentials or data. Rebuild after editing to refresh this preview. If you already cloned the repo, run `git fetch origin` then `git switch --track origin/redesign/linux-handoff`.

## What is saved

- **Admin:** Partial command-bar and navigation markup in `src/pages/admin/Admin.tsx`, modal edits in `Modals.tsx`, and a new `studio/LiveVolume.tsx`. Start with the [admin control inventory](docs/LAYOUT-V2-ADMIN.md).
- **Public/staff:** Partial landing composition and CSS (`Welcome.tsx`, `home.css`) plus login markup (`Login.tsx`). Start with the [public and staff control inventory](docs/LAYOUT-V2-PUBLIC.md).
- The [original feature inventory](docs/FEATURES-AND-CONTROLS.md) and [previous signed-in layout map](docs/CONTROL-SPACE-REBUILD.md) are also available. Inventory proposals describe intent, not completed behavior.

## Where to resume

1. Finish the admin command-bar styling and responsive navigation, then make Today a preview-led editor with focused topic/media panels and visibly separate draft and live controls. Keep unsaved work safe and keep the published thumbnail physically left.
2. Recompose Presentations (prep vs. explicit start), Screen (playback, volume, pairing), Design (canvas and inspector), and More (publishing, settings, help). Do not change existing commands, roles, or persistence.
3. Finish login styling, then Password, Install, Maintenance, News, and Users. Keep the landing demo interactive and maintenance opt-in. Use a dark matte, high-contrast Arabic RTL layout without decorative gradients; check mobile and desktop.
4. Keep screen targeting, explicit publishing, TV output, onboarding/help, and the exact `-COMING SOON !-` Assistant placeholder. Do not add hosted Thmanyah font binaries, production data, or secrets. Do not push to `main` or deploy this checkpoint.

**Checkpoint checks:** clean dependency install, TypeScript check, and local build passed on macOS with Node 22. The unfinished layouts have not been visually signed off or verified on Linux.
