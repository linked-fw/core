use std::borrow::Cow;
use std::sync::{LazyLock, PoisonError, RwLock};

use crate::error::{Error, Result};
use crate::iri::Iri;
use crate::package::Package;
use crate::prefix::is_prefix;

type Text = Cow<'static, str>;

/// One vocabulary: its name in its package, its namespace and its terms.
///
/// [`ontology!`](crate::ontology!) makes one of each module it writes, the constant `ONTOLOGY`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Ontology {
    package: Text,
    package_base: Text,
    name: Text,
    namespace: Text,
    suggested_prefix: Option<Text>,
    terms: Cow<'static, [Iri]>,
    data: Option<Cow<'static, [DataFile]>>,
}

/// A file with the data of an ontology in Turtle.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct DataFile {
    /// Its path, as the declaration gives it.
    pub path: Text,
    /// What is in it.
    pub text: Text,
}

impl DataFile {
    #[doc(hidden)]
    pub const fn of(path: &'static str, text: &'static str) -> Self {
        DataFile { path: Cow::Borrowed(path), text: Cow::Borrowed(text) }
    }
}

impl Ontology {
    #[doc(hidden)]
    pub const fn of(
        package: Package<'static>,
        name: &'static str,
        namespace: &'static str,
        suggested_prefix: Option<&'static str>,
        terms: &'static [Iri],
        data: &'static [DataFile],
    ) -> Self {
        Ontology {
            package: Cow::Borrowed(package.name()),
            package_base: Cow::Borrowed(package.base()),
            name: Cow::Borrowed(name),
            namespace: Cow::Borrowed(namespace),
            suggested_prefix: match suggested_prefix {
                Some(prefix) => Some(Cow::Borrowed(prefix)),
                None => None,
            },
            terms: Cow::Borrowed(terms),
            data: if data.is_empty() { None } else { Some(Cow::Borrowed(data)) },
        }
    }

    /// An ontology that is known only when the program runs. One that is known before is declared
    /// with [`ontology!`](crate::ontology!).
    pub fn new<'a>(
        package: impl Into<Package<'a>>,
        name: impl Into<String>,
        namespace: impl Into<String>,
    ) -> Self {
        let package = package.into();
        Ontology {
            package: Cow::Owned(package.name().to_owned()),
            package_base: Cow::Owned(package.base().to_owned()),
            name: Cow::Owned(name.into()),
            namespace: Cow::Owned(namespace.into()),
            suggested_prefix: None,
            terms: Cow::Borrowed(&[]),
            data: None,
        }
    }

    /// The same ontology with this suggested prefix.
    pub fn with_suggested_prefix(mut self, prefix: impl Into<String>) -> Self {
        self.suggested_prefix = Some(Cow::Owned(prefix.into()));
        self
    }

    /// The same ontology with these terms, by their local names.
    pub fn with_terms<T: AsRef<str>>(mut self, terms: impl IntoIterator<Item = T>) -> Self {
        let ns = create_name_space(self.namespace.clone());
        self.terms = terms.into_iter().map(|term| ns(term.as_ref())).collect();
        self
    }

    /// The same ontology with these files of Turtle: the path and the text of each.
    pub fn with_data<P: Into<String>, T: Into<String>>(
        mut self,
        files: impl IntoIterator<Item = (P, T)>,
    ) -> Self {
        let file = |(path, text): (P, T)| DataFile { path: path.into().into(), text: text.into().into() };
        self.data = Some(files.into_iter().map(file).collect());
        self
    }

    /// The package that brings the ontology.
    pub fn package(&self) -> &str {
        &self.package
    }

    /// The IRI of the package.
    #[cfg(feature = "ontology-sync")]
    pub(crate) fn package_iri(&self) -> String {
        Package::new(&self.package).base_uri(&self.package_base).iri()
    }

    /// Its name, unique in the package.
    pub fn name(&self) -> &str {
        &self.name
    }

    /// The IRI that all its terms start with.
    pub fn namespace(&self) -> &str {
        &self.namespace
    }

    /// The prefix it proposes for its namespace.
    pub fn suggested_prefix(&self) -> Option<&str> {
        self.suggested_prefix.as_deref()
    }

    /// Its terms, in the order of the declaration.
    pub fn terms(&self) -> &[Iri] {
        &self.terms
    }

    /// Its data in Turtle.
    pub fn data(&self) -> &[DataFile] {
        self.data.as_deref().unwrap_or_default()
    }

    fn check(&self) -> Result<()> {
        let refused =
            |what: String| Err(Error::shape(format!("register_ontologies ({}): {what}", self.package)));
        if !is_ontology_name(&self.name) {
            return refused(format!(
                "\"{}\" is not a valid ontology name (lowercase letters and digits in words joined by \"-\" or \
                 \"_\").",
                self.name
            ));
        }
        if self.namespace.is_empty() {
            return refused(format!("the ontology \"{}\" has no namespace.", self.name));
        }
        if self.data.as_ref().is_some_and(|files| files.is_empty()) {
            return refused(format!("the data of \"{}\" names no file.", self.name));
        }
        match self.suggested_prefix() {
            Some(prefix) if !is_prefix(prefix) => refused(format!(
                "the suggested prefix \"{prefix}\" of \"{}\" is not a valid prefix (SPARQL/Turtle PN_PREFIX).",
                self.name
            )),
            _ => Ok(()),
        }
    }
}

