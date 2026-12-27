//! Property paths: how a property is reached in the data.
//!
//! Most properties name one IRI or a path in SPARQL notation, checked while your program compiles:
//!
//! ```text
//! #[property(path = "https://example.org/name")]
//! #[property(path = "<https://example.org/knows>/<https://example.org/name>")]
//! ```
//!
//! Prefixed names (`ex:knows/ex:name`) are paths as well. They are expanded with the prefixes that are
//! [loaded](crate::Prefix::load) at the moment the shape is hashed, synced or written as Turtle; one
//! with an unknown prefix is refused then.
//!
//! `path = ` also takes an expression, which sees what the file around it sees. Import the functions
//! of this module to put a path together from constants and functions of your own:
//!
//! ```
//! use linked_core::{path::*, Iri};
//!
//! fn ex(local: &str) -> Iri {
//!     Iri::new(format!("https://example.org/{local}"))
//! }
//!
//! let knows_someone_named = seq([inv(ex("knows")), ex("name").into()]);
//! # let _ = knows_someone_named;
//! ```

use crate::depth::{too_deep, MAX_DEPTH};
pub use crate::iri::iri;
use crate::iri::{expand_term, is_absolute, is_safe, Iri};
use crate::json::Json;

/// A SPARQL property path.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Path(Step);

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) enum Step {
    /// An IRI or a prefixed name, as it was written.
    Name(String),
    Iri(String),
    Sequence(Vec<Step>),
    Alternative(Vec<Step>),
    Inverse(Box<Step>),
    ZeroOrMore(Box<Step>),
    OneOrMore(Box<Step>),
    ZeroOrOne(Box<Step>),
    Negated(Vec<Step>),
    /// Takes the place of what nests too deep.
    TooDeep,
}

impl Step {
    fn inner(&self) -> &[Step] {
        match self {
            Step::Name(_) | Step::Iri(_) | Step::TooDeep => &[],
            Step::Sequence(steps) | Step::Alternative(steps) | Step::Negated(steps) => steps,
            Step::Inverse(step) | Step::ZeroOrMore(step) | Step::OneOrMore(step) | Step::ZeroOrOne(step) => {
                std::slice::from_ref(step)
            }
        }
    }

    fn depth(&self) -> usize {
        1 + self.inner().iter().map(Step::depth).max().unwrap_or(0)
    }

    fn into_path(self) -> Path {
        Path(if self.depth() > MAX_DEPTH { Step::TooDeep } else { self })
    }
}

impl From<Iri> for Path {
    fn from(iri: Iri) -> Path {
        Path(Step::Iri(iri.into()))
    }
}

impl From<&Iri> for Path {
    fn from(iri: &Iri) -> Path {
        iri.clone().into()
    }
}

/// One IRI or prefixed name. Path operators are read only in a `path = "…"` literal.
impl From<&str> for Path {
    fn from(name: &str) -> Path {
        Path(Step::Name(name.to_owned()))
    }
}

/// A sequence; one item is the item itself.
impl<T: Into<Path>, const N: usize> From<[T; N]> for Path {
    fn from(items: [T; N]) -> Path {
        let mut steps = steps(items);
        Path(if steps.len() == 1 { steps.remove(0) } else { Step::Sequence(steps) })
    }
}

fn steps<T: Into<Path>>(items: impl IntoIterator<Item = T>) -> Vec<Step> {
    items.into_iter().map(|item| item.into().0).collect()
}

/// One after the other: `a/b`.
pub fn seq<T: Into<Path>>(items: impl IntoIterator<Item = T>) -> Path {
    Step::Sequence(steps(items)).into_path()
}

/// Any of these: `a|b`.
pub fn alt<T: Into<Path>>(items: impl IntoIterator<Item = T>) -> Path {
    Step::Alternative(steps(items)).into_path()
}

/// Backwards, from object to subject: `^a`.
pub fn inv(path: impl Into<Path>) -> Path {
    Step::Inverse(Box::new(path.into().0)).into_path()
}

/// Any number of times, also none: `a*`.
pub fn zero_or_more(path: impl Into<Path>) -> Path {
    Step::ZeroOrMore(Box::new(path.into().0)).into_path()
}

/// Once or more: `a+`.
pub fn one_or_more(path: impl Into<Path>) -> Path {
    Step::OneOrMore(Box::new(path.into().0)).into_path()
}

/// Once or not at all: `a?`.
pub fn zero_or_one(path: impl Into<Path>) -> Path {
    Step::ZeroOrOne(Box::new(path.into().0)).into_path()
}

/// Any property but these, each an IRI or the [`inv`] of one: `!(a|^b)`.
pub fn none_of<T: Into<Path>>(items: impl IntoIterator<Item = T>) -> Path {
    Step::Negated(steps(items)).into_path()
}

