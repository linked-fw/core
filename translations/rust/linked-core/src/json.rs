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
    /// A context by its name, with the node it stands for where that is known: the wire has the name
    /// only, and [`fill_contexts`](Json::fill_contexts) puts the node there.
    Context {
        name: String,
        /// The property that is read off it.
        property: Option<String>,
        value: Option<String>,
    },
}

#[cfg(feature = "remote")]
/// Why a context could not be replaced by its node.
#[derive(Debug, PartialEq)]
pub(crate) enum Unfilled {
    NoValue(String),
    Property(String, String),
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

    #[cfg(feature = "remote")]
    pub fn has_context(&self) -> bool {
        match self {
            Json::Context { .. } => true,
            Json::Array(items) => items.iter().any(Json::has_context),
            Json::Object(entries) => entries.iter().any(|(_, value)| value.has_context()),
            _ => false,
        }
    }

    #[cfg(feature = "remote")]
    /// The same with the nodes of contexts instead of their names: as an id where `as_id` says that
    /// only ids are, else as a value.
    pub fn fill_contexts(&self, as_id: bool) -> Result<Json, Unfilled> {
        Ok(match self {
            Json::Context { name, property: Some(property), .. } => {
                return Err(Unfilled::Property(name.clone(), property.clone()))
            }
            Json::Context { name, value: None, .. } => return Err(Unfilled::NoValue(name.clone())),
            Json::Context { value: Some(iri), .. } if as_id => Json::string(iri),
            Json::Context { value: Some(iri), .. } => Json::single("@id", Json::string(iri)),
            Json::Array(items) => {
                Json::Array(items.iter().map(|item| item.fill_contexts(as_id)).collect::<Result<_, _>>()?)
            }
            Json::Object(entries) => {
                let filled =
                    entries.iter().map(|(key, value)| Ok((key.clone(), value.fill_contexts(false)?)));
                Json::Object(filled.collect::<Result<_, _>>()?)
            }
            other => other.clone(),
        })
    }

    pub fn write(&self, out: &mut String) {
        match self {
            Json::Null => out.push_str("null"),
            Json::Bool(value) => out.push_str(if *value { "true" } else { "false" }),
            Json::Number(value) => write_number(*value, out),
            Json::String(text) => write_string(text, out),
            Json::Context { name, property, .. } => {
                let mut object = Object::new();
                object.put("@ctx", Json::string(name));
                object.put_some("@path", property.as_ref().map(Json::string));
                object.into_json().write(out);
            }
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

    /// Which entry has this key.
    pub fn place_of(&self, key: &str) -> Option<usize> {
        self.0.iter().position(|(known, _)| known == key)
    }

    /// Puts entries in front of the one at `place`, or at the end.
    pub fn put_at<const N: usize>(&mut self, place: Option<usize>, entries: [(&str, Json); N]) {
        let place = place.unwrap_or(self.0.len());
        self.0.splice(place..place, entries.map(|(key, value)| (key.to_owned(), value)));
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
    fn strings_escape_only_what_json_asks() {
        let text = Json::string("\"\\\n\u{0}\u{1f}\u{7f}\u{2028}/<é").to_text();
        assert_eq!(text, "\"\\\"\\\\\\n\\u0000\\u001f\u{7f}\u{2028}/<é\"");
    }
}
