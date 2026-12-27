//! What a program says outside of its answers.

use std::fmt::Arguments;

/// Warns that something the caller relies on does not hold, such as a transaction that is none. A
/// program without a logger gets it on standard error: this must not be lost.
pub(crate) fn warn_loudly(message: Arguments<'_>) {
    if log::max_level() == log::LevelFilter::Off {
        eprintln!("linked-core: {message}");
    } else {
        log::warn!("{message}");
    }
}

/// Text from elsewhere, without what could move the cursor of a terminal or begin a line of a log.
pub(crate) fn printable(text: &str) -> String {
    text.chars().map(|c| if c.is_control() { ' ' } else { c }).collect()
}
