use std::sync::{LazyLock, PoisonError, RwLock};

use crate::error::{Error, Result};

/// Prefixes and the namespaces they stand for.
///
/// Which prefixes there are is the choice of an application, so it loads its own map once, at the
/// start, with [`Prefix::load`]. A map of another application is a value of this type.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct PrefixMap {
    /// By prefix, in the order they were added.
    namespaces: Vec<(String, String)>,
    /// By namespace. Of two prefixes for one namespace the later one is written.
    prefixes: Vec<(String, String)>,
}

fn put(entries: &mut Vec<(String, String)>, key: &str, value: &str) {
    match entries.iter_mut().find(|(known, _)| known == key) {
        Some((_, known)) => value.clone_into(known),
        None => entries.push((key.to_owned(), value.to_owned())),
    }
}

fn get<'a>(entries: &'a [(String, String)], key: &str) -> Option<&'a str> {
    entries.iter().find(|(known, _)| known == key).map(|(_, value)| value.as_str())
}

impl PrefixMap {
    /// A map of these prefixes. A prefix is a letter, then letters, digits, `_`, `-` and dots that
    /// are not at the end; the empty one is allowed.
    pub fn new<P: AsRef<str>, N: AsRef<str>>(
        prefixes: impl IntoIterator<Item = (P, N)>,
    ) -> Result<Self, Error> {
        let mut map = PrefixMap::default();
        for (prefix, namespace) in prefixes {
            let (prefix, namespace) = (prefix.as_ref(), namespace.as_ref());
            if !(prefix.is_empty() || is_prefix(prefix)) {
                return Err(Error::query(format!(
                    "Prefix::load: \"{prefix}\" is not a valid prefix (SPARQL/Turtle PN_PREFIX)."
                )));
            }
            if namespace.is_empty() {
                return Err(Error::query(format!(
                    "Prefix::load: the namespace of \"{prefix}\" must be a non-empty IRI string."
                )));
            }
            map.add(prefix, namespace);
        }
        Ok(map)
    }

    /// One more prefix, or another namespace for a known one.
    pub fn add(&mut self, prefix: &str, namespace: &str) {
        put(&mut self.namespaces, prefix, namespace);
        put(&mut self.prefixes, namespace, prefix);
    }

    /// Forgets a prefix.
    pub fn delete(&mut self, prefix: &str) {
        if let Some(namespace) = self.get_full_uri(prefix).map(str::to_owned) {
            self.namespaces.retain(|(known, _)| known != prefix);
            self.prefixes.retain(|(known, _)| *known != namespace);
        }
    }

    /// The namespace of a prefix.
    pub fn get_full_uri(&self, prefix: &str) -> Option<&str> {
        get(&self.namespaces, prefix)
    }

    /// The prefix of a namespace, or of the namespace an IRI is in.
    pub fn get_prefix(&self, iri: impl AsRef<str>) -> Option<&str> {
        let iri = iri.as_ref();
        get(&self.prefixes, iri).or_else(|| Some(self.find(iri)?.0))
    }

    fn find<'a, 'i>(&'a self, iri: &'i str) -> Option<(&'a str, &'i str)> {
        self.prefixes
            .iter()
            .find_map(|(namespace, prefix)| Some((prefix.as_str(), iri.strip_prefix(namespace.as_str())?)))
    }

    /// The short form of an IRI, `schema:name`, when it has one that SPARQL and Turtle can read.
    pub fn to_prefixed(&self, iri: impl AsRef<str>) -> Option<String> {
        let (prefix, local) = self.find(iri.as_ref())?;
        is_local_name(local).then(|| format!("{prefix}:{local}"))
    }

    /// As [`to_prefixed`](Self::to_prefixed); an IRI without a short form stays as it is.
    pub fn to_prefixed_if_possible(&self, iri: impl AsRef<str>) -> String {
        self.to_prefixed(&iri).unwrap_or_else(|| iri.as_ref().to_owned())
    }

