//! A string that is no Unicode.

fn main() {
    // values.strings/lone-surrogate
    let _ = "a\u{d83d}z";
}
