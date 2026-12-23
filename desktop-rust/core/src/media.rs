//! Downloads TV media (Google Drive links or direct URLs) to disk, once, and remembers them.
//! Same rules and index format as desktop/downloader.cjs.
use regex::Regex;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, HashMap},
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc, Mutex, MutexGuard,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use url::Url;

const LIMIT_BYTES: u64 = 20 * 1024 * 1024 * 1024;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Entry {
    pub file: String,
    pub size: u64,
    #[serde(rename = "type")]
    pub kind: String,
    pub saved: u64,
}

impl Entry {
    pub fn hash(&self) -> &str {
        self.file.split('.').next().unwrap_or_default()
    }
}

/// A short code the website understands, such as DRIVE_NOT_PUBLIC.
#[derive(Debug)]
pub struct Failure(pub String);
type Result<T> = std::result::Result<T, Failure>;
impl<E: std::error::Error> From<E> for Failure {
    fn from(error: E) -> Self {
        Failure(error.to_string())
    }
}
fn fail<T>(code: &str) -> Result<T> {
    Err(Failure(code.into()))
}
fn guard<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|e| e.into_inner())
}

/// Google Drive id + resourcekey from a share link or the site's /api/drive-video proxy URL.
pub fn drive_target(url: &Url) -> Option<(String, String)> {
    let query = |name: &str| url.query_pairs().find(|(k, _)| k == name).map(|(_, v)| v.into_owned());
    let id = if url.host_str() == Some("drive.google.com") {
        match url.path().strip_prefix("/file/d/") {
            Some(rest) => rest.split('/').next().map(str::to_owned),
            None if ["/open", "/uc"].contains(&url.path()) => query("id"),
            None => None,
        }
    } else if url.path() == "/api/drive-video" {
        query("id")
    } else {
        None
    }?;
    let valid = (10..=200).contains(&id.len())
        && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-');
    valid.then(|| (id, query("resourcekey").unwrap_or_default()))
}

fn drive_download_url(id: &str, key: &str) -> Url {
    let mut url = Url::parse("https://drive.usercontent.google.com/download").expect("constant URL");
    url.query_pairs_mut()
        .append_pair("id", id)
        .append_pair("export", "download")
        .append_pair("confirm", "t");
    if !key.is_empty() {
        url.query_pairs_mut().append_pair("resourcekey", key);
    }
    url
}