impl Path {
    /// What is wrong with the path, if anything.
    pub(crate) fn problem(&self) -> Option<String> {
        self.0.problem()
    }

    /// The same text for paths that mean the same, whatever prefixes they were written with.
    pub(crate) fn canonical(&self) -> String {
        match &self.0 {
            Step::Name(text) | Step::Iri(text) => full(text),
            step => step.canonical(),
        }
    }

    pub(crate) fn to_json(&self) -> Json {
        self.0.to_json()
    }

    pub(crate) fn step(&self) -> &Step {
        &self.0
    }

    /// The IRI of the path when it is one predicate.
    pub(crate) fn as_iri(&self) -> Option<Result<String, String>> {
        match &self.0 {
            Step::Name(name) => Some(expand_term(name)),
            Step::Iri(iri) => Some(Ok(iri.clone())),
            _ => None,
        }
    }
}

fn full(text: &str) -> String {
    expand_term(text).unwrap_or_else(|_| text.to_owned())
}

impl Step {
    pub(crate) fn problem(&self) -> Option<String> {
        let refused = |reason: &str| {
            Some(format!("Invalid property path step {}: {reason}.", self.to_json().to_text()))
        };
        match self {
            Step::TooDeep => Some(too_deep("A property path", "no data needs one that long.")),
            Step::Name(text) if text.contains("://") => {
                (!is_absolute(text)).then(|| refused("it is not a safe IRI")).flatten()
            }
            Step::Name(text) => {
                let single =
                    text.contains(':') && !text.contains(['/', '|', '^', '*', '+', '?', '(', ')', '!']);
                (!(single && is_safe(text)))
                    .then(|| refused("it is neither an IRI nor a prefixed name"))
                    .flatten()
            }
            Step::Iri(text) => (text.is_empty() || !is_safe(text))
                .then(|| refused("its IRI is empty or not safe to write"))
                .flatten(),
            Step::Inverse(step) | Step::ZeroOrMore(step) | Step::OneOrMore(step) | Step::ZeroOrOne(step) => {
                step.problem()
            }
            Step::Sequence(steps) | Step::Alternative(steps) if steps.is_empty() => {
                refused("it has no steps")
            }
            Step::Sequence(steps) | Step::Alternative(steps) => steps.iter().find_map(Step::problem),
            Step::Negated(steps) => {
                let plain = |step: &Step| matches!(step, Step::Name(_) | Step::Iri(_));
                let fits = |step: &Step| plain(step) || matches!(step, Step::Inverse(inner) if plain(inner));
                if steps.is_empty() || !steps.iter().all(fits) {
                    return refused("only IRIs and the inverse of an IRI can be excluded");
                }
                steps.iter().find_map(Step::problem)
            }
        }
    }

    fn canonical(&self) -> String {
        let join = |steps: &[Step], by: &str| steps.iter().map(Step::canonical).collect::<Vec<_>>().join(by);
        match self {
            Step::TooDeep => String::new(),
            Step::Name(text) | Step::Iri(text) => format!("<{}>", full(text)),
            Step::Sequence(steps) | Step::Alternative(steps) if steps.len() == 1 => steps[0].canonical(),
            Step::Sequence(steps) => format!("({})", join(steps, "/")),
            Step::Alternative(steps) => format!("({})", join(steps, "|")),
            Step::Inverse(step) => format!("^{}", step.canonical()),
            Step::ZeroOrMore(step) => format!("({})*", step.canonical()),
            Step::OneOrMore(step) => format!("({})+", step.canonical()),
            Step::ZeroOrOne(step) => format!("({})?", step.canonical()),
            Step::Negated(steps) => format!("!({})", join(steps, "|")),
        }
    }

    fn to_json(&self) -> Json {
        let list = |steps: &[Step]| Json::Array(steps.iter().map(Step::to_json).collect());
        match self {
            Step::TooDeep => Json::Null,
            Step::Name(text) => Json::string(text),
            Step::Iri(text) => Json::single("id", Json::string(text)),
            Step::Sequence(steps) => Json::single("seq", list(steps)),
            Step::Alternative(steps) => Json::single("alt", list(steps)),
            Step::Inverse(step) => Json::single("inv", step.to_json()),
            Step::ZeroOrMore(step) => Json::single("zeroOrMore", step.to_json()),
            Step::OneOrMore(step) => Json::single("oneOrMore", step.to_json()),
            Step::ZeroOrOne(step) => Json::single("zeroOrOne", step.to_json()),
            Step::Negated(steps) => Json::single("negatedPropertySet", list(steps)),
        }
    }
}