fn is_ontology_name(name: &str) -> bool {
    name.split(['-', '_'])
        .all(|word| !word.is_empty() && word.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()))
}

/// Gives the function that makes the terms of a namespace.
///
/// ```
/// let ex = linked_core::create_name_space("https://example.org/");
/// assert_eq!(ex("name").as_str(), "https://example.org/name");
/// ```
pub fn create_name_space(namespace: impl Into<Cow<'static, str>>) -> impl Fn(&str) -> Iri + Clone {
    let namespace = namespace.into();
    move |term| Iri::new(format!("{namespace}{term}"))
}

static REGISTERED: LazyLock<RwLock<Vec<Ontology>>> =
    LazyLock::new(|| RwLock::new(vec![crate::ontologies::linked_core::ONTOLOGY]));

/// Makes ontologies known to the program. Registering one of the same package and name again
/// replaces it. Either all of them are registered or, when one is not valid, none.
///
/// It registers no prefix: see [`suggested_prefixes`].
pub fn register_ontologies(ontologies: impl IntoIterator<Item = Ontology>) -> Result<(), Error> {
    let ontologies: Vec<Ontology> = ontologies.into_iter().collect();
    let key = |ontology: &Ontology| (ontology.package.clone(), ontology.name.clone());
    for (index, ontology) in ontologies.iter().enumerate() {
        ontology.check()?;
        if ontologies[..index].iter().any(|known| key(known) == key(ontology)) {
            return Err(Error::shape(format!(
                "register_ontologies ({}): the ontology name \"{}\" is declared twice.",
                ontology.package, ontology.name
            )));
        }
    }
    let mut registered = REGISTERED.write().unwrap_or_else(PoisonError::into_inner);
    for ontology in ontologies {
        match registered.iter_mut().find(|known| key(known) == key(&ontology)) {
            Some(known) => *known = ontology,
            None => registered.push(ontology),
        }
    }
    Ok(())
}

/// Every registered ontology, in the order of registration. The first is the one of this library.
pub fn get_registered_ontologies() -> Vec<Ontology> {
    REGISTERED.read().unwrap_or_else(PoisonError::into_inner).clone()
}

/// A prefix that a registered ontology proposes for its namespace.
#[derive(Clone, Debug, PartialEq, Eq)]
#[non_exhaustive]
pub struct SuggestedPrefix {
    /// The package of the ontology.
    pub package: String,
    /// The name of the ontology in it.
    pub name: String,
    /// The namespace.
    pub namespace: String,
    /// The proposed prefix.
    pub prefix: String,
}

/// The prefixes that the registered ontologies propose, for an application that makes its map with
/// them.
pub fn suggested_prefixes() -> Vec<SuggestedPrefix> {
    let suggested = |ontology: Ontology| {
        Some(SuggestedPrefix {
            prefix: ontology.suggested_prefix?.into_owned(),
            package: ontology.package.into_owned(),
            name: ontology.name.into_owned(),
            namespace: ontology.namespace.into_owned(),
        })
    };
    get_registered_ontologies().into_iter().filter_map(suggested).collect()
}
