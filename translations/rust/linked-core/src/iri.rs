use crate::seal::Seal;
use std::collections::BTreeMap;
use std::fmt;
use std::sync::{LazyLock, RwLock};

/// The IRI of a node, written as it is given: a prefix in it is not expanded. Use
/// [`prefixed`] for that.
///
/// Where only an id fits, a plain string works too: `for_node("https://…")`. The string has to be a
/// whole IRI; this type also names a node that has another kind of id.
#[derive(Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Iri(String);

impl Iri {
    /// Names a node.
    pub fn new(iri: impl Into<String>) -> Self {
        Iri(iri.into())
    }

    /// The text of the IRI.
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// Short for [`Iri::new`].
pub fn iri(text: impl Into<String>) -> Iri {
    Iri::new(text)
}

impl fmt::Display for Iri {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl From<Iri> for String {
    fn from(iri: Iri) -> String {
        iri.0
    }
}

impl From<&Iri> for String {
    fn from(iri: &Iri) -> String {
        iri.0.clone()
    }
}

impl From<&Iri> for Iri {
    fn from(iri: &Iri) -> Iri {
        iri.clone()
    }
}

impl From<&str> for Iri {
    fn from(text: &str) -> Iri {
        Iri::new(text)
    }
}

impl From<String> for Iri {
    fn from(text: String) -> Iri {
        Iri(text)
    }
}

impl AsRef<str> for Iri {
    fn as_ref(&self) -> &str {
        &self.0
    }
}

static PREFIXES: LazyLock<RwLock<BTreeMap<String, String>>> = LazyLock::new(Default::default);

/// Namespaces every library of this family knows without registration.
const KNOWN: [(&str, &str); 5] = [
    ("rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"),
    ("rdfs", "http://www.w3.org/2000/01/rdf-schema#"),
    ("owl", "http://www.w3.org/2002/07/owl#"),
    ("sh", "http://www.w3.org/ns/shacl#"),
    ("xsd", "http://www.w3.org/2001/XMLSchema#"),
];

/// Makes a prefix known to [`prefixed`] and to shape declarations. Registering a prefix again
/// replaces its namespace.
pub fn register_prefix(prefix: impl Into<String>, namespace: impl Into<String>) {
    let mut prefixes = PREFIXES.write().unwrap_or_else(|poisoned| poisoned.into_inner());
    prefixes.insert(prefix.into(), namespace.into());
}

/// The id that a name with a [registered](register_prefix) prefix stands for. A plain string
/// with such a prefix is refused as an id; this is how to have it expanded. A full IRI stays as it
/// is, and an unknown prefix is an error of `to_json()`.
///
/// ```
/// # use linked_core::prelude::*;
/// # #[derive(Shape)]
/// # struct Person { #[property(path = "https://example.org/name")] name: Option<String> }
/// linked_core::register_prefix("ex", "https://data.example.org/");
/// let json = Person::get(prefixed("ex:moa")).to_json().unwrap();
/// assert!(json.contains(r#""subject":"https://data.example.org/moa""#));
/// ```
pub fn prefixed(name: impl Into<String>) -> NodeId {
    NodeId(IdSource::Prefixed(name.into()))
}

fn namespace_of(prefix: &str) -> Option<String> {
    let prefixes = PREFIXES.read().unwrap_or_else(|poisoned| poisoned.into_inner());
    prefixes.get(prefix).cloned()
}

fn is_full(text: &str) -> bool {
    const SCHEMES: [&str; 7] = ["http", "https", "urn", "mailto", "did", "file", "data"];
    if text.contains("://") {
        return true;
    }
    match text.split_once(':') {
        Some((scheme, _)) => SCHEMES.iter().any(|known| known.eq_ignore_ascii_case(scheme)),
        None => false,
    }
}

/// A string as an IRI: whole, or with a registered prefix.
pub(crate) fn expand(text: &str) -> Result<String, String> {
    if is_full(text) {
        return Ok(text.to_owned());
    }
    if text.is_empty() {
        return Err("An IRI cannot be empty.".to_owned());
    }
    let (prefix, local) = text.split_once(':').unwrap_or((text, ""));
    match namespace_of(prefix) {
        Some(namespace) => Ok(namespace + local),
        None => Err(format!(
            "Unknown prefix \"{prefix}\" in \"{text}\": register it with register_prefix(\"{prefix}\", …), \
             or write the full IRI."
        )),
    }
}

/// A string given as an id, unless it was meant as a prefixed name or is no IRI at all.
pub(crate) fn whole(text: String) -> Result<String, String> {
    if text.is_empty() {
        return Err("The id of a node cannot be empty.".to_owned());
    }
    if is_full(&text) {
        return Ok(text);
    }
    match text.split_once(':') {
        None => Err(format!(
            "The id \"{text}\" has no scheme: write the full IRI, prefixed(\"…:{text}\") for a name with a \
             registered prefix, or iri(\"{text}\") if the store has exactly this id."
        )),
        Some((prefix, _)) if namespace_of(prefix).is_some() => Err(format!(
            "The id \"{text}\" starts with the registered prefix \"{prefix}\": write prefixed(\"{text}\") for the \
             full IRI, or iri(\"{text}\") if the store has exactly this id."
        )),
        Some(_) => Ok(text),
    }
}

/// The IRI a shape declaration names, where the well-known prefixes work without registration.
pub(crate) fn expand_term(text: &str) -> Result<String, String> {
    if !is_full(text) {
        if let Some((prefix, local)) = text.split_once(':') {
            if namespace_of(prefix).is_none() {
                if let Some((_, namespace)) = KNOWN.iter().find(|(known, _)| *known == prefix) {
                    return Ok(format!("{namespace}{local}"));
                }
            }
        }
    }
    expand(text)
}

/// A scheme, a colon, and nothing an IRI cannot hold.
pub(crate) fn is_absolute(text: &str) -> bool {
    let Some((scheme, rest)) = text.split_once(':') else {
        return false;
    };
    let mut chars = scheme.chars();
    chars.next().is_some_and(|c| c.is_ascii_alphabetic())
        && chars.all(|c| c.is_ascii_alphanumeric() || "+.-".contains(c))
        && is_safe(rest)
}

pub(crate) fn is_safe(text: &str) -> bool {
    !text.chars().any(|c| is_js_space(c) || "<>\"{}|^`\\".contains(c))
}

/// White space as `\s` of ECMAScript has it.
fn is_js_space(c: char) -> bool {
    (c.is_whitespace() && c != '\u{85}') || c == '\u{feff}'
}

/// The id of a node wherever a query asks for one: a string that is a whole IRI, an [`Iri`],
/// which is written as it is given, a [`prefixed`] name, a [`Context`](crate::Context), or an `Option` of those.
///
/// All of them convert by themselves, so a call reads `for_node("https://…")` or `for_node(&moa)`.
#[derive(Clone, Debug)]
pub struct NodeId(pub(crate) IdSource);

#[derive(Clone, Debug)]
pub(crate) enum IdSource {
    /// A plain string: a whole IRI.
    Text(String),
    /// Written as given.
    Exact(String),
    /// To be expanded.
    Prefixed(String),
    Context {
        name: String,
        value: Option<Result<String, String>>,
    },
    Nobody,
}

impl From<&str> for NodeId {
    fn from(text: &str) -> Self {
        NodeId(IdSource::Text(text.to_owned()))
    }
}

impl From<String> for NodeId {
    fn from(text: String) -> Self {
        NodeId(IdSource::Text(text))
    }
}

impl From<&String> for NodeId {
    fn from(text: &String) -> Self {
        NodeId(IdSource::Text(text.clone()))
    }
}

impl From<Iri> for NodeId {
    fn from(iri: Iri) -> Self {
        NodeId(IdSource::Exact(iri.0))
    }
}

impl From<&Iri> for NodeId {
    fn from(iri: &Iri) -> Self {
        NodeId(IdSource::Exact(iri.0.clone()))
    }
}

impl<T: Into<NodeId>> From<Option<T>> for NodeId {
    fn from(id: Option<T>) -> Self {
        id.map_or(NodeId(IdSource::Nobody), Into::into)
    }
}

/// One or several node ids: a single id, an array, a `Vec`, a slice, or a tuple that mixes kinds.
#[diagnostic::on_unimplemented(
    message = "`{Self}` does not name nodes",
    label = "expected an id, or a list of ids such as `[a, b]`",
    note = "an id is a string, an `Iri`, a `prefixed(…)` name or a `Context`"
)]
pub trait NodeIds {
    #[doc(hidden)]
    fn into_ids(self, _: Seal) -> Vec<NodeId>;
}

