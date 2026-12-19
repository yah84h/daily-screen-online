# Layout v2 — signed-in admin (`/admin`)

Baseline: production `571f5ac` ("Operate" control space, `docs/CONTROL-SPACE-REBUILD.md`). The older
control contract is `docs/FEATURES-AND-CONTROLS.md` (baseline `e235f1b`). Every row below was checked
against the current source in `src/pages/admin/**`. The checks were made before the v2 edits.

Feedback on the last release: it looked unchanged. It kept a side rail, a large standalone target
bar, and Today as a tall two-column form. v2 changes the layout itself, not just colors:

| Area | 571f5ac | v2 |
|---|---|---|
| Shell, desktop | 232px side rail (brand, nav, account). A separate target-bar card at the top of `main`. | One sticky **top command strip** with brand, horizontal navigation, compact screen identity (picker, live status, last publish), account, and the published thumbnail at the physical left edge. No side rail, no target card. |
| Shell, phone | Top bar, target card in `main`, fixed bottom navigation | Top strip (brand and account, then one compact identity row with the thumbnail at the physical left). It scrolls away. One fixed bottom navigation row, 44px targets. |
| Today | Mode line, then an always-open two-column form (topic, then media, then audio) with the draft column | **Studio**: a red "on air" band (live mode, last publish, screen volume, and a mode change that applies immediately). Below it, a large draft monitor (amber, "مسودة") with the publish row. Then an **editor panel deck**: topic, media, and background audio as explicit panels, one open at a time. Closed panels stay mounted, so their edits persist. |
| Presentations | Stage pills, kind chooser card, then the editor | A **flow rail** of three numbered stage cards. Preparation has three separate zones: **uploads** (files, links, breaks, list), **standby** (background, music, title), and **launch** (readiness, playback settings, «ابدأ العرض»). The live presenter console is unchanged in function. |
| Screen | Header, console beside the monitor, devices below | A **playback deck**: a monitor of the published content plus a transport, fader, and seek console. Then a **devices bay** with the pairing/TV-link card, linked devices, health, and live device reports. |
| Design | Mode band card above the canvas studio | A **canvas toolbar** (canvas switch, «نوع العرض» chip that opens the mode drawer, save state) above a large sticky canvas with a focused inspector beside it. |
| More | Grouped lists in two columns | A **launcher board**: one column per group, with tiles. A summary line shows upcoming and past posts. |
| Publishing | Two equal list cards | An **upcoming queue** (date blocks) beside a **history log**. |
| Settings | One long fragment | A **screens manager** (main column) beside school identity and storage (side column) |

## Unchanged by design

Store and handlers (`store.tsx`), every API call, the explicit publish, and draft vs live. Nothing
publishes automatically and no on-air change happens without a press. Also unchanged: role checks
(`permissions.admin`, `permissions.daily`, `permissions.news`), route guards, the tour steps and
`data-tour` hooks, page help topics and the sandboxed practice, TV rendering (`/tv`, `Screen`,
`PreparedDisplay`), the global, public, and TV CSS, fonts (no font files referenced), and the
backend. The assistant stays unmounted. «المساعد» shows exactly `-COMING SOON !-` and calls no
endpoint.

Roles: **A** = `admin`, **D** = `daily` (without admin), **N** = `news`. A news-only account is
redirected to `/news` and never reaches this surface.

## Control inventory (571f5ac → v2)

### Shell (`Admin.tsx`, `shell/TargetBar.tsx`)