    /// The full IRI of a name with a prefix. A full IRI stays as it is, and an unknown prefix is an
    /// error, never taken for part of an IRI.
    pub fn to_full(&self, name: &str) -> Result<String, Error> {
        if is_full_iri(name) {
            return Ok(name.to_owned());
        }
        let (prefix, local) = name.split_once(':').unwrap_or((name, ""));
        match self.get_full_uri(prefix).filter(|_| name.contains(':')) {
            Some(namespace) => Ok(format!("{namespace}{local}")),
            None => Err(Error::query(format!(
                "Unknown prefix \"{prefix}\" in \"{name}\": the prefix map in use has no \"{prefix}\". Add it \
                 with Prefix::load or Prefix::add, or write the full IRI."
            ))),
        }
    }

    /// Every prefix with its namespace.
    pub fn iter(&self) -> impl Iterator<Item = (&str, &str)> {
        self.namespaces.iter().map(|(prefix, namespace)| (prefix.as_str(), namespace.as_str()))
    }
}

/// The prefix map in use, for the whole program.
///
/// Strings that name nodes, `.for_("ex:moa")`, are expanded with it.
///
/// ```
/// use linked_core::Prefix;
///
/// Prefix::load([("schema", "https://schema.org/"), ("ex", "https://data.example.org/")])?;
/// assert_eq!(Prefix::to_full("ex:moa")?, "https://data.example.org/moa");
/// assert_eq!(Prefix::to_prefixed("https://schema.org/name").as_deref(), Some("schema:name"));
/// assert!(Prefix::to_full("foaf:name").is_err());
/// # Ok::<(), linked_core::Error>(())
/// ```
#[derive(Clone, Copy, Debug)]
pub enum Prefix {}

static IN_USE: LazyLock<RwLock<PrefixMap>> = LazyLock::new(Default::default);

fn in_use<T>(read: impl FnOnce(&PrefixMap) -> T) -> T {
    read(&IN_USE.read().unwrap_or_else(PoisonError::into_inner))
}

fn change(write: impl FnOnce(&mut PrefixMap)) {
    write(&mut IN_USE.write().unwrap_or_else(PoisonError::into_inner));
}

impl Prefix {
    /// Makes this the map in use, in place of the one before.
    pub fn load<P: AsRef<str>, N: AsRef<str>>(
        prefixes: impl IntoIterator<Item = (P, N)>,
    ) -> Result<(), Error> {
        let map = PrefixMap::new(prefixes)?;
        change(|known| *known = map);
        Ok(())
    }

    /// One more prefix, or another namespace for a known one.
    pub fn add(prefix: &str, namespace: &str) {
        change(|map| map.add(prefix, namespace));
    }

    /// Forgets a prefix.
    pub fn delete(prefix: &str) {
        change(|map| map.delete(prefix));
    }

    /// Forgets every prefix.
    pub fn clear() {
        change(|map| *map = PrefixMap::default());
    }

    /// A copy of the map in use.
    pub fn to_map() -> PrefixMap {
        in_use(PrefixMap::clone)
    }

    /// See [`PrefixMap::get_full_uri`].
    pub fn get_full_uri(prefix: &str) -> Option<String> {
        in_use(|map| map.get_full_uri(prefix).map(str::to_owned))
    }

    /// See [`PrefixMap::get_prefix`].
    pub fn get_prefix(iri: impl AsRef<str>) -> Option<String> {
        in_use(|map| map.get_prefix(iri).map(str::to_owned))
    }

    /// See [`PrefixMap::to_prefixed`].
    pub fn to_prefixed(iri: impl AsRef<str>) -> Option<String> {
        in_use(|map| map.to_prefixed(iri))
    }

    /// See [`PrefixMap::to_prefixed_if_possible`].
    pub fn to_prefixed_if_possible(iri: impl AsRef<str>) -> String {
        in_use(|map| map.to_prefixed_if_possible(iri))
    }

