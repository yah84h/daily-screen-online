# Control space rebuild — "Operate"

> Replaced by [the control room](CONTROL-ROOM.md). Kept as a record of the previous layout.

Branch `feat/control-space-rebuild`, from `b4d8144`. A new layout for the signed-in admin (`/admin`).
It is not a repaint: every workspace gets its own composition around one primary task. Handlers,
store, API calls, permissions, and published TV output stay the same. `docs/FEATURES-AND-CONTROLS.md`
is the older baseline (`e235f1b`). This map uses the current source.

## Principles

- **Operate a target.** The selected screen is a persistent target bar on every workspace, including
  More. It holds the screen picker, live status, last publish time, and the published thumbnail at the
  physical left. Every command, draft, and preview applies only to this screen.
- **One primary task per workspace.** Today publishes. Screen controls playback. Presentations
  prepares, then presents. Design saves the design. More is a labeled index.
- **No hero, no greeting, no stacked tab rows.** Each workspace header is one line: the workspace name,
  a short purpose, and «تعرّف على هذه الصفحة». The first-use tour invite stays as one compact strip.
- **Mobile:** one fixed bottom navigation, 44px targets, and one sticky action (Today's publish dock).
  The top bar scrolls away. **Desktop:** a side rail and wide, flat two-column compositions.

## Old placement → new home

| Function (old placement) | New home | Notes |
|---|---|---|
| Greeting «أهلًا، …» + «اختصارات سريعة» (Today) | Removed | Each shortcut already has a nav item or a More entry. «تبديل الشاشة» is the target bar's picker. |
| Tour invite (Today, first use) | Today, compact strip above the work | Same per-user/device storage and the same decline/start behavior |
| Context bar (hidden in More) | Target bar on every workspace | The same `select` «الشاشة المحددة» with the unsaved-changes guard |
| Status pill → Screen | Target bar status → Screen | |
| «ربط جهاز» / open `/tv` (Screen context bar only) | Screen status header + Screen › الأجهزة | Pair modal unchanged |
| Published thumbnail | Target bar, physical left, on every workspace | Opens «معاينة المحتوى المنشور» |
| Today widget tabs (نوع العرض / موضوع اليوم / الصور والوسائط / صوت الشاشة) | Today: a mode line, then «موضوع اليوم» and «الصور والوسائط» as stacked sections | One document and one draft. Media modes put media first. |
| Today «نوع العرض» widget | Today mode line → «تغيير نوع العرض» (admin) | Same `useModeChooser`, same leave-presentation confirmation. Non-admins see it read-only. |
| Today «صوت الشاشة» (live volume) | Screen › التشغيل والصوت | Same media-control `set volume`. A live control does not belong in the draft. |
| Live-presentation choice per widget | One Today notice: «فتح العروض» / «تحرير المسودة» | Draft-only save, never publish, while presenting |
| Save draft / Publish (sticky bar) | Today publish dock: sticky on phones, in the draft column on desktop | Also gets «جدولة المحتوى» (schedule modal) |
| Draft preview (desktop column / phone dialog) | Today draft column (desktop), «معاينة المسودة» button (phone) | Labeled as the draft, never as live |
| «تعديل التصميم» from Today | Today mode line → Design (admin) | |
| Screen transport, seek, volume, downloads | Screen console (main column) | Unchanged commands, scoped by screen |
| Published preview + device reports (Screen) | Screen monitor column | |
| Device list, unpair, TV link copy, device health (reachable only after a successful pairing, in the «إعداد الشاشة» modal) | Screen › الأجهزة (always visible) | The modal still opens after pairing |
| Presentations kind chooser + ShowEditor | Presentations: stage strip «١ التطبيق ← ٢ التجهيز ← ٣ التقديم», then preparation (files ‖ standby) or the presenter console (now/next ‖ playlist) | No ShowEditor command or upload logic changes. Upload never starts a show. |
| Legacy PowerPoint mode (`presentation`) | Presentations, shown only for a screen already in that mode | Kept, with its own publish bar |
| Design sub-nav (نوع العرض / تصميم اليومي / الخلفية والساعة) | One Design workspace: a mode band, then a canvas studio with a canvas switch (تصميم اليومي / الخلفية والساعة / المناسبات) | Old tab ids still deep-link to the matching canvas |
| Rotation + logo transition (طريقة العرض side panel) | Design mode band › «أثناء التشغيل» | |
| TemplateEditor panel tabs | Inspector: element index + properties beside a sticky canvas | Same panels, controls, and save |
| Classes-background numbered sections | The same inspector pattern («أدوات الخلفية» index) | Same 12 sections and save |
| Custom days (below the classes background) | Design canvas «المناسبات» | Same editor and save/delete confirmation |
| More list | More: labeled groups — النشر · الأخبار والمساعد · الشاشات والأجهزة · الحساب · المساعدة | |
| Schedule ↔ history `select` filter | More › النشر: upcoming and history as two separate sections on one page | Delete appointment; restore as an unpublished draft |
| Screens, school identity, storage cleanup (الشاشات) | More › الشاشات والإعدادات | Same SettingsModal content and confirmations |
| Account menu (rail) | Rail account menu (desktop and phone top bar) + More › الحساب | Users, password, install, tour, school identity, sign out |
| Page help + practice | Workspace header «تعرّف على هذه الصفحة» | Topics updated to the new homes. Practice stays sandboxed. |
| AI helper (coming soon) | More › الأخبار والمساعد | Still not mounted |

## Roles

`admin`: every workspace and Design. `daily`: Today, Presentations, Screen, and More (no Design, no
settings group, mode shown read-only). `news` only: redirected to `/news`, unchanged. Route guards,
`permissions.admin` checks, and help topic filtering are unchanged.

## Unchanged by design

Public homepage, login/password/users routes, backend and local server, `/tv` and display aliases,
published TV rendering, screen-scoped drafts and media control, schedule semantics (Riyadh midnight),
and the font licence constraint (no bundled Thmanyah files; fallbacks only).

## Test migration

Assertions that targeted removed surfaces move to the new homes, keeping the same behavior checks:
the widget `tablist` «أدوات التعديل» → Today sections, `.ds-welcome`/`.ds-quick` → removed (assert
absence plus the target-bar picker), `.ds-subnav` / navigation «التصميم» → group «لوحة التصميم»,
TemplateEditor `tab` roles → buttons in navigation «عناصر القالب», Today volume → Screen volume,
and the schedule/history `select` → two sections. Each migration is listed in the final report.
