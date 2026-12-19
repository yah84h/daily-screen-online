# Layout v2 — public front door and standalone staff pages

Baseline: `571f5ac` (branch `redesign/ezaati-public-v2`). Scope: `src/pages/{Welcome,Login,Password,Install,Maintenance,News,Users}.tsx`, `src/pages/{home,news}/**`, `src/web/{home,public,staff}.css`. Admin (`/admin`, `src/pages/admin/**`, `control-space.css`) has a separate writer and is not touched here. No TV renderer/output, shared styles (`tokens.css`, `app.css`, `news-workspace.css`), config, backend, auth logic, fonts or data change.

Sources: `docs/FEATURES-AND-CONTROLS.md` (control appendix for Login, News, Password, Users) and the baseline code itself. The appendix does not list Welcome, Install, Maintenance, the studio demo or KnowledgeLibrary; they are inventoried below from code.

Direction: matte dark, existing blue accent (`--ds-accent`), stronger type, clear hierarchy, grouped tools; no gradients, glass or blur; no card-for-everything. `/` is an editorial front door; `/news` and `/users` are Operate surfaces; `/login`, `/password`, `/install` and the maintenance notice are single-task utility pages.

## 1. Inventory: what exists today and where it goes

### `/` Welcome (`Welcome.tsx`, `home/StudioDemo.tsx`, `home/parts.tsx`)

Public; never redirects; no forms or selects outside the studio sandbox; links limited to `/`, `/login`, `/admin`, `/news`, `#how`, `#studio`, `/tv`.

| Control / behaviour | Role / condition | Destination / side effect | New home |
|---|---|---|---|
| Brand lockup `إِذَاعَتِي` | all | `Link /` | Header, start side (unchanged) |
| Nav «الاستوديو», «يوم مع إذاعتي» | all, ≥860px | `#studio`, `#how`; native jump, then focus moves into the section | Header nav (unchanged) |
| Header CTA «تسجيل الدخول» | guest | `/login` | Header end |
| Header CTA «لوحة التحكم» | signed in with admin/daily/news | `/admin` if admin or daily, else `/news` | Header end |
| Hero «جرّب الاستوديو» (primary) | all | `#studio` + focus | Hero actions |
| Hero «شاهد كيف تعمل» | all | `#how` + focus | Hero actions |
| Hero «متابعة إلى لوحة التحكم» | signed-in staff | same workspace rule as the header | Hero actions |
| «نسخة تجريبية» note (exactly once) | all | — | Hero, under actions |
| Deep link `#how` / `#studio` on load | all | scrolls the section into view | unchanged |
| Once-only reveal (`data-reveal`) | all; off without IntersectionObserver or with reduced motion | adds `.is-in` | unchanged |
| Studio presets «القراءة», «المختبر», «التكريم» (`aria-pressed`) | all | replace the local draft | Studio console |
| Fields «عنوان اليوم» (max 34), «الرسالة الرئيسية» (max 110, counter) | all | local draft only; leaves preset | Studio console |
| Draft mini preview | all | mirrors draft; TV does not change | Studio console |
| Status line (اكتب عنوانًا أولًا / مسودة لم تُنشر بعد / منشور على الشاشة) | all | — | Studio console footer |
| «نشر على الشاشة» (`aria-disabled`, keeps focus) | all | updates depicted TV, adds log row (max 3), polite announcement, scrolls TV into view on narrow screens. **No request, storage or socket.** | Studio console footer |
| «إعادة التجربة» | after any change | resets sandbox, announces | Studio console footer |
| Depicted TV + publish log | all | — | Studio program side (physical left on desktop) |
| Three chapters (control, stage, rundown) with distinct art, `role=img` labels | all | illustration only | Day section, now a timed running order |
| Closing statement + «عُد إلى الاستوديو» | all | `#studio` + focus | Close |
| Makers placeholder (names only, last section in `main`) | all | — | unchanged, last in `main` |
| Footer «إعداد شاشة عرض» | all | `/tv` | Footer |

Heading outline stays: H1, H2 (studio), H2 (day), H3 ×3, H2 (close), H2 (makers).

### `/login` (`Login.tsx`)