| Control | Roles | Handler / side effect | 571f5ac location | v2 location |
|---|---|---|---|---|
| «انتقل إلى المحتوى» skip link | A D | `href="#studio-content"` | First in document | Unchanged |
| Brand link | A D | `href="/admin"` (reload) | Rail top | Strip, start (right) edge |
| Nav: اليوم / العروض / الشاشة / التصميم (A) / المزيد | A D | `navigate(tab)`: `setTab`, closes account menu, scrolls to top, focuses h1. Remembers the last tab per group. «المزيد» shows a schedule badge. `data-tour="nav-*"`. | Rail (desktop), bottom bar (phone) | Strip, horizontal (desktop). Fixed bottom row (phone). Same `nav[aria-label="التنقل الرئيسي"]`. |
| Account `summary[aria-label="الحساب"]` | A D | `<details>`. Escape or outside click closes it. `data-tour="account"`. | Rail bottom | Strip, before the thumbnail. The menu opens downward. |
| تعديل هوية المدرسة | A | `setModal('school-identity')` | Account menu | Unchanged |
| الحسابات والصلاحيات | A | `href="/users"` | Account menu | Unchanged |
| تغيير كلمة المرور | A D | `href="/password"` | Account menu | Unchanged |
| الإضافة إلى الشاشة الرئيسية | A D | `href="/install"` | Account menu | Unchanged |
| الجولة التعريفية | A D | `openTour()`: switches to Today and mounts `GuidedTour` (inert app, no writes) | Account menu | Unchanged |
| تسجيل الخروج | A D | `signOut()` | Account menu | Unchanged |
| Screen picker `select[aria-label="الشاشة المحددة"]` | A D | `selectScreen(id)`: confirms first when there are unsaved draft or design edits. Blocked while busy. | Target card in `main` | Strip identity cluster. Same `region "الشاشة المحددة"`. |
| Status «N جهاز متصل» / «الأجهزة غير متصلة» / «لم تُربط أجهزة» (`aria-label="فتح مراقبة الشاشة"`) | A D | `navigate('التحكم')` | Target card | Strip identity cluster (compact pill) |
| Last publish «آخر نشر …» | A D | Text | Target card | Strip identity cluster (hidden below 480px, where the thumbnail label shows the state) |
| Published thumbnail (`aria-label="معاينة المحتوى المنشور"`) | A D | `setModal('published-preview')`. Shows the saved content, never the draft. | Target card, physical left | Strip, physical **left** edge (all widths) |
| Offline notice | A D | `navigator.onLine` | Top of `main` | Unchanged |
| Load error + «إعادة المحاولة» | A D | `reload()` | Top of `main` | Unchanged |
| «المزيد» back button | A D | `navigate('المزيد')` (subpages of More) | Workspace header | Unchanged |
| Workspace h1 + purpose | A D | Focus target after navigation (`tabIndex=-1`) | Header line | Unchanged; the header is compact |
| «تعرّف على هذه الصفحة» | A D | `PageHelp`: native modal, practice sandbox, tour link | Header line | Unchanged |
| Greeting «أهلًا، …» (`.cs-greeting`) | A D | Text | Below the header (Today) | Today header, above the h1 |
| Tour invite «ابدأ الجولة» / «ليس الآن» | A D | `openTour()` / `markTour(id,'skipped')` (localStorage, per user and device) | Today, below the header | Unchanged |
| Toast | A D | `notify()` | Fixed bottom | Unchanged |
| Loading / error account states | — | `refresh()` | Full page | Unchanged |

### Today (`HomeTab.tsx`, `studio/*`, `DisplayModes.tsx`)

