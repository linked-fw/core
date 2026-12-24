use std::borrow::Cow;
use std::fmt;

use crate::answer::Row;
use crate::ontologies::{owl, rdf, rdfs, shacl, xsd};
use crate::prefix::{is_full_iri, Prefix};
use crate::seal::Seal;

/// The IRI of a node, written as it is given: a prefix in it is not expanded.
///
/// The terms of an [`ontology!`](crate::ontology!) are constants of this type. Where only an id fits, a
/// plain string works too: `for_("https://…")`, or `for_("ex:moa")` with a prefix that
/// [`Prefix`](crate::Prefix) knows.
#[derive(Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Iri(Cow<'static, str>);

impl Iri {
    /// Names a node.
    pub fn new(iri: impl Into<String>) -> Self {
        Iri(Cow::Owned(iri.into()))
    }

    /// The same for a constant.
    pub const fn from_static(iri: &'static str) -> Self {
        Iri(Cow::Borrowed(iri))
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
        iri.0.into_owned()
    }
}

impl From<&Iri> for String {
    fn from(iri: &Iri) -> String {
        iri.as_str().to_owned()
    }
}

impl From<&Iri> for Iri {
    fn from(iri: &Iri) -> Iri {
        iri.clone()
    }
}

/// The node that a query found or a create made.
impl<T> From<&Row<T>> for Iri {
    fn from(row: &Row<T>) -> Iri {
        row.id.clone()
    }
}

impl From<&str> for Iri {
    fn from(text: &str) -> Iri {
        Iri::new(text)
    }
}

impl From<String> for Iri {
    fn from(text: String) -> Iri {
        Iri::new(text)
    }
}

impl AsRef<str> for Iri {
    fn as_ref(&self) -> &str {
        &self.0
    }
}

impl PartialEq<str> for Iri {
    fn eq(&self, other: &str) -> bool {
        self.as_str() == other
    }
}

impl PartialEq<Iri> for &str {
    fn eq(&self, other: &Iri) -> bool {
        *self == other.as_str()
    }
}

impl PartialEq<&str> for Iri {
    fn eq(&self, other: &&str) -> bool {
        self.as_str() == *other
    }
}

/// Namespaces every library of this family knows in a declaration.
const KNOWN: [(&str, &str); 5] = [
    ("rdf", rdf::NAMESPACE),
    ("rdfs", rdfs::NAMESPACE),
    ("owl", owl::NAMESPACE),
    ("sh", shacl::NAMESPACE),
    ("xsd", xsd::NAMESPACE),
];

/// A string that names the node a query is about, as an IRI: a full one, or a name with a prefix.
pub(crate) fn expand(text: &str) -> Result<String, String> {
    if text.is_empty() {
        return Err("The id of a node cannot be empty.".to_owned());
    }
    if text.starts_with("_:") {
        return Ok(text.to_owned());
    }
    if !text.contains(':') {
        return Err(format!(
            "The id \"{text}\" has no scheme and no prefix: write the full IRI, or iri(\"{text}\") if the store \
             has exactly this id."
        ));
    }
    Prefix::to_full(text)
        .map_err(|error| format!("{error} If the store has exactly this id, write iri(\"{text}\")."))
}

/// A string that names a node in the data of a mutation, where core expands no prefix, and a name
/// with one would be an id that nobody has.
pub(crate) fn whole(text: String) -> Result<String, String> {
    if text.is_empty() {
        return Err("The id of a node cannot be empty.".to_owned());
    }
    if is_full_iri(&text) || text.starts_with("_:") {
        return Ok(text);
    }
    Prefix::to_full(&text)
        .map_err(|error| format!("{error} If the store has exactly this id, write iri(\"{text}\")."))
}

/// An id that is written as it is given. One that reads as a name with a loaded prefix is most often
/// a mistake that no store reports: it names a node that nobody has.
pub(crate) fn exact(iri: String) -> String {
    let prefix = iri.split_once(':').map(|(prefix, _)| prefix).filter(|_| !is_full_iri(&iri));
    if prefix.is_some_and(|prefix| Prefix::get_full_uri(prefix).is_some()) {
        log::warn!(
            "iri({iri:?}) is written as it is, and its prefix is a loaded one: iri(Prefix::to_full({iri:?})?) names \
             the node that the prefix stands for."
        );
    }
    iri
}

