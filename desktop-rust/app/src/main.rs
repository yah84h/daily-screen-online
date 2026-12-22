//! Ezaati Player (Rust): a full-screen window for the school TV page, with media saved to disk.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use player_core::{
    log::Log,
    media::{Failure, Library},
    range::{self, Range},
    watchdog::{Action, Watchdog},
};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{Read, Seek, SeekFrom},
    path::PathBuf,
    sync::{Mutex, MutexGuard},
    time::{Duration, Instant},
};
use tauri::{
    http,
    ipc::CapabilityBuilder,
    webview::{NewWindowResponse, WebviewWindowBuilder},
    AppHandle, Manager, State, WebviewUrl, WebviewWindow,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use url::Url;

const DEFAULT_URL: &str = "https://ezaati.com/tv";
const SCHEME: &str = "ezaati-media";
type Reply<T> = Result<T, String>;

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
struct Config {
    url: String,
    kiosk: bool,
}
impl Default for Config {
    fn default() -> Self {
        Self {
            url: DEFAULT_URL.into(),
            kiosk: true,
        }
    }
}

struct Player {
    config: Config,
    config_file: PathBuf,
    site: Url,
    library: Library,
    log: Log,
    watchdog: Mutex<Watchdog>,
}
impl Player {
    fn watchdog(&self) -> MutexGuard<'_, Watchdog> {
        self.watchdog.lock().unwrap_or_else(|e| e.into_inner())
    }
}

fn web_url(text: &str) -> Option<Url> {
    Url::parse(text)
        .ok()
        .filter(|url| ["http", "https"].contains(&url.scheme()) && url.has_host())
}

/// The built-in page's address differs between Windows and the other systems.
fn local_page(query: &str) -> Url {
    let base = if cfg!(windows) {
        "https://tauri.localhost/offline.html"
    } else {
        "tauri://localhost/offline.html"
    };
    let mut url = Url::parse(base).expect("constant URL");
    url.set_query(Some(query));
    url
}
fn is_local(url: &Url) -> bool {
    url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost")
}

fn show(app: &AppHandle, url: Url) {
    if let Some(window) = app.get_webview_window("main") {
        if let Err(error) = window.navigate(url) {
            app.state::<Player>().log.write(&format!("Navigation failed: {error}"));
        }
    }
}
fn load_screen(app: &AppHandle) {
    let player = app.state::<Player>();
    player.watchdog().loading(Instant::now());
    show(app, player.site.clone());
}
fn show_settings(app: &AppHandle) {
    app.state::<Player>().watchdog().settings();
    show(app, local_page("settings=1"));
}

/// Commands for the website check the page again here, on top of Tauri's own permission list.
fn from_site(window: &WebviewWindow, player: &Player) -> Reply<Url> {
    window
        .url()
        .ok()
        .filter(|url| url.origin() == player.site.origin())
        .ok_or_else(|| "NOT_ALLOWED".into())
}
fn from_local(window: &WebviewWindow) -> Reply<()> {
    match window.url() {
        Ok(url) if is_local(&url) => Ok(()),
        _ => Err("NOT_ALLOWED".into()),
    }
}

#[tauri::command]
fn beat(window: WebviewWindow, player: State<'_, Player>) {
    if from_site(&window, &player).is_ok() {
        player.watchdog().site_beat(Instant::now());
    } else if from_local(&window).is_ok() {
        player.watchdog().local_beat();
    }
}

#[tauri::command]
fn report_error(window: WebviewWindow, player: State<'_, Player>, message: String) -> Reply<()> {
    from_site(&window, &player)?;
    player.log.write(&format!("Page error: {message}"));
    Ok(())
}

#[derive(Serialize)]
struct Prepared {
    url: String,
    size: u64,
    #[serde(rename = "type")]
    kind: String,
}

#[tauri::command]
async fn prepare_media(
    window: WebviewWindow,
    player: State<'_, Player>,
    url: String,
    kind: Option<String>,
    id: u32,
) -> Reply<Prepared> {
    let base = from_site(&window, &player)?;
    let progress = |loaded: u64, total: u64| {
        let _ = window.eval(format!(
            "dispatchEvent(new CustomEvent('ezaati-player-progress',{{detail:[{id},{loaded},{total}]}}))"
        ));
    };
    match player.library.prepare(&url, &base, kind.as_deref(), progress).await {
        Ok(entry) => {
            let host = if cfg!(windows) {
                format!("https://{SCHEME}.localhost")
            } else {
                format!("{SCHEME}://localhost")
            };
            // The site's service worker takes over any path ending in .mp4 or .webm, and it cannot
            // reach this address, so the file name goes after the # where only the page sees it.
            Ok(Prepared {
                url: format!("{host}/{}#{}", entry.hash(), entry.file),
                size: entry.size,
                kind: entry.kind,
            })
        }
        Err(Failure(code)) => {
            player.log.write(&format!("Download failed: {code}"));
            Err(code)
        }
    }
}