macro_rules! single_ids {
    ($($id:ty),*) => {$(
        impl NodeIds for $id {
            fn into_ids(self, _: Seal) -> Vec<NodeId> {
                vec![self.into()]
            }
        }
    )*};
}
single_ids!(&str, String, &String, Iri, &Iri, NodeId);

impl<T: Into<NodeId>> NodeIds for Vec<T> {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        self.into_iter().map(Into::into).collect()
    }
}

impl<T: Into<NodeId>, const N: usize> NodeIds for [T; N] {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        self.into_iter().map(Into::into).collect()
    }
}

impl<T: Clone + Into<NodeId>> NodeIds for &[T] {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        self.iter().cloned().map(Into::into).collect()
    }
}

impl<T: Clone + Into<NodeId>, const N: usize> NodeIds for &[T; N] {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        self.as_slice().into_ids(Seal)
    }
}

impl<T: Clone + Into<NodeId>> NodeIds for &Vec<T> {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        self.as_slice().into_ids(Seal)
    }
}

macro_rules! tuple_ids {
    ($(($($name:ident)*))*) => {$(
        impl<$($name: Into<NodeId>),*> NodeIds for ($($name,)*) {
            fn into_ids(self, _: Seal) -> Vec<NodeId> {
                #[allow(non_snake_case)]
                let ($($name,)*) = self;
                vec![$($name.into()),*]
            }
        }
    )*};
}
tuple_ids!(()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H));

