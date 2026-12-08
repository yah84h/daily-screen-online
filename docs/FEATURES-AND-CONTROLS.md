# Daily Screen — feature and control contract

Baseline: Git commit `e235f1b` plus the saved layout-only changes in `layout-before-redesign.patch`. The baseline stays available on localhost:6767. Rebuild the web interface, not the backend or the on-air content engine. The appendix is generated from the baseline TSX and records control labels, source locations, targets, states and handlers. It includes conditional and repeated control declarations, so its count is not a count of distinct visible buttons. Custom/implicit browser controls and behavior hidden in handlers still need browser verification. Never use the count as a parity claim.

## What must survive the rebuild

| Workspace | Actions and behavior to preserve |
|---|---|
| Sign in, password, staff | Sign in and show errors; show/hide password without changing it; first-login and password-change flows; sign out; staff list, account creation, access controls and account recovery. Keep owner, admin, daily and news permissions, route guards, and local vs hosted authentication behavior. |
| Today | Choose screen, edit daily text and optional elements, choose a date for preview and editing, add images/video via file or link, crop/remove media, set background audio, preview drafts without going live, save draft, explicitly publish to the selected screen. Published preview is separate and not a live stream. |
| Screen and devices | Pair by six-digit code; list, label and unlink devices; copy/open screen links; show fresh and stale status truthfully; pause/play, seek, volume, previous/next and download controls target the selected screen; report health and cache state without leaking device state into another screen. |
| Display and design | Preserve daily, class/clock, fullscreen media, slideshow, PowerPoint and show-mode workflows, rotation and custom days, backgrounds and palettes, all template element edits, saved layouts, sizes and positions, recognition board, leaderboard, class timetable and ticker. Existing saved templates and on-air output must remain intact. |
| Media and presentations | Upload/validate/replace/remove media and handle failed or interrupted downloads; preserve direct/Drive media, looping and end behavior, playlists and caching. Keep the browser and local PowerPoint paths, slide navigation, pointer, show start/stop and readiness. Upload must not silently start a show; use actual storage metadata for any deck directory. |
| Publishing | Schedule future posts in Riyadh time, view upcoming and past separately, delete appointments, restore old content as an unpublished draft. Preserve post and draft distinctions. |
| News and assistant | Preserve school announcements, tech-news source configuration and preview, quotes/knowledge insertion, assistant conversations and attachments, proposal review and explicit application/scheduling. Respect role access and keep local-only mode local. |
| TV player | Keep `/tv`, `/display` and numbered display aliases; preserve pairing, status/settings overlay, fullscreen, local audio controls, current playback, retries, cache/offline fallback and existing screen configuration. Redesign app chrome separately from the school’s published content. |

## Redesign direction and acceptance

Mobile-first Arabic RTL; dark matte surfaces, no decorative gradients; one bottom bar; published TV preview at the physical left and expandable; editor gets full phone width. Give presentations an obvious destination. Keep deployment-only maintenance opt-in and do not interrupt an already-playing cached TV. The baseline lacks this maintenance page; it is a requested addition, not an existing behavior.

Verify 360px, 390px and desktop, keyboard and focus behavior, permissions, and every modified workflow on disposable local fixtures. Distinguish baseline failures from regressions. Build and lint checks are necessary but not sufficient for feature parity. Do not deploy until verified and approved.

## Control-by-control source appendix

Scanned 68 tracked TSX files; found 674 declarations across 52 files.

### src/components/BackgroundAudio.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 151 | audio | — | onPlay={() => { if (device.paused) audio.current?.pause(); }} ; onLoadedMetadata={() => { const d = audio.current?.duration \|\| 0; setDuration(Number.isFinite(d) ? d : 0); }} ; onDurationChange={() => { const d = audio.current?.duration \|\| 0; setDuration(Number.isFinite(d) ? d : 0); }} ; onTimeUpdate={() => setPosition(audio.current?.currentTime \|\| 0)} ; onEmptied={() => { setPosition(0); setDuration(0); }} ; onPlaying={() => setPlaying(true)} ; onPause={() => setPlaying(false)} ; onError={() => setError('تعذر تشغيل الصوت. تحقق من الملف أو صلاحيات رابط Drive.')} |
| 182 | button | {playing ? 'إيقاف مؤقت' : 'تشغيل / متابعة الصوت'} / {playing ? 'إيقاف مؤقت' : 'تشغيل / متابعة الصوت'} | disabled={!preparedURL} ; onClick={() => { const el = audio.current; if (!el) return; if (playing) { el.pause(); setPausedHere(true); setPrefs((p) => ({ ...p, enabled: false })); } else { setPausedHere(false); el.volume = prefs.volume * device.volume; el.play() .then(() => setError('')) .catch(() => setError('تعذر تشغيل الصوت. تحقق من الاتصال أو صيغة الملف.')); setPrefs((p) => ({ ...p, enabled: true })); } }} |
| 205 | button | رجوع ١٠ ثوانٍ | disabled={!duration} ; onClick={() => seek(position - 10)} |
| 208 | button | تقديم ١٠ ثوانٍ | disabled={!duration} ; onClick={() => seek(position + 10)} |
| 212 | label | موضع الصوت · {' '} | — |
| 217 | input | "موضع صوت الخلفية" | type="range" ; value={Math.min(position, duration)} ; disabled={!duration} ; onChange={(e) => seek(+e.target.value)} |
| 228 | label | مستوى الصوت · {Math.round(prefs.volume * 100)} ٪ | — |
| 230 | input | "مستوى صوت الخلفية" | type="range" ; value={prefs.volume} ; onChange={(e) => setPrefs((p) => ({ ...p, volume: +e.target.value }))} |

### src/components/CustomDayScreen.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 49 | iframe | {day.name} | onLoad={send} |

### src/components/DeviceHealthPanel.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 54 | button | إعادة تحميل | disabled={!!busy} ; onClick={() => send(target, 'reload', 'إعادة التحميل')} |
| 61 | button | إعادة تشغيل | disabled={!!busy} ; onClick={() => confirm('إعادة تشغيل العرض بأحدث نسخة من الموقع؟') && send(target, 'restart', 'إعادة التشغيل') } |
| 72 | button | إظهار العرض | disabled={!!busy} ; onClick={() => send(target, 'wake', 'إظهار العرض')} |
| 80 | button | شاشة سوداء | disabled={!!busy} ; onClick={() => send(target, 'blackout', 'شاشة سوداء')} |
| 89 | button | إظهار العرض | disabled={!!busy} ; onClick={() => send('all', 'wake', 'إظهار العرض')} |
| 145 | summary | آخر الأخطاء ( {errors.length} ) | — |

### src/components/DisplayControls.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 62 | button | {full ? 'الخروج من ملء الشاشة' : 'ملء الشاشة'} / {full ? <Minimize size={19} /> : <Maximize size={19} />} | onClick={(e) => toggle(e.detail > 0)} |

### src/components/DriveVideo.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 65 | button | إعادة المحاولة | onClick={() => setRetry((v) => v + 1)} |
| 66 | button | التشغيل المباشر بدل التحضير | onClick={() => setDirect(true)} |
| 84 | button | إلغاء التحضير والتشغيل المباشر | onClick={() => setDirect(true)} |

### src/components/MediaAudio.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 30 | audio | — | onPlay={() => { if (device.paused) audio.current?.pause(); }} |

### src/components/MediaVideo.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 92 | video | — | onPlay={() => { if (device.paused) ref.current?.pause(); }} ; onEnded={onEnded} |
| 108 | button | إعادة المحاولة | onClick={() => { ref.current?.load(); setAttempt((n) => n + 1); }} |
| 119 | button | {sound ? 'اضغط لتشغيل الفيديو بالصوت' : 'اضغط لتشغيل الفيديو'} | onClick={async () => { const v = ref.current; if (!v) return; try { v.muted = !sound; await v.play(); setAction(false); setWaiting(false); } catch { setAction(true); } }} |

### src/components/PreparedDisplay.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 265 | TransitionOverlay | — | onDone={(phase) => setGate((current) => !current \|\| current.phase !== phase ? current : phase === 'intro' ? { ...current, phase: ready ? 'outro' : 'loop' } : null, ) } |
| 280 | button | إعادة تجهيز الوسائط | onClick={() => setRetry((n) => n + 1)} |

### src/components/PresentationPlayer.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 173 | button | إعادة المحاولة | onClick={() => setRetry((n) => n + 1)} |
| 208 | button | "الشريحة السابقة" / السابق | onClick={() => void state.command('previous')} |
| 214 | button | "الشريحة التالية" / التالي | onClick={() => void state.command('next')} |

### src/components/ShowPlayer.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 196 | TransitionOverlay | — | onDone={(phase) => { // Between files: once the curtain covers the old file, sweep it away over the new one. if (phase === 'intro' && switching.current) { switching.current = false; setTransition('outro'); } else if (phase === 'intro') // Let the standby's own video draw its first frame before the curtain lifts. setTimeout(() => setTransition((current) => (current === 'intro' ? null : current)), 450); else setTransition((current) => (current === phase ? null : current)); }} |
| 347 | ShowVideo | — | onReport={reportPlayback} ; onFinish={() => live && !switching.current && finish()} |
| 532 | video | — | onPlay={send} ; onPause={send} ; onSeeked={send} ; onVolumeChange={send} ; onLoadedMetadata={send} ; onTimeUpdate={(e) => { const el = e.currentTarget; if (!lead \|\| finished.current \|\| !el.duration \|\| el.duration - el.currentTime > lead) return; finished.current = true; onFinish(); }} ; onEnded={() => { send(); if (finished.current) return; finished.current = true; onFinish(); }} |

### src/components/TemplateEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 95 | label | {label} | — |
| 100 | input | {label} | type="range" ; value={t[key]} ; onChange={(e) => change({ [key]: +e.target.value })} |
| 118 | div | {preview} {drag && ['text', 'image', 'school'].map((who) => { const [x, y, w, h] = keys(who); return ( <div key={who} className={'element-box ' + (element === who ? 'selected' : '')} style={{ left: t[x] + '%', top: t[y] + '%', width: t[w] + '%', height: (h ? t[h] : who === 'school' ? 14 : 43) + '%', }} onPointerDown={(e) => begin(e, who)} > <span>{who === 'text' ? 'النص' : who === 'image' ? 'الصورة' : 'المدرسة'}</span> <button aria-label={ 'تغيير حجم ' + (who === 'image' ? 'الصورة' : who === 'text' ? 'النص' : 'اسم المدرسة') } onPointerDown={(e) => begin(e, who, true)} > <Maximize2 size={16} /> </button> </div> ); })} | onPointerMove={move} ; onPointerUp={() => (gesture.current = null)} ; onPointerCancel={() => (gesture.current = null)} ; onLostPointerCapture={() => (gesture.current = null)} |
| 131 | div | — | onPointerDown={(e) => begin(e, who)} |
| 143 | button | { 'تغيير حجم ' + (who === 'image' ? 'الصورة' : who === 'text' ? 'النص' : 'اسم المدرسة') } | onPointerDown={(e) => begin(e, who, true)} |
| 157 | button | {drag ? 'إنهاء التحريك' : 'تحريك باللمس'} | onClick={() => setDrag(!drag)} |
| 161 | button | تراجع | disabled={!history.length} ; onClick={() => { onChange(history.at(-1)); setHistory((h) => h.slice(0, -1)); }} |
| 179 | div | {[ ['ready', 'توزيع العناصر'], ['colors', 'ألوان جاهزة'], ['text', 'النص'], ['image', 'الصورة'], ['school', 'المدرسة'], ['background', 'الخلفية والمؤثرات'], ].map(([key, name]) => ( <button role="tab" aria-selected={panel === key} className={panel === key ? 'active' : ''} onClick={() => { setPanel(key); if (['text', 'image', 'school'].includes(key)) setElement(key); }} key={key} > {name} </button> ))} | role="tablist" |
| 188 | button | {name} | role="tab" ; aria-selected={panel === key} ; onClick={() => { setPanel(key); if (['text', 'image', 'school'].includes(key)) setElement(key); }} |
| 204 | SavedLayouts | — | — |
| 211 | button | — | onClick={() => change(l.patch)} |
| 260 | button | — | onClick={() => change({ background: l.patch.background, color: l.patch.color, accent: l.patch.accent, loopAppearance: { ...l.patch.loopAppearance }, }) } |
| 285 | label | اسم المدرسة | — |
| 287 | input | — | value={t.schoolName} ; onChange={(e) => change({ schoolName: e.target.value })} |
| 293 | label | العبارة التعريفية | — |
| 295 | input | — | value={t.schoolTagline} ; onChange={(e) => change({ schoolTagline: e.target.value })} |
| 302 | button | رفع الشعار | onClick={() => upload('schoolLogo')} |
| 306 | button | إزالة الشعار | onClick={() => change({ schoolLogo: '' })} |
| 314 | label | التاريخ المعروض | — |
| 316 | select | — | value={t.calendar \|\| 'gregory'} ; onChange={(e) => change({ calendar: e.target.value })} |
| 328 | label | الخط | — |
| 330 | select | — | value={t.font} ; onChange={(e) => change({ font: e.target.value })} |
| 340 | label | المحاذاة | — |
| 342 | select | — | value={t.align} ; onChange={(e) => change({ align: e.target.value })} |
| 352 | button | تغيير الصورة | onClick={() => upload('image')} |
| 360 | label | ملاءمة الصورة | — |
| 362 | select | — | value={t.fit} ; onChange={(e) => change({ fit: e.target.value })} |
| 371 | SlideshowEditor | — | — |
| 378 | label | {label} | — |
| 380 | input | — | type="color" ; value={t[key]} ; onChange={(e) => change({ [key]: e.target.value, loopAppearance: { ...t.loopAppearance, ...(key === 'background' ? { background: e.target.value } : key === 'color' ? { text: e.target.value } : { accent: e.target.value }), }, }) } |
| 400 | button | رفع خلفية | onClick={() => upload('backgroundImage')} |
| 401 | button | إزالة الخلفية | onClick={() => change({ backgroundImage: '' })} |
| 409 | button | "تحريك لأعلى" | onClick={() => nudge(0, -1)} |
| 413 | button | "تحريك لليمين" | onClick={() => nudge(1, 0)} |
| 417 | button | "تحريك لليسار" | onClick={() => nudge(-1, 0)} |
| 421 | button | "تحريك لأسفل" | onClick={() => nudge(0, 1)} |
| 437 | button | حفظ القالب | disabled={busy \|\| !t.schoolName.trim()} ; onClick={onSave} |

### src/components/VideoPlaylist.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 47 | MediaVideo | — | onEnded={large ? next : undefined} |