/// Large files get a "can't scan for viruses" HTML form; resubmit it with its hidden fields.
pub fn confirm_form_url(html: &str) -> Option<Url> {
    let find = |pattern: &str, text: &str| {
        Some(Regex::new(pattern).ok()?.captures(text)?.get(1)?.as_str().replace("&amp;", "&"))
    };
    let mut url = Url::parse(&find(r#"(?i)<form[^>]+action="([^"]+)""#, html)?).ok()?;
    let mut fields: BTreeMap<String, String> = url.query_pairs().into_owned().collect();
    for input in Regex::new(r#"(?i)<input[^>]+type="hidden"[^>]*>"#).ok()?.find_iter(html) {
        if let Some(name) = find(r#"name="([^"]+)""#, input.as_str()) {
            fields.insert(name, find(r#"value="([^"]*)""#, input.as_str()).unwrap_or_default());
        }
    }
    url.query_pairs_mut().clear().extend_pairs(fields);
    Some(url)
}

fn extension(kind: &str) -> &'static str {
    match kind {
        "video/mp4" | "video/x-m4v" => ".mp4",
        "video/webm" => ".webm",
        "video/quicktime" => ".mov",
        "audio/mpeg" => ".mp3",
        "audio/mp4" => ".m4a",
        "audio/wav" => ".wav",
        "audio/ogg" => ".ogg",
        "image/jpeg" => ".jpg",
        "image/png" => ".png",
        "image/gif" => ".gif",
        "image/webp" => ".webp",
        _ => ".bin",
    }
}

fn safe_name(name: &str) -> bool {
    name.split_once('.').is_some_and(|(hash, ext)| {
        hash.len() == 32
            && hash.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
            && !ext.is_empty()
            && ext.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
    })
}

/// A power cut can leave an empty or shortened file behind a valid index entry.
fn intact(path: &Path, entry: &Entry) -> bool {
    fs::metadata(path).is_ok_and(|file| file.len() == entry.size)
}

/// Deletes an unfinished download unless it was completed.
struct Partial(PathBuf, bool);
impl Drop for Partial {
    fn drop(&mut self) {
        if !self.1 {
            let _ = fs::remove_file(&self.0);
        }
    }
}
struct Busy<'a>(&'a AtomicUsize);
impl Drop for Busy<'_> {
    fn drop(&mut self) {
        self.0.fetch_sub(1, Ordering::SeqCst);
    }
}

pub struct Library {
    pub dir: PathBuf,
    client: reqwest::Client,
    index: Mutex<BTreeMap<String, Entry>>,
    keys: Mutex<HashMap<String, Arc<tokio::sync::Mutex<()>>>>,
    active: AtomicUsize,
}

impl Library {
    pub fn open(dir: PathBuf) -> std::io::Result<Self> {
        fs::create_dir_all(&dir)?;
        let index = fs::read(dir.join("index.json"))
            .ok()
            .and_then(|data| serde_json::from_slice(&data).ok())
            .unwrap_or_default();
        let client = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(20))
            .read_timeout(Duration::from_secs(60))
            .build()
            .map_err(std::io::Error::other)?;
        Ok(Self {
            dir,
            client,
            index: Mutex::new(index),
            keys: Mutex::default(),
            active: AtomicUsize::new(0),
        })
    }

    /// Does the site answer at all? Any HTTP answer counts.
    pub async fn reachable(&self, url: &Url) -> bool {
        let request = self.client.head(url.clone()).timeout(Duration::from_secs(10));
        request.send().await.is_ok()
    }

    /// Replace the index atomically: a restart in the middle must keep the completed files.
    fn save(&self, index: &BTreeMap<String, Entry>) -> Result<()> {
        let temporary = self.dir.join("index.json.tmp");
        fs::write(&temporary, serde_json::to_vec_pretty(index)?)?;
        fs::rename(temporary, self.dir.join("index.json"))?;
        Ok(())
    }

    fn parse(url: &str, base: &Url) -> Result<(Url, String)> {
        let url = base.join(url)?;
        if !["http", "https"].contains(&url.scheme()) {
            return fail("HTTP_ERROR");
        }
        let key = drive_target(&url).map_or_else(|| url.to_string(), |(id, _)| format!("drive:{id}"));
        Ok((url, key))
    }

    fn saved(&self, key: &str) -> Option<Entry> {
        let entry = guard(&self.index).get(key).cloned()?;
        (safe_name(&entry.file) && intact(&self.dir.join(&entry.file), &entry)).then_some(entry)
    }

    /// Returns the saved entry, downloading it first if needed. Concurrent calls share one download.
    pub async fn prepare(
        &self,
        url: &str,
        base: &Url,
        kind: Option<&str>,
        progress: impl Fn(u64, u64) + Send,
    ) -> Result<Entry> {
        let (url, key) = Self::parse(url, base)?;
        self.active.fetch_add(1, Ordering::SeqCst);
        let _busy = Busy(&self.active);
        let lock = guard(&self.keys).entry(key.clone()).or_default().clone();
        let _turn = lock.lock().await;
        if let Some(entry) = self.saved(&key) {
            progress(entry.size, entry.size);
            return Ok(entry);
        }
        let entry = self.download(url, &key, kind, progress).await?;
        let mut index = guard(&self.index);
        index.insert(key, entry.clone());
        self.save(&index)?;
        Ok(entry)
    }

    async fn download(
        &self,
        url: Url,
        key: &str,
        kind: Option<&str>,
        progress: impl Fn(u64, u64) + Send,
    ) -> Result<Entry> {
        let drive = drive_target(&url);
        let mut target = match &drive {
            Some((id, resource)) => drive_download_url(id, resource),
            None => url,
        };
        let mut attempt = 0;
        let (mut response, mut mime) = loop {
            let response = self.client.get(target.clone()).send().await?;
            let mime = response
                .headers()
                .get("content-type")
                .and_then(|v| v.to_str().ok())
                .and_then(|v| v.split(';').next())
                .unwrap_or_default()
                .trim()
                .to_ascii_lowercase();
            attempt += 1;
            if drive.is_some() && mime == "text/html" && attempt < 3 {
                match confirm_form_url(&response.text().await?) {
                    Some(next) => target = next,
                    None => return fail("DRIVE_NOT_PUBLIC"),
                }
                continue;
            }
            break (response, mime);
        };
        if !response.status().is_success() {
            return fail(match (response.status().as_u16(), &drive) {
                (429, _) => "DRIVE_QUOTA",
                (_, Some(_)) => "DRIVE_NOT_PUBLIC",
                _ => "HTTP_ERROR",
            });
        }
        if mime == "text/html" {
            return fail("DRIVE_NOT_PUBLIC");
        }
        if mime.is_empty() || mime == "application/octet-stream" {
            mime = match kind {
                Some("audio") => "audio/mpeg",
                Some("image") => "image/jpeg",
                _ => "video/mp4",
            }
            .into();
        }
        let total = response.content_length().unwrap_or(0);
        let hash = format!("{:x}", Sha256::digest(key.as_bytes()));
        let file = format!("{}{}", &hash[..32], extension(&mime));
        let mut partial = Partial(self.dir.join(format!("{file}.part")), false);
        let mut out = fs::File::create(&partial.0)?;
        let mut loaded = 0u64;
        let mut reported = Instant::now();
        while let Some(chunk) = response.chunk().await? {
            loaded += chunk.len() as u64;
            if loaded > LIMIT_BYTES {
                return fail("FILE_TOO_LARGE");
            }
            out.write_all(&chunk)?;
            if reported.elapsed() > Duration::from_millis(250) {
                reported = Instant::now();
                progress(loaded, total);
            }
        }
        out.sync_all()?;
        drop(out);
        if loaded == 0 {
            return fail("EMPTY_FILE");
        }
        if total != 0 && loaded != total {
            return fail("INCOMPLETE_DOWNLOAD");
        }
        fs::rename(&partial.0, self.dir.join(&file))?;
        partial.1 = true;
        progress(loaded, loaded);
        let saved = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
        Ok(Entry { file, size: loaded, kind: mime, saved })
    }

    pub fn forget(&self, url: &str, base: &Url) -> Result<()> {
        let (_, key) = Self::parse(url, base)?;
        let mut index = guard(&self.index);
        if let Some(entry) = index.remove(&key) {
            self.save(&index)?;
            self.delete(&entry);
        }
        Ok(())
    }

    pub fn clear(&self) -> Result<()> {
        if self.active.load(Ordering::SeqCst) > 0 {
            return fail("DOWNLOAD_IN_PROGRESS");
        }
        let mut index = guard(&self.index);
        let old = std::mem::take(&mut *index);
        self.save(&index)?;
        old.values().for_each(|entry| self.delete(entry));
        Ok(())
    }

    fn delete(&self, entry: &Entry) {
        if safe_name(&entry.file) {
            let _ = fs::remove_file(self.dir.join(&entry.file));
        }
    }

    /// Finds a saved file by its hash (the name without its extension). Nothing else is served.
    pub fn file_for(&self, hash: &str) -> Option<(PathBuf, Entry)> {
        let entry = guard(&self.index).values().find(|e| e.hash() == hash).cloned()?;
        let path = self.dir.join(&entry.file);
        (safe_name(&entry.file) && intact(&path, &entry)).then_some((path, entry))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{io::Read, net::TcpListener};

    /// A tiny server: answers each request with (status line, headers, body) for its path.
    fn serve(answer: fn(&str) -> (&'static str, &'static str, &'static [u8])) -> (Url, Arc<AtomicUsize>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let base = Url::parse(&format!("http://{}/tv", listener.local_addr().unwrap())).unwrap();
        let hits = Arc::new(AtomicUsize::new(0));
        let count = hits.clone();
        std::thread::spawn(move || {
            for stream in listener.incoming() {
                let mut stream = stream.unwrap();
                let mut buffer = [0; 4096];
                let n = stream.read(&mut buffer).unwrap_or(0);
                let request = String::from_utf8_lossy(&buffer[..n]).into_owned();
                count.fetch_add(1, Ordering::SeqCst);
                let (status, headers, body) = answer(request.split(' ').nth(1).unwrap_or("/"));
                let _ = write!(stream, "HTTP/1.1 {status}\r\n{headers}Connection: close\r\n\r\n");
                let _ = stream.write_all(body);
            }
        });
        (base, hits)
    }

    #[test]
    fn recognises_drive_links() {
        let id = |s: &str| drive_target(&Url::parse(s).unwrap()).map(|t| t.0);
        assert_eq!(id("https://drive.google.com/file/d/abcDEF_123-x/view").as_deref(), Some("abcDEF_123-x"));
        assert_eq!(id("https://drive.google.com/open?id=abcDEF_123-x").as_deref(), Some("abcDEF_123-x"));
        assert_eq!(id("https://ezaati.com/api/drive-video?id=abcDEF_123-x").as_deref(), Some("abcDEF_123-x"));
        assert_eq!(id("https://drive.google.com/open?id=short"), None);
        assert_eq!(id("https://example.com/video.mp4"), None);
    }

    #[test]
    fn resubmits_the_large_file_form() {
        let html = r#"<form id="f" action="https://drive.usercontent.google.com/download?a=1&amp;b=2" method="get">
            <input type="hidden" name="id" value="xyz"><input type="hidden" name="uuid" value="u-1"></form>"#;
        let url = confirm_form_url(html).unwrap();
        assert_eq!(url.query(), Some("a=1&b=2&id=xyz&uuid=u-1"));
        assert!(confirm_form_url("<p>Sign in</p>").is_none());
    }

    #[tokio::test]
    async fn downloads_once_even_when_asked_twice_and_survives_restart() {
        let (base, hits) = serve(|_| ("200 OK", "Content-Type: video/webm\r\nContent-Length: 5\r\n", b"video"));
        let dir = tempfile::tempdir().unwrap();
        let library = Library::open(dir.path().into()).unwrap();
        let (a, b) = tokio::join!(
            library.prepare("/a.webm", &base, Some("video"), |_, _| {}),
            library.prepare("/a.webm", &base, Some("video"), |_, _| {})
        );
        assert_eq!(a.unwrap().file, b.unwrap().file);
        assert_eq!(hits.load(Ordering::SeqCst), 1);
        let library = Library::open(dir.path().into()).unwrap();
        let entry = library.prepare("/a.webm", &base, None, |_, _| {}).await.unwrap();
        assert_eq!(hits.load(Ordering::SeqCst), 1);
        assert_eq!((entry.size, entry.kind.as_str()), (5, "video/webm"));
        let (path, _) = library.file_for(entry.hash()).unwrap();
        assert_eq!(fs::read(path).unwrap(), b"video");
        fs::write(library.dir.join(&entry.file), b"").unwrap();
        assert!(library.file_for(entry.hash()).is_none());
        library.prepare("/a.webm", &base, None, |_, _| {}).await.unwrap();
        assert_eq!(hits.load(Ordering::SeqCst), 2);
        assert!(library.file_for("../index.json").is_none());
        assert!(library.file_for("index").is_none());
        library.clear().unwrap();
        assert!(library.file_for(entry.hash()).is_none());
    }

    #[tokio::test]
    async fn failed_downloads_leave_nothing_behind() {
        let (base, _) = serve(|path| match path {
            "/cut" => ("200 OK", "Content-Type: video/mp4\r\nContent-Length: 50\r\n", b"half"),
            "/html" => ("200 OK", "Content-Type: text/html\r\nContent-Length: 2\r\n", b"hi"),
            "/empty" => ("200 OK", "Content-Type: video/mp4\r\nContent-Length: 0\r\n", b""),
            _ => ("404 Not Found", "Content-Length: 0\r\n", b""),
        });
        let dir = tempfile::tempdir().unwrap();
        let library = Library::open(dir.path().into()).unwrap();
        for path in ["/cut", "/html", "/empty", "/missing", "file:///etc/passwd"] {
            assert!(library.prepare(path, &base, None, |_, _| {}).await.is_err(), "{path}");
        }
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 0);
        library.clear().unwrap();
    }

    #[tokio::test]
    async fn reachability() {
        let (base, _) = serve(|_| ("500 Oops", "Content-Length: 0\r\n", b""));
        let dir = tempfile::tempdir().unwrap();
        let library = Library::open(dir.path().into()).unwrap();
        assert!(library.reachable(&base).await);
        assert!(!library.reachable(&Url::parse("http://127.0.0.1:9/").unwrap()).await);
    }
}