| Control / behaviour | Role / condition | Destination / side effect | New home |
|---|---|---|---|
| Redirect when signed in with any permission | admin/daily → `/admin` (or `/news` when `?next=/news` and news permission); news-only → `/news` | `Navigate replace` | unchanged |
| Brand | all | `Link /` | Header |
| «اسم المستخدم أو البريد الإلكتروني» (`aria-label` اسم المستخدم, ltr) | guest | — | Form |
| «كلمة المرور» + show/hide toggle (`aria-pressed`, keeps value) | guest | — | Form |
| «تسجيل الدخول» submit (busy spinner; disabled while loading or unconfigured) | guest | `signInUsername` → `refresh()` | Form |
| Not-configured alert | `!supabaseConfigured` | — | Form, top |
| Error alert `role=alert` | sign-in or auth error | — | Form, above submit |
| «سجّل الخروج» inline button | session without any permission | `supabase.auth.signOut()` | Same alert |
| «تحتاج إلى حساب؟ تواصل مع مسؤول المدرسة.» | all | — | Under the form |

Constraints kept: exactly one heading, one form, no marketing panel (`.login-story`, `.login-scene`).
Added (navigation only, no new behaviour): «الصفحة الرئيسية» link to `/` and «إعداد شاشة عرض» link to `/tv` in the page frame, so a TV operator who lands on sign-in can find pairing without an account.

### `/password` (`Password.tsx`)

| Control / behaviour | Role / condition | Destination / side effect | New home |
|---|---|---|---|
| Loading state | auth loading | — | unchanged |
| Redirect to `/login` | no session | `Navigate replace` | unchanged |
| «كلمة المرور الحالية», «الجديدة» (8–128), «تأكيد» | signed in | — | Form, grouped: current / new pair |
| Mismatch error «كلمتا المرور غير متطابقتين», server errors (`role=alert`) | — | — | Form |
| «حفظ كلمة المرور» | signed in | `changeOwnPassword` → `refresh()` → redirect to home | Form actions |
| «العودة» | signed in | admin/daily → `/admin`, else `/news` | Form actions (secondary) and header back link |
| «تسجيل الخروج» | signed in | `signOut()` | Bottom of the page, separated |

Added: shows the signed-in username (`staff.username`) so the user knows which account they change. Note: the appendix lists «العودة» as `/admin`; the code routes news-only users to `/news` — code wins.

### `/install` (`Install.tsx`)

Static. Five iPhone Safari steps; inline link «الصفحة الرئيسية للموقع» → `/`; button «فتح الصفحة الرئيسية» → `/`. New home: brand header, numbered step rows, same links. No behaviour.

### Maintenance (`Maintenance.tsx`)

Rendered for every web route only when the build sets `VITE_MAINTENANCE=1` (`main.tsx`, not changed). TV/display routes never render it. Optional `VITE_MAINTENANCE_MESSAGE` replaces the default line. «إعادة المحاولة» → `location.reload()`. Container keeps `role=status`. New home: full-page status board with the brand, the message, the TV reassurance and the retry button. Remains opt-in.

### `/news` (`News.tsx`, `news/KnowledgeLibrary.tsx`)

