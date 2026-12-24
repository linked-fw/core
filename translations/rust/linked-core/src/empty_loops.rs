//! Finds the patterns on which the engine never ends.
//!
//! A repeat whose body can match nothing, inside another repeat, as in `(?:(?:b|)*)*Q`, makes
//! `regress` go round without moving on the text `b`, and take memory until the process dies. The
//! text comes from the users of a program, so such a pattern is refused when its shape is checked. The same words can always be matched without repeating nothing.

use crate::ignore_case::class_length;

/// What can be repeated: a character, a class or a group.
#[derive(Clone, Copy, Default)]
struct Part {
    /// Whether it can match without taking a character.
    empty: bool,
    /// Whether there is a repeat in it whose own body can match nothing.
    repeats_nothing: bool,
}

/// A group that is not closed yet.
struct Group {
    /// The alternatives before this one.
    before: Part,
    /// This alternative, up to the last part.
    current: Part,
    last: Part,
    /// `(?=…)` and the like, which never take a character.
    looks_around: bool,
}

impl Group {
    fn new(looks_around: bool) -> Self {
        let nothing = Part { empty: true, repeats_nothing: false };
        Group { before: Part::default(), current: nothing, last: nothing, looks_around }
    }

    fn push(&mut self, next: Part) {
        self.current = self.with_last();
        self.last = next;
    }

    fn with_last(&self) -> Part {
        Part {
            empty: self.current.empty && self.last.empty,
            repeats_nothing: self.current.repeats_nothing || self.last.repeats_nothing,
        }
    }

    fn next_alternative(&mut self) {
        self.before = self.close();
        self.current = Part { empty: true, repeats_nothing: false };
        self.last = self.current;
    }

    fn close(&self) -> Part {
        let own = self.with_last();
        Part {
            empty: self.looks_around || self.before.empty || own.empty,
            repeats_nothing: self.before.repeats_nothing || own.repeats_nothing,
        }
    }
}

/// What makes a pattern more than the engine can read or match without running out of stack, which
/// would end the process. Patterns can come from data, as those of a catalog do.
pub(crate) fn too_large(source: &str) -> Option<&'static str> {
    if source.len() > 10_000 {
        return Some("is longer than 10,000 bytes");
    }
    let (mut alternatives, mut looking) = (0, 0);
    let mut open = Vec::new();
    let mut rest = source;
    while let Some(next) = rest.chars().next() {
        let length = match next {
            '(' => {
                let (looks_around, start) = opening(rest);
                open.push(looks_around);
                looking += usize::from(looks_around);
                start
            }
            ')' => {
                looking -= usize::from(open.pop() == Some(true));
                1
            }
            '|' => {
                alternatives += 1;
                1
            }
            '[' => class_length(rest).unwrap_or(1),
            '\\' => escape(rest).1,
            next => next.len_utf8(),
        };
        if open.len() > 50 {
            return Some("nests more than 50 groups");
        }
        if looking > 5 {
            return Some("nests more than 5 groups that look around");
        }
        rest = rest.get(length..).unwrap_or_default();
    }
    (alternatives > 500).then_some("has more than 500 alternatives")
}

/// Whether the engine could go round for ever in this pattern.
pub(crate) fn never_ends(source: &str) -> bool {
    let character = Part::default();
    let nothing = Part { empty: true, repeats_nothing: false };
    let mut group = Group::new(false);
    let mut outer = Vec::new();
    let mut rest = source;
    while let Some(next) = rest.chars().next() {
        let mut length = next.len_utf8();
        match next {
            '(' => {
                let (looks_around, start) = opening(rest);
                length = start;
                outer.push(std::mem::replace(&mut group, Group::new(looks_around)));
            }
            ')' => {
                if let Some(around) = outer.pop() {
                    let closed = std::mem::replace(&mut group, around).close();
                    group.push(closed);
                }
            }
            '|' => group.next_alternative(),
            '^' | '$' => group.push(nothing),
            '[' => {
                length = class_length(rest).unwrap_or(length);
                group.push(character);
            }
            '\\' => {
                let (part, end) = escape(rest);
                length = end;
                group.push(part);
            }
            _ => match quantifier(rest) {
                Some((least, most, end)) => {
                    let body = group.last;
                    if body.repeats_nothing && most > 1 {
                        return true;
                    }
                    group.last = Part {
                        empty: body.empty || least == 0,
                        repeats_nothing: body.repeats_nothing || body.empty,
                    };
                    length = end;
                }
                None => group.push(character),
            },
        }
        rest = &rest[length..];
    }
    false
}