| Control | Roles | Handler / side effect | 571f5ac location | v2 location |
|---|---|---|---|---|
| «على الشاشة الآن «mode»» | A D | Text (applied mode) | Mode line | **On-air band** (red "مباشر" tag) |
| «تغيير نوع العرض» (`aria-expanded`) | A | Toggles `ModeChooserWidget`. A card press calls `applyDisplayMode` **immediately** (live). Leaving a presentation asks first (`LeavePresentationConfirm`). Arrow keys move focus only. | Mode line | On-air band. The chooser opens below the band, labeled as live. |
| «تعديل التصميم» icon | A | `setTab('خلفية الحصص' \| 'القوالب')` | Mode line | On-air band |
| «يغيّره مسؤول الحساب.» | D | Text | Mode line | On-air band |
| **Screen volume «صوت الشاشة · مباشر»** (range) | A D | `useRemoteMedia(screen,'',{watch:false})`, then `send({action:'set',patch:{volume}})` after a 200 ms debounce. Applies to the selected screen only, never to the draft. No command until the slider moves. | Not on Today (Screen only) | **On-air band** (restored, scoped to the screen, keyed by screen id). The Screen workspace keeps its own fader. |
| «فتح التحكم بالشاشة» | A D | `setTab('التحكم')` | — | On-air band (link to the full console) |
| Presenting notice «فتح العروض» / «تحرير المسودة» | A D | `setTab('العروض')` / `setDraftOpen(true)` | Below the mode line | Same place, below the on-air band |
| Draft preview (`aria-label="معاينة المسودة"`) | A D | `Screen` with the draft `content`/`template` | Desktop draft column (hidden on phones) | **Draft monitor**, large, at all widths (hidden while presenting, as before) |
| «تكبير المعاينة» / phone «معاينة» (`aria-label="معاينة المسودة"`) | A D | `setModal('preview')` | Draft column / compose head | Draft monitor head (one button, `aria-label="تكبير معاينة المسودة"`) |
| Draft state tag «تعديلات غير منشورة» / «لا تعديلات جديدة» | A D | `dirty \|\| templateDirty` | Compose head | Draft monitor head |
| Editor panel buttons «موضوع اليوم» / «الصور والوسائط» / «صوت الخلفية» | A D | Local `panel` state: opens one panel and closes the rest. `aria-expanded`/`aria-controls`. Not a tablist. Each button shows a one-line summary of its draft. | — (always open, stacked) | **Panel deck** below the monitor. The order puts media first in media modes. |
| Panel «تم» (close) | A D | `setPanel(null)`, then focus returns to the panel's button | — | Each panel's head |
| Topic fields: عنوان اليوم, العنوان الفرعي, الرسالة الرئيسية, auto date checkbox, date input, «الشارة والتذييل والعناصر الإضافية» | A D | `edit()`, `selectContentDate()`, `setModal('optional')` | «موضوع اليوم» section | «موضوع اليوم» panel (same component) |
| Main photo hint / slideshow «الصورة الرئيسية» radios | A D | `setTemplate` reorder (draft only) | Media section | «الصور والوسائط» panel |
| Daily media: «اختر صورة أو فيديو» / replace, «إزالة الصورة», link editor, crop sliders, «استعادة القص» | A D | `chooseImage('image')`, `edit('image','')`, `DailyMediaEditor`, `CropEditor` | Media section | Media panel |
| Fullscreen media: «صورة واحدة / فيديو» / «صور متعددة · عرض شرائح» (A), `MediaEditor`/`SlideshowEditor` | A D | `setTemplate(withDisplayMode…)` (draft) | Media section (media modes) | Media panel |
| Background audio: upload, link, «استخدام الرابط», «إزالة», autoplay, loop, volume, local preview | A D | `edit('backgroundAudio',…)` (draft) | `<details>` at the end of the form | «صوت الخلفية» panel (hidden while presenting, as before) |
| «حفظ المسودة» | A D | `api.saveDraft(screen, content)` | Publish bar (sticky on phones, draft column on desktop) | Draft monitor "take" row (desktop). Sticky dock (phones). |
| «جدولة المحتوى» | A D | `setModal('schedule')` → `api.schedulePost` | Publish bar | Same row |
| «نشر على الشاشة» (`data-tour="publish"`) | A D | `publishScreen()`: an explicit press, applied to the selected screen only. Disabled until the draft is ready. | Publish bar | Same row (primary "take" button) |
| Draft-only bar while presenting | A D | Save only, never publish | Publish bar | Same (`draftOnly`) |

### Presentations (`PresentationsTab.tsx`, `ShowEditor.tsx`, `studio/PresentStage.tsx`)

| Control | Roles | Handler / side effect | 571f5ac location | v2 location |
|---|---|---|---|---|
| Stage strip «التطبيق ← التجهيز ← التقديم» | A D | Status only | Pills | **Flow rail**: three numbered stage cards, each with a one-line purpose |
| «كل أنواع العرض» | A | `setTab('طريقة العرض')` | Kind card head | Stage 1 card |
| Kind radio «وضع التقديم» / legacy «ملف PowerPoint (وضع سابق)» | A | `setTemplate(withDisplayMode(t,id))`: **draft only** | Kind card | Stage 1 card. Compact when a show is already applied. |
| Non-admin note | D | Text | Kind card | Stage 1 card |
| «تطبيق على الشاشة» | A D | `saveDesign()` → the TV shows the standby screen. **Explicit.** | `show-apply` card | Stage 1, the apply card |
| TV status band (online / preparing / ready) | A D | `useShowRemote` | Top of the editor | Top of preparation, unchanged |
| «إرسال ملفات من الجوال» (multiple file input) | A D | `addFiles` → `send({op:'add'})` + `sendFiles`. PPTX is rendered on the phone. **Uploading never starts a show.** | Files column | **Uploads zone** |
| «إضافة فاصل · شاشة الانتظار» | A D | `send({op:'add', kind:'break'})` | Files column | Uploads zone |
| Link input + type select + «إضافة» | A D | `addLink` (https only) | Files column | Uploads zone |
| File rows: retry, move up/down, delete, «بعد انتهاء…», «توقيت التبديل…» | A D | `transmit`, `send({op:'move'\|'remove'\|'item'})` | Files column | Uploads zone list |
| Overall progress + storage | A D | Derived | Above the grid | **Launch zone** |
| «إعدادات التشغيل»: auto-next, seconds, loop, loading page | A D | `send({op:'settings'})` | Under the file list | Launch zone |
| «ابدأ العرض» | A D | `send({op:'start'})`, only when `readiness.complete` | Under the file list | Launch zone, a separate final action |
| Standby background radios (logo / wallpaper / file) | A D | `send({op:'background'})`, `chooseBackground` | Standby column | **Standby zone** |
| Background music: add, change, remove, play/pause, volume | A D | `send({op:'music'\|'musicPlay'\|'musicVolume'})` | Standby column (prep) / side (live) | Standby zone (prep) / side (live) |
| «عنوان العرض» (blur saves) | A D | `send({op:'title'})` | Standby column | Standby zone |
| Live: now/next, السابق, التالي, video seek/skip/play/restart, mute, volume, «شاشة سوداء», «شاشة الانتظار»/«متابعة العرض», «إنهاء العرض», playlist «تشغيل الآن», slide jump | A D | `send({op:…})` | Live console + side | Presenter console (unchanged behavior, restyled) |
| Legacy PowerPoint editor + background audio + publish bar (no schedule) | A D | `PresentationEditor`, `PublishBar schedule={false}` | Below the kind card | Unchanged, below the flow rail |