/// The IRI a shape declaration names, where the well-known prefixes work without being loaded.
pub(crate) fn expand_term(text: &str) -> Result<String, String> {
    Prefix::to_full(text).or_else(|unknown| {
        let known = text.split_once(':').and_then(|(prefix, local)| {
            let (_, namespace) = KNOWN.iter().find(|(known, _)| *known == prefix)?;
            Some(format!("{namespace}{local}"))
        });
        known.ok_or_else(|| unknown.to_string())
    })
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

/// The id of a node wherever a query asks for one: a string, an [`Iri`], which is written as it is
/// given, a [`Row`] that a query found or a create gave, a [`Context`](crate::Context), or an `Option`
/// of those. A string is a full IRI or, where it says which node a query is about, a name with a prefix that [`Prefix`] knows.
///
/// All of them convert by themselves, so a call reads `for_("https://…")` or `for_(&moa)`.
#[derive(Clone, Debug)]
pub struct NodeId(pub(crate) IdSource);

#[derive(Clone, Debug)]
pub(crate) enum IdSource {
    /// A plain string.
    Text(String),
    /// Written as given.
    Exact(String),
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
        NodeId(IdSource::Exact(iri.into()))
    }
}

impl From<&Iri> for NodeId {
    fn from(iri: &Iri) -> Self {
        NodeId(IdSource::Exact(iri.into()))
    }
}

/// The node that a query found or a create made.
impl<T> From<Row<T>> for NodeId {
    fn from(row: Row<T>) -> Self {
        row.id.into()
    }
}

/// The node that a query found or a create made.
impl<T> From<&Row<T>> for NodeId {
    fn from(row: &Row<T>) -> Self {
        (&row.id).into()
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
    note = "an id is a string, an `Iri`, a `Row` or a `Context`"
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

impl<T> NodeIds for Row<T> {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        vec![self.into()]
    }
}

impl<T> NodeIds for &Row<T> {
    fn into_ids(self, _: Seal) -> Vec<NodeId> {
        vec![self.into()]
    }
}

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
        vec![self.into()]
    }
}

impl GraphNames for &Iri {
    fn into_names(self, _: Seal) -> Vec<String> {
        vec![self.into()]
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
            return Err(format!("from(): a graph name must be an absolute IRI; got \"{name}\"."));
        }
        if !graphs.contains(&name) {
            graphs.push(name);
        }
    }
    if graphs.is_empty() {
        return Err("from() takes a graph name or a list of graph names that is not empty.".to_owned());
    }
    Ok(graphs)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_string_names_a_target() {
        Prefix::add("t1", "https://t1.example/");
        for (text, full) in [
            ("t1:a/b", "https://t1.example/a/b"),
            ("URN:x", "URN:x"),
            ("linked://x", "linked://x"),
            ("_:b1", "_:b1"),
        ] {
            assert_eq!(expand(text).as_deref(), Ok(full));
        }
        assert!(expand("t2:a").unwrap_err().contains("\"t2\""));
        assert!(expand("p1").unwrap_err().contains("no scheme"));
        assert!(expand("").is_err());
        assert_eq!(expand_term("xsd:string").as_deref(), Ok(xsd::string.as_str()));
        assert!(expand_term("t2:a").is_err());
    }

    #[test]
    fn a_string_in_data_is_an_iri_or_a_known_name() {
        Prefix::add("t3", "https://t3.example/");
        for good in ["https://x/a b", "urn:x", "linked://x", "_:b1"] {
            assert_eq!(whole(good.to_owned()).as_deref(), Ok(good));
        }
        assert_eq!(whole("t3:a".to_owned()).as_deref(), Ok("https://t3.example/a"));
        for bad in ["t4:a", "p1", "doi:10/x", ""] {
            assert!(whole(bad.to_owned()).is_err(), "{bad}");
        }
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