| Control / behaviour | Role / condition | Destination / side effect | New home |
|---|---|---|---|
| Loading state | auth loading | — | unchanged |
| Redirect `/login?next=/news` | no session | — | unchanged |
| Knowledge-only view (title, «لوحة الإدارة» → `/admin`, read-only library) | signed in, no news, admin or daily | — | Same Operate frame, library only |
| Redirect `/login` | signed in with no admin/daily/news | — | unchanged |
| Loads screens/news (`loadAdmin`) and tech feed (`fetchTechNews`) | news | network reads | unchanged |
| «لوحة الإدارة» → `/admin` | admin or daily | — | Header account nav |
| «الحسابات» → `/users` | admin | — | Header account nav |
| «كلمة المرور» → `/password` | news | — | Header account nav |
| «تسجيل الخروج» | news | `signOut()` | Header account nav |
| Screen select «شاشة الأخبار» (keeps per-screen unsaved drafts) | news | local state | Target bar |
| Save state (تعديلات لم تُنشر / محفوظ على الشاشة) | news | — | Target bar |
| Message `role=status` | after actions | — | Under the target bar |
| «إضافة إعلان» (max 30; switches to school tab) | news | local draft | Content toolbar |
| Tabs: «إعلانات المدرسة» (count), «الأخبار التقنية» (count), «الومضات والاقتباسات» | news | — | Content toolbar, segmented |
| Empty state + «إضافة أول إعلان» | no items | — | School tab |
| Per announcement: «نص الخبر» (300, counter), «اسم المعلم», «السنة الدراسية للخبر», «انتهاء الخبر» (Jeddah time conversion), «إظهار الإعلان», status chip (مخفي/منتهي/جاهز للعرض) | news | local draft | Announcement row |
| Per announcement: «تقديم الإعلان n», «تأخير الإعلان n», «نسخ الإعلان n» (max 30), «حذف الإعلان n» | news | local draft | Announcement row footer |
| Feed: source link (new tab), date, translated/original text, «النص الإنجليزي الأصلي», «إخفاء عن الشاشة»/«إظهار على الشاشة» (hiddenTechIds, max 100) | news | local draft | Tech tab |
| Feed error / loading / empty | — | — | Tech tab |
| Knowledge library: search, «تصنيف الومضات», «نوع المعرفة», result count `role=status`, source links, «إضافة كإعلان» (adds draft, trims to 300, switches tab, message) | news (add), admin/daily (read) | local draft | Knowledge tab |
| Ticker preview (light, depicts on-air card; opacity follows setting) | news | — | «على الشاشة» column |
| «إظهار شريط الأخبار», «الأخبار التقنية التلقائية», «الاقتباسات التقنية», «ترجمة الأخبار للعربية» | news | local draft | «على الشاشة» column, display settings |
| «سرعة حركة الشريط» (12–90 s) labelled «مدة ظهور الخبر», «وضوح خلفية الشريط» (35–85) | news | local draft | Same |
| «أسئلة اليوم · ٦ من ٤٠» disclosure with reference links | news | — | Same column, last |
| «نشر الأخبار» (disabled on busy, no screen, or an empty item) | news | `save_screen_news` RPC → `notifyScreen` → saved state; message «تم نشر الأخبار على الشاشة.» | Sticky publish bar |

### `/users` (`Users.tsx`)

| Control / behaviour | Role / condition | Destination / side effect | New home |
|---|---|---|---|
| Loading; no session → `/login`; not admin → `/admin` (daily) or `/news` | — | `Navigate replace` | unchanged |
| «الإدارة» → `/admin` | admin | — | Header |
| Message `role=status` | after actions | — | Under header |
| New account: «اسم المستخدم الجديد», «كلمة المرور الجديدة», rights checkboxes «مسؤول كامل», «إضافة وتعديل الأخبار», «تعديل الموضوع اليومي والصور» (default news) | admin | — | «إضافة حساب» panel |
| «إنشاء الحساب» (needs username and ≥8 chars) | admin | `manageStaff create` → reload list, clears fields | Same panel |
| Role explanation hint | — | — | Same panel |
| Per account: rights («مسؤول كامل» locked for owner), «الحساب مفعّل» (locked for owner), «كلمة مرور جديدة · اختياري» (≥8 when set) | admin | local state | Account row |
| «حفظ صلاحيات الحساب» | admin | `manageStaff update` → reload, clears password | Account row |

New composition: two columns on desktop — the account list is the primary column, the «إضافة حساب» panel sits beside it (stacked first on phones, so creation is reachable without scrolling a long list). Each account shows its name, owner/disabled marker and current role summary.

## 2. Gaps and notes

- `tests/homepage-browser.mjs` expects exactly one CSS blur (`filter: blur`) behind the studio (the old stage light). The v2 direction is matte with no glow, so the blurred light is removed; that assertion needs updating by whoever owns the tests. Every other homepage assertion (hooks, outline, positions, sandbox) is designed to still hold.
- `news-workspace.css` (shared, legacy light styles) is still imported by `/news`; v2 styles override it under `.ds-root.ds-staff` in `staff.css` rather than editing it.
- Nothing here changes routes, permissions, redirects, network calls or the maintenance switch.
