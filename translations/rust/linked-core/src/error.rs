use std::fmt;

/// What a query was refused for.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
#[non_exhaustive]
pub enum ErrorKind {
    /// The query itself: an unknown prefix, a second filter on one path, a missing target.
    Query,
    /// A shape declaration: an override that widens, a reserved label, an unknown shape.
    Shape,
    /// Data that does not fit its shape.
    Validation,
    /// A graph that cannot be written under this name.
    GraphName,
    /// An answer of a store that is not what was asked for.
    Answer,
    /// The file that names the datasets, or a variable of the environment.
    Config,
}

/// How the message about a context ends that has no value where one must be written.
pub(crate) const NO_VALUE_YET: &str =
    "has no value yet, and a list of nodes needs one: give it with_value().";

/// Why a query has no JSON, or a shape no Turtle. It holds every problem found, not only the first.
///
/// Builders never fail and never panic; a mistake travels with the query and comes out of
/// `to_json()`.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Error {
    kind: ErrorKind,
    messages: Vec<String>,
}

pub(crate) type Result<T, E = Error> = std::result::Result<T, E>;

impl Error {
    pub(crate) fn new(kind: ErrorKind, message: impl Into<String>) -> Self {
        Error { kind, messages: vec![message.into()] }
    }

    pub(crate) fn query(message: impl Into<String>) -> Self {
        Error::new(ErrorKind::Query, message)
    }

    pub(crate) fn shape(message: impl Into<String>) -> Self {
        Error::new(ErrorKind::Shape, message)
    }

    pub(crate) fn answer(message: impl Into<String>) -> Self {
        Error::new(ErrorKind::Answer, message)
    }

    pub(crate) fn many(kind: ErrorKind, messages: Vec<String>) -> Result<()> {
        if messages.is_empty() {
            Ok(())
        } else {
            Err(Error { kind, messages })
        }
    }

    /// The context that has no value yet, when nothing else is wrong.
    pub(crate) fn waits_for_context(&self) -> Option<&str> {
        let mut waiting = self.messages.iter().map(|message| {
            let named = message.strip_suffix(NO_VALUE_YET)?.strip_suffix("\" ")?;
            Some(named.split_once("The context \"")?.1)
        });
        let first = waiting.next()??;
        waiting.all(|other| other.is_some()).then_some(first)
    }

    /// What kind of mistake this is.
    pub fn kind(&self) -> ErrorKind {
        self.kind
    }

    /// Every problem found, one sentence or two each.
    pub fn messages(&self) -> &[String] {
        &self.messages
    }
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.messages.join("\n"))
    }
}

impl std::error::Error for Error {}
