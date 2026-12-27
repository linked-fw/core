//! The flag `i` as JavaScript reads it without the flag `u`.
//!
//! There two characters are equal when their simple upper case is, and a character outside ASCII
//! never equals one inside it. The engine folds cases as Unicode does, so that `[k]` would match the
//! Kelvin sign. A pattern is therefore written out with the cases of its characters, `[kK]` for `k`,
//! and needs no flag.
//!
//! With the flag `u` too, the engine folds cases as JavaScript does, except that it leaves the long s
//! and the Kelvin sign out of `\w`.

use std::collections::HashMap;
use std::sync::LazyLock;

use regress::Regex;

/// The characters that are equal to another one, by what they are compared as.
static EQUAL: LazyLock<HashMap<char, Vec<char>>> = LazyLock::new(|| {
    let mut equal: HashMap<char, Vec<char>> = HashMap::new();
    for c in '\0'..='\u{ffff}' {
        equal.entry(compared_as(c)).or_default().push(c);
    }
    equal.retain(|_, characters| characters.len() > 1);
    equal
});

/// `Canonicalize` of ECMAScript, for a pattern without the flag `u`.
fn compared_as(c: char) -> char {
    let mut upper = c.to_uppercase();
    match (upper.next(), upper.next()) {
        (Some(upper), None) if c.is_ascii() || !upper.is_ascii() => upper,
        _ => c,
    }
}

/// The pattern written so that it needs no flag `i`. Nothing for one that refers back to a group,
/// because that compares two parts of the text, and for one that is no regular expression.
pub(crate) fn written_out(source: &str) -> Option<String> {
    let mut out = String::new();
    let mut rest = source;
    while let Some(next) = rest.chars().next() {
        let length;
        match next {
            '[' => {
                length = class_length(rest)?;
                out.push_str(&class(&rest[..length])?);
            }
            '\\' => {
                let (character, end) = escape(rest)?;
                length = end;
                match character {
                    Some(c) if EQUAL.contains_key(&compared_as(c)) => out.push_str(&all_of(c)),
                    _ => out.push_str(&rest[..length]),
                }
            }
            '(' if rest.starts_with("(?<") && !rest.starts_with("(?<=") && !rest.starts_with("(?<!") => {
                length = rest.find('>')? + 1;
                out.push_str(&rest[..length]);
            }
            '(' if rest.starts_with("(?") => {
                rest[2..].starts_with([':', '=', '!', '<']).then_some(())?;
                length = 3;
                out.push_str(&rest[..length]);
            }
            _ => {
                length = next.len_utf8();
                out.push_str(&all_of(next));
            }
        }
        rest = &rest[length..];
    }
    Some(out)
}

/// The letters outside ASCII that are equal to one inside it, as members of a class.
const FOLDED: &str = r"\u017f\u212a";

/// A pattern with the flags `i` and `u`, or `i` and `v`, in which `\w`, `\W`, `\b` and `\B` count the
/// [`FOLDED`] letters. `nested` says that a class can hold classes, which is so with `v`. The pattern
/// has to be a valid one.
pub(crate) fn with_folded_words(source: &str, nested: bool) -> String {
    let word = format!(r"[\w{FOLDED}]");
    let other = r"\u0000-\/:-@\[-\^`\{-\u017e\u0180-\u2129\u212b-\u{10ffff}";
    let mut out = String::new();
    let mut depth = 0;
    let mut chars = source.chars();
    while let Some(c) = chars.next() {
        if c != '\\' {
            match c {
                '[' if depth == 0 || nested => depth += 1,
                ']' if depth > 0 => depth -= 1,
                _ => {}
            }
            out.push(c);
            continue;
        }
        let Some(escaped) = chars.next() else { break };
        match escaped {
            'w' if depth > 0 && !nested => out.push_str(&word[1..word.len() - 1]),
            'w' => out.push_str(&word),
            'W' if depth > 0 && !nested => out.push_str(other),
            'W' => out.push_str(&format!("[{other}]")),
            'b' if depth == 0 => out.push_str(&format!("(?:(?<={word})(?!{word})|(?<!{word})(?={word}))")),
            'B' if depth == 0 => out.push_str(&format!("(?:(?<={word})(?={word})|(?<!{word})(?!{word}))")),
            _ => {
                out.extend(['\\', escaped]);
                if escaped == 'c' {
                    out.extend(chars.next());
                }
            }
        }
    }
    out
}

/// The character and those equal to it.
fn all_of(c: char) -> String {
    match EQUAL.get(&compared_as(c)) {
        Some(equal) => format!("[{}]", listed(equal)),
        None => c.to_string(),
    }
}

fn listed(characters: &[char]) -> String {
    characters.iter().map(|c| format!("\\u{:04x}", *c as u32)).collect()
}