    /// See [`PrefixMap::to_full`].
    pub fn to_full(name: &str) -> Result<String, Error> {
        in_use(|map| map.to_full(name))
    }

    /// Whether a string is a full IRI and no name with a prefix: it has `://`, or one of the
    /// schemes `http`, `https`, `urn`, `mailto`, `did`, `file` and `data`.
    pub fn is_full_iri(text: &str) -> bool {
        is_full_iri(text)
    }
}

pub(crate) fn is_full_iri(text: &str) -> bool {
    const SCHEMES: [&str; 7] = ["http", "https", "urn", "mailto", "did", "file", "data"];
    text.contains("://")
        || text
            .split_once(':')
            .is_some_and(|(scheme, _)| SCHEMES.iter().any(|known| known.eq_ignore_ascii_case(scheme)))
}

/// `PN_PREFIX` of SPARQL and Turtle, in ASCII, and not empty.
pub(crate) fn is_prefix(text: &str) -> bool {
    text.starts_with(|c: char| c.is_ascii_alphabetic())
        && !text.ends_with('.')
        && text.chars().all(|c| c.is_ascii_alphanumeric() || "_.-".contains(c))
}

/// Part of `PN_LOCAL`, in ASCII: what can stand after `prefix:` and does not end the name early.
fn is_local_name(text: &str) -> bool {
    text.is_empty()
        || text.starts_with(|c: char| c.is_ascii_alphanumeric() || "_:".contains(c))
            && !text.ends_with('.')
            && text.chars().all(|c| c.is_ascii_alphanumeric() || "_:.-".contains(c))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn map() -> PrefixMap {
        PrefixMap::new([("s", "https://schema.org/"), ("ex", "https://x.example/"), ("", "urn:own:")])
            .expect("a map")
    }

    #[test]
    fn expands_strictly() {
        let map = map();
        for (name, full) in [
            ("ex:a/b", "https://x.example/a/b"),
            ("ex:a:b", "https://x.example/a:b"),
            (":a", "urn:own:a"),
            ("URN:x", "URN:x"),
            ("linked://x", "linked://x"),
        ] {
            assert_eq!(map.to_full(name).as_deref(), Ok(full));
        }
        for name in ["t:a", "s", "", "_:b1", "EX:a"] {
            assert!(map.to_full(name).unwrap_err().to_string().starts_with("Unknown prefix"), "{name}");
        }
    }

    #[test]
    fn shortens_only_to_what_can_be_read_back() {
        let map = map();
        assert_eq!(map.to_prefixed("https://schema.org/name").as_deref(), Some("s:name"));
        assert_eq!(map.to_prefixed("https://schema.org/").as_deref(), Some("s:"));
        for iri in ["https://schema.org/a/b", "https://schema.org/a.", "https://other.org/a"] {
            assert_eq!(map.to_prefixed(iri), None);
            assert_eq!(map.to_prefixed_if_possible(iri), iri);
        }
        assert_eq!(map.get_prefix("https://schema.org/a/b"), Some("s"));
    }

    #[test]
    fn of_two_prefixes_the_later_is_written() {
        let mut map = map();
        map.add("schema", "https://schema.org/");
        assert_eq!(map.to_prefixed("https://schema.org/name").as_deref(), Some("schema:name"));
        assert_eq!(map.to_full("s:name").as_deref(), Ok("https://schema.org/name"));
        map.delete("schema");
        assert_eq!(map.to_prefixed("https://schema.org/name"), None);
    }

    #[test]
    fn refuses_what_is_no_prefix() {
        for prefix in ["1a", "a.", "a b", "_a", "é"] {
            let error = PrefixMap::new([(prefix, "urn:x")]).expect_err(prefix).to_string();
            assert!(error.contains("is not a valid prefix"), "{error}");
        }
        let error = PrefixMap::new([("a", "")]).expect_err("no namespace").to_string();
        assert!(error.contains("must be a non-empty IRI"), "{error}");
    }
}
