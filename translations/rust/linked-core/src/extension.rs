//! Functions, aggregates and types of literals that other crates add to the query language.

use std::collections::{BTreeMap, BTreeSet};
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

use crate::ast::Ast;
use crate::dataset::QueryFeature;
use crate::error::{Error, Result};
use crate::expr::kind::Kind;
use crate::expr::{Expr, Operand};
use crate::iri::Iri;
use crate::literal::Literal;

/// An extension of the query language: functions and aggregates that a store knows by their IRIs, and the
/// datatypes they are about.
///
/// Keep it in a static, and give its functions to users as the methods of a trait. [`call`](Self::call)
/// makes the calls, so that a query says by itself what it [needs](QueryFeature::Extension) of a store.
///
/// ```
/// use linked_core::expr::{arg, Expr, OneValue, Operand};
/// use linked_core::{expr::kind::*, prelude::*, Extension, Literal};
/// use std::sync::LazyLock;
/// # use std::{convert::Infallible, fmt, str::FromStr};
///
/// pub static MAP: LazyLock<Extension> = LazyLock::new(|| {
///     Extension::define("map")
///         .function("distance", "https://example.org/map/distance")
///         .aggregate("outline", "https://example.org/map/outline")
///         .datatype::<Place>()
///         .register()
///         .expect("a sound extension")
/// });
///
/// #[derive(Clone, Debug, PartialEq, Literal)]
/// #[literal(datatype = "https://example.org/map/Place")]
/// pub struct Place(String);
/// # impl fmt::Display for Place {
/// #     fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { f.write_str(&self.0) }
/// # }
/// # impl FromStr for Place {
/// #     type Err = Infallible;
/// #     fn from_str(text: &str) -> Result<Self, Infallible> { Ok(Place(text.to_owned())) }
/// # }
///
/// /// What a place, or something computed that is one, can do.
/// pub trait PlaceMethods: OneValue<Place> {
///     fn distance(self, to: impl Operand<Place>) -> Expr<Number> {
///         MAP.call("distance", [arg(self), arg(to)])
///     }
/// }
/// impl<T: OneValue<Place>> PlaceMethods for T {}
///
/// /// What several places can do together.
/// pub trait PlaceAggregates: Operand<Place> {
///     fn outline(self) -> Expr<Place> {
///         MAP.call("outline", [arg(self)])
///     }
/// }
/// impl<T: Operand<Place>> PlaceAggregates for T {}
///
/// #[derive(Shape)]
/// struct Shop {
///     #[property(path = "https://example.org/at")]
///     at: Option<Place>,
/// }
/// let near = Shop::query().where_(|s| s.at().distance(Place("a mill".into())).lt(500));
/// # let near = near.to_json().unwrap();
/// # assert!(near.contains(r#""requires":["map"]"#) && near.contains(r#"["map.distance",{"@path":"at"},"#));
/// ```
#[derive(Clone, Debug)]
pub struct Extension(Arc<Definition>);

/// What an [`Extension`] will have. [`register`](Self::register) checks it.
#[derive(Clone, Debug)]
#[must_use = "an extension is there once it is registered"]
pub struct Definition {
    name: &'static str,
    functions: Vec<Function>,
    datatypes: Vec<Iri>,
}

/// A function or an aggregate of an [`Extension`].
#[derive(Clone, Debug)]
pub struct Function {
    name: String,
    /// With the extension in front.
    full_name: &'static str,
    iri: Iri,
    trailing: Vec<Iri>,
    aggregate: bool,
}

impl Function {
    /// The name within the extension.
    pub fn name(&self) -> &str {
        &self.name
    }

    /// What a store calls it by.
    pub fn iri(&self) -> &Iri {
        &self.iri
    }

    /// What a store gives it after the arguments of the query, such as a unit.
    pub fn trailing(&self) -> &[Iri] {
        &self.trailing
    }

    /// Whether it makes one value of several.
    pub fn is_aggregate(&self) -> bool {
        self.aggregate
    }
}

/// The datatypes of the extensions, by the names of the extensions.
static REGISTERED: Mutex<BTreeMap<&'static str, Vec<Iri>>> = Mutex::new(BTreeMap::new());

/// Keeps a name for as long as the program runs, once. Extensions are few and named in the code.
pub(crate) fn kept(name: &str) -> &'static str {
    static NAMES: LazyLock<Mutex<BTreeSet<&'static str>>> = LazyLock::new(Mutex::default);
    let mut names = NAMES.lock().unwrap_or_else(PoisonError::into_inner);
    match names.get(name) {
        Some(known) => known,
        None => {
            let name: &'static str = Box::leak(name.to_owned().into_boxed_str());
            names.insert(name);
            name
        }
    }
}

/// The extension that a function belongs to: that of `span.measure` is `span`. Nothing for a function of
/// the library.
pub(crate) fn of_function(name: &str) -> Option<&str> {
    name.split_once('.').map(|(extension, _)| extension)
}

impl Extension {
    /// Starts an extension. The name is for [`QueryFeature::Extension`] and in front of its functions: a
    /// small letter, then letters and digits.
    pub fn define(name: &str) -> Definition {
        Definition { name: kept(name), functions: Vec::new(), datatypes: Vec::new() }
    }

