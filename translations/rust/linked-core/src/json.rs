//! The JSON text of the wire: key order kept, numbers and strings as ECMAScript writes them.

/// A JSON value. Objects keep the order in which their keys were pushed.
#[derive(Clone, Debug, PartialEq)]
pub(crate) enum Json {
    Null,
    Bool(bool),
    Number(f64),
    String(String),
    Array(Vec<Json>),
    Object(Vec<(String, Json)>),
}

impl Json {
    pub fn string(text: impl Into<String>) -> Json {
        Json::String(text.into())
    }

    pub fn strings<T: Into<String>>(items: impl IntoIterator<Item = T>) -> Json {
        Json::Array(items.into_iter().map(Json::string).collect())
    }

    /// An object with one key.
    pub fn single(key: impl Into<String>, value: Json) -> Json {
        Json::Object(vec![(key.into(), value)])
    }

    /// An array that starts with a name, the shape of every computed value.
    pub fn call(name: &str, args: impl IntoIterator<Item = Json>) -> Json {
        let mut items = vec![Json::string(name)];
        items.extend(args);
        Json::Array(items)
    }

    pub fn write(&self, out: &mut String) {
        match self {
            Json::Null => out.push_str("null"),
            Json::Bool(value) => out.push_str(if *value { "true" } else { "false" }),
            Json::Number(value) => write_number(*value, out),
            Json::String(text) => write_string(text, out),
            Json::Array(items) => {
                out.push('[');
                for (index, item) in items.iter().enumerate() {
                    if index > 0 {
                        out.push(',');
                    }
                    item.write(out);
                }
                out.push(']');
            }
            Json::Object(entries) => {
                out.push('{');
                for (index, (key, value)) in entries.iter().enumerate() {
                    if index > 0 {
                        out.push(',');
                    }
                    write_string(key, out);
                    out.push(':');
                    value.write(out);
                }
                out.push('}');
            }
        }
    }

    pub fn to_text(&self) -> String {
        let mut out = String::new();
        self.write(&mut out);
        out
    }
}

/// The entries of one object, pushed in wire order.
#[derive(Default)]
pub(crate) struct Object(Vec<(String, Json)>);

impl Object {
    pub fn new() -> Self {
        Object::default()
    }

    pub fn put(&mut self, key: &str, value: Json) {
        self.0.push((key.to_owned(), value));
    }

    pub fn put_some(&mut self, key: &str, value: Option<Json>) {
        if let Some(value) = value {
            self.put(key, value);
        }
    }

    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }

    pub fn into_json(self) -> Json {
        Json::Object(self.0)
    }
}

fn write_string(text: &str, out: &mut String) {
    out.push('"');
    for c in text.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\u{8}' => out.push_str("\\b"),
            '\t' => out.push_str("\\t"),
            '\n' => out.push_str("\\n"),
            '\u{c}' => out.push_str("\\f"),
            '\r' => out.push_str("\\r"),
            c if c < '\u{20}' => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}

/// `Number::toString` of ECMAScript. Rust's `{:e}` gives the same shortest digits.
pub(crate) fn write_number(value: f64, out: &mut String) {
    if value == 0.0 {
        out.push('0');
        return;
    }
    if !value.is_finite() {
        // The encoder refuses these before it writes; JSON has no word for them.
        out.push_str("null");
        return;
    }
    let scientific = format!("{:e}", value.abs());
    let (mantissa, exponent) = scientific.split_once('e').unwrap_or((&scientific, "0"));
    let digits: String = mantissa.chars().filter(|c| *c != '.').collect();
    let exponent: i32 = exponent.parse().unwrap_or(0);
    let count = digits.len() as i32;
    if value < 0.0 {
        out.push('-');
    }
    if exponent >= 21 || exponent <= -7 {
        out.push_str(&digits[..1]);
        if count > 1 {
            out.push('.');
            out.push_str(&digits[1..]);
        }
        out.push('e');
        out.push(if exponent < 0 { '-' } else { '+' });
        out.push_str(&exponent.abs().to_string());
    } else if exponent < 0 {
        out.push_str("0.");
        out.push_str(&"0".repeat((-exponent - 1) as usize));
        out.push_str(&digits);
    } else if count <= exponent + 1 {
        out.push_str(&digits);
        out.push_str(&"0".repeat((exponent + 1 - count) as usize));
    } else {
        let point = (exponent + 1) as usize;
        out.push_str(&digits[..point]);
        out.push('.');
        out.push_str(&digits[point..]);
    }
}