### src/components/loop/LoopHtmlBlocks.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 38 | iframe | {block.name} | onLoad={() => { send(true); // Wait one frame so the design has painted before it is shown. requestAnimationFrame(() => requestAnimationFrame(() => onReady?.())); }} |
| 102 | Frame | — | onReady={() => setReady(true)} |

### src/components/loop/NewsTicker.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 101 | section | "أخبار المدرسة والتقنية" / {items.length > 1 && ( <div className="headline-pagination" dir="ltr" aria-hidden="true"> {(index % items.length) + 1} / {items.length} </div> )} | onMouseEnter={() => setPaused(true)} ; onMouseLeave={() => setPaused(false)} ; onFocusCapture={() => setPaused(true)} ; onBlurCapture={() => setPaused(false)} |
| 121 | a | {item.source} ↗ | href={item.url} |

### src/components/loop/RecognitionBoard.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 9 | img | — | onError={() => setFailed(true)} |

### src/pages/Login.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 59 | a | {' '} الشاشة اليومية | href="/login" |
| 118 | form | {!supabaseConfigured && ( <p className="login-error">تسجيل الدخول غير مهيأ بعد. تواصل مع مسؤول المدرسة.</p> )} {(error \|\| authError) && ( <p className="login-error" role="alert"> {error \|\| authError} </p> )} {session && !permissions.admin && !permissions.daily && !permissions.news && ( <p className="login-error"> الحساب لا يملك صلاحيات. تواصل مع المسؤول أو{' '} <button type="button" onClick={() => supabase.auth.signOut()}> سجّل الخروج </button> . </p> )} | onSubmit={submit} |
| 128 | label | اسم المستخدم أو البريد الإلكتروني | — |
| 130 | input | "اسم المستخدم" / "اسم المستخدم أو البريد الإلكتروني" | type="text" ; value={username} ; disabled={busy} ; onChange={(e) => setUsername(e.target.value)} |
| 144 | label | كلمة المرور | — |
| 147 | input | "كلمة المرور" | type={show ? 'text' : 'password'} ; value={password} ; disabled={busy} ; onChange={(e) => setPassword(e.target.value)} |
| 157 | button | {show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} / {show ? <EyeOff size={19} /> : <Eye size={19} />} | type="button" ; aria-pressed={show} ; onClick={() => setShow((v) => !v)} |
| 167 | button | {busy ? <Loader2 className="spin" size={18} /> : <ArrowLeft size={18} />} {' '} {busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'} | type="submit" ; disabled={busy \|\| loading \|\| !supabaseConfigured} |
| 183 | button | سجّل الخروج | type="button" ; onClick={() => supabase.auth.signOut()} |

### src/pages/News.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 96 | Link | لوحة الإدارة | to="/admin" |
| 100 | KnowledgeLibrary | — | — |
| 175 | Link | لوحة الإدارة | to="/admin" |
| 180 | Link | الحسابات | to="/users" |
| 184 | Link | كلمة المرور | to="/password" |
| 187 | button | تسجيل الخروج | onClick={signOut} |
| 193 | label | — | — |
| 196 | select | "شاشة الأخبار" / {screens.map((s) => ( <option value={s.id} key={s.id}> {s.name} </option> ))} | value={screenId} ; disabled={busy \|\| !screenId} ; onChange={(e) => { drafts.current.set(screenId, settings); setScreenId(e.target.value); setSettings( drafts.current.get(e.target.value) \|\| newsOf(screens.find((s) => s.id === e.target.value)?.template.news), ); setMessage(''); }} |
| 234 | button | إضافة إعلان | disabled={busy \|\| !screenId \|\| settings.items.length >= 30} ; onClick={add} |
| 243 | div | "محتوى الأخبار" | role="tablist" |
| 244 | button | إعلانات المدرسة | role="tab" ; aria-selected={tab === 'school'} ; onClick={() => setTab('school')} |
| 248 | button | الأخبار التقنية | role="tab" ; aria-selected={tab === 'feed'} ; onClick={() => setTab('feed')} |
| 251 | button | الومضات والاقتباسات | role="tab" ; aria-selected={tab === 'knowledge'} ; onClick={() => setTab('knowledge')} |
| 260 | KnowledgeLibrary | — | disabled={busy \|\| !screenId \|\| settings.items.length >= 30} ; onUse={(text) => { change({ items: [ ...settings.items, { id: crypto.randomUUID(), text: text.slice(0, 300), enabled: true }, ], }); setTab('school'); setMessage( text.length > 300 ? 'أُضيف الإعلان كمسودة واختُصر إلى ٣٠٠ حرف. راجعه قبل النشر.' : 'أُضيف النص كإعلان غير منشور. راجعه ثم انشر الأخبار.', ); }} |
| 284 | button | إضافة أول إعلان | disabled={!screenId \|\| busy} ; onClick={add} |
| 299 | label | نص الإعلان | — |
| 301 | textarea | "نص الخبر" / "مثال: اختبار الرياضيات يوم الأحد، الحصة الثانية." | value={i.text} ; disabled={busy} ; onChange={(e) => edit(i.id, { text: e.target.value })} |
| 312 | label | اسم المعلم · اختياري | — |
| 314 | input | "اسم المعلم" / "اسم المعلم" | type="text" ; value={i.teacher \|\| ''} ; disabled={busy} ; onChange={(e) => edit(i.id, { teacher: e.target.value })} |
| 324 | label | السنة الدراسية · اختياري | — |
| 326 | select | "السنة الدراسية للخبر" | value={i.year \|\| ''} ; disabled={busy} ; onChange={(e) => edit(i.id, { year: e.target.value \|\| undefined })} |
| 338 | label | ينتهي تلقائيًا · توقيت جدة | — |
| 340 | input | "انتهاء الخبر" | type="datetime-local" ; value={ i.expiresAt ? new Date(Date.parse(i.expiresAt) + 3 * 3600000) .toISOString() .slice(0, 16) : '' } ; disabled={busy} ; onChange={(e) => edit(i.id, { expiresAt: e.target.value ? new Date(e.target.value + ':00+03:00').toISOString() : undefined, }) } |
| 360 | label | إظهار الإعلان | — |
| 361 | input | — | type="checkbox" ; checked={i.enabled} ; disabled={busy} ; onChange={(e) => edit(i.id, { enabled: e.target.checked })} |
| 372 | button | {'تقديم الإعلان ' + (index + 1)} | disabled={busy \|\| index === 0} ; onClick={() => move(index, -1)} |
| 379 | button | {'تأخير الإعلان ' + (index + 1)} | disabled={busy \|\| index === settings.items.length - 1} ; onClick={() => move(index, 1)} |
| 386 | button | {'نسخ الإعلان ' + (index + 1)} | disabled={busy \|\| settings.items.length >= 30} ; onClick={() => change({ items: [ ...settings.items.slice(0, index + 1), { ...i, id: crypto.randomUUID() }, ...settings.items.slice(index + 1), ], }) } |
| 402 | button | {'حذف الإعلان ' + (index + 1)} / حذف | disabled={busy} ; onClick={() => change({ items: settings.items.filter((v) => v.id !== i.id) }) } |
| 444 | a | {item.source} ↗ | href={item.url} |
| 472 | summary | النص الإنجليزي الأصلي | — |
| 477 | button | {hidden ? <Check size={16} /> : <EyeOff size={16} />} {' '} {hidden ? 'إظهار على الشاشة' : 'إخفاء عن الشاشة'} | disabled={busy} ; onClick={() => change({ hiddenTechIds: hidden ? (settings.hiddenTechIds \|\| []).filter((id) => id !== item.id) : [...(settings.hiddenTechIds \|\| []), item.id].slice(-100), }) } |
| 529 | label | — | — |
| 534 | input | "إظهار شريط الأخبار" | type="checkbox" ; checked={settings.enabled} ; disabled={busy} ; onChange={(e) => change({ enabled: e.target.checked })} |
| 542 | label | — | — |
| 547 | input | "الأخبار التقنية التلقائية" | type="checkbox" ; checked={settings.apiEnabled} ; disabled={busy} ; onChange={(e) => change({ apiEnabled: e.target.checked })} |
| 555 | label | — | — |
| 560 | input | "الاقتباسات التقنية" | type="checkbox" ; checked={settings.quotesEnabled !== false} ; disabled={busy} ; onChange={(e) => change({ quotesEnabled: e.target.checked })} |
| 568 | label | — | — |
| 573 | input | "ترجمة الأخبار للعربية" | type="checkbox" ; checked={settings.translateArabic !== false} ; disabled={busy} ; onChange={(e) => change({ translateArabic: e.target.checked })} |
| 581 | label | مدة ظهور الخبر | — |
| 583 | input | "سرعة حركة الشريط" | type="range" ; value={settings.speed} ; disabled={busy} ; onChange={(e) => change({ speed: +e.target.value })} |
| 597 | label | وضوح خلفية الشريط | — |
| 599 | input | "وضوح خلفية الشريط" | type="range" ; value={settings.opacity ?? 56} ; disabled={busy} ; onChange={(e) => change({ opacity: +e.target.value })} |
| 612 | summary | أسئلة اليوم · ٦ من ٤٠ | — |
| 617 | a | مرجع للتوسع ↗ | href={q.url} |
| 630 | button | {busy ? 'جارٍ النشر…' : 'نشر الأخبار'} | disabled={busy \|\| !screenId \|\| settings.items.some((i) => !i.text.trim())} ; onClick={publish} |

### src/pages/Password.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 34 | form | {error && ( <p role="alert" className="login-error"> {error} </p> )} | onSubmit={submit} |
| 37 | label | كلمة المرور الحالية | — |
| 39 | input | "كلمة المرور الحالية" | type="password" ; value={current} ; onChange={(e) => setCurrent(e.target.value)} |
| 48 | label | كلمة المرور الجديدة | — |
| 50 | input | "كلمة المرور الجديدة" | type="password" ; value={password} ; onChange={(e) => setPassword(e.target.value)} |
| 61 | label | تأكيد كلمة المرور | — |
| 63 | input | "تأكيد كلمة المرور" | type="password" ; value={confirm} ; onChange={(e) => setConfirm(e.target.value)} |
| 77 | button | حفظ كلمة المرور | disabled={busy} |
| 80 | Link | العودة | to="/admin" |
| 81 | button | تسجيل الخروج | type="button" ; onClick={signOut} |

### src/pages/Tv.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 203 | div | {paired ? ( <TvErrorBoundary> <PreparedDisplay key={paired.screen.id} content={paired.post?.content \|\| initialContent} template={paired.screen.template} school={paired.school} large presentationContext={{ screenId: paired.screen.id, token: urlToken \|\| localStorage.getItem(TOKEN_KEY) \|\| '', }} /> </TvErrorBoundary> ) : ( <div className="tv-pairing"> <Monitor size={56} /> <h1>الشاشة اليومية</h1> {state?.status === 'pending' ? ( <> <p>افتح لوحة الإدارة من هاتفك، ثم «إعداد الشاشة»، وأدخل هذا الرمز:</p> <div className="pair-code" dir="ltr"> {state.code} </div> <small>ينتهي الرمز بعد ساعة. تبقى هذه الصفحة مفتوحة حتى يتم الربط.</small> </> ) : ( <p>{error \|\| 'جارٍ الاتصال…'}</p> )} </div> )} {paired && ( <TvErrorBoundary fallback={null}> <RemoteMediaReceiver key={paired.screen.id} screen={paired.screen.id} token={urlToken \|\| localStorage.getItem(TOKEN_KEY) \|\| ''} /> </TvErrorBoundary> )} {blackout && <div className="tv-blackout" aria-label="الشاشة مطفأة عن بُعد" />} {/* Presentations keep progress off the audience's screen; the phone shows it. */} {!['presentation', 'show'].includes(paired?.screen.template?.displayMode \|\| '') && ( <CacheStatusLine /> )} {settings && ( <div className="tv-settings"> <b>{online ? 'متصلة' : 'غير متصلة · تُعرض آخر شاشة محفوظة'}</b> {blackout && ( <button onClick={() => { try { localStorage.setItem(BLACKOUT_KEY, '0'); } catch {} setBlackout(false); }} > إلغاء الشاشة السوداء </button> )} {paired && <span>{paired.screen.name}</span>} <button onClick={() => void reloadDisplay()}>تحديث الموقع وإعادة تحميل الشاشة</button> <button onClick={() => { if (!confirm('مسح ملفات الوسائط المحفوظة على هذا الجهاز؟ ستحتاج إلى تنزيلها مجددًا.')) return; void clearShowCache() .then(() => location.reload()) .catch(() => alert('تعذر مسح ذاكرة الوسائط.')); }} > مسح ذاكرة قوائم الوسائط على هذا الجهاز </button> <button onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen() } > تبديل ملء الشاشة </button> <button onClick={() => { if (confirm('إلغاء ربط هذا التلفزيون؟')) { localStorage.removeItem(TOKEN_KEY); location.reload(); } }} > إلغاء الربط </button> <button onClick={stopDisplay} className={'danger ' + (confirmStop ? 'armed' : '')}> {confirmStop ? 'اضغط مرة أخرى للتأكيد' : 'إيقاف العرض'} </button> {closeHint && ( <small>لم يسمح المتصفح بالإغلاق من الصفحة. اضغط Alt+F4 أو شغّل Stop-TV.bat.</small> )} <button onClick={() => { setSettings(false); setConfirmStop(false); }} > إغلاق القائمة </button> </div> )} | onDoubleClick={() => setSettings((v) => !v)} |
| 255 | DisplayControls | — | — |
| 260 | button | إلغاء الشاشة السوداء | onClick={() => { try { localStorage.setItem(BLACKOUT_KEY, '0'); } catch {} setBlackout(false); }} |
| 272 | button | تحديث الموقع وإعادة تحميل الشاشة | onClick={() => void reloadDisplay()} |
| 273 | button | مسح ذاكرة قوائم الوسائط على هذا الجهاز | onClick={() => { if (!confirm('مسح ملفات الوسائط المحفوظة على هذا الجهاز؟ ستحتاج إلى تنزيلها مجددًا.')) return; void clearShowCache() .then(() => location.reload()) .catch(() => alert('تعذر مسح ذاكرة الوسائط.')); }} |
| 284 | button | تبديل ملء الشاشة | onClick={() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen() } |
| 293 | button | إلغاء الربط | onClick={() => { if (confirm('إلغاء ربط هذا التلفزيون؟')) { localStorage.removeItem(TOKEN_KEY); location.reload(); } }} |
| 303 | button | {confirmStop ? 'اضغط مرة أخرى للتأكيد' : 'إيقاف العرض'} | onClick={stopDisplay} |
| 309 | button | إغلاق القائمة | onClick={() => { setSettings(false); setConfirmStop(false); }} |

### src/pages/Users.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 44 | Link | الإدارة | to="/admin" |
| 55 | label | اسم المستخدم | — |
| 57 | input | "اسم المستخدم الجديد" | value={username} ; onChange={(e) => setUsername(e.target.value)} |
| 65 | label | كلمة المرور | — |
| 67 | input | "كلمة المرور الجديدة" | type="password" ; value={password} ; onChange={(e) => setPassword(e.target.value)} |
| 82 | label | {label} | — |
| 83 | input | — | type="checkbox" ; checked={rights[key]} ; onChange={(e) => setRights((p) => ({ ...p, [key]: e.target.checked }))} |
| 91 | button | إنشاء الحساب | disabled={busy \|\| !username.trim() \|\| password.length < 8} ; onClick={() => action({ action: 'create', username, password, permissions: rights })} |
| 134 | label | {label} | — |
| 135 | input | — | type="checkbox" ; checked={rights[key]} ; disabled={busy \|\| (user.owner && key === 'admin')} ; onChange={(e) => setRights((p) => ({ ...p, [key]: e.target.checked }))} |
| 144 | label | الحساب مفعّل | — |
| 145 | input | — | type="checkbox" ; checked={active} ; disabled={busy \|\| user.owner} ; onChange={(e) => setActive(e.target.checked)} |
| 153 | label | كلمة مرور جديدة · اختياري | — |
| 155 | input | — | type="password" ; value={password} ; onChange={(e) => setPassword(e.target.value)} |
| 162 | button | حفظ صلاحيات الحساب | disabled={busy \|\| (password.length > 0 && password.length < 8)} ; onClick={async () => { await save({ action: 'update', id: user.id, permissions: rights, active, password }); setPassword(''); }} |

### src/pages/admin/Admin.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 70 | button | إعادة المحاولة | onClick={() => void refresh()} |
| 128 | a | انتقل إلى المحتوى | href="#studio-content" |
| 133 | a | — | href="/admin" |
| 147 | button | {item.label === 'المزيد' && !!data?.schedule.length && ( <small aria-hidden="true">{data.schedule.length}</small> )} | onClick={() => navigate( item.label === 'المزيد' ? 'المزيد' : remembered.current[item.label] \|\| item.tabs[0], ) } |
| 170 | summary | "الحساب" | — |
| 176 | a | الحسابات والصلاحيات | href="/users" |
| 177 | a | تغيير كلمة المرور | href="/password" |
| 178 | button | تسجيل الخروج | onClick={() => void signOut()} |
| 195 | button | إعادة المحاولة | onClick={() => void reload()} |
| 200 | button | المزيد | onClick={() => navigate('المزيد')} |
| 220 | label | — | — |
| 226 | select | "الشاشة المحددة" / {data?.screens.map((screen) => ( <option value={screen.id} key={screen.id}> {screen.name} </option> ))} | value={data?.screen.id \|\| ''} ; disabled={!data \|\| busy} ; onChange={(event) => selectScreen(event.target.value)} |
| 240 | button | "فتح مراقبة الشاشة" / {status} / {status} | type="button" ; onClick={() => navigate('التحكم')} |
| 256 | button | "معاينة المحتوى المنشور" / "معاينة المحتوى المنشور" | type="button" ; disabled={!data} ; onClick={() => setModal('published-preview')} |
| 270 | button | ربط جهاز | disabled={!data \|\| busy} ; onClick={() => setModal('pair')} |
| 278 | a | "فتح صفحة التلفزيون" | href="/tv" |
| 294 | button | {sectionLabels[item] \|\| item} | onClick={() => navigate(item)} |
| 318 | button | {item.tab === 'الجدولة' && !!data.schedule.length && ( <em>{data.schedule.length}</em> )} | onClick={() => navigate(item.tab)} |
| 337 | a | — | href="/news" |
| 353 | RemoteMediaPanel | — | — |
| 358 | CustomDaysEditor | — | — |
| 362 | label | — | — |
| 364 | select | — | value={tab} ; onChange={(event) => setTab(event.target.value === 'السجل' ? 'السجل' : 'الجدولة') } |

### src/pages/admin/AssistantTab.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 356 | label | — | — |
| 358 | select | "نموذج ChatGPT" / {models.map((item) => ( <option key={item.id} value={item.id}> {item.name} </option> ))} | value={model} ; disabled={busy} ; onChange={(e) => setModel(e.target.value)} |
| 373 | button | Continue with ChatGPT | disabled={busy \|\| status?.pending} ; onClick={() => void connect()} |
| 381 | button | محادثة جديدة | disabled={busy \|\| !turns.length} ; onClick={() => { startNew(); setFiles([]); setText(''); setError(''); }} |
| 395 | label | المحادثات المحفوظة | — |
| 397 | select | "المحادثات المحفوظة" / {conversations.map((conversation) => ( <option key={conversation.id} value={conversation.id}> {conversation.title} </option> ))} | value={currentId} ; disabled={busy} ; onChange={(event) => { select(event.target.value); setFiles([]); setError(''); }} |
| 415 | summary | الحساب والخصوصية | — |
| 426 | a | إدارة استخدام ChatGPT ↗ | href="https://chatgpt.com/settings/usage" |
| 430 | button | فصل الحساب | disabled={busy} ; onClick={() => { setBusy(true); void request<Connection>({ action: 'disconnect' }) .then((next) => { setStatus(next); setModels([]); setModel(''); setFiles([]); }) .catch((e) => setError(e.message)) .finally(() => setBusy(false)); }} |
| 473 | button | {prompt} | onClick={() => setText(prompt)} |
| 483 | button | "نسخ الرسالة" / {copied === index ? <Check size={15} /> : <Copy size={15} />} | type="button" ; onClick={() => { void navigator.clipboard .writeText(turn.content) .then(() => { setCopied(index); setTimeout(() => setCopied(null), 2000); }) .catch(() => setError('تعذر النسخ في هذا المتصفح.')); }} |
| 505 | ScheduleReview | — | disabled={busy} ; onSave={() => void saveSchedule(index)} |
| 566 | button | {turn.applied ? 'تم التطبيق على المسودة' : 'تطبيق على المسودة'} | disabled={busy \|\| turn.applied \|\| turn.baseline !== baseline} ; onClick={() => apply(index)} |
| 597 | form | — | onSubmit={(event) => { event.preventDefault(); void send(); }} |
| 604 | label | طلبك للمساعد | htmlFor="assistant-question" |
| 607 | textarea | "ارفع جدول الإذاعة أو اكتب ما تريد تغييره…" / "assistant-question" | value={text} ; disabled={busy} ; onChange={(event) => setText(event.target.value)} ; onKeyDown={(event) => { if ( event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia('(min-width: 850px)').matches ) { event.preventDefault(); void send(); } }} |
| 628 | button | — | type="button" ; disabled={busy} ; onClick={() => setFiles((previous) => previous.filter((_, j) => j !== i))} |
| 644 | label | إرفاق ملفات | — |
| 646 | input | — | type="file" ; disabled={busy} ; accept=".pdf,.txt,.csv,.docx,.xlsx,.pptx,.png,.jpg,.jpeg,.webp" ; onChange={(event) => { const selected = Array.from(event.target.files \|\| []); event.target.value = ''; if ( selected.length > 2 \|\| selected.reduce((total, file) => total + file.size, 0) > 6 * 1024 * 1024 ) { setError('اختر ملفين على الأكثر، بمجموع لا يتجاوز 6 ميغابايت.'); return; } setFiles(selected); }} |
| 667 | button | إرسال | disabled={busy \|\| !status?.sharing \|\| !model \|\| (!text.trim() && !files.length)} |

### src/pages/admin/BackgroundAudioEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 49 | input | — | type="file" ; accept=".mp3,.m4a,.wav,.ogg,.flac" ; onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} |
| 70 | button | إزالة | type="button" ; onClick={() => edit('backgroundAudio', undefined)} |
| 81 | button | {busy ? 'جارٍ الرفع…' : audio ? 'تغيير ملف الصوت' : 'رفع ملف صوت من الجوال'} | type="button" ; disabled={busy} ; onClick={() => file.current?.click()} |
| 90 | input | "رابط صوت مباشر أو Drive" / "رابط Google Drive أو MP3" | type="url" ; value={link} ; onChange={(e) => setLink(e.target.value)} |
| 98 | button | استخدام الرابط | type="button" ; disabled={busy \|\| !link.trim()} ; onClick={() => { const parsed = mediaLink(link, 'audio'); if (!parsed \|\| parsed.kind !== 'audio') { setMessage('أدخل رابط ملف صوت HTTPS مباشر مثل MP3، أو رابط Drive عام.'); return; } edit('backgroundAudio', { ...audio, url: parsed.url, name: parsed.drive ? 'صوت Google Drive' : 'صوت من رابط مباشر', }); setLink(''); setMessage('تم اختيار الصوت. انشر المحتوى لتطبيقه.'); }} |
| 122 | label | تشغيل تلقائي على التلفزيون | — |
| 123 | input | — | type="checkbox" ; checked={audio.autoplay !== false} ; onChange={(e) => set({ autoplay: e.target.checked })} |
| 130 | label | تكرار الصوت باستمرار | — |
| 131 | input | — | type="checkbox" ; checked={audio.loop !== false} ; onChange={(e) => set({ loop: e.target.checked })} |
| 138 | label | مستوى الصوت | — |
| 140 | input | "مستوى صوت الخلفية" | type="range" ; value={Math.round((audio.volume ?? 0.5) * 100)} ; onChange={(e) => set({ volume: Number(e.target.value) / 100 })} |
| 150 | label | معاينة على هذا الجهاز | — |

### src/pages/admin/CropEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 25 | label | {title} · {crop[key]} ٪ | — |
| 27 | input | {label + ' · ' + title} | type="range" ; value={crop[key]} ; onChange={(event) => onChange({ ...crop, [key]: +event.target.value })} |
| 37 | button | استعادة القص | type="button" ; onClick={() => onChange({ x: 50, y: 50, zoom: 100 })} |

### src/pages/admin/CustomDaysEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 94 | button | رفع تصميم HTML | disabled={busy} ; onClick={() => input.current?.click()} |
| 97 | button | إضافة نبض | disabled={busy} ; onClick={() => void import('@/assets/custom-days/nabd.html?raw').then(({ default: nabd }) => add(nabd, 'نبض — اليوم العالمي للسكري'), ) } |
| 108 | input | — | type="file" ; accept=".html,.htm,text/html" ; onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }} |
| 123 | label | التصميم | — |
| 125 | select | "تصميم المناسبة" / {days.map((item) => ( <option key={item.id} value={item.id}> {item.name} </option> ))} | value={day.id} ; onChange={(e) => setSelected(e.target.value)} |
| 137 | label | اسم التصميم | — |
| 139 | input | — | value={day.name} ; onChange={(e) => patch({ name: e.target.value })} |
| 145 | label | تاريخ المناسبة | — |
| 147 | input | — | type="date" ; value={day.date} ; onChange={(e) => patch({ date: e.target.value })} |
| 153 | label | تفعيل لهذا اليوم | — |
| 154 | input | — | type="checkbox" ; checked={day.enabled} ; onChange={(e) => patch({ enabled: e.target.checked })} |
| 161 | label | عنوان المناسبة | — |
| 163 | input | — | value={day.title} ; onChange={(e) => patch({ title: e.target.value })} |
| 169 | label | شعار المناسبة | — |
| 171 | input | — | value={day.subtitle} ; onChange={(e) => patch({ subtitle: e.target.value })} |
| 177 | label | وصف المناسبة | — |
| 179 | textarea | — | value={day.body} ; onChange={(e) => patch({ body: e.target.value })} |
| 185 | label | إظهار الساعة والتاريخ | — |
| 186 | input | — | type="checkbox" ; checked={day.clock} ; onChange={(e) => patch({ clock: e.target.checked })} |
| 193 | label | إظهار لوحة التميز الحالية | — |
| 194 | input | — | type="checkbox" ; checked={day.leaderboard} ; onChange={(e) => patch({ leaderboard: e.target.checked })} |
| 202 | label | {['حجم نص المناسبة', 'حجم الساعة', 'حجم هوية المدرسة'][index]} | — |
| 204 | input | — | type="range" ; value={day[key] ?? 100} ; onChange={(e) => patch({ [key]: Number(e.target.value) })} |
| 217 | label | { [ 'موضع اللوحة أفقيًا ٪', 'موضع اللوحة عموديًا ٪', 'عرض اللوحة ٪', 'ارتفاع اللوحة ٪', ][index] } | — |
| 226 | input | — | type="range" ; value={day[key]} ; onChange={(e) => patch({ [key]: Number(e.target.value) })} |
| 250 | button | حفظ تصاميم المناسبات | disabled={busy} ; onClick={() => void save()} |
| 253 | button | حذف التصميم | disabled={busy} ; onClick={() => { if (confirm('حذف هذا التصميم من الإعدادات؟ احفظ لتطبيق الحذف.')) change(days.filter((item) => item.id !== day.id)); }} |
| 267 | summary | إعداد ملف HTML مخصص | — |

