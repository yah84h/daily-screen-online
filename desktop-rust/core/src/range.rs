//! HTTP byte ranges, so videos seek and loop without being read into memory.

/// The largest piece returned at once. The video player simply asks for the next one.
pub const CHUNK: u64 = 2 * 1024 * 1024;

#[derive(Debug, PartialEq)]
pub enum Range {
    Whole,
    /// Inclusive start and end.
    Part(u64, u64),
    Invalid,
}

pub fn parse(header: Option<&str>, size: u64) -> Range {
    let Some((start, end)) = header
        .and_then(|h| h.trim().strip_prefix("bytes="))
        .and_then(|h| h.split_once('-'))
    else {
        return Range::Whole;
    };
    let (start, end) = match (start.parse::<u64>(), end.parse::<u64>()) {
        (Ok(start), Ok(end)) => (start, end.min(size.saturating_sub(1))),
        (Ok(start), Err(_)) if end.is_empty() => (start, size.saturating_sub(1)),
        (Err(_), Ok(last)) if start.is_empty() => (size.saturating_sub(last), size.saturating_sub(1)),
        _ => return Range::Whole,
    };
    if size == 0 || start > end {
        return Range::Invalid;
    }
    Range::Part(start, end.min(start + CHUNK - 1))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_ranges() {
        assert_eq!(parse(None, 100), Range::Whole);
        assert_eq!(parse(Some("bytes=0-"), 100), Range::Part(0, 99));
        assert_eq!(parse(Some("bytes=10-19"), 100), Range::Part(10, 19));
        assert_eq!(parse(Some("bytes=90-500"), 100), Range::Part(90, 99));
        assert_eq!(parse(Some("bytes=-10"), 100), Range::Part(90, 99));
        assert_eq!(parse(Some("bytes=100-"), 100), Range::Invalid);
        assert_eq!(parse(Some("bytes=0-"), 0), Range::Invalid);
        assert_eq!(parse(Some("bytes=x-y"), 100), Range::Whole);
        assert_eq!(parse(Some("bytes=5-"), CHUNK * 3), Range::Part(5, CHUNK + 4));
    }
}