    /// Its name.
    pub fn name(&self) -> &'static str {
        self.0.name
    }

    /// Its functions and aggregates, for a dataset that carries them out.
    pub fn functions(&self) -> &[Function] {
        &self.0.functions
    }

    /// Calls a function or an aggregate. `K` is the [kind](crate::expr::kind) of what it gives, and says
    /// which methods the result has.
    pub fn call<K: Kind>(&self, function: &str, arguments: impl IntoIterator<Item = Arg>) -> Expr<K> {
        Expr::new(self.call_ast(function, arguments.into_iter().map(|argument| argument.0)))
    }

    pub(crate) fn call_ast(&self, name: &str, arguments: impl IntoIterator<Item = Ast>) -> Ast {
        match self.functions().iter().find(|function| function.name == name) {
            Some(function) if function.aggregate => Ast::aggregate(function.full_name, arguments),
            Some(function) => Ast::call(function.full_name, arguments),
            None => Ast::Invalid(format!("The query extension '{}' has no function '{name}'.", self.name())),
        }
    }
}

/// An argument of [`Extension::call`]. Made by [`arg`](crate::expr::arg).
#[derive(Clone, Debug)]
pub struct Arg(pub(crate) Ast);

/// An argument of a function of an [`Extension`]: a value, a path or something computed.
pub fn arg<K>(value: impl Operand<K>) -> Arg {
    Arg(value.into_ast())
}

impl Definition {
    fn add(mut self, name: &str, iri: impl Into<Iri>, trailing: Vec<Iri>, aggregate: bool) -> Self {
        let full_name = kept(&format!("{}.{name}", self.name));
        let name = name.to_owned();
        self.functions.push(Function { name, full_name, iri: iri.into(), trailing, aggregate });
        self
    }

    /// Adds a function with the IRI that a store calls it by.
    pub fn function(self, name: &str, iri: impl Into<Iri>) -> Self {
        self.add(name, iri, Vec::new(), false)
    }

    /// Adds a function that a store gives these IRIs too, after the arguments of the query: a unit, for
    /// example. A query does not show them.
    pub fn function_with<I: Into<Iri>>(
        self,
        name: &str,
        iri: impl Into<Iri>,
        trailing: impl IntoIterator<Item = I>,
    ) -> Self {
        self.add(name, iri, trailing.into_iter().map(Into::into).collect(), false)
    }

    /// Adds a function that makes one value of several.
    pub fn aggregate(self, name: &str, iri: impl Into<Iri>) -> Self {
        self.add(name, iri, Vec::new(), true)
    }

    /// Adds the datatype of `T`. It belongs to this extension only.
    pub fn datatype<T: Literal>(mut self) -> Self {
        self.datatypes.extend(T::datatype());
        self
    }

    /// Checks the extension. One with the same name takes the place of the one before it.
    pub fn register(self) -> Result<Extension> {
        let name = self.name;
        let refused = |problem: String| Err(Error::query(problem));
        if !is_name(name, char::is_ascii_lowercase) {
            return refused(format!(
                "Query extension name \"{name}\": letters and digits, a lower-case letter first."
            ));
        }
        if QueryFeature::ALL.iter().any(|feature| feature.as_str() == name) {
            return refused(format!("Query extension name '{name}' is a query feature of the library."));
        }
        for (index, function) in self.functions.iter().enumerate() {
            let Function { name: own, iri, trailing, .. } = function;
            if !is_name(own, char::is_ascii_alphabetic) {
                return refused(format!("Query extension '{name}': \"{own}\" is not a function name."));
            }
            if self.functions[..index].iter().any(|before| before.name == *own) {
                return refused(format!("Query extension '{name}': '{own}' is there twice."));
            }
            if let Some(iri) = std::iter::once(iri).chain(trailing).find(|iri| !is_absolute(iri.as_str())) {
                return refused(format!("Query extension '{name}.{own}': \"{iri}\" is not an absolute IRI."));
            }
        }
        let mut registered = REGISTERED.lock().unwrap_or_else(PoisonError::into_inner);
        for datatype in &self.datatypes {
            let owner = registered.iter().find(|(other, taken)| **other != name && taken.contains(datatype));
            if let Some((owner, _)) = owner {
                return refused(format!(
                    "Query extension '{name}': the datatype {datatype} belongs to the extension '{owner}'."
                ));
            }
        }
        registered.insert(name, self.datatypes.clone());
        Ok(Extension(Arc::new(self)))
    }
}

/// Letters and digits, and at the start one that `first` allows.
fn is_name(name: &str, first: fn(&char) -> bool) -> bool {
    name.chars().next().is_some_and(|c| first(&c)) && name.chars().all(|c| c.is_ascii_alphanumeric())
}

fn is_absolute(iri: &str) -> bool {
    let Some((scheme, rest)) = iri.split_once(':') else { return false };
    let mut letters = scheme.chars();
    letters.next().is_some_and(|c| c.is_ascii_alphabetic())
        && letters.all(|c| c.is_ascii_alphanumeric() || "+.-".contains(c))
        && !rest.is_empty()
        && !rest.contains(|c: char| c.is_whitespace() || "<>\"{}|\\^`".contains(c))
}