### src/pages/admin/DailyMediaEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 10 | label | رابط صورة / GIF / فيديو للشاشة اليومية | — |
| 12 | input | "رابط وسائط الشاشة اليومية" | type="url" ; value={link} ; onChange={(event) => setLink(event.target.value)} |
| 20 | button | استخدام رابط الشاشة اليومية | type="button" ; disabled={busy} ; onClick={() => { const parsed = mediaLink(link); if (!parsed \|\| parsed.kind === 'audio') { setMessage('استخدم رابط HTTPS لصورة أو GIF أو فيديو، أو رابط Drive لفيديو عام.'); return; } edit('image', parsed.url); edit( 'imageType', /\.(gif\|png\|jpe?g\|webp)(?:[?#]\|$)/i.test(parsed.url) ? 'image' : 'video', ); setMessage('تم اختيار الوسائط. انشرها لتظهر في مكان الصورة اليومية.'); }} |

### src/pages/admin/DisplayModes.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 38 | div | "نوع العرض" / {modes.map(([id, name, description, Icon]) => ( <button key={id} type="button" role="radio" aria-checked={(template.displayMode \|\| 'daily') === id} disabled={busy \|\| !data} className={ 'mode-card ' + ((template.displayMode \|\| 'daily') === id ? 'selected' : '') } onClick={() => setTemplate((t) => withDisplayMode(t, id))} onKeyDown={(event) => { if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return; event.preventDefault(); const next = (modes.findIndex(([key]) => key === id) + (['ArrowLeft', 'ArrowDown'].includes(event.key) ? 1 : -1) + modes.length) % modes.length; setTemplate((t) => withDisplayMode(t, modes[next][0])); event.currentTarget .parentElement!.querySelectorAll<HTMLButtonElement>('[role="radio"]') [next].focus(); }} > <span className="mode-icon"> <Icon size={25} /> </span> <span> <b>{name}</b> <small>{description}</small> </span> <i aria-hidden="true" /> </button> ))} | role="radiogroup" |
| 40 | button | — | type="button" ; role="radio" ; disabled={busy \|\| !data} ; onClick={() => setTemplate((t) => withDisplayMode(t, id))} ; onKeyDown={(event) => { if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return; event.preventDefault(); const next = (modes.findIndex(([key]) => key === id) + (['ArrowLeft', 'ArrowDown'].includes(event.key) ? 1 : -1) + modes.length) % modes.length; setTemplate((t) => withDisplayMode(t, modes[next][0])); event.currentTarget .parentElement!.querySelectorAll<HTMLButtonElement>('[role="radio"]') [next].focus(); }} |
| 79 | RotationEditor | — | — |
| 80 | label | — | — |
| 81 | input | "انتقال بشعار المدرسة" | type="checkbox" ; checked={template.modeTransitions !== false} ; disabled={busy \|\| !data} ; onChange={(e) => setTemplate((t) => ({ ...t, modeTransitions: e.target.checked }))} |
| 106 | button | تطبيق على الشاشة | disabled={busy \|\| !data} ; onClick={saveDesign} |
| 123 | div | "نوع وسائط ملء الشاشة" | role="tablist" |
| 128 | button | صورة واحدة / فيديو | type="button" ; role="tab" ; disabled={busy} ; aria-selected={!multiple} ; onClick={() => setTemplate((t) => withDisplayMode(t, 'media'))} |
| 137 | button | صور متعددة · عرض شرائح | type="button" ; role="tab" ; disabled={busy} ; aria-selected={multiple} ; onClick={() => setTemplate((t) => withDisplayMode(t, 'slideshow'))} |
| 148 | SlideshowEditor | — | — |
| 148 | MediaEditor | — | — |

### src/pages/admin/HistoryTab.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 20 | button | استعادة | onClick={() => { setContent(h.content); setTab('الرئيسية'); notify('تمت استعادة الشاشة السابقة كمسودة. انشرها عندما تكون جاهزة.'); }} |

### src/pages/admin/HomeTab.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 60 | button | تغيير نوع العرض | onClick={() => setTab('طريقة العرض')} |
| 63 | ShowEditor | — | — |
| 75 | button | تغيير نوع العرض | onClick={() => setTab('طريقة العرض')} |
| 89 | button | "معاينة المسودة" | type="button" ; onClick={() => setModal('preview')} |
| 106 | PresentationEditor | — | — |
| 107 | MediaOnlyEditor | — | — |
| 109 | summary | صوت الخلفية | — |
| 113 | BackgroundAudioEditor | — | — |
| 124 | button | "تكبير المعاينة" | onClick={() => setModal('preview')} |
| 160 | button | تعديل التصميم | onClick={() => setTab(mode === 'loop' ? 'خلفية الحصص' : 'القوالب')} |
| 188 | button | حفظ المسودة | disabled={!data \|\| busy} ; onClick={() => run(() => api.saveDraft(data!.screen.id, content), 'تم حفظ المسودة.')} |
| 196 | button | {busy ? 'جارٍ الحفظ…' : 'نشر على الشاشة'} | disabled={!data \|\| busy \|\| !ready} ; onClick={publishScreen} |

### src/pages/admin/LoopCanvas.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 77 | div | {'نص: ' + t.text.slice(0, 30)} | role="group" ; onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const bounds = root.current!.getBoundingClientRect(); textDrag.current = { id: t.id, mode: (e.target as HTMLElement).dataset.resize ? 'resize' : 'move', x: e.clientX, y: e.clientY, start: t, width: bounds.width, height: bounds.height, boxHeight: Math.max(1, h), }; }} ; onPointerMove={(e) => { const d = textDrag.current; if (!d \|\| d.id !== t.id) return; const dx = ((e.clientX - d.x) / d.width) * 100; const dy = ((e.clientY - d.y) / d.height) * 100; const clamp = (v: number, a: number, b: number) => Math.round(Math.max(a, Math.min(b, v)) * 10) / 10; if (d.mode === 'move') changeText(t.id, { x: clamp(d.start.x + dx, -20, 100), y: clamp(d.start.y + dy, -5, 100), }); else changeText(t.id, { width: clamp(d.start.width + dx, 5, 100), size: clamp(d.start.size * (1 + dy / d.boxHeight), 0.8, 14), }); }} ; onPointerUp={() => (textDrag.current = null)} ; onPointerCancel={() => (textDrag.current = null)} |
| 150 | div | {'تصميم: ' + b.name} | role="group" ; onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); const bounds = root.current!.getBoundingClientRect(); htmlDrag.current = { id: b.id, mode: (e.target as HTMLElement).dataset.resize ? 'resize' : 'move', x: e.clientX, y: e.clientY, start: b, width: bounds.width, height: bounds.height, }; }} ; onPointerMove={(e) => { const d = htmlDrag.current; if (!d \|\| d.id !== b.id) return; const dx = ((e.clientX - d.x) / d.width) * 100; const dy = ((e.clientY - d.y) / d.height) * 100; const clamp = (v: number, a: number, z: number) => Math.round(Math.max(a, Math.min(z, v)) * 10) / 10; if (d.mode === 'move') changeHtml(b.id, { x: clamp(d.start.x + dx, -50, 100), y: clamp(d.start.y + dy, -50, 100), }); else changeHtml(b.id, { w: clamp(d.start.w + dx, 5, 150), h: clamp(d.start.h + dy, 5, 150), }); }} ; onPointerUp={() => (htmlDrag.current = null)} ; onPointerCancel={() => (htmlDrag.current = null)} |
| 224 | div | {loopElements[key]} | role="group" ; onClick={() => setSelected(key)} ; onKeyDown={(e) => { if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); update(key, { ...p, x: p.x + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0), y: p.y + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0), }); }} ; onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); setSelected(key); e.currentTarget.setPointerCapture(e.pointerId); const bounds = root.current!.getBoundingClientRect(); drag.current = { key, mode: (e.target as HTMLElement).dataset.resize ? 'resize' : 'move', x: e.clientX, y: e.clientY, rect: p, width: bounds.width, height: bounds.height, }; }} ; onPointerMove={(e) => { const d = drag.current; if (!d \|\| d.key !== key) return; const dx = ((e.clientX - d.x) / d.width) * 100; const dy = ((e.clientY - d.y) / d.height) * 100; update( key, d.mode === 'move' ? { ...d.rect, x: d.rect.x + dx, y: d.rect.y + dy } : { ...d.rect, w: d.rect.w + dx, h: d.rect.h + dy }, ); }} ; onPointerUp={() => { drag.current = null; }} ; onPointerCancel={() => { drag.current = null; }} |
| 298 | button | {editing ? 'إنهاء التحريك' : 'تحريك وتكبير باللمس'} | type="button" ; onClick={() => (editing ? setEditing(false) : begin())} |
| 305 | button | استعادة توزيع العناصر | type="button" ; onClick={() => { setEditing(false); setTemplate((t) => ({ ...t, loopPositions: undefined })); }} |
| 318 | label | تكبير مساحة التحريك · {zoom} × | — |
| 320 | input | "تكبير مساحة التحريك" | type="range" ; value={zoom} ; onChange={(e) => setZoom(+e.target.value)} |
| 334 | label | العنصر | — |
| 336 | select | "العنصر المتحرك" / {(Object.keys(loopElements) as LoopElement[]) .filter( (key) => template.loopPositions?.[key] && root.current?.querySelector(loopSelectors[key]), ) .map((key) => ( <option key={key} value={key}> {loopElements[key]} </option> ))} | value={selected} ; onChange={(e) => setSelected(e.target.value as LoopElement)} |
| 356 | label | {{ x: 'الموقع الأفقي', y: 'الموقع الرأسي', w: 'العرض', h: 'الارتفاع' }[axis]} · {' '} {Math.round(r[axis])} % | — |
| 359 | input | {loopElements[selected] + ' ' + axis} | type="range" ; value={r[axis]} ; onChange={(e) => update(selected, { ...r, [axis]: +e.target.value })} |