pub(crate) fn number_text(value: f64) -> String {
    let mut out = String::new();
    write_number(value, &mut out);
    out
}

/// How deep a value may nest.
const DEPTH: usize = 100;

/// Reads JSON, for the answers of a store.
pub(crate) fn parse(text: &str) -> Result<Json, String> {
    let mut parser = Parser { rest: text };
    let value = parser.value(0)?;
    parser.space();
    if parser.rest.is_empty() {
        Ok(value)
    } else {
        Err(parser.unexpected())
    }
}

struct Parser<'a> {
    rest: &'a str,
}

impl Parser<'_> {
    fn unexpected(&self) -> String {
        match self.rest.chars().next() {
            Some(c) => format!("unexpected {c:?}"),
            None => "it ends too early".to_owned(),
        }
    }

    fn space(&mut self) {
        self.rest = self.rest.trim_start_matches([' ', '\t', '\n', '\r']);
    }

    /// Takes this text, when it comes next.
    fn eat(&mut self, text: &str) -> bool {
        self.space();
        self.rest.strip_prefix(text).map(|rest| self.rest = rest).is_some()
    }

    fn expect(&mut self, text: &str) -> Result<(), String> {
        if self.eat(text) {
            Ok(())
        } else {
            Err(self.unexpected())
        }
    }

    fn value(&mut self, depth: usize) -> Result<Json, String> {
        if depth > DEPTH {
            return Err("it nests too deep".to_owned());
        }
        for (word, value) in [("null", Json::Null), ("true", Json::Bool(true)), ("false", Json::Bool(false))]
        {
            if self.eat(word) {
                return Ok(value);
            }
        }
        if self.eat("[") {
            let mut items = Vec::new();
            if self.eat("]") {
                return Ok(Json::Array(items));
            }
            loop {
                items.push(self.value(depth + 1)?);
                if self.eat("]") {
                    return Ok(Json::Array(items));
                }
                self.expect(",")?;
            }
        }
        if self.eat("{") {
            let mut entries = Vec::new();
            if self.eat("}") {
                return Ok(Json::Object(entries));
            }
            loop {
                self.expect("\"")?;
                let key = self.string()?;
                self.expect(":")?;
                entries.push((key, self.value(depth + 1)?));
                if self.eat("}") {
                    return Ok(Json::Object(entries));
                }
                self.expect(",")?;
            }
        }
        if self.eat("\"") {
            return self.string().map(Json::String);
        }
        self.number()
    }

    fn number(&mut self) -> Result<Json, String> {
        let end = self.rest.find(|c: char| !c.is_ascii_digit() && !"+-.eE".contains(c));
        let (number, rest) = self.rest.split_at(end.unwrap_or(self.rest.len()));
        let value = number.parse().map_err(|_| self.unexpected())?;
        self.rest = rest;
        Ok(Json::Number(value))
    }

    /// The rest of a string, after its first quote.
    fn string(&mut self) -> Result<String, String> {
        let mut out = String::new();
        loop {
            let end = self.rest.find(['"', '\\']).ok_or("a string does not end")?;
            out.push_str(&self.rest[..end]);
            let escaped = self.rest[end..].starts_with('\\');
            self.rest = &self.rest[end + 1..];
            if !escaped {
                return Ok(out);
            }
            let c = self.rest.chars().next().ok_or("a string does not end")?;
            self.rest = &self.rest[c.len_utf8()..];
            out.push(match c {
                '"' | '\\' | '/' => c,
                'b' => '\u{8}',
                'f' => '\u{c}',
                'n' => '\n',
                'r' => '\r',
                't' => '\t',
                'u' => self.unicode()?,
                _ => return Err(format!("unknown escape \\{c}")),
            });
        }
    }

    /// The character of `\uXXXX`, or of two of those that make a pair.
    fn unicode(&mut self) -> Result<char, String> {
        let mut unit = || {
            let digits = self.rest.get(..4).ok_or("an escape is too short")?;
            let unit = u16::from_str_radix(digits, 16).map_err(|_| "an escape is no number")?;
            self.rest = &self.rest[4..];
            Ok::<_, String>(unit)
        };
        let first = unit()?;
        if !(0xd800..0xdc00).contains(&first) {
            return Ok(char::from_u32(first.into()).unwrap_or(char::REPLACEMENT_CHARACTER));
        }
        if !self.rest.starts_with("\\u") {
            return Ok(char::REPLACEMENT_CHARACTER);
        }
        self.rest = &self.rest[2..];
        let digits = self.rest.get(..4).ok_or("an escape is too short")?;
        let second = u16::from_str_radix(digits, 16).map_err(|_| "an escape is no number")?;
        self.rest = &self.rest[4..];
        let pair = char::decode_utf16([first, second]).next();
        Ok(pair.and_then(Result::ok).unwrap_or(char::REPLACEMENT_CHARACTER))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_read_as_ecmascript_writes_them() {
        for (value, text) in [
            (0.0, "0"),
            (-0.0, "0"),
            (1.0, "1"),
            (-17.0, "-17"),
            (0.1 + 0.2, "0.30000000000000004"),
            (123.456, "123.456"),
            (1e20, "100000000000000000000"),
            (123456789012345680000.0, "123456789012345680000"),
            (1e21, "1e+21"),
            (1.5e300, "1.5e+300"),
            (0.000001, "0.000001"),
            (0.0000001, "1e-7"),
            (-1.5e-10, "-1.5e-10"),
            (5e-324, "5e-324"),
            (f64::MAX, "1.7976931348623157e+308"),
            (9007199254740991.0, "9007199254740991"),
        ] {
            assert_eq!(number_text(value), text);
        }
    }

    #[test]
    fn answers_are_read() {
        for (text, written) in [
            (" [ ] ", "[]"),
            ("null", "null"),
            (r#"[{"id":"a:b","n":-1.5e3,"ok":true}]"#, r#"[{"id":"a:b","n":-1500,"ok":true}]"#),
            (r#"{"x":{"y":[false,null]}}"#, r#"{"x":{"y":[false,null]}}"#),
            (r#""\u00e9\ud83c\udf89\n\/\\\"" "#, r#""é🎉\n/\\\"""#),
            ("{\n\t\"a\" : \"é\" }", r#"{"a":"é"}"#),
        ] {
            assert_eq!(parse(text).unwrap().to_text(), written);
        }
        for text in ["", "[", "[1,]", r#"{"a"}"#, r#""a"#, "nul", "[] []", r#""\x""#, r#""\u12""#, "'a'", "-"]
        {
            assert!(parse(text).is_err(), "{text}");
        }
        assert!(parse(&"[".repeat(100_000)).is_err());
        assert!(parse(r#""\u12é""#).is_err());
        assert_eq!(parse(r#""\ud800x""#).unwrap(), Json::string("\u{fffd}x"));
    }

    #[test]
    fn strings_escape_only_what_json_asks() {
        let text = Json::string("\"\\\n\u{0}\u{1f}\u{7f}\u{2028}/<é").to_text();
        assert_eq!(text, "\"\\\"\\\\\\n\\u0000\\u001f\u{7f}\u{2028}/<é\"");
    }
}