### Screen (`RemoteMediaPanel.tsx`, `studio/DeviceManager.tsx`, `studio/RemoteDeviceReports.tsx`, `studio/PublishedScreenPreview.tsx`)

| Control | Roles | Handler / side effect | 571f5ac location | v2 location |
|---|---|---|---|---|
| Connection chip «الشاشة متصلة» / «بانتظار جهاز العرض» | A D | Fresh report < 15 s | Header | Deck header |
| «ربط جهاز» / empty state «ربط تلفزيون» | A D | `setModal('pair')` → `api.pairDevice`, then `setup` | Header / empty state | Devices bay head (always visible) / empty state |
| Presenting note + «فتح العروض» | A D | `setTab('العروض')` | Below the header | Unchanged |
| «تشغيل / متابعة» / «إيقاف مؤقت» | A D | `send({action:'set',patch:{paused}})` (live) | Transport | **Deck transport** (largest button) |
| «السابق في القائمة» / «التالي في القائمة» | A D | `send({action:'previous'\|'next'})`, only with a playlist | Transport | Deck transport |
| «مستوى صوت الشاشة عن بعد» | A D | Debounced `set volume` | Transport | Deck **fader** with a large readout |
| Media target select, ±10 s, position range | A D | `send({action:'seek',…})` | Timeline | Deck timeline |
| «إيقاف/متابعة تنزيلات الشاشة» | A D | `send({action:'set',patch:{downloadsPaused}})` | Downloads | Deck footer |
| Published preview | A D | `Screen` of `data.current` (never a stream) | Monitor column | Deck monitor |
| Device reports (fresh / stale, tasks) | A D | `useRemoteMedia` reports | Monitor column | Devices bay |
| TV link: copy, «فتح» `/tv` | A D | Clipboard / new tab | Devices section | Devices bay, pairing card |
| Device rows: «إلغاء الربط» (confirm) | A D | `api.unpairDevice` | Devices section | Devices bay |
| Device health: reload, restart (confirm), wake, blackout, wake all | A D | `DeviceHealthPanel` (component unchanged) | Devices section | Devices bay |

### Design (`DesignWorkspace.tsx`, `DisplayModes.tsx`, `TemplateTab.tsx`, `LoopTab.tsx`, `CustomDaysEditor.tsx`) — admin only