### src/pages/admin/LoopLayoutPicker.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 21 | button | {'توزيع ' + layout.name} | type="button" ; aria-pressed={(template.loopLayout \|\| 'classic') === layout.id} ; onClick={() => onChange(layout.id)} |

### src/pages/admin/LoopTab.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 38 | select | {label + ' — الساعة'} / {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((v) => ( <option key={v}>{v}</option> ))} | value={hour} ; onChange={(e) => onChange(e.target.value + ':' + minute)} |
| 48 | select | {label + ' — الدقيقة'} / {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((v) => ( <option key={v}>{v}</option> ))} | value={minute} ; onChange={(e) => onChange(hour + ':' + e.target.value)} |
| 125 | SettingsSection | "التوزيع والقوالب" | — |
| 126 | SavedLayouts | — | — |
| 127 | LoopLayoutPicker | — | onChange={(id) => setTemplate((t) => ({ ...t, loopLayout: id, loopPositions: undefined, loopHidePhoto: loopLayout(id).showPhoto === false \|\| id === 'no-photo' \|\| id === 'no-photo-reverse', })) } |
| 141 | label | بدون صورة في الوسط | — |
| 142 | input | "إخفاء صور الوسط" | type="checkbox" ; checked={!!template.loopHidePhoto} ; onChange={(e) => setTemplate((t) => ({ ...t, loopHidePhoto: e.target.checked }))} |
| 151 | SettingsSection | "الألوان" | — |
| 155 | button | {'لوحة ' + p.name} | type="button" ; onClick={() => setTemplate((t) => ({ ...t, background: p.colors.background, color: p.colors.text, accent: p.colors.accent, loopAppearance: { ...p.colors }, })) } |
| 208 | label | {label} | — |
| 210 | input | {label} | type="color" ; value={loopAppearance(template.loopAppearance)[key]} ; onChange={(e) => setTemplate((t) => ({ ...t, loopAppearance: { ...loopAppearance(t.loopAppearance), [key]: e.target.value, }, ...(key === 'background' ? { background: e.target.value } : key === 'text' ? { color: e.target.value } : key === 'accent' ? { accent: e.target.value } : {}), })) } |
| 233 | button | استعادة ألوان المدرسة | onClick={() => setTemplate((t) => ({ ...t, background: defaultLoopAppearance.background, color: defaultLoopAppearance.text, accent: defaultLoopAppearance.accent, loopAppearance: { ...defaultLoopAppearance }, })) } |
| 249 | SettingsSection | "نصوص مخصصة" | — |
| 250 | TextBlocksEditor | — | — |
| 252 | SettingsSection | "إظهار وإخفاء العناصر" | — |
| 255 | label | {label} | — |
| 256 | input | {'إظهار ' + label} | type="checkbox" ; checked={!(template.loopHidden \|\| []).includes(id)} ; onChange={(e) => setTemplate((t) => { const hidden = new Set(t.loopHidden \|\| []); if (e.target.checked) hidden.delete(id); else hidden.add(id); return { ...t, loopHidden: [...hidden] }; }) } |
| 273 | button | إظهار كل العناصر | type="button" ; onClick={() => setTemplate((t) => ({ ...t, loopHidden: [] }))} |
| 281 | SettingsSection | "تنويعات خلفية الحصص" / {template.loopBackdrop === 'html' && <HtmlWallpaperEditor />} | — |
| 282 | label | نمط الخلفية | — |
| 284 | select | "نمط خلفية الحصص" / {( [ ['waves', 'الخطوط المتحركة الأصلية'], ['zigzag', 'خلفية المدرسة المتحركة (تتلون مع اللوحة)'], ['school-video', 'فيديو شاشة البداية (شعار المدرسة)'], ['html', 'تصميم HTML مخصص (ارفع قالبك)'], ['aurora', 'شفق ناعم'], ['dots', 'نقاط هادئة'], ['grid', 'شبكة تقنية'], ['orbits', 'دوائر مدارية'], ['plain', 'خلفية بسيطة'], ] as const ).map(([id, label]) => ( <option key={id} value={id}> {label} </option> ))} | value={template.loopBackdrop \|\| 'waves'} ; onChange={(e) => setTemplate((t) => ({ ...t, loopBackdrop: e.target.value as typeof t.loopBackdrop, })) } |
| 313 | HtmlWallpaperEditor | — | — |
| 314 | label | مظهر البطاقات | — |
| 316 | select | "مظهر بطاقات الحصص" | value={template.loopCardStyle \|\| 'soft'} ; onChange={(e) => setTemplate((t) => ({ ...t, loopCardStyle: e.target.value as typeof t.loopCardStyle, })) } |
| 332 | SettingsSection | "إضافات الشاشة" / {( [ ['topic', 'بطاقة موضوع اليوم'], ['announcement', 'بطاقة إعلان المدرسة'], ['qr', 'رمز QR من محتوى اليوم'], ['schedule', 'جدول حصص اليوم'], ['hijri', 'التاريخ الهجري'], ] as const ).map(([key, label]) => ( <label key={key}> <input type="checkbox" aria-label={label} checked={!!template.loopExtras?.[key]} onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, [key]: e.target.checked }, })) } /> {label} </label> ))} {template.loopExtras?.announcement && ( <> <label> عنوان الإعلان <input maxLength={80} value={template.loopExtras.announcementTitle \|\| ''} onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, announcementTitle: e.target.value }, })) } /> </label> <label> نص الإعلان <textarea maxLength={240} value={template.loopExtras.announcementText \|\| ''} onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, announcementText: e.target.value }, })) } /> </label> </> )} {template.loopExtras?.qr && ( <label> عنوان رمز QR <input maxLength={60} value={template.loopExtras.qrLabel \|\| ''} onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, qrLabel: e.target.value }, })) } /> </label> )} {template.loopLayout && template.loopLayout !== 'classic' && ( <p className="field-hint"> التوزيع الجاهز يحدد أحجام العناصر لمنع التداخل. اختر التوزيع الأصلي لاستخدام منزلقات الأحجام بحرية. </p> )} | — |
| 345 | label | {label} | — |
| 346 | input | {label} | type="checkbox" ; checked={!!template.loopExtras?.[key]} ; onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, [key]: e.target.checked }, })) } |
| 362 | label | عنوان الإعلان | — |
| 364 | input | — | value={template.loopExtras.announcementTitle \|\| ''} ; onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, announcementTitle: e.target.value }, })) } |
| 375 | label | نص الإعلان | — |
| 377 | textarea | — | value={template.loopExtras.announcementText \|\| ''} ; onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, announcementText: e.target.value }, })) } |
| 391 | label | عنوان رمز QR | — |
| 393 | input | — | value={template.loopExtras.qrLabel \|\| ''} ; onChange={(e) => setTemplate((t) => ({ ...t, loopExtras: { ...t.loopExtras, qrLabel: e.target.value }, })) } |
| 405 | button | استعادة الخلفية المتحركة | onClick={() => setTemplate((t) => ({ ...t, slideshow: t.slideshow ? { ...t.slideshow, enabled: false } : undefined, })) } |
| 419 | SlideshowEditor | — | — |
| 427 | SettingsSection | "حجم الكتابة" / {( [ ['clockTextScale', 'حجم نص الساعة والحصة'], ['boardTextScale', 'حجم نص لوحة التميز'], ] as const ).map(([key, label]) => ( <label key={key}> {label} · {template[key] ?? 100}% <input aria-label={label} type="range" min="60" max="180" step="5" value={template[key] ?? 100} onChange={(event) => setTemplate((t) => ({ ...t, [key]: Number(event.target.value) })) } /> </label> ))} | — |
| 438 | label | {label} · {template[key] ?? 100} % | — |
| 440 | input | {label} | type="range" ; value={template[key] ?? 100} ; onChange={(event) => setTemplate((t) => ({ ...t, [key]: Number(event.target.value) })) } |
| 453 | button | إعادة حجم النص إلى ١٠٠٪ | type="button" ; onClick={() => setTemplate((t) => ({ ...t, clockTextScale: 100, boardTextScale: 100 })) } |
| 463 | SettingsSection | "أحجام عناصر الشاشة" | — |
| 468 | label | حجم الساعة والحصة · {template.clockScale ?? 100} % | — |
| 470 | input | "حجم الساعة والحصة" | type="range" ; value={template.clockScale ?? 100} ; disabled={!!template.loopLayout && template.loopLayout !== 'classic'} ; onChange={(e) => setTemplate((t) => ({ ...t, clockScale: +e.target.value }))} |
| 480 | label | حجم لوحة التميز · {template.boardScale ?? 100} % | — |
| 482 | input | "حجم لوحة التميز" | type="range" ; value={template.boardScale ?? 100} ; disabled={!!template.loopLayout && template.loopLayout !== 'classic'} ; onChange={(e) => setTemplate((t) => ({ ...t, boardScale: +e.target.value }))} |
| 492 | label | عرض صورة الوسط · {template.centerPhoto?.width ?? 34} % | — |
| 494 | input | "عرض صورة الوسط" | type="range" ; value={template.centerPhoto?.width ?? 34} ; disabled={!!template.loopLayout && template.loopLayout !== 'classic'} ; onChange={(e) => setTemplate((t) => ({ ...t, centerPhoto: { ...t.centerPhoto, width: +e.target.value }, })) } |
| 510 | button | صورة كبيرة وبطاقات أصغر | onClick={() => setTemplate((t) => ({ ...t, clockScale: 70, boardScale: 70, centerPhoto: { ...t.centerPhoto, width: 50 }, })) } |
| 523 | button | استعادة الأحجام | onClick={() => setTemplate((t) => ({ ...t, clockScale: 100, boardScale: 100, centerPhoto: { ...t.centerPhoto, width: 34 }, })) } |
| 538 | SettingsSection | "شكل صور الوسط" | — |
| 539 | label | نسبة أبعاد الصورة | — |
| 541 | select | "نسبة أبعاد صور الوسط" / {['16:9', '4:3', '3:2', '1:1', '9:16'].map((r) => ( <option key={r} value={r}> {r} </option> ))} | value={template.centerPhoto?.ratio \|\| '16:9'} ; disabled={template.centerPhoto?.shape === 'circle'} ; onChange={(e) => setTemplate((t) => ({ ...t, centerPhoto: { ...t.centerPhoto, ratio: e.target.value }, })) } |
| 559 | label | شكل الإطار | — |
| 561 | select | "شكل صور الوسط" | value={template.centerPhoto?.shape \|\| 'rounded'} ; onChange={(e) => setTemplate((t) => ({ ...t, centerPhoto: { ...t.centerPhoto, shape: e.target.value }, })) } |
| 578 | SettingsSection | "وضع الشاشة" | — |
| 579 | label | حجم واجهة خلفية الحصص · {template.loopScale \|\| 100} % | — |
| 581 | input | "حجم واجهة خلفية الحصص" | type="range" ; value={template.loopScale \|\| 100} ; onChange={(e) => setTemplate((t) => ({ ...t, loopScale: +e.target.value }))} |
| 594 | label | ما الذي يظهر على التلفزيون؟ | — |
| 596 | select | "وضع الشاشة" | value={template.displayMode \|\| 'daily'} ; onChange={(e) => setTemplate((t) => withDisplayMode(t, e.target.value as 'daily' \| 'loop' \| 'media' \| 'slideshow'), ) } |
| 612 | label | اسم المدرسة في الخلفية | — |
| 614 | input | — | value={ template.loopSchoolName ?? (template.loopBranding === 'school' ? (data?.school.name ?? defaultLoopSchoolName) : defaultLoopSchoolName) } ; onChange={(e) => setTemplate((t) => ({ ...t, loopSchoolName: e.target.value }))} |
| 625 | label | شعارات الخلفية | — |
| 627 | select | "شعارات الخلفية" | value={template.loopBranding \|\| 'paired'} ; onChange={(e) => setTemplate((t) => ({ ...t, loopBranding: e.target.value as 'paired' \| 'school', })) } |
| 642 | SettingsSection | "لوحة التميز" / {board.source === 'qudrat-pro' && ( <QudratProSettings board={board} onChange={setBoard} /> )} {board.source !== 'qudrat-pro' && ( <> <label> عنوان اللوحة <input maxLength={70} value={board.title} onChange={(e) => setBoard({ title: e.target.value })} placeholder="أفضل طلاب الأسبوع في الدرجات" /> </label> <label> العبارة التعريفية <input maxLength={120} value={board.subtitle} onChange={(e) => setBoard({ subtitle: e.target.value })} /> </label> <div className="board-style-tabs" role="tablist" aria-label="نمط لوحة التميز"> {( [ ['classic', 'القائمة الحالية'], ['solo', 'طالب واحد'], ['group', 'مجموعة'], ] as const ).map(([id, label]) => ( <button key={id} role="tab" aria-selected={(board.style \|\| 'classic') === id} onClick={() => setBoard({ style: id, ...(id === 'group' ? { width: 32, height: 50 } : id === 'solo' ? { width: 27, height: 50 } : { width: 27, height: 50 }), }) } > {label} </button> ))} </div> {board.style === 'group' && ( <label> عدد الطلاب في المجموعة <select aria-label="عدد الطلاب في المجموعة" value={board.groupSize \|\| 2} onChange={(e) => setBoard({ groupSize: Number(e.target.value) as 2 \| 3 \| 4 })} > <option value="2">طالبان</option> <option value="3">ثلاثة طلاب</option> <option value="4">أربعة طلاب</option> </select> </label> )} </> )} {board.source !== 'qudrat-pro' && ( <> <div className="recognition-editor-list"> {board.students.map((s, i) => ( <section className="student-editor" key={s.id}> <div className="student-editor-heading"> <b>الطالب {i + 1}</b> <button type="button" className="icon-button" aria-label={'حذف الطالب ' + (s.name \|\| i + 1)} disabled={busy} onClick={() => setBoard({ students: board.students.filter((row) => row.id !== s.id), }) } > <Trash2 size={17} /> </button> </div> <label> اسم الطالب <input aria-label={'اسم الطالب ' + (i + 1)} maxLength={80} value={s.name} onChange={(e) => editStudent(s.id, { name: e.target.value })} /> </label> <label> الإنجاز أو الصف <input aria-label={'إنجاز الطالب ' + (i + 1)} maxLength={120} value={s.achievement} onChange={(e) => editStudent(s.id, { achievement: e.target.value })} placeholder="الأول في الدرجات · الصف الأول" /> </label> <div className="student-photo-editor"> {s.photo && <img src={s.photo} alt={'صورة ' + (s.name \|\| 'الطالب')} />} <button className="button white" disabled={busy} onClick={() => chooseImage(&#96;studentPhoto:${s.id}&#96;)} > <ImagePlus size={17} /> {s.photo ? 'تغيير الصورة' : 'صورة اختيارية · PNG مدعوم'} </button> {s.photo && ( <button className="icon-button" aria-label={'إزالة صورة الطالب ' + (i + 1)} disabled={busy} onClick={() => editStudent(s.id, { photo: '' })} > <X size={17} /> </button> )} </div> </section> ))} </div> <button className="button white" disabled={busy \|\| board.students.length >= 30} onClick={() => setBoard({ students: [ ...board.students, { id: crypto.randomUUID(), name: '', achievement: '', photo: '', }, ], }) } > <Plus size={17} /> إضافة طالب </button> <p className="field-hint"> حتى ٣٠ طالبًا. الاسم مطلوب لكل طالب مضاف، والصورة اختيارية. الصور المرفوعة محفوظة في حاوية المدرسة الحالية. </p> {board.students.length > (board.style === 'solo' ? 1 : board.style === 'group' ? board.groupSize \|\| 2 : 2) && ( <label> مدة عرض كل صفحة <select aria-label="مدة عرض صفحة الطلاب" value={board.pageSeconds} onChange={(e) => setBoard({ pageSeconds: Number(e.target.value) })} > {[6, 10, 15, 20, 30].map((n) => ( <option key={n} value={n}> {n} ثوانٍ </option> ))} </select> </label> )} </> )} {!board.enabled && board.students.length > 0 && ( <p className="loop-info"> اللوحة مخفية على التلفزيون. بيانات الطلاب محفوظة عند حفظ الإعدادات. </p> )} | — |
| 645 | label | إظهار اللوحة | — |
| 646 | input | — | type="checkbox" ; checked={board.enabled} ; onChange={(e) => setBoard({ enabled: e.target.checked })} |
| 655 | label | مصدر لوحة التميز | — |
| 657 | select | "مصدر لوحة التميز" | value={board.source \|\| 'manual'} ; onChange={(event) => setBoard({ source: event.target.value as 'manual' \| 'qudrat-pro', ...(event.target.value === 'qudrat-pro' ? { width: 32, height: 53 } : {}), }) } |
| 672 | QudratProSettings | — | onChange={setBoard} |
| 676 | label | عنوان اللوحة | — |
| 678 | input | "أفضل طلاب الأسبوع في الدرجات" | value={board.title} ; onChange={(e) => setBoard({ title: e.target.value })} |
| 685 | label | العبارة التعريفية | — |
| 687 | input | — | value={board.subtitle} ; onChange={(e) => setBoard({ subtitle: e.target.value })} |
| 693 | div | "نمط لوحة التميز" / {( [ ['classic', 'القائمة الحالية'], ['solo', 'طالب واحد'], ['group', 'مجموعة'], ] as const ).map(([id, label]) => ( <button key={id} role="tab" aria-selected={(board.style \|\| 'classic') === id} onClick={() => setBoard({ style: id, ...(id === 'group' ? { width: 32, height: 50 } : id === 'solo' ? { width: 27, height: 50 } : { width: 27, height: 50 }), }) } > {label} </button> ))} | role="tablist" |
| 701 | button | {label} | role="tab" ; aria-selected={(board.style \|\| 'classic') === id} ; onClick={() => setBoard({ style: id, ...(id === 'group' ? { width: 32, height: 50 } : id === 'solo' ? { width: 27, height: 50 } : { width: 27, height: 50 }), }) } |
| 721 | label | عدد الطلاب في المجموعة | — |
| 723 | select | "عدد الطلاب في المجموعة" | value={board.groupSize \|\| 2} ; onChange={(e) => setBoard({ groupSize: Number(e.target.value) as 2 \| 3 \| 4 })} |
| 736 | label | عرض لوحة التميز · {board.width} % | — |
| 738 | input | "عرض لوحة التميز" | type="range" ; value={board.width} ; onChange={(e) => setBoard({ width: +e.target.value })} |
| 748 | label | ارتفاع لوحة التميز · {board.height} % | — |
| 750 | input | "ارتفاع لوحة التميز" | type="range" ; value={board.height} ; onChange={(e) => setBoard({ height: +e.target.value })} |
| 770 | button | {'حذف الطالب ' + (s.name \|\| i + 1)} | type="button" ; disabled={busy} ; onClick={() => setBoard({ students: board.students.filter((row) => row.id !== s.id), }) } |
| 784 | label | اسم الطالب | — |
| 786 | input | {'اسم الطالب ' + (i + 1)} | value={s.name} ; onChange={(e) => editStudent(s.id, { name: e.target.value })} |
| 793 | label | الإنجاز أو الصف | — |
| 795 | input | {'إنجاز الطالب ' + (i + 1)} / "الأول في الدرجات · الصف الأول" | value={s.achievement} ; onChange={(e) => editStudent(s.id, { achievement: e.target.value })} |
| 805 | button | {s.photo ? 'تغيير الصورة' : 'صورة اختيارية · PNG مدعوم'} | disabled={busy} ; onClick={() => chooseImage(&#96;studentPhoto:${s.id}&#96;)} |
| 814 | button | {'إزالة صورة الطالب ' + (i + 1)} | disabled={busy} ; onClick={() => editStudent(s.id, { photo: '' })} |
| 827 | button | إضافة طالب | disabled={busy \|\| board.students.length >= 30} ; onClick={() => setBoard({ students: [ ...board.students, { id: crypto.randomUUID(), name: '', achievement: '', photo: '', }, ], }) } |
| 857 | label | مدة عرض كل صفحة | — |
| 859 | select | "مدة عرض صفحة الطلاب" / {[6, 10, 15, 20, 30].map((n) => ( <option key={n} value={n}> {n} ثوانٍ </option> ))} | value={board.pageSeconds} ; onChange={(e) => setBoard({ pageSeconds: Number(e.target.value) })} |
| 880 | SettingsSection | "الحصص والأخبار" | — |
| 881 | a | إدارة شريط الأخبار | href="/news" |
| 884 | label | انتقالات هادئة للساعة والحصة | — |
| 885 | input | — | type="checkbox" ; checked={template.animateClock !== false} ; onChange={(e) => setTemplate((t) => ({ ...t, animateClock: e.target.checked }))} |
| 895 | label | عبارة نهاية اليوم | — |
| 897 | input | "عبارة نهاية اليوم" | value={template.dismissalLabel ?? 'الصلاه / صرفه'} ; onChange={(e) => setTemplate((t) => ({ ...t, dismissalLabel: e.target.value }))} |
| 904 | label | العبارة أسفل نهاية اليوم | — |
| 906 | input | "العبارة أسفل نهاية اليوم" | value={template.dismissalDetail ?? 'نلقاكم بخير'} ; onChange={(e) => setTemplate((t) => ({ ...t, dismissalDetail: e.target.value }))} |
| 914 | summary | أوقات الحصص · توقيت جدة | — |
| 915 | label | نظام التوقيت | — |
| 917 | select | "نظام توقيت الحصص" | value={timetableSeasonOf(template)} ; onChange={(e) => setTemplate((t) => ({ ...t, timetableSeason: e.target.value as 'summer' \| 'winter' \| 'custom', ...(e.target.value === 'custom' ? { timetable: t.timetable \|\| timetableFor(t) } : {}), })) } |
| 965 | label | من | — |
| 967 | TimeField | — | value={p[0]} ; onChange={(v) => updateTime(i, 0, v)} |
| 973 | label | إلى | — |
| 975 | TimeField | — | value={p[1]} ; onChange={(v) => updateTime(i, 1, v)} |
| 993 | button | حفظ الخلفية ولوحة التميز | disabled={busy \|\| !data \|\| !validStudents \|\| !validTimetable(timetable)} ; onClick={saveDesign} |
| 1042 | label | — | — |
| 1046 | input | {label + ' · ' + t.text.slice(0, 20)} | type="range" ; value={t[key]} ; onChange={(e) => change(t.id, { [key]: Number(e.target.value) })} |
| 1061 | summary | — | — |
| 1064 | textarea | "النص" | value={t.text} ; onChange={(e) => change(t.id, { text: e.target.value })} |
| 1071 | label | الخط | — |
| 1073 | select | "الخط" / {TEXT_FONTS.map(([family, label]) => ( <option key={family} value={family} style={{ fontFamily: family }}> {label} </option> ))} | value={t.font} ; onChange={(e) => change(t.id, { font: e.target.value })} |
| 1090 | label | اللون | — |
| 1092 | input | "لون النص" | type="color" ; value={t.color} ; onChange={(e) => change(t.id, { color: e.target.value })} |
| 1099 | select | "سماكة الخط" | value={t.weight} ; onChange={(e) => change(t.id, { weight: Number(e.target.value) })} |
| 1108 | select | "المحاذاة" | value={t.align} ; onChange={(e) => change(t.id, { align: e.target.value as LoopText['align'] })} |
| 1119 | button | نسخ أسفله | type="button" ; onClick={() => add(t)} |
| 1122 | button | حذف | type="button" ; onClick={() => save(texts.filter((x) => x.id !== t.id))} |
| 1132 | button | إضافة نص | type="button" ; onClick={() => add()} |
| 1173 | label | {page?.html.trim() ? 'استبدال القالب' : 'رفع قالب HTML'} | — |
| 1175 | input | — | type="file" ; accept=".html,.htm,.css,.js,image/*,font/*,.woff,.woff2,.ttf,.otf,video/*" ; onChange={(e) => { upload(e.target.files); e.target.value = ''; }} |
| 1186 | button | استخدام مثال | type="button" ; onClick={() => set({ name: 'مثال', html: LOOP_HTML_WALLPAPER_EXAMPLE })} |
| 1201 | summary | تعديل الكود | — |
| 1202 | textarea | "كود خلفية HTML" | value={page.html} ; onChange={(e) => set({ ...page, html: e.target.value })} |

### src/pages/admin/MediaEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 156 | input | "ملفات من الجوال" | type="file" ; accept="video/mp4,video/x-m4v,video/webm,.mp4,.m4v,.webm,image/jpeg,image/png,image/webp,image/gif,audio/*" ; onChange={(e) => { const files = Array.from(e.target.files \|\| []); e.target.value = ''; if (files.length) void upload(files); }} |
| 169 | button | {uploading ? 'جارٍ الرفع…' : entries.length ? 'إضافة ملفات' : 'اختيار صورة أو فيديو'} | type="button" ; disabled={busy \|\| !!uploading \|\| entries.length >= LIMIT} ; onClick={() => picker.current?.click()} |
| 179 | Link2 | — | — |
| 180 | input | "رابط ملف" / "رابط Google Drive أو https://" | type="url" ; value={link} ; onChange={(e) => setLink(e.target.value)} ; onKeyDown={(e) => e.key === 'Enter' && link.trim() && addLink()} |
| 189 | button | إضافة | type="button" ; disabled={busy \|\| !link.trim()} ; onClick={addLink} |
| 234 | input | {'اسم الملف ' + (index + 1)} | value={item.name} ; onChange={(e) => change(item.id, { name: e.target.value })} |
| 248 | button | {'تحريك الملف ' + (index + 1) + ' للأعلى'} | type="button" ; disabled={busy \|\| index === 0} ; onClick={() => move(index, -1)} |
| 256 | button | {'تحريك الملف ' + (index + 1) + ' للأسفل'} | type="button" ; disabled={busy \|\| index === entries.length - 1} ; onClick={() => move(index, 1)} |
| 266 | button | {'حذف الملف ' + (index + 1)} | type="button" ; disabled={busy} ; onClick={() => commit(latest.current.filter((v) => v.id !== item.id))} |
| 279 | summary | القص {many && item.type === 'image' ? ' والمدة' : ''} | — |
| 281 | label | مدة الصورة (ثوانٍ) | — |
| 283 | input | {'مدة الصورة ' + (index + 1)} | type="number" ; value={item.seconds \|\| 10} ; onChange={(e) => change(item.id, { seconds: Math.max(3, Math.min(600, +e.target.value \|\| 10)), }) } |
| 297 | CropEditor | — | value={item.crop} ; onChange={(crop) => change(item.id, { crop })} |
| 310 | summary | خيارات التشغيل | — |
| 312 | label | تشغيل الصوت على التلفزيون | — |
| 313 | input | — | type="checkbox" ; checked={content.videoSound !== false} ; onChange={(e) => edit('videoSound', e.target.checked)} |
| 322 | label | تكرار القائمة باستمرار | — |
| 323 | input | — | type="checkbox" ; checked={playlist.loop} ; onChange={(e) => edit('videoPlaylist', { ...playlist, loop: e.target.checked })} |
| 332 | label | بعد انتهاء الفيديو | — |
| 334 | select | "بعد انتهاء الفيديو" | value={content.videoLoop === false ? 'stop' : 'loop'} ; onChange={(e) => edit('videoLoop', e.target.value === 'loop')} |
| 346 | label | إظهار أزرار التشغيل على التلفزيون | — |
| 347 | input | — | type="checkbox" ; checked={!!content.videoControls} ; onChange={(e) => edit('videoControls', e.target.checked)} |
| 355 | label | ملاءمة الصورة/الفيديو | — |
| 357 | select | "ملاءمة الوسائط" | value={content.mediaFit \|\| 'cover'} ; onChange={(e) => edit('mediaFit', e.target.value as Content['mediaFit'])} |
| 369 | label | فيديو Drive | — |
| 371 | select | "تجهيز فيديو Drive" | value={content.videoPreparation \|\| 'stream'} ; onChange={(e) => edit('videoPreparation', e.target.value as Content['videoPreparation']) } |
| 383 | button | مسح نسخة Drive المحفوظة (بعد تغيير الملف في Drive) | type="button" ; onClick={() => Promise.all([clearDriveVideoCache(), removeShowAsset(content.fullMedia \|\| '')]) .then(() => setMessage('مُسحت نسخة Drive المحفوظة في هذا المتصفح.')) .catch(() => setMessage('تعذر مسح النسخة المحفوظة.')) } |

### src/pages/admin/Modals.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 67 | div | — | onClick={() => setModal('')} |
| 68 | div | {titles[modal]} / {modal === 'preview' && <Preview />} {modal === 'published-preview' && <PublishedScreenPreview />} {modal === 'pair' && <Pair />} {modal === 'schedule' && <ScheduleModal />} {modal === 'optional' && <Optional />} {modal === 'settings' && <SettingsModal />} {modal === 'setup' && <Setup />} | role="dialog" ; onClick={(e) => e.stopPropagation()} |
| 76 | button | "إغلاق" | onClick={() => setModal('')} |
| 79 | Preview | — | — |
| 80 | PublishedScreenPreview | — | — |
| 98 | a | فتح صفحة التلفزيون | href="/tv" |
| 117 | label | الشاشة | — |
| 119 | select | {data.screens.map((s) => ( <option key={s.id} value={s.id}> {s.name} </option> ))} | value={screenId} ; onChange={(e) => setScreenId(e.target.value)} |
| 132 | label | رمز الشاشة | — |
| 134 | input | "000000" | value={code} ; onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} |
| 143 | label | اسم الجهاز | — |
| 145 | input | "تلفزيون البهو" | value={label} ; onChange={(e) => setLabel(e.target.value)} |
| 151 | button | ربط الشاشة | disabled={busy \|\| code.length !== 6 \|\| !data} ; onClick={() => run( () => api.pairDevice(code, screenId \|\| data!.screen.id, label \|\| undefined), 'تم ربط الشاشة. ستظهر المحتوى خلال ثوانٍ.', ).then(() => setModal('setup')) } |
| 175 | label | تاريخ النشر | — |
| 177 | input | — | type="date" ; value={date} ; onChange={(e) => setDate(e.target.value)} |
| 184 | button | حفظ الموعد | disabled={!date \|\| busy \|\| !data \|\| !content.title.trim()} ; onClick={() => run(() => api.schedulePost(data!.screen.id, content, date), 'تم حفظ الموعد.') } |
| 206 | button | {label} | role="switch" ; onClick={() => edit(key, !content[key])} |
| 218 | label | الشارة | — |
| 220 | select | {['موضوع اليوم', 'مهم', 'تذكير', 'اليوم', 'فعالية'].map((b) => ( <option key={b}>{b}</option> ))} | value={content.badge} ; onChange={(e) => edit('badge', e.target.value)} |
| 228 | label | نص التذييل | — |
| 230 | input | — | value={content.footer} ; onChange={(e) => edit('footer', e.target.value)} |
| 234 | button | رفع صورة إضافية | onClick={() => chooseImage('secondary')} |
| 239 | button | رفع صورة رمز QR | onClick={() => chooseImage('qr')} |
| 243 | button | تم | onClick={() => setModal('')} |
| 259 | label | اسم المدرسة | — |
| 261 | input | — | value={name} ; onChange={(e) => setName(e.target.value)} |
| 263 | label | الشعار النصي | — |
| 265 | input | — | value={tagline} ; onChange={(e) => setTagline(e.target.value)} |
| 267 | label | شعار المدرسة | — |
| 269 | button | {data?.school.logo_url ? 'تغيير الشعار' : 'رفع الشعار'} | onClick={() => chooseImage('schoolLogo')} |
| 274 | button | حفظ | disabled={busy \|\| !name.trim()} ; onClick={() => run( () => api.saveSchool({ name: name.trim(), tagline: tagline.trim() }), 'تم حفظ الإعدادات.', ) } |
| 294 | input | — | value={renaming.name} ; onChange={(e) => setRenaming({ id: s.id, name: e.target.value })} |
| 299 | button | "حفظ" | onClick={() => run(() => api.renameScreen(s.id, renaming.name), 'تمت إعادة التسمية.').then( () => setRenaming(null), ) } |
| 317 | button | تسمية | onClick={() => setRenaming({ id: s.id, name: s.name })} |
| 324 | button | تحديد | onClick={() => selectScreen(s.id)} |
| 328 | button | "حذف الشاشة" | onClick={() => confirm(&#96;حذف «${s.name}» مع كل منشوراتها وأجهزتها؟&#96;) && run(() => api.deleteScreen(s.id), 'تم حذف الشاشة.') } |
| 341 | MonitorLink | {s.id} | — |
| 346 | input | "اسم شاشة جديدة (مثال: شاشة المعلمين)" | value={newScreen} ; onChange={(e) => setNewScreen(e.target.value)} |
| 352 | button | إضافة | disabled={busy \|\| !newScreen.trim()} ; onClick={() => run(() => api.createScreen(newScreen, template), 'تمت إضافة الشاشة.').then((s) => { if (s) { setNewScreen(''); selectScreen(s.id); } }) } |
| 370 | button | تنظيف الصور غير المستخدمة | disabled={busy} ; onClick={() => confirm('حذف الصور غير المستخدمة نهائيًا؟') && run(() => api.cleanupMedia()).then( (r) => r && notify(&#96;حُذفت ${r.deleted} صورة، وبقيت ${r.kept} مستخدمة.&#96;), ) } |
| 407 | input | "رابط التلفزيون" | value={tvURL} ; onFocus={(e) => e.target.select()} |
| 414 | button | نسخ الرابط | onClick={copy} |
| 425 | button | ربط تلفزيون | onClick={() => setModal('pair')} |
| 449 | button | "إلغاء الربط" | onClick={() => confirm('إلغاء ربط هذا الجهاز؟') && run(() => api.unpairDevice(d.token), 'تم إلغاء الربط.') } |
| 464 | DeviceHealthPanel | — | — |

### src/pages/admin/MonitorLink.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 12 | button | {url ? 'إظهار رابط العرض' : 'رابط العرض · /display' + (index === 0 ? '' : index + 1)} | disabled={busy} ; onClick={() => run(() => api.displayLink(id, index)).then((link) => link && setUrl(link))} |
| 17 | Link | — | — |
| 22 | input | {'رابط الشاشة ' + (index + 1)} | value={url} ; onFocus={(e) => e.target.select()} |
| 30 | a | فتح العرض | href={url} |
| 31 | ExternalLink | — | — |
| 34 | button | نسخ الرابط | onClick={async () => { try { await navigator.clipboard.writeText(url); notify('تم نسخ الرابط'); } catch { notify('حدّد الرابط وانسخه من الحقل.'); } }} |
| 49 | label | رابط نافذة شاشة على الكمبيوتر نفسه | — |
| 51 | input | {'اسم رابط النافذة ' + (index + 1)} / "tv2" | value={alias} ; onChange={(e) => setAlias(e.target.value)} |
| 59 | button | إنشاء رابط نافذة الشاشة | disabled={!/^tv(?:[1-9]\d*)?$/.test(alias)} ; onClick={() => { const link = new URL(url); link.pathname = '/' + alias; setMonitorUrl(link.toString()); }} |
| 72 | input | {'رابط نافذة الشاشة ' + (index + 1)} | value={monitorUrl} ; onFocus={(e) => e.target.select()} |
| 79 | button | فتح نافذة شاشة مستقلة | onClick={() => window.open(monitorUrl, 'school-monitor-' + alias, 'popup,width=1920,height=1080') } |

### src/pages/admin/PresentationEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 57 | button | "الشريحة السابقة" | disabled={!state.ready \|\| state.slide === 0} ; onClick={() => void state.command('previous')} |
| 65 | button | "الشريحة التالية" / التالي | disabled={!state.ready \|\| state.slide >= count - 1} ; onClick={() => void state.command('next')} |
| 76 | button | الأولى | disabled={!state.ready} ; onClick={() => void state.command('first')} |
| 83 | button | {state.black ? 'إظهار العرض' : 'شاشة سوداء'} | disabled={!state.ready} ; aria-pressed={state.black} ; onClick={() => void state.command('black')} |
| 92 | button | الأخيرة | disabled={!state.ready} ; onClick={() => void state.command('last')} |
| 102 | button | {'انتقل إلى الشريحة ' + (i + 1)} | disabled={!state.ready} ; aria-pressed={state.slide === i} ; onClick={() => void state.command('goto', i)} |
| 194 | input | — | type="file" ; accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" ; onChange={(e) => { const input = e.target.files?.[0]; if (input) void upload(input); e.target.value = ''; }} |
| 216 | button | تغيير | onClick={() => file.current?.click()} |
| 221 | button | "رفع ملف PowerPoint" / {busy ? 'جارٍ تجهيز العرض…' : 'اختيار ملف PowerPoint (PPTX)'} | disabled={busy} ; onClick={() => file.current?.click()} |
| 279 | summary | التحكم من لوحة مفاتيح التلفزيون أو مؤشر العروض | — |

### src/pages/admin/QudratProSettings.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 50 | label | رابط مصدر قدرات برو (API) | — |
| 52 | input | "رابط مصدر قدرات برو" / "https://….supabase.co/functions/v1/public-leaderboard?key=…" | type="url" ; value={url} ; disabled={busy} ; onChange={(event) => setUrl(event.target.value)} |
| 71 | button | {busy ? 'جارٍ التحقق…' : 'حفظ الرابط واختباره'} | type="button" ; disabled={busy \|\| !url.trim()} ; onClick={() => void run('save')} |
| 80 | button | إزالة الرابط | type="button" ; disabled={busy} ; onClick={() => { if (confirm('إزالة رابط قدرات برو المحفوظ؟')) void run('clear'); }} |
| 120 | SourceEditor | — | onSaved={state.refresh} |
| 121 | label | تحديث النتائج تلقائيًا | — |
| 123 | select | "فترة تحديث قدرات برو" / {[30, 60, 120, 300].map((seconds) => ( <option key={seconds} value={seconds}> {seconds} ثانية </option> ))} | value={options.refreshSeconds} ; onChange={(event) => change({ refreshSeconds: Number(event.target.value) as 30 \| 60 \| 120 \| 300 }) } |
| 137 | label | الاختبار المعروض | — |
| 139 | select | "اختبار قدرات برو" | value={options.exam} ; onChange={(event) => change({ exam: event.target.value as typeof options.exam })} |
| 149 | label | إبراز الثلاثة الأوائل في الأعلى | — |
| 150 | input | — | type="checkbox" ; checked={options.layout === 'podium'} ; onChange={(event) => change({ layout: event.target.checked ? 'podium' : 'list' })} |
| 157 | label | طلاب في كل صفحة من القائمة | — |
| 159 | select | "طلاب صفحة قدرات برو" | value={options.pageSize} ; onChange={(event) => change({ pageSize: Number(event.target.value) as 2 \| 3 \| 4 })} |
| 169 | label | مدة عرض الصفحة | — |
| 171 | select | "مدة صفحة قدرات برو" / {[6, 10, 15, 20, 30].map((seconds) => ( <option key={seconds} value={seconds}> {seconds} ثوانٍ </option> ))} | value={board.pageSeconds} ; onChange={(event) => onChange({ pageSeconds: Number(event.target.value) })} |
| 201 | button | تحديث النتائج الآن | type="button" ; onClick={state.refresh} |

### src/pages/admin/RemoteMediaPanel.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 19 | ScreenMediaPanel | {data.screen.name} | — |
| 82 | button | ربط تلفزيون | onClick={() => setModal('pair')} |
| 100 | button | {state?.paused ? 'تشغيل الشاشة عن بعد' : 'إيقاف الشاشة مؤقتًا عن بعد'} / {state?.paused ? <Play size={18} /> : <Pause size={18} />} {state?.paused ? 'تشغيل / متابعة' : 'إيقاف مؤقت'} | disabled={!state} ; onClick={() => send({ action: 'set', patch: { paused: !state?.paused } })} |
| 109 | button | السابق في القائمة | disabled={!state \|\| !playlist} ; onClick={() => send({ action: 'previous' })} |
| 117 | button | التالي في القائمة | disabled={!state \|\| !playlist} ; onClick={() => send({ action: 'next' })} |
| 126 | label | — | — |
| 131 | input | "مستوى صوت الشاشة عن بعد" | type="range" ; value={volume} ; disabled={!state} ; onChange={(event) => { const value = +event.target.value; editing.current = true; setVolume(value); if (debounce.current) clearTimeout(debounce.current); debounce.current = setTimeout(() => { void remote .send({ action: 'set', patch: { volume: value } }) .catch(() => {}) .finally(() => { editing.current = false; }); }, 200); }} |
| 162 | select | "الوسائط المراد التحكم بها" | value={target} ; onChange={(event) => setTarget(event.target.value as typeof target)} |
| 171 | button | رجوع ١٠ ثوانٍ على الشاشة | disabled={!state \|\| !track?.duration} ; onClick={() => send({ action: 'seek', mode: 'relative', seconds: -10, target })} |
| 177 | button | تقديم ١٠ ثوانٍ على الشاشة | disabled={!state \|\| !track?.duration} ; onClick={() => send({ action: 'seek', mode: 'relative', seconds: 10, target })} |
| 184 | label | موضع التشغيل · {' '} | — |
| 189 | input | "موضع التشغيل على الشاشة" | type="range" ; value={Math.min(seeking ?? track?.position ?? 0, track?.duration \|\| 0)} ; disabled={!track?.duration} ; onChange={(event) => setSeeking(+event.target.value)} ; onPointerUp={(event) => { const value = +event.currentTarget.value; send({ action: 'seek', mode: 'absolute', seconds: value, target }); setSeeking(null); }} ; onKeyUp={(event) => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) { send({ action: 'seek', mode: 'absolute', seconds: +event.currentTarget.value, target, }); setSeeking(null); } }} |
| 227 | button | { state?.downloadsPaused ? 'متابعة تنزيلات الشاشة' : 'إيقاف تنزيلات الشاشة مؤقتًا' } / {state?.downloadsPaused ? 'متابعة تنزيلات الشاشة' : 'إيقاف تنزيلات الشاشة مؤقتًا'} | disabled={!state} ; onClick={() => send({ action: 'set', patch: { downloadsPaused: !state?.downloadsPaused } }) } |
| 244 | PublishedScreenPreview | — | — |

### src/pages/admin/RotationEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 11 | label | تبديل العرض العادي ولوحة المتصدرين تلقائيًا | — |
| 12 | input | "تفعيل التناوب" | type="checkbox" ; checked={r.enabled} ; disabled={!data \|\| busy \|\| ['presentation', 'show'].includes(template.displayMode \|\| '')} ; onChange={(e) => change({ enabled: e.target.checked })} |
| 26 | label | العرض العادي | — |
| 28 | select | "العرض العادي للتناوب" | value={r.normal} ; onChange={(e) => change({ normal: e.target.value as typeof r.normal })} |
| 39 | label | مدة العرض العادي · ثوانٍ | — |
| 41 | input | "مدة العرض العادي" | type="number" ; value={r.normalSeconds} ; onChange={(e) => change({ normalSeconds: +e.target.value })} |
| 50 | label | مدة لوحة المتصدرين · ثوانٍ | — |
| 52 | input | "مدة لوحة المتصدرين" | type="number" ; value={r.leaderboardSeconds} ; onChange={(e) => change({ leaderboardSeconds: +e.target.value })} |

### src/pages/admin/SavedLayouts.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 84 | input | "اسم القالب الجديد" / "اسم القالب الجديد" | value={name} ; disabled={saving} ; onChange={(event) => setName(event.target.value)} |
| 92 | button | حفظ كتوزيع جديد | type="button" ; disabled={busy \|\| saving \|\| !data \|\| !name.trim() \|\| own.length >= 20} ; onClick={() => void persist({ ...template, savedLayouts: [ ...layouts, { id: crypto.randomUUID(), name: name.trim(), mode, patch: snapshot(template, mode), }, ], }) } |
| 117 | button | تطبيق | type="button" ; disabled={saving \|\| busy} ; onClick={() => { setTemplate({ ...template, ...item.patch, savedLayouts: layouts }); setMessage('تم تطبيق التوزيع في المعاينة. احفظ القالب لإرساله للشاشة.'); }} |
| 128 | button | تحديث من التوزيع الحالي | type="button" ; disabled={saving \|\| busy} ; onClick={() => void persist({ ...template, savedLayouts: layouts.map((row) => row.id === item.id ? { ...row, patch: snapshot(template, mode) } : row, ), }) } |
| 143 | button | حذف | type="button" ; disabled={saving \|\| busy} ; onClick={() => { if (confirm('حذف القالب المحفوظ؟')) void persist({ ...template, savedLayouts: layouts.filter((row) => row.id !== item.id), }); }} |

### src/pages/admin/ScheduleTab.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 12 | button | جدولة المحتوى | onClick={() => setModal('schedule')} |
| 26 | button | "حذف الموعد" | onClick={() => run(() => api.deletePost(s.id, s.screen_id), 'تم حذف الموعد.')} |
| 40 | button | إنشاء أول موعد | onClick={() => setModal('schedule')} |

### src/pages/admin/SettingsNavigator.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 19 | button | {panel.props.title} | type="button" ; onClick={() => setSelected(index)} |

### src/pages/admin/SettingsSection.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 18 | details | {opened && <div className="settings-section-body">{children}</div>} | onToggle={(event) => { if (event.currentTarget.open) setOpened(true); }} |
| 25 | summary | — | — |

### src/pages/admin/ShowEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 60 | button | تطبيق على الشاشة | disabled={busy} ; onClick={() => void saveDesign().then((ok) => ok && notify('التلفزيون في وضع التقديم.'))} |
| 191 | button | {music.playing ? <Pause size={18} /> : <Play size={18} />} {music.playing ? 'إيقاف مؤقت' : 'تشغيل'} | type="button" ; disabled={!online \|\| pending} ; aria-pressed={music.playing} ; onClick={() => act(() => send({ op: 'musicPlay' }))} |
| 201 | label | — | — |
| 203 | input | "مستوى صوت الموسيقى" | type="range" ; value={Math.round((musicVolume ?? music.volume) * 100)} ; disabled={!online} ; onChange={(e) => setMusicVolume(Number(e.target.value) / 100)} ; onPointerUp={() => { if (musicVolume === null) return; void send({ op: 'musicVolume', value: musicVolume }).finally(() => setMusicVolume(null), ); }} ; onKeyUp={() => { if (musicVolume === null) return; void send({ op: 'musicVolume', value: musicVolume }).finally(() => setMusicVolume(null), ); }} |
| 227 | button | تغيير الملف | type="button" ; disabled={!online \|\| pending} ; onClick={() => musicPicker.current?.click()} |
| 235 | button | إزالة | type="button" ; disabled={!online \|\| pending} ; onClick={() => act(() => send({ op: 'music', item: null }))} |
| 246 | button | إضافة ملف صوت | type="button" ; disabled={!online \|\| pending} ; onClick={() => musicPicker.current?.click()} |
| 258 | input | "ملف الموسيقى" | type="file" ; accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" ; onChange={(e) => { void chooseMusic(e.target.files?.[0]); e.target.value = ''; }} |
| 437 | summary | إعدادات التشغيل | — |
| 438 | label | انتقال تلقائي: بعد انتهاء الفيديو، وبعد مدة لكل صورة | — |
| 439 | input | — | type="checkbox" ; checked={settings.autoNext} ; onChange={(e) => changeSettings({ autoNext: e.target.checked })} |
| 447 | label | مدة كل صورة / شريحة | — |
| 449 | select | {[5, 8, 10, 15, 20, 30, 45, 60, 120].map((n) => ( <option key={n} value={n}> {n} ثانية </option> ))} | value={settings.imageSeconds} ; onChange={(e) => changeSettings({ imageSeconds: Number(e.target.value) })} |
| 461 | label | تكرار العرض من البداية بعد آخر ملف | — |
| 462 | input | — | type="checkbox" ; checked={settings.loop} ; onChange={(e) => changeSettings({ loop: e.target.checked })} |
| 469 | label | صفحة التجهيز على التلفزيون قبل البدء (تعرض تقدّم كل ملف) | — |
| 470 | input | — | type="checkbox" ; checked={settings.loadingPage !== false} ; onChange={(e) => changeSettings({ loadingPage: e.target.checked })} |
| 556 | button | "السابق" | disabled={pending \|\| show.step === 0} ; onClick={() => act(() => send({ op: 'previous' }))} |
| 564 | button | "التالي" / التالي | disabled={pending \|\| (show.step >= steps.length - 1 && !settings?.loop)} ; onClick={() => act(() => send(show.step >= steps.length - 1 ? { op: 'goto', index: 0 } : { op: 'next' }), ) } |
| 583 | input | "موضع الفيديو" | type="range" ; value={Math.min(playback?.time \|\| 0, playback?.duration \|\| 0)} ; disabled={!playback?.duration} ; onChange={(e) => void act(() => send({ op: 'video', action: 'seek', value: Number(e.target.value) }), ) } |
| 600 | button | "رجوع ١٠ ثوانٍ" / ١٠ | onClick={() => act(() => send({ op: 'video', action: 'skip', value: -10 }))} |
| 608 | button | {playback?.paused ? 'تشغيل الفيديو' : 'إيقاف الفيديو مؤقتًا'} / {playback?.paused ? <Play size={22} /> : <Pause size={22} />} | onClick={() => act(() => send({ op: 'video', action: playback?.paused ? 'play' : 'pause' })) } |
| 617 | button | "تقديم ١٠ ثوانٍ" / ١٠ | onClick={() => act(() => send({ op: 'video', action: 'skip', value: 10 }))} |
| 625 | button | "الفيديو من البداية" | onClick={() => act(() => send({ op: 'video', action: 'restart' }))} |
| 634 | button | {playback?.muted ? 'تشغيل الصوت' : 'كتم الصوت'} / {playback?.muted \|\| !playback?.volume ? ( <VolumeX size={20} /> ) : ( <Volume2 size={20} /> )} | onClick={() => act(() => send({ op: 'video', action: 'mute', value: !playback?.muted })) } |
| 646 | input | "مستوى الصوت" | type="range" ; value={Math.round((playback?.muted ? 0 : (playback?.volume ?? 1)) * 100)} ; onChange={(e) => void act(() => send({ op: 'video', action: 'volume', value: Number(e.target.value) / 100 }), ) } |
| 667 | button | {show.blackout ? 'إظهار الشاشة' : 'شاشة سوداء'} | aria-pressed={show.blackout} ; onClick={() => act(() => send({ op: 'blackout' }))} |
| 676 | button | متابعة العرض | onClick={() => act(() => send({ op: 'resume' }))} |
| 681 | button | شاشة الانتظار | onClick={() => act(() => send({ op: 'standby' }))} |
| 688 | button | إنهاء العرض | onClick={() => act(() => send({ op: 'end' }))} |
| 722 | button | {'تشغيل الآن: ' + item.name} | disabled={pending \|\| (playing && show.phase === 'live')} ; onClick={() => act(() => send({ op: 'play', id: item.id }))} |
| 736 | button | {&#96;${index + 1} الشريحة ${step.part + 1} من ${item.name}&#96;} / {thumbOf(step) ? <img src={thumbOf(step)} alt="" /> : null} | onClick={() => act(() => send({ op: 'goto', index }))} |
| 758 | div | "خلفية الانتظار" | role="radiogroup" |
| 759 | button | حركة شعار المدرسة | type="button" ; role="radio" ; disabled={!online \|\| pending} ; onClick={() => act(() => send({ op: 'background', item: null }))} |
| 769 | button | خلفية الحصص المتحركة | type="button" ; role="radio" ; disabled={!online \|\| pending} ; onClick={() => act(() => send({ op: 'background', item: { id: 'wallpaper', name: 'wallpaper', kind: 'wallpaper' }, }), ) } |
| 786 | button | {background && !wallpaper ? 'تغيير الخلفية' : 'صورة أو GIF أو فيديو'} | type="button" ; role="radio" ; disabled={!online \|\| pending} ; onClick={() => bgPicker.current?.click()} |
| 819 | input | "ملف الخلفية" | type="file" ; accept="image/*,video/mp4,video/x-m4v,video/webm,.mp4,.m4v,.webm" ; onChange={(e) => { void chooseBackground(e.target.files?.[0]); e.target.value = ''; }} |
| 832 | label | عنوان العرض (يظهر على شاشة الانتظار) | — |
| 834 | input | "مثال: حفل التخرج ١٤٤٨" | defaultValue={show?.title \|\| ''} ; disabled={!online} ; onBlur={(e) => e.target.value !== (show?.title \|\| '') && void act(() => send({ op: 'title', title: e.target.value })) } |
| 847 | input | — | type="file" ; accept="video/mp4,video/x-m4v,video/webm,.mp4,.m4v,.webm,image/*,.pptx" ; onChange={(e) => { void addFiles(e.target.files); e.target.value = ''; }} |
| 858 | button | إرسال ملفات من الجوال | disabled={!online \|\| !!preparing} ; onClick={() => picker.current?.click()} |
| 866 | button | إضافة فاصل · شاشة الانتظار | disabled={!online \|\| pending} ; onClick={() => act(() => send({ op: 'add', item: { id: crypto.randomUUID(), kind: 'break', name: 'شاشة الانتظار', source: 'phone', }, }), ) } |
| 889 | Link2 | — | — |
| 890 | input | "رابط ملف" / "رابط Google Drive أو https://" | value={link} ; disabled={!online} ; onChange={(e) => setLink(e.target.value)} |
| 898 | select | "نوع الرابط" | value={linkKind} ; onChange={(e) => setLinkKind(e.target.value as 'video' \| 'image')} |
| 906 | button | إضافة | disabled={!online \|\| pending \|\| !link.trim()} ; onClick={() => void addLink()} |
| 951 | button | "إعادة الإرسال" | onClick={() => void transmit(item)} |
| 955 | button | {'تحريك ' + item.name + ' للأعلى'} | disabled={pending \|\| index === 0} ; onClick={() => act(() => send({ op: 'move', id: item.id, by: -1 }))} |
| 962 | button | {'تحريك ' + item.name + ' للأسفل'} | disabled={pending \|\| index === states.length - 1} ; onClick={() => act(() => send({ op: 'move', id: item.id, by: 1 }))} |
| 969 | button | {'حذف ' + item.name} | disabled={pending} ; onClick={() => act(() => send({ op: 'remove', id: item.id }))} |
| 982 | button | {readiness?.complete ? 'ابدأ العرض' : readiness?.total ? 'ينتظر اكتمال التجهيز على التلفزيون… ' + Math.floor(overall * 100) + '٪' : 'أضف ملفًا لتبدأ'} | disabled={!online \|\| pending \|\| !readiness?.complete} ; onClick={() => act(() => send({ op: 'start' }))} |
| 1099 | select | {'بعد انتهاء ' + item.name} | value={item.after \|\| 'auto'} ; disabled={pending} ; onChange={(e) => set({ after: e.target.value as ShowItem['after'] })} |
| 1111 | select | {'توقيت التبديل ' + item.name} | value={item.lead \|\| 0} ; disabled={pending} ; onChange={(e) => set({ lead: Number(e.target.value) })} |

### src/pages/admin/SlideshowEditor.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 88 | label | تفعيل عرض الشرائح | — |
| 89 | input | — | type="checkbox" ; checked={s.enabled} ; disabled={busy} ; onChange={(e) => change({ enabled: e.target.checked })} |
| 98 | input | — | type="file" ; accept="image/jpeg,image/png,image/webp" ; onChange={(e) => { const files = Array.from(e.target.files \|\| []); e.target.value = ''; if (files.length) upload(files); }} |
| 110 | button | إضافة صور متعددة | disabled={busy} ; onClick={() => file.current?.click()} |
| 117 | label | مدة كل صورة · ثوانٍ | — |
| 119 | input | "مدة كل صورة" | type="number" ; value={s.seconds} ; disabled={busy} ; onChange={(e) => change({ seconds: Math.max(2, Math.min(120, Number(e.target.value) \|\| 2)) }) } |
| 131 | label | مؤثر الانتقال | — |
| 133 | select | "مؤثر الانتقال" | value={s.effect} ; disabled={busy} ; onChange={(e) => change({ effect: e.target.value as Slideshow['effect'] })} |
| 145 | label | مدة الانتقال · {s.transitionMs} مللي ثانية | — |
| 147 | input | "مدة الانتقال" | type="range" ; value={s.transitionMs} ; disabled={busy} ; onChange={(e) => change({ transitionMs: +e.target.value })} |
| 158 | label | تبديل الصور تلقائيًا | — |
| 159 | input | — | type="checkbox" ; checked={s.playing} ; disabled={busy} ; onChange={(e) => change({ playing: e.target.checked })} |
| 167 | label | إعادة العرض بعد آخر صورة | — |
| 168 | input | — | type="checkbox" ; checked={s.loop} ; disabled={busy} ; onChange={(e) => change({ loop: e.target.checked })} |
| 176 | label | لون طبقة قراءة النص | — |
| 178 | input | — | type="color" ; value={s.overlayColor} ; disabled={busy} ; onChange={(e) => change({ overlayColor: e.target.value })} |
| 185 | label | قوة طبقة القراءة · {s.overlayOpacity} % | — |
| 187 | input | "قوة طبقة القراءة" | type="range" ; value={s.overlayOpacity} ; disabled={busy} ; onChange={(e) => change({ overlayOpacity: +e.target.value })} |
| 197 | label | نعومة الخلفية · {s.blur} | — |
| 199 | input | "نعومة الخلفية" | type="range" ; value={s.blur} ; disabled={busy} ; onChange={(e) => change({ blur: +e.target.value })} |
| 209 | label | تشبع الألوان · {s.saturation} % | — |
| 211 | input | "تشبع الألوان" | type="range" ; value={s.saturation} ; disabled={busy} ; onChange={(e) => change({ saturation: +e.target.value })} |
| 223 | button | طبيعي | disabled={busy} ; onClick={() => change({ effect: 'fade', transitionMs: 800, blur: 0, saturation: 100, overlayOpacity: 0, }) } |
| 237 | button | حالم | disabled={busy} ; onClick={() => change({ effect: 'zoom', transitionMs: 1200, blur: 2, saturation: 85, overlayColor: '#ffffff', overlayOpacity: 25, }) } |
| 252 | button | تباين واضح | disabled={busy} ; onClick={() => change({ effect: 'slide', transitionMs: 700, blur: 0, saturation: 110, overlayColor: darkText ? '#ffffff' : '#000000', overlayOpacity: 55, }) } |
| 271 | summary | — | — |
| 290 | label | اسم الصورة | — |
| 292 | input | — | value={i.name} ; disabled={busy} ; onChange={(e) => edit(i.id, { name: e.target.value })} |
| 299 | label | ملاءمة الصورة | — |
| 301 | select | {'ملاءمة الصورة ' + (index + 1)} | value={i.fit} ; disabled={busy} ; onChange={(e) => edit(i.id, { fit: e.target.value as BackgroundSlide['fit'] })} |
| 320 | label | {label} · {i[key]} % | — |
| 322 | input | {label + ' ' + (index + 1)} | type="range" ; value={i[key]} ; disabled={busy} ; onChange={(e) => edit(i.id, { [key]: +e.target.value })} |
| 333 | label | مدة خاصة بهذه الصورة · اختياري | — |
| 335 | input | {'مدة الصورة ' + (index + 1)} / {String(s.seconds)} | type="number" ; value={i.seconds ?? ''} ; disabled={busy} ; onChange={(e) => edit(i.id, { seconds: e.target.value ? Math.max(2, Math.min(120, +e.target.value)) : undefined, }) } |
| 353 | button | {'تقديم الصورة ' + (index + 1)} | disabled={busy \|\| index === 0} ; onClick={() => move(index, -1)} |
| 360 | button | {'تأخير الصورة ' + (index + 1)} | disabled={busy \|\| index === s.images.length - 1} ; onClick={() => move(index, 1)} |
| 367 | button | {'تكرار الصورة ' + (index + 1)} | disabled={busy} ; onClick={() => change({ images: [ ...s.images.slice(0, index + 1), { ...i, id: crypto.randomUUID() }, ...s.images.slice(index + 1), ], }) } |
| 382 | button | {'حذف الصورة ' + (index + 1)} | disabled={busy} ; onClick={() => change({ images: s.images.filter((row) => row.id !== i.id) })} |

### src/pages/admin/TemplateTab.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 13 | TemplateEditor | — | onChange={setTemplate} ; onSave={saveDesign} |

### src/pages/admin/assistant/MarkdownMessage.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 15 | a | {children} | href={href} |

### src/pages/admin/assistant/ScheduleReview.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 49 | button | {saved ? ( <> <Check size={17} /> تم حفظ خطة الإذاعة </> ) : ( <> <CalendarDays size={17} /> تأكيد جدولة الإذاعة </> )} | disabled={disabled \|\| saved} ; onClick={onSave} |

### src/pages/admin/store.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 342 | input | — | type="file" ; accept="image/*,.jpg,.jpeg,.png,.webp" ; onChange={(e) => onFile(e.target.files?.[0])} |

### src/pages/admin/studio/DailyContentFields.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 8 | label | عنوان اليوم | htmlFor="daily-title" |
| 11 | input | "عنوان اليوم" / "عن ماذا سنتحدث اليوم؟" / "daily-title" | value={content.title} ; onChange={(event) => edit('title', event.target.value)} |
| 19 | label | العنوان الفرعي | htmlFor="daily-subtitle" |
| 22 | input | "العنوان الفرعي" / "جملة قصيرة تمهّد لرسالتك" / "daily-subtitle" | value={content.subtitle} ; onChange={(event) => edit('subtitle', event.target.value)} |
| 30 | label | الرسالة الرئيسية | htmlFor="daily-body" |
| 33 | textarea | "الرسالة الرئيسية" / "اكتب رسالة واضحة يسهل قراءتها من بعيد…" / "daily-body" | value={content.body} ; onChange={(event) => edit('body', event.target.value)} |
| 45 | label | — | htmlFor="daily-auto-date" |
| 49 | input | "استخدام تاريخ اليوم تلقائيًا" / "daily-auto-date" | type="checkbox" ; checked={content.autoDate} ; disabled={dateLoading} ; onChange={(event) => { if (event.target.checked) void selectContentDate( new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Riyadh' }), true, ); else edit('autoDate', false); }} |
| 66 | label | التاريخ | — |
| 68 | input | "تاريخ المحتوى والمعاينة" | type="date" ; value={content.date} ; disabled={dateLoading} ; onChange={(event) => void selectContentDate(event.target.value)} |
| 87 | button | الشارة والتذييل والعناصر الإضافية | type="button" ; onClick={() => setModal('optional')} |

### src/pages/admin/studio/DailyMediaFields.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 11 | button | — | type="button" ; onClick={() => chooseImage('image')} |
| 30 | button | "إزالة الصورة" | type="button" ; onClick={() => edit('image', '')} |
| 40 | DailyMediaEditor | — | — |
| 42 | CropEditor | — | value={content.imageCrop} ; onChange={(value) => edit('imageCrop', value)} |

### src/pages/news/KnowledgeLibrary.tsx

| Line | Element | Label / accessible name | Destination, state, or handler |
|---:|---|---|---|
| 34 | label | بحث | — |
| 37 | input | "بحث الومضات والاقتباسات" / "برمجة، أمن، اسم المؤلف…" | type="search" ; value={query} ; onChange={(event) => setQuery(event.target.value)} |
| 45 | label | التصنيف | — |
| 47 | select | "تصنيف الومضات" / {categories.map((value) => ( <option key={value}>{value}</option> ))} | value={category} ; onChange={(event) => setCategory(event.target.value)} |
| 58 | label | النوع | — |
| 60 | select | "نوع المعرفة" | value={kind} ; onChange={(event) => setKind(event.target.value)} |
| 82 | a | {entry.sourceLabel} | href={entry.source} |
| 83 | ExternalLink | — | — |
| 87 | button | إضافة كإعلان | type="button" ; disabled={disabled} ; onClick={() => onUse(entry.text + (entry.author ? '\n' + entry.author : ''))} |