/// Whether the group that the text starts with looks around, and where its content starts.
fn opening(text: &str) -> (bool, usize) {
    for look in ["(?=", "(?!", "(?<=", "(?<!"] {
        if text.starts_with(look) {
            return (true, look.len());
        }
    }
    let named = text.starts_with("(?<").then(|| text.find('>')).flatten();
    (false, named.map_or(if text.starts_with("(?:") { 3 } else { 1 }, |end| end + 1))
}

/// What an escape matches, and how long it is. Digits that belong to it can follow.
fn escape(text: &str) -> (Part, usize) {
    let next = text[1..].chars().next();
    let up_to = |end: char| text.find(end).map_or(2, |at| at + 1);
    let length = match next {
        Some('k') if text[2..].starts_with('<') => up_to('>'),
        Some('u' | 'p' | 'P') if text[2..].starts_with('{') => up_to('}'),
        _ => 1 + next.map_or(0, char::len_utf8),
    };
    // A group that is referred to can have matched nothing.
    let empty = matches!(next, Some('b' | 'B' | 'k' | '1'..='9'));
    (Part { empty, repeats_nothing: false }, length)
}

/// The least and the most times of the quantifier that the text starts with, and its length.
fn quantifier(text: &str) -> Option<(u64, u64, usize)> {
    let (least, most, length) = match text.chars().next()? {
        '*' => (0, u64::MAX, 1),
        '+' => (1, u64::MAX, 1),
        '?' => (0, 1, 1),
        '{' => {
            let end = text.find('}')?;
            let (least, most) = text[1..end].split_once(',').unwrap_or((&text[1..end], &text[1..end]));
            let digits = |text: &str| text.bytes().all(|b| b.is_ascii_digit());
            if least.is_empty() || !digits(least) || !digits(most) {
                return None;
            }
            // What is too large for a number is as good as without end.
            let times = |text: &str| text.parse().unwrap_or(u64::MAX);
            (times(least), times(most), end + 1)
        }
        _ => return None,
    };
    Some((least, most, length + usize::from(text[length..].starts_with('?'))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn repeats_of_nothing_in_each_other_are_found() {
        for pattern in [
            "(?:(?:b|)?)*Q",
            "(?:(?:b|)*)*Q",
            "(?:(?:b|(?<!m)){1,2})*Q",
            "(?:(?:b*|c)+)+?Q",
            "(?:(?:b|)*c?)*Q",
            "^(?<word>(b*c*)*)*$",
            "(?:a(?:b|)*)*Q",
            r"(?:(b?)(?:\1)*)*Q",
            r"(?:(b?)(?:\k<a>|c)*){2,}Q",
        ] {
            assert!(never_ends(pattern), "{pattern}");
        }
    }

    #[test]
    fn others_are_not() {
        for pattern in [
            "",
            "(a+)+$",
            "(?:b*c*)*Q",
            "(?:b|)*Q",
            "(?:(?:b|c)*)*Q",
            r"^(\w+\s*)*$",
            r"^\p{L}{2}(?:[*(|]\u{1F600}x{2}*)*(?:\(*)*$",
            "a{,3}{x}",
            "(((",
            ")))*",
            "\\",
        ] {
            assert!(!never_ends(pattern), "{pattern}");
        }
    }
}
