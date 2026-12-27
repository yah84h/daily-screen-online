# Control room: the advanced panel (`/admin`)

The current layout of `/admin`. It replaces the "Operate" layout in `CONTROL-SPACE-REBUILD.md`.
Simple mode (`/simple`), the landing page, login, news, users and the TV pages are separate and
were not part of it.

## The idea

The TV is the main thing on the page, and its tools sit beside it (below it on phones).

- **Big screen = your draft. Small screen at the top = what is on the TV now.** The small one is on
  every page and always shows the published content, never the draft.
- **Nothing reaches the TV without an explicit action:** publish, save a design, choose a display
  mode, or send a device command.
- **Always in reach:** the selected screen, its connection status, search, and the account menu.

## Pages

| Page | What it does |
|---|---|
| اليوم | Write, check the draft, publish, save or schedule; the coming seven days |
| العروض | Prepare files on the TV, then present from a phone |
| الشاشة | Playback, volume, linked TVs and their commands |
| التصميم (admin) | Display mode, daily design, background and clock, special days |
| المزيد | Schedule and history, screens and school identity, accounts, news, help |

«ابحث» (Ctrl/⌘ K) opens any page or setting by name. Ctrl/⌘ S saves the draft on «اليوم».

## Exam mode («وضع الاختبارات»)

A board for exam days: one row per committee (لجنة) with its subject, countdown, attendance and
absent names, under the ministry logo, the day, the date and a second logo.

- **The board lives in the post** (`content.exam`, built and checked in `src/lib/exam.ts`), so
  drafts, publishing, scheduling and history work as for any message. `template.displayMode` is
  `'exam'`.
- **Committees and subjects are separate.** A committee's name («معمل الحاسب») stays from one day to
  the next; its subject is written for each day. The word above the name («لجنة») can be changed
  or emptied (`hallWord`).
- **A new day** keeps the committees, times and student numbers, and clears subjects and
  attendance. Scheduling sets the board's date to the scheduled day, because the countdowns
  follow that date.
- **On the TV** (`components/ExamScreen.tsx`, `exam.css`): up to five committees at once; more take
  turns, four at a time. The countdown changes colour in the last minutes (five, unless the design
  says otherwise). The background sound of the last message stays silent.
- **In the panel** (`room/Exam.tsx`): `daily` staff can edit and publish the board; only an admin
  chooses the mode and the design.
- **In simple mode** (`pages/simple/ExamNames.tsx`): names only, meaning the committees, today's
  subjects, the title and the signature. Times, attendance and colours stay in the panel. A board
  from an earlier day must be started again first, and one for a coming day is scheduled from the
  panel, so neither can replace today's by mistake.
- **The look** is part of the screen's design (`template.examLook`, checked in `lib/examLook.ts`),
  so it stays every day and reaches the TV when the design is saved. It is edited in «التصميم» ›
  «الاختبارات» (`room/ExamDesign.tsx`): ready styles, a colour for each part, transparency, a
  moving background (`components/ExamBackdrop.tsx`) or a picture, the timer's shape, size and
  warning minutes, the font, and what is shown. An empty colour follows the screen's own colours.
  Without any `examLook` the board looks as it first did.
- Until a second logo is uploaded, the school's logo takes its place.

## First-time guide

1. **Welcome** (`guide/Welcome.tsx`): opens by itself once per user and device. It never opens while
   a password change is pending or when browser storage is blocked.
2. **Practice** (`guide/PracticeStudio.tsx`): publish to a pretend TV. It must not import the store,
   the API or storage; `tests/onboarding-browser.mjs` checks this.
3. **Tour** (`GuidedTour.tsx`, stops in `onboarding.ts`): six stops on the real page. It presses
   nothing. A stop is any element with a matching `data-tour`.
4. **Setup list** (`room/SetupList.tsx`): each step ticks itself from the school's real data.

The welcome and the tour can be reopened from the account menu and «المزيد». Raise `TOUR_VERSION`
in `onboarding.ts` to show the welcome to everyone again.

## Code

- `src/pages/admin/room/`: the shell (`ControlRoom.tsx`), top bar, TV stage, publish dock, pages,
  dialogs and search. To make something findable, add it to `searchIndex.ts`.
- `src/web/control-room.css` (shell and Today), `control-room-pages.css` (other pages and editors),
  `control-room-guide.css` (welcome, tour, help).
- The panel's root is `.cr-app` and its classes start with `cr-`. Old global styles still match
  plain names such as `.small` and `.main`, so do not use those.
- Panel styles must not reach inside a TV picture (`.screen`, `.screen-rotation`), or the preview
  stops matching the real TV.
- Simple mode reuses a few parts of the panel: `Modals`, `ShowEditor`, `DisplayModes`,
  `useReadyToPublish`, `onlineCount` and the store. Check `/simple` after changing any of them.

## Roles

`admin`: everything. `daily`: no «التصميم» and no settings; the display mode is read-only.
`news` only: sent to `/news`.

## Tests

`npm run build:local`, then `node tests/<name>-browser.mjs`. The main ones for this panel are
`onboarding`, `page-help`, `control-space`, `web-redesign`, `quick-actions`, `today-widgets` and
`exam`.
A test about anything other than the guide calls `guideSeen(context)` from `tests/guide-seen.mjs`,
so the welcome does not open over the page.