/// The one character an escape stands for, if it does, and how long the escape is. Nothing for a
/// reference to a group and the old octal escapes, which look like one.
fn escape(text: &str) -> Option<(Option<char>, usize)> {
    let next = text[1..].chars().next()?;
    let hex = |digits: usize| {
        let digits = text.get(2..2 + digits).filter(|text| text.bytes().all(|b| b.is_ascii_hexdigit()));
        digits.map(|digits| (u32::from_str_radix(digits, 16).ok().and_then(char::from_u32), 2 + digits.len()))
    };
    let itself = (Some(next), 1 + next.len_utf8());
    match next {
        '1'..='9' | 'k' => None,
        '0' => (!text[2..].starts_with(|c: char| c.is_ascii_digit())).then_some((None, 2)),
        'c' => text[2..].starts_with(|c: char| c.is_ascii_alphabetic()).then_some((None, 3)),
        'x' => Some(hex(2).unwrap_or(itself)),
        'u' => Some(hex(4).unwrap_or(itself)),
        'd' | 'D' | 'w' | 'W' | 's' | 'S' | 'b' | 'B' | 'f' | 'n' | 'r' | 't' | 'v' => Some((None, 2)),
        _ => Some(itself),
    }
}

/// How long the class is that the text starts with.
pub(crate) fn class_length(text: &str) -> Option<usize> {
    let mut at = 1;
    loop {
        match text[at..].chars().next()? {
            ']' => return Some(at + 1),
            '\\' => at += 1 + text[at + 1..].chars().next()?.len_utf8(),
            next => at += next.len_utf8(),
        }
    }
}

/// The class and the characters that are equal to one of its own.
fn class(class: &str) -> Option<String> {
    let negated = class.starts_with("[^");
    let members = Regex::new(&if negated { class.replacen('^', "", 1) } else { class.to_owned() }).ok()?;
    let is_member = |c: &char| members.find_from_ucs2(c.encode_utf16(&mut [0; 2]), 0).next().is_some();
    let mut more = Vec::new();
    for equal in EQUAL.values() {
        let (own, others): (Vec<char>, Vec<char>) = equal.iter().partition(|c| is_member(c));
        if !own.is_empty() {
            more.extend(others);
        }
    }
    more.sort_unstable();
    Some(match (more.is_empty(), negated) {
        (true, _) => class.to_owned(),
        (false, true) => format!("(?:(?![{}]){class})", listed(&more)),
        (false, false) => format!("(?:{class}|[{}])", listed(&more)),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn matched(pattern: &str, texts: &str) -> String {
        let regex = Regex::new(&written_out(pattern).expect("a pattern")).expect("a pattern");
        let found = |c: &char| regex.find_from_ucs2(c.encode_utf16(&mut [0; 2]), 0).next().is_some();
        texts.chars().filter(found).collect()
    }

    /// The answers are those of JavaScript.
    #[test]
    fn characters_are_compared_by_upper_case() {
        let texts = "kK\u{212a}sS\u{17f}åÅ\u{212b}ß\u{1e9e}iIıİµμ";
        assert_eq!(matched("^[ks]$", texts), "kKsS");
        assert_eq!(matched("^(?:k|s)$", texts), "kKsS");
        assert_eq!(matched(r"^(?:\x6b|\u0073)$", texts), "kKsS");
        assert_eq!(matched("^\u{17f}$", texts), "\u{17f}");
        assert_eq!(matched("^[a-z]$", texts), "kKsSiI");
        assert_eq!(matched("^[å]$", texts), "åÅ");
        assert_eq!(matched("^ß$", texts), "ß");
        assert_eq!(matched("^[µ]$", texts), "µμ");
        assert_eq!(matched("^[^ks]$", "kK\u{212a}\u{17f}1"), "\u{212a}\u{17f}1");
        assert_eq!(matched(r"^[\]k]$", "]K\u{212a}"), "]K");
        assert_eq!(matched(r"^(?<letter>\W)$", texts), "\u{212a}\u{17f}åÅ\u{212b}ß\u{1e9e}ıİµμ");
    }

    /// The answers are those of JavaScript.
    #[test]
    fn a_word_has_the_letters_that_fold_into_ascii() {
        for (pattern, texts, found) in [
            (r"^\w$", "sS\u{17f}\u{212a}é-", "sS\u{17f}\u{212a}"),
            (r"^\W$", "sS\u{17f}\u{212a}é-", "é-"),
            (r"^[\w\-]$", "s\u{17f}é-", "s\u{17f}-"),
            (r"^[^\w]$", "s\u{17f}é-", "é-"),
            (r"^[\W1]$", "s1\u{17f}é-", "1é-"),
            (r"^[^\W]$", "s1\u{17f}é-", "s1\u{17f}"),
            (r"^\\w?$", "\\w", "\\"),
            (r"\b", "s\u{17f}é", "s\u{17f}"),
            (r"\B", "s\u{17f}é", "é"),
        ] {
            for (flags, nested) in [("iu", false), ("iuv", true)] {
                let regex = Regex::with_flags(&with_folded_words(pattern, nested), flags).expect("a pattern");
                let is_found = |c: &char| regex.find(c.encode_utf8(&mut [0; 4])).is_some();
                assert_eq!(texts.chars().filter(is_found).collect::<String>(), found, "{pattern} {flags}");
            }
        }
    }

    #[test]
    fn what_has_no_case_stays() {
        for pattern in [r"^[0-9-]{2,3}\[\d$", r"[\d_]", "1|2", "", r"\\\cA\0"] {
            assert_eq!(written_out(pattern).as_deref(), Some(pattern));
        }
    }

    #[test]
    fn some_are_left_to_the_engine() {
        for pattern in [r"(a)\1", r"(?<a>b)\k<a>", "[a", r"a\"] {
            assert_eq!(written_out(pattern), None);
        }
    }
}