/// The names of the graphs to read: one, or a list of them.
pub trait GraphNames {
    #[doc(hidden)]
    fn into_names(self, _: Seal) -> Vec<String>;
}

impl GraphNames for &str {
    fn into_names(self, _: Seal) -> Vec<String> {
        vec![self.to_owned()]
    }
}

impl GraphNames for String {
    fn into_names(self, _: Seal) -> Vec<String> {
        vec![self]
    }
}

impl GraphNames for Iri {
    fn into_names(self, _: Seal) -> Vec<String> {
        vec![self.0]
    }
}

impl GraphNames for &Iri {
    fn into_names(self, _: Seal) -> Vec<String> {
        vec![self.0.clone()]
    }
}

impl<T: Into<String>, const N: usize> GraphNames for [T; N] {
    fn into_names(self, _: Seal) -> Vec<String> {
        self.into_iter().map(Into::into).collect()
    }
}

impl<T: Into<String>> GraphNames for Vec<T> {
    fn into_names(self, _: Seal) -> Vec<String> {
        self.into_iter().map(Into::into).collect()
    }
}

/// Graph names as a read writes them: checked, repeats dropped, order kept.
pub(crate) fn read_graphs(names: impl GraphNames) -> Result<Vec<String>, String> {
    let mut graphs: Vec<String> = Vec::new();
    for name in names.into_names(Seal) {
        if !is_absolute(&name) {
            return Err(format!("from_graph(): a graph name must be an absolute IRI; got \"{name}\"."));
        }
        if !graphs.contains(&name) {
            graphs.push(name);
        }
    }
    if graphs.is_empty() {
        return Err("from_graph() takes a graph name or a list of graph names that is not empty.".to_owned());
    }
    Ok(graphs)
}

/// The datatypes of XML Schema that a property can declare.
pub mod xsd {
    macro_rules! datatypes {
        ($($name:ident $local:literal;)*) => {$(
            #[doc = concat!("`xsd:", $local, "`")]
            pub const $name: &str = concat!("http://www.w3.org/2001/XMLSchema#", $local);
        )*};
    }
    datatypes! {
        STRING "string"; BOOLEAN "boolean"; INTEGER "integer"; LONG "long"; DECIMAL "decimal";
        FLOAT "float"; DOUBLE "double"; DATE "date"; DATE_TIME "dateTime"; TIME "time";
        ANY_URI "anyURI"; DURATION "duration"; G_YEAR "gYear";
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strings_expand_and_iris_do_not() {
        register_prefix("t1", "https://t1.example/");
        assert_eq!(expand("t1:a/b").unwrap(), "https://t1.example/a/b");
        assert_eq!(expand("URN:x").unwrap(), "URN:x");
        assert_eq!(expand("linked://x").unwrap(), "linked://x");
        assert!(expand("t2:a").unwrap_err().contains("\"t2\""));
        assert!(expand("p1").is_err());
        assert_eq!(expand_term("xsd:string").unwrap(), xsd::STRING);
    }

    #[test]
    fn a_plain_id_is_a_whole_iri() {
        register_prefix("t3", "https://t3.example/");
        for good in ["https://x/a b", "urn:x", "linked://x", "doi:10/x", "_:b1"] {
            assert_eq!(whole(good.to_owned()).as_deref(), Ok(good));
        }
        assert!(whole("t3:a".to_owned()).unwrap_err().contains("prefixed(\"t3:a\")"));
        assert!(whole("p1".to_owned()).unwrap_err().contains("no scheme"));
        assert!(whole(String::new()).is_err());
    }

    #[test]
    fn absolute_iris() {
        for good in ["urn:a", "https://x/y?z#q", "a+b-c.d:", "x:é"] {
            assert!(is_absolute(good), "{good}");
        }
        for bad in ["", "p1", ":x", "1a:b", "https://x/a b", "x:<y>", "x:`", "x:a\\b", "x:\u{feff}"] {
            assert!(!is_absolute(bad), "{bad}");
        }
    }
}
