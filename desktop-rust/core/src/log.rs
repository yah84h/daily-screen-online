//! A small log file, so a problem on a TV can be read afterwards.
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
    sync::Mutex,
    time::SystemTime,
};

const LIMIT: u64 = 1024 * 1024;

pub struct Log {
    path: PathBuf,
    lock: Mutex<()>,
}

impl Log {
    pub fn new(path: PathBuf) -> Self {
        if let Some(dir) = path.parent() {
            let _ = fs::create_dir_all(dir);
        }
        Self {
            path,
            lock: Mutex::new(()),
        }
    }

    /// Never fails: a full disk must not take the screen down.
    pub fn write(&self, message: &str) {
        let _guard = self.lock.lock().unwrap_or_else(|e| e.into_inner());
        if fs::metadata(&self.path).is_ok_and(|m| m.len() > LIMIT) {
            let _ = fs::rename(&self.path, self.path.with_extension("old.log"));
        }
        let line: String = message.chars().take(2000).collect::<String>().replace(['\r', '\n'], " ");
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&self.path) {
            let now = humantime::format_rfc3339_seconds(SystemTime::now());
            let _ = writeln!(file, "{now} {line}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_one_line_per_entry_and_rotates() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("logs/player.log");
        let log = Log::new(path.clone());
        log.write("one\ntwo");
        assert_eq!(fs::read_to_string(&path).unwrap().lines().count(), 1);
        fs::write(&path, vec![b'x'; LIMIT as usize + 1]).unwrap();
        log.write("fresh");
        assert!(fs::metadata(&path).unwrap().len() < 200);
        assert!(path.with_extension("old.log").exists());
    }
}