| Control | Handler / side effect | 571f5ac location | v2 location |
|---|---|---|---|
| Mode cards (radiogroup «نوع العرض») | `applyDisplayMode`: **immediate, live** (with the leave-presentation confirmation) | Mode band (always open) | **Mode drawer**, toggled by the toolbar chip «نوع العرض: …». Open by default when the `طريقة العرض` tab id is used, which includes entering from the navigation. |
| «أثناء التشغيل»: rotation, logo transition, «حفظ إعدادات التشغيل» | `setTemplate`, `saveDesign()` | Mode band | Mode drawer |
| Canvas switch (group «لوحة التصميم»): تصميم اليومي / الخلفية والساعة / المناسبات | `setTab(canvas)` (no save) | Canvas bar | **Canvas toolbar** |
| Save state «تعديلات تصميم غير محفوظة» / «التصميم محفوظ» | `templateDirty` | Canvas bar | Toolbar |
| TemplateEditor: element boxes, drag/resize, «تحريك باللمس», «تراجع», panels, nudges, «حفظ القالب» | `TemplateEditor` (`src/components`, unchanged) → `saveDesign` | Canvas + inspector | Large sticky canvas at the physical left; focused inspector beside it |
| Loop inspector «أدوات الخلفية» (12 sections), «حفظ الخلفية ولوحة التميز» | `SettingsNavigator` + `saveDesign` | Inspector | Same, restyled as a focused inspector |
| Custom days: upload HTML, «إضافة نبض», fields, «حفظ تصاميم المناسبات», «حذف التصميم» (confirm) | Unchanged | Canvas «المناسبات» | Same |

### More, publishing, settings (`shell/MoreHub.tsx`, `PublishingTab.tsx`, `ScheduleTab.tsx`, `HistoryTab.tsx`, `Modals.tsx`)

| Control | Roles | Handler / side effect | 571f5ac location | v2 location |
|---|---|---|---|---|
| «المواعيد القادمة» (badge) | A D | `navigate('الجدولة')` | More list | Launcher tile, group النشر |
| «سجل النشر» | A D | `navigate('السجل', 'publishing-history')` | More list | Launcher tile |
| «الأجهزة المرتبطة» | A D | `navigate('التحكم', 'screen-devices')` | More list | Launcher tile |
| «الشاشات وهوية المدرسة» | A | `navigate('الشاشات')` | More list | Launcher tile |
| «الحسابات والصلاحيات» | A | `href="/users"` | More list | Launcher tile |
| «الأخبار والمعرفة» | N | `Link /news` | More list | Launcher tile |
| «المساعد الذكي» (قريبًا) | A D | `navigate('المساعد')`, which shows `-COMING SOON !-` only | More list | Launcher tile |
| «الجولة التعريفية» | A D | `openTour()` | More › المساعدة | Launcher tile (inside `.ds-more`) |
| Page-help note | A D | Text | More › المساعدة | Launcher note |
| «جدولة المحتوى» / «إنشاء أول موعد» | A D | `setModal('schedule')` | Upcoming card | Upcoming queue head / empty state |
| «حذف الموعد» | A D | `api.deletePost` | Upcoming rows | Queue rows (date block) |
| «استعادة» | A D | `setContent(h.content)` (dirty, **not published**), then `setTab('الرئيسية')` and a toast | History rows | History log rows |
| School identity: name, tagline, logo upload, «حفظ» | A | `api.saveSchool`, `chooseImage('schoolLogo')` | Settings fragment | Settings side column |
| Screens: rename / save, «تحديد», «حذف الشاشة» (confirm), add, monitor links | A | `api.renameScreen`, `selectScreen`, `api.deleteScreen`, `api.createScreen` | Settings fragment | Settings main column (screens manager) |
| «تنظيف الصور غير المستخدمة» (confirm) | A | `api.cleanupMedia` | Settings fragment | Settings side column |
| Settings modal (`modal==='settings'`) | A | Same content | Modal | Unchanged (it composes the same three parts) |

### Modals (unchanged)

Draft preview (+ open `/tv`), published preview, pair (code, optional label, screen select), setup
(the pair button + `DeviceManager`), schedule (Riyadh date, minimum today), optional elements (switches,
badge, footer, secondary/QR uploads), school identity. Focus trap and Escape are unchanged.

## Test migration notes (for local verification)

These existing assertions encode the 571f5ac layout and are expected to change:

- `tests/onboarding-browser.mjs`, the shell block at desktop width: "Sidebar beside main", "Sidebar
  full height" and "nav below brand in sidebar". The desktop navigation is now a horizontal row in
  the top strip, beside the brand, above `main`. The phone assertions are unchanged: nav fixed at
  bottom 0, the top bar above it.
- Browser tests that type into Today's fields directly (for example `#daily-title`) now open the
  «موضوع اليوم» panel first: `getByRole('button', { name: /موضوع اليوم/ })`.
- `tests/control-space-browser.mjs` layout invariants should still hold: the region and combobox
  «الشاشة المحددة», a thumbnail left of the picker, no tablist on Today, the bottom bar on phones, and
  at most one pinned control in `main`.