#[tauri::command]
fn forget_media(
    window: WebviewWindow,
    player: State<'_, Player>,
    url: String,
    explicit: bool,
) -> Reply<()> {
    let base = from_site(&window, &player)?;
    if !explicit {
        return Ok(()); // A passing playback error must not delete a finished download.
    }
    player.library.forget(&url, &base).map_err(|e| e.0)
}

#[tauri::command]
fn clear_media(window: WebviewWindow, player: State<'_, Player>) -> Reply<()> {
    from_site(&window, &player)?;
    player.library.clear().map_err(|e| e.0)
}

#[tauri::command]
fn get_settings(window: WebviewWindow, player: State<'_, Player>) -> Reply<serde_json::Value> {
    from_local(&window)?;
    Ok(serde_json::json!({
        "url": player.config.url,
        "kiosk": player.config.kiosk,
        "mediaDir": player.library.dir,
    }))
}

#[tauri::command]
fn save_settings(
    app: AppHandle,
    window: WebviewWindow,
    player: State<'_, Player>,
    url: String,
    kiosk: bool,
) -> Reply<()> {
    from_local(&window)?;
    let url = web_url(&url).ok_or("URL must be http(s)")?.into();
    let data = serde_json::to_vec_pretty(&Config { url, kiosk }).map_err(|e| e.to_string())?;
    fs::write(&player.config_file, data).map_err(|e| e.to_string())?;
    app.request_restart();
    Ok(())
}

#[tauri::command]
fn retry(app: AppHandle, window: WebviewWindow) -> Reply<()> {
    from_local(&window)?;
    load_screen(&app);
    Ok(())
}

/// Serves saved files in pieces so videos seek and loop without reading them into memory.
fn serve_media(player: &Player, request: &http::Request<Vec<u8>>) -> http::Response<Vec<u8>> {
    let reply = |status: u16| {
        http::Response::builder()
            .status(status)
            .header("Access-Control-Allow-Origin", "*")
            .header("Cache-Control", "no-store")
    };
    let empty = |status: u16| reply(status).body(Vec::new()).expect("constant response");
    let hash = request.uri().path().trim_start_matches('/');
    let Some((path, entry)) = player.library.file_for(hash) else {
        return empty(404);
    };
    let Ok(mut file) = fs::File::open(path) else {
        return empty(404);
    };
    let size = file.metadata().map_or(0, |m| m.len());
    let range = request.headers().get("range").and_then(|v| v.to_str().ok());
    let builder = |status| {
        reply(status)
            .header("Content-Type", &entry.kind)
            .header("Accept-Ranges", "bytes")
    };
    let mut body = Vec::new();
    let response = match range::parse(range, size) {
        Range::Invalid => reply(416)
            .header("Content-Range", format!("bytes */{size}"))
            .body(body),
        Range::Whole => match file.read_to_end(&mut body) {
            Ok(_) => builder(200).header("Content-Length", size).body(body),
            Err(_) => return empty(500),
        },
        Range::Part(start, end) => {
            let length = end - start + 1;
            let read = file
                .seek(SeekFrom::Start(start))
                .and_then(|_| file.take(length).read_to_end(&mut body));
            if read.is_err() {
                return empty(500);
            }
            builder(206)
                .header("Content-Range", format!("bytes {start}-{end}/{size}"))
                .header("Content-Length", body.len())
                .body(body)
        }
    };
    response.unwrap_or_else(|_| empty(500))
}

/// Windows keeps the display on for as long as the thread that asked is alive.
#[cfg(windows)]
fn keep_awake() {
    #[link(name = "kernel32")]
    extern "system" {
        fn SetThreadExecutionState(flags: u32) -> u32;
    }
    const CONTINUOUS_SYSTEM_DISPLAY: u32 = 0x8000_0000 | 0x1 | 0x2;
    // SAFETY: a plain Win32 call that takes flags and touches no memory of ours.
    unsafe { SetThreadExecutionState(CONTINUOUS_SYSTEM_DISPLAY) };
}
#[cfg(not(windows))]
fn keep_awake() {}

