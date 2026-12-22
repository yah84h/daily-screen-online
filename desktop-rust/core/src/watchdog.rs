//! Decides when the screen needs help. The page sends a heartbeat every few seconds; a crash,
//! a freeze and a page that never loaded all look the same from here: the heartbeat stops.
use std::time::{Duration, Instant};

pub const LOAD_LIMIT: Duration = Duration::from_secs(25);
pub const SILENCE_LIMIT: Duration = Duration::from_secs(60);
pub const RETRY_AFTER: Duration = Duration::from_secs(15);
pub const DEAD_AFTER: Duration = Duration::from_secs(40);

#[derive(Debug, PartialEq, Clone, Copy)]
pub enum Action {
    /// Open the TV page again.
    Load,
    /// Show the built-in waiting page.
    ShowOffline,
    /// See if the site answers, then open it.
    Probe,
    /// Even the built-in page is silent: the browser engine is gone, start the app again.
    Restart,
}

#[derive(Debug, PartialEq, Clone, Copy)]
enum State {
    Loading(Instant),
    Running(Instant),
    Offline { since: Instant, probe: Instant, alive: bool },
    Settings,
}

pub struct Watchdog(State);

impl Watchdog {
    pub fn new(now: Instant) -> Self {
        Self(State::Loading(now))
    }
    pub fn loading(&mut self, now: Instant) {
        self.0 = State::Loading(now);
    }
    /// The settings page stays open for as long as someone needs it.
    pub fn settings(&mut self) {
        self.0 = State::Settings;
    }
    pub fn site_beat(&mut self, now: Instant) {
        if matches!(self.0, State::Loading(_) | State::Running(_)) {
            self.0 = State::Running(now);
        }
    }
    pub fn local_beat(&mut self) {
        if let State::Offline { alive, .. } = &mut self.0 {
            *alive = true;
        }
    }
    pub fn is_offline(&self) -> bool {
        matches!(self.0, State::Offline { .. })
    }
    pub fn tick(&mut self, now: Instant) -> Option<Action> {
        match &mut self.0 {
            State::Loading(since) if now.duration_since(*since) > LOAD_LIMIT => {
                self.0 = State::Offline { since: now, probe: now, alive: false };
                Some(Action::ShowOffline)
            }
            State::Running(last) if now.duration_since(*last) > SILENCE_LIMIT => {
                self.0 = State::Loading(now);
                Some(Action::Load)
            }
            State::Offline { probe, alive: true, .. } if now.duration_since(*probe) >= RETRY_AFTER => {
                *probe = now;
                Some(Action::Probe)
            }
            State::Offline { since, alive: false, .. } if now.duration_since(*since) > DEAD_AFTER => {
                Some(Action::Restart)
            }
            _ => None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn s(n: u64) -> Duration {
        Duration::from_secs(n)
    }

    #[test]
    fn healthy_page_is_left_alone() {
        let t = Instant::now();
        let mut w = Watchdog::new(t);
        for n in 1..500 {
            w.site_beat(t + s(n * 5));
            assert_eq!(w.tick(t + s(n * 5 + 4)), None);
        }
    }

    #[test]
    fn frozen_page_reloads_then_recovers() {
        let t = Instant::now();
        let mut w = Watchdog::new(t);
        w.site_beat(t + s(1));
        assert_eq!(w.tick(t + s(60)), None);
        assert_eq!(w.tick(t + s(62)), Some(Action::Load));
        w.site_beat(t + s(64));
        assert_eq!(w.tick(t + s(70)), None);
    }

    #[test]
    fn unreachable_site_waits_and_keeps_retrying() {
        let t = Instant::now();
        let mut w = Watchdog::new(t);
        assert_eq!(w.tick(t + s(26)), Some(Action::ShowOffline));
        w.local_beat();
        assert_eq!(w.tick(t + s(30)), None);
        assert_eq!(w.tick(t + s(41)), Some(Action::Probe));
        assert_eq!(w.tick(t + s(42)), None);
        assert_eq!(w.tick(t + s(56)), Some(Action::Probe));
        assert_eq!(w.tick(t + s(3600)), Some(Action::Probe));
        w.loading(t + s(3601));
        w.site_beat(t + s(3602));
        assert_eq!(w.tick(t + s(3605)), None);
    }

    #[test]
    fn dead_engine_restarts_the_app() {
        let t = Instant::now();
        let mut w = Watchdog::new(t);
        assert_eq!(w.tick(t + s(26)), Some(Action::ShowOffline));
        assert_eq!(w.tick(t + s(60)), None);
        assert_eq!(w.tick(t + s(67)), Some(Action::Restart));
    }

    #[test]
    fn settings_page_is_never_interrupted() {
        let t = Instant::now();
        let mut w = Watchdog::new(t);
        w.settings();
        w.site_beat(t + s(1));
        assert_eq!(w.tick(t + s(9999)), None);
    }
}