fn watch(app: AppHandle) {
    keep_awake();
    loop {
        std::thread::sleep(Duration::from_secs(1));
        let player = app.state::<Player>();
        let action = player.watchdog().tick(Instant::now());
        let Some(action) = action else { continue };
        if action != Action::Probe {
            player.log.write(&format!("Watchdog: {action:?}"));
        }
        match action {
            Action::Load => load_screen(&app),
            Action::ShowOffline => show(&app, local_page("reason=no-response")),
            Action::Probe => {
                let answers = tauri::async_runtime::block_on(player.library.reachable(&player.site));
                // Someone may have opened the settings while we were asking.
                if answers && player.watchdog().is_offline() {
                    load_screen(&app);
                }
            }
            Action::Restart => {
                app.request_restart();
                return;
            }
        }
    }
}

fn shortcuts(app: &AppHandle) {
    let add = |keys: &str, run: fn(&AppHandle)| {
        let result = app.global_shortcut().on_shortcut(keys, move |app, _, event| {
            if event.state == ShortcutState::Pressed {
                run(app);
            }
        });
        // Another program may own the keys; the screen still has to start.
        if let Err(error) = result {
            app.state::<Player>().log.write(&format!("Shortcut {keys}: {error}"));
        }
    };
    add("Ctrl+Shift+Q", |app| app.exit(0));
    add("Ctrl+Shift+R", load_screen);
    add("Ctrl+Shift+S", show_settings);
    add("F11", |app| {
        if let Some(window) = app.get_webview_window("main") {
            let on = !window.is_fullscreen().unwrap_or(false);
            let _ = window.set_fullscreen(on);
            let _ = window.set_decorations(!on);
        }
    });
}

fn setup(app: &AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let data = app.path().app_data_dir()?;
    fs::create_dir_all(&data)?;
    let config_file = data.join("config.json");
    let config: Config = fs::read(&config_file)
        .ok()
        .and_then(|data| serde_json::from_slice(&data).ok())
        .unwrap_or_default();
    let site = web_url(&config.url).unwrap_or(Url::parse(DEFAULT_URL)?);
    let kiosk = config.kiosk;
    let log = Log::new(data.join("player.log"));
    log.write(concat!("Started ", env!("CARGO_PKG_VERSION")));
    app.manage(Player {
        config,
        config_file,
        site: site.clone(),
        library: Library::open(data.join("media"))?,
        log,
        watchdog: Mutex::new(Watchdog::new(Instant::now())),
    });

    let origin = site.origin().ascii_serialization();
    let mut capability = CapabilityBuilder::new("site")
        .local(false)
        .remote(format!("{origin}/*"))
        .window("main");
    for name in ["beat", "report-error", "prepare-media", "forget-media", "clear-media"] {
        capability = capability.permission(format!("allow-{name}"));
    }
    app.add_capability(capability)?;

    let bridge = include_str!("bridge.js")
        .replace("__SITE__", &serde_json::to_string(&origin)?)
        .replace("__VERSION__", &serde_json::to_string(env!("CARGO_PKG_VERSION"))?);
    let allowed = site.origin();
    let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(site))
        .title("Ezaati Player")
        .inner_size(1280.0, 720.0)
        .fullscreen(kiosk)
        .decorations(!kiosk)
        .background_color(tauri::window::Color(0, 0, 0, 255))
        .use_https_scheme(true)
        .initialization_script(bridge)
        // The TV never leaves the configured site.
        .on_navigation(move |url| url.origin() == allowed || is_local(url) || url.scheme() == "about")
        .on_new_window(|_, _| NewWindowResponse::Deny);
    // The first line of flags is what Tauri sets by itself; giving any replaces them.
    #[cfg(windows)]
    let window = window.additional_browser_args(concat!(
        "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection",
        " --autoplay-policy=no-user-gesture-required",
        " --disable-background-timer-throttling",
        " --disable-renderer-backgrounding",
        " --disable-backgrounding-occluded-windows",
    ));
    window.build()?;

    shortcuts(app);
    #[cfg(not(debug_assertions))]
    {
        use tauri_plugin_autostart::ManagerExt;
        if let Err(error) = app.autolaunch().enable() {
            app.state::<Player>().log.write(&format!("Autostart: {error}"));
        }
    }
    let handle = app.clone();
    std::thread::spawn(move || watch(handle));
    Ok(())
}

fn main() {
    tauri::Builder::default()
        // Must stay first: a second start only brings the running player to the front.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .register_asynchronous_uri_scheme_protocol(SCHEME, |context, request, responder| {
            let app = context.app_handle().clone();
            std::thread::spawn(move || responder.respond(serve_media(&app.state::<Player>(), &request)));
        })
        .invoke_handler(tauri::generate_handler![
            beat,
            report_error,
            prepare_media,
            forget_media,
            clear_media,
            get_settings,
            save_settings,
            retry
        ])
        .setup(|app| setup(app.handle()))
        .run(tauri::generate_context!())
        .expect("Ezaati Player could not start");
}
