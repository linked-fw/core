//! Computed values: what the methods of a property give, and the functions that start from
//! nothing.
//!
//! ```
//! use linked_core::{expr, prelude::*};
//! # #[derive(Shape)]
//! # struct Person {
//! #     #[property(path = "https://example.org/name")] name: Option<String>,
//! #     #[property(path = "https://example.org/score")] score: Option<f64>,
//! # }
//! let query = Person::select(|p| (
//!     (p.score() * 2 + 1).round().named("double"),
//!     expr::if_then(p.score().gt(10), "high", "low").named("level"),
//! ));
//! # query.to_json().unwrap();
//! ```

use std::marker::PhantomData;
use std::ops;

use crate::answer::Counted;
use crate::answer::Row;
use crate::ast::{Ast, Logic, Scope};
use crate::date::{Date, DateTime};
use crate::handle::{Context, Count, Exists, Node, Prop, Single};
use crate::iri::Iri;
use crate::literal::Literal;
use crate::meta::Constant;
use crate::seal::Seal;
use crate::shape::{AsNode, Shape};

pub use crate::extension::{arg, Arg};

/// What kind of value a property or an expression holds. It decides which methods there are and
/// what a value can be compared with.
pub mod kind {
    use crate::answer::Outcome;
    use crate::date::DateTime;
    use crate::iri::Iri;
    use crate::Value;

    /// The kinds of values.
    pub trait Kind: 'static {
        /// The Rust type a query answers for a computed value of this kind.
        type Value: Outcome;
        /// The function of an extension that compares two values instead of `=`.
        #[doc(hidden)]
        fn equality() -> Option<(&'static crate::Extension, &'static str)> {
            None
        }
    }

    macro_rules! kinds {
        ($($kind:ident $value:ty;)*) => {$(
            impl Kind for $kind {
                type Value = $value;
            }
        )*};
    }
    kinds! {
        Text String;
        Number f64;
        Bool bool;
        Moment DateTime;
        Ref Iri;
        Any Value;
    }

    /// Text; also every literal without a Rust type of its own.
    #[derive(Clone, Copy, Debug)]
    pub enum Text {}
    /// A whole or a decimal number.
    #[derive(Clone, Copy, Debug)]
    pub enum Number {}
    /// True or false, and with it every condition on a single value.
    #[derive(Clone, Copy, Debug)]
    pub enum Bool {}
    /// A date or a moment.
    #[derive(Clone, Copy, Debug)]
    pub enum Moment {}
    /// A node.
    #[derive(Clone, Copy, Debug)]
    pub enum Ref {}
    /// Not known to the compiler: properties read by name, fields of a grouped select.
    #[derive(Clone, Copy, Debug)]
    pub enum Any {}
}
use kind::{Any, Bool, Kind, Moment, Number, Ref, Text};

/// A value computed from properties: `p.name().strlen()`, `p.score() + 1`, `p.name().equals("Moa")`.
///
/// Conditions are expressions too, of the kind [`Bool`]; combine them with `&`, `|` and `!`.
/// `V` is the Rust type a query answers, inside an `Option`: a value computed from nothing is
/// nothing.
#[must_use = "an expression does nothing until a query uses it"]
pub struct Expr<K: Kind, V = <K as Kind>::Value> {
    pub(crate) ast: Ast,
    kind: PhantomData<fn() -> (K, V)>,
}

impl<K: Kind, V> Clone for Expr<K, V> {
    fn clone(&self) -> Self {
        Expr::new(self.ast.clone())
    }
}

impl<K: Kind, V> std::fmt::Debug for Expr<K, V> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_tuple("Expr").field(&self.ast).finish()
    }
}

impl<K: Kind, V> Expr<K, V> {
    pub(crate) fn new(ast: Ast) -> Self {
        Expr { ast, kind: PhantomData }
    }

    fn call(name: &'static str, args: impl IntoIterator<Item = Ast>) -> Self {
        Expr::new(Ast::call(name, args))
    }

    pub(crate) fn as_ast(&self) -> Ast {
        self.ast.clone()
    }
}

// ---------------------------------------------------------------------------------------------
// What can stand on the other side
// ---------------------------------------------------------------------------------------------

/// A value of the kind `K`: a Rust value, another property, or an expression.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a `{K}` value",
    label = "expected a `{K}` value here",
    note = "text takes `&str` and `String`, numbers take integers and floats, dates take `DateTime` and `Date`, \
            and a node takes an `Iri` (`iri(\"https://…\")`) or a `Context`, never a plain string"
)]
pub trait Operand<K>: Sized {
    #[doc(hidden)]
    fn into_ast(self) -> Ast;
}

/// A value that can be stored in a property of the kind `K`: a Rust value or an expression.
#[diagnostic::on_unimplemented(
    message = "`{Self}` cannot be stored in a property that holds `{K}`",
    label = "expected a `{K}` value here",
    note = "to copy another property, make an expression of it, for example with `.str()`"
)]
pub trait Assignable<K>: Operand<K> {}

/// One value of the kind `K` in a query: a path with at most one value, or an expression. For the methods
/// that an [`Extension`](crate::Extension) adds.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not one `{K}` value of a query",
    label = "expected a path with at most one value, or an expression",
    note = "of several values each one can be asked in a closure, such as `p.friends().some(|f| …)`"
)]
pub trait OneValue<K>: Operand<K> + Clone {}

/// Several values of the kind `K`: an array, a `Vec`, a slice, or a tuple that mixes values and
/// expressions.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a list of `{K}` values",
    label = "expected a list of `{K}` values, such as `[a, b]`"
)]
pub trait Operands<K> {
    #[doc(hidden)]
    fn into_asts(self) -> Vec<Ast>;
}

/// What [`concat()`] and the method of the same name add up: one text or several.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not text to put together",
    label = "expected a text, or several: `[a, b]` or `(a, b)`"
)]
pub trait TextParts {
    #[doc(hidden)]
    fn into_parts(self) -> Vec<Ast>;
}

impl<T: Operands<Text>> TextParts for T {
    fn into_parts(self) -> Vec<Ast> {
        self.into_asts()
    }
}

macro_rules! one_text {
    ($($type:ty)*) => {$(
        impl TextParts for $type {
            fn into_parts(self) -> Vec<Ast> {
                vec![Operand::<Text>::into_ast(self)]
            }
        }
    )*};
}
one_text!(&str String &String);
impl<V> TextParts for Expr<Text, V> {
    fn into_parts(self) -> Vec<Ast> {
        vec![self.ast]
    }
}
impl<C: Single, V> TextParts for Prop<Text, C, V> {
    fn into_parts(self) -> Vec<Ast> {
        vec![self.trail.to_ast()]
    }
}

impl<K, T: Operand<K>, const N: usize> Operands<K> for [T; N] {
    fn into_asts(self) -> Vec<Ast> {
        self.into_iter().map(Operand::into_ast).collect()
    }
}

impl<K, T: Operand<K>> Operands<K> for Vec<T> {
    fn into_asts(self) -> Vec<Ast> {
        self.into_iter().map(Operand::into_ast).collect()
    }
}

impl<K, T: Operand<K> + Clone> Operands<K> for &[T] {
    fn into_asts(self) -> Vec<Ast> {
        self.iter().cloned().map(Operand::into_ast).collect()
    }
}

impl<K, T: Operand<K> + Clone, const N: usize> Operands<K> for &[T; N] {
    fn into_asts(self) -> Vec<Ast> {
        self.as_slice().into_asts()
    }
}

impl<K, T: Operand<K> + Clone> Operands<K> for &Vec<T> {
    fn into_asts(self) -> Vec<Ast> {
        self.as_slice().into_asts()
    }
}

macro_rules! operand_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<K, $($name: Operand<K>),*> Operands<K> for ($($name,)*) {
            fn into_asts(self) -> Vec<Ast> {
                #[allow(non_snake_case)]
                let ($($name,)*) = self;
                vec![$($name.into_ast()),*]
            }
        }
    )*};
}
operand_tuples!(()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G)(A B C D E F G H));

/// A type whose values have one kind, so that [`if_then`] and [`first_defined`] know what they
/// give.
pub trait Typed {
    /// The kind of the values.
    type Kind: Kind;
    #[doc(hidden)]
    fn sealed(_: Seal);
}

macro_rules! values {
    ($($kind:ty { $($type:ty => |$value:ident| $ast:expr;)* })*) => {$($(
        impl Operand<$kind> for $type {
            fn into_ast(self) -> Ast {
                let $value = self;
                $ast
            }
        }
        impl Assignable<$kind> for $type {}
        impl Operand<Any> for $type {
            fn into_ast(self) -> Ast {
                Operand::<$kind>::into_ast(self)
            }
        }
        impl Assignable<Any> for $type {}
        impl Typed for $type {
            type Kind = $kind;
            fn sealed(_: Seal) {}
        }
    )*)*};
}

impl Ast {
    /// A limit or an offset.
    pub(crate) fn count(value: u64) -> Ast {
        integer(i64::try_from(value).ok(), || value.to_string())
    }
}

/// Beyond this a JSON number no longer names one integer, so a store could read another one.
const SAFE_INTEGER: i64 = 9_007_199_254_740_991;

fn integer(value: Option<i64>, text: impl Fn() -> String) -> Ast {
    match value {
        Some(value) if (-SAFE_INTEGER..=SAFE_INTEGER).contains(&value) => Ast::Number(value as f64),
        _ => Ast::Invalid(format!(
            "The whole number {} cannot be written exactly: JSON numbers hold whole numbers up to {SAFE_INTEGER}.",
            text()
        )),
    }
}

values! {
    Text {
        &str => |text| Ast::Text(text.to_owned());
        String => |text| Ast::Text(text);
        &String => |text| Ast::Text(text.clone());
    }
    Number {
        i8 => |number| Ast::Number(f64::from(number));
        i16 => |number| Ast::Number(f64::from(number));
        i32 => |number| Ast::Number(f64::from(number));
        i64 => |number| integer(Some(number), || number.to_string());
        isize => |number| integer(i64::try_from(number).ok(), || number.to_string());
        u8 => |number| Ast::Number(f64::from(number));
        u16 => |number| Ast::Number(f64::from(number));
        u32 => |number| Ast::Number(f64::from(number));
        u64 => |number| integer(i64::try_from(number).ok(), || number.to_string());
        usize => |number| integer(i64::try_from(number).ok(), || number.to_string());
        f32 => |number| Ast::Number(shortest(number));
        f64 => |number| Ast::Number(number);
    }
    Bool {
        bool => |value| Ast::Bool(value);
    }
    Moment {
        DateTime => |moment| Ast::Date(moment);
        Date => |day| Ast::Date(day.into());
    }
    Ref {
        Iri => |iri| Ast::Node(iri.into());
        &Iri => |iri| Ast::Node(iri.into());
    }
}

impl<T> Operand<Ref> for Row<T> {
    fn into_ast(self) -> Ast {
        Operand::<Ref>::into_ast(self.id)
    }
}
impl<T> Operand<Ref> for &Row<T> {
    fn into_ast(self) -> Ast {
        Operand::<Ref>::into_ast(&self.id)
    }
}
impl<T> Assignable<Ref> for Row<T> {}
impl<T> Assignable<Ref> for &Row<T> {}

/// The `f64` that reads like the `f32`: 0.1 stays 0.1 instead of 0.10000000149011612.
fn shortest(number: f32) -> f64 {
    number.to_string().parse().unwrap_or(f64::from(number))
}

impl<S: Shape> Operand<Ref> for Context<S> {
    fn into_ast(self) -> Ast {
        self.marker()
    }
}
impl<S: Shape> Operand<Ref> for &Context<S> {
    fn into_ast(self) -> Ast {
        self.marker()
    }
}
impl<S: Shape> Assignable<Ref> for Context<S> {}
impl<S: Shape> Assignable<Ref> for &Context<S> {}
impl<S: Shape> Operand<Any> for Context<S> {
    fn into_ast(self) -> Ast {
        Operand::<Ref>::into_ast(self)
    }
}

/// A path to a node, or the node itself: `f.best_friend().equals(&p)`.
impl<T: AsNode> Operand<Ref> for T {
    fn into_ast(self) -> Ast {
        self.as_node().trail.to_ast()
    }
}
impl<S, C> Operand<Ref> for &Node<S, C> {
    fn into_ast(self) -> Ast {
        self.trail.to_ast()
    }
}
impl<T: AsNode> Typed for T {
    type Kind = Ref;
    fn sealed(_: Seal) {}
}

macro_rules! expression_operands {
    ($($kind:ty)*) => {$(
        impl<V> Operand<$kind> for Expr<$kind, V> {
            fn into_ast(self) -> Ast {
                self.ast
            }
        }
        impl<V> Assignable<$kind> for Expr<$kind, V> {}
        impl<C, V> Operand<$kind> for Prop<$kind, C, V> {
            fn into_ast(self) -> Ast {
                self.trail.to_ast()
            }
        }
        impl<V> Operand<$kind> for Expr<Any, V> {
            fn into_ast(self) -> Ast {
                self.ast
            }
        }
        impl<V> Assignable<$kind> for Expr<Any, V> {}
        impl<C, V> Operand<$kind> for Prop<Any, C, V> {
            fn into_ast(self) -> Ast {
                self.trail.to_ast()
            }
        }
        impl<V> Operand<Any> for Expr<$kind, V> {
            fn into_ast(self) -> Ast {
                self.ast
            }
        }
        impl<V> Assignable<Any> for Expr<$kind, V> {}
        impl<C, V> Operand<Any> for Prop<$kind, C, V> {
            fn into_ast(self) -> Ast {
                self.trail.to_ast()
            }
        }
    )*};
}
expression_operands!(Text Number Bool Moment);

impl<C, V> Operand<Any> for Prop<Any, C, V> {
    fn into_ast(self) -> Ast {
        self.trail.to_ast()
    }
}
impl<V> Operand<Any> for Expr<Any, V> {
    fn into_ast(self) -> Ast {
        self.ast
    }
}
impl<V> Assignable<Any> for Expr<Any, V> {}
impl Operand<Number> for Count {
    fn into_ast(self) -> Ast {
        self.as_ast()
    }
}
impl Operand<Any> for Count {
    fn into_ast(self) -> Ast {
        self.as_ast()
    }
}
impl Assignable<Number> for Count {}

impl<T: Literal, V> Operand<T> for Expr<T, V> {
    fn into_ast(self) -> Ast {
        self.ast
    }
}
impl<T: Literal, V> Assignable<T> for Expr<T, V> {}
impl<T: Literal, C, V> Operand<T> for Prop<T, C, V> {
    fn into_ast(self) -> Ast {
        self.trail.to_ast()
    }
}
impl<T: Literal, V> Operand<T> for Expr<Any, V> {
    fn into_ast(self) -> Ast {
        self.ast
    }
}
impl<T: Literal, V> Assignable<T> for Expr<Any, V> {}
impl<T: Literal, C, V> Operand<T> for Prop<Any, C, V> {
    fn into_ast(self) -> Ast {
        self.trail.to_ast()
    }
}
impl<T: Literal, V> Operand<Any> for Expr<T, V> {
    fn into_ast(self) -> Ast {
        self.ast
    }
}
impl<T: Literal, V> Assignable<Any> for Expr<T, V> {}
impl<T: Literal, C, V> Operand<Any> for Prop<T, C, V> {
    fn into_ast(self) -> Ast {
        self.trail.to_ast()
    }
}

impl<K: Kind, V> OneValue<K> for Expr<K, V> where Self: Operand<K> {}
impl<K: Kind, C: Single, V> OneValue<K> for Prop<K, C, V> where Self: Operand<K> {}
impl<T: Literal, V> OneValue<T> for Expr<Any, V> {}
impl<T: Literal, C: Single, V> OneValue<T> for Prop<Any, C, V> {}

impl<K: Kind, V> Typed for Expr<K, V> {
    type Kind = K;
    fn sealed(_: Seal) {}
}
impl<K: Kind, C, V> Typed for Prop<K, C, V> {
    type Kind = K;
    fn sealed(_: Seal) {}
}
impl Typed for Count {
    type Kind = Number;
    fn sealed(_: Seal) {}
}

// ---------------------------------------------------------------------------------------------
// Methods
// ---------------------------------------------------------------------------------------------

/// An operator or a function on a value and another one.
pub(crate) fn beside<K>(name: &'static str, value: Ast, other: impl Operand<K>) -> Ast {
    Ast::call(name, [value, other.into_ast()])
}

/// Whether two values are the same, as the kind of the values has it.
pub(crate) fn same<K: Kind>(value: Ast, other: impl Operand<K>) -> Ast {
    match K::equality() {
        Some((extension, function)) => extension.call_ast(function, [value, other.into_ast()]),
        None => beside("=", value, other),
    }
}

/// A comparison that is about the text of a literal, where the kind of the values has one of its own.
pub(crate) fn plain<K: Kind>(method: &str, call: Ast) -> Ast {
    match K::equality() {
        Some((extension, function)) => Ast::Invalid(format!(
            "{method} compares the texts of the literals, and '{}.{function}' says which of these values are the \
             same. Combine equals() instead: `!x.equals(a)`, `x.equals(a) | x.equals(b)`.",
            extension.name()
        )),
        None => call,
    }
}

fn regex_call(name: &'static str, mut args: Vec<Ast>, flags: &str) -> Ast {
    if let Some(flag) = flags.chars().find(|flag| !"ims".contains(*flag)) {
        return Ast::Invalid(format!(
            "Unsupported regex flag \"{flag}\". Only \"i\", \"m\", \"s\" are supported."
        ));
    }
    if !flags.is_empty() {
        args.push(Ast::Text(flags.to_owned()));
    }
    Ast::call(name, args)
}

fn power(base: Ast, exponent: u32) -> Ast {
    if !(1..=20).contains(&exponent) {
        return Ast::Invalid(format!(
            "power() takes an exponent from 1 to 20, got {exponent}: it is written out as a product."
        ));
    }
    (1..exponent).fold(base.clone(), |product, _| Ast::call("*", [product, base.clone()]))
}

/// The same methods on a property with one value and on an expression.
macro_rules! methods {
    ($(#[$doc:meta] $name:ident($($arg:ident: $type:ty),*) -> $kind:ty $([$value:ty])? = |$x:ident| $ast:expr;)*) => {$(
        #[$doc]
        pub fn $name(&self $(, $arg: $type)*) -> Expr<$kind $(, $value)?> {
            let $x = self.as_ast();
            Expr::new($ast)
        }
    )*};
}

macro_rules! literal_methods {
    ($kind:ty) => {
        methods! {
            /// `=`
            equals(value: impl Operand<$kind>) -> Bool = |x| same::<$kind>(x, value);
            /// `!=`
            not_equals(value: impl Operand<$kind>) -> Bool = |x| plain::<$kind>("not_equals()", beside("!=", x, value));
            /// One of these values.
            one_of(values: impl Operands<$kind>) -> Bool = |x| plain::<$kind>("one_of()", membership("in", x, values));
            /// None of these values.
            not_one_of(values: impl Operands<$kind>) -> Bool = |x| plain::<$kind>("not_one_of()", membership("not-in", x, values));
            /// There is a value.
            is_defined() -> Bool = |x| Ast::call("BOUND", [x]);
            /// There is no value.
            is_not_defined() -> Bool = |x| Ast::call("BOUND", [x]).negated();
            /// The value, or this one where there is none.
            default_to(value: impl Operand<$kind>) -> $kind [V] = |x| beside("COALESCE", x, value);
            /// The value as text.
            str() -> Text = |x| Ast::call("STR", [x]);
            /// The language tag of a text; empty when it has none.
            lang() -> Text = |x| Ast::call("LANG", [x]);
            /// The IRI of the datatype.
            datatype() -> Text = |x| Ast::call("DATATYPE", [x]);
            /// The text as an IRI.
            iri() -> Text = |x| Ast::call("IRI", [x]);
            /// Whether the value is a named node.
            is_iri() -> Bool = |x| Ast::call("isIRI", [x]);
            /// Whether the value is a blank node.
            is_blank() -> Bool = |x| Ast::call("isBlank", [x]);
            /// Whether the value is a literal.
            is_literal() -> Bool = |x| Ast::call("isLiteral", [x]);
            /// Whether the value is a number.
            is_numeric() -> Bool = |x| Ast::call("isNumeric", [x]);
            /// The MD5 hash, in hexadecimal.
            md5() -> Text = |x| Ast::call("MD5", [x]);
            /// The SHA-256 hash, in hexadecimal.
            sha256() -> Text = |x| Ast::call("SHA256", [x]);
            /// The SHA-512 hash, in hexadecimal.
            sha512() -> Text = |x| Ast::call("SHA512", [x]);
            /// How many different values there are.
            count_distinct() -> Number [Counted] = |x| Ast::call("count", [x]);
            /// The lowest value.
            min() -> $kind [V] = |x| Ast::call("min", [x]);
            /// The highest value.
            max() -> $kind [V] = |x| Ast::call("max", [x]);
        }
    };
}

fn membership<K>(name: &'static str, value: Ast, members: impl Operands<K>) -> Ast {
    let mut args = vec![value];
    args.extend(members.into_asts());
    Ast::call(name, args)
}

macro_rules! ordered_methods {
    ($kind:ty) => {
        methods! {
            /// `>`
            gt(value: impl Operand<$kind>) -> Bool = |x| beside(">", x, value);
            /// `>=`
            gte(value: impl Operand<$kind>) -> Bool = |x| beside(">=", x, value);
            /// `<`
            lt(value: impl Operand<$kind>) -> Bool = |x| beside("<", x, value);
            /// `<=`
            lte(value: impl Operand<$kind>) -> Bool = |x| beside("<=", x, value);
        }
    };
}

macro_rules! text_methods {
    () => {
        methods! {
            /// The text followed by these, a tuple or a list: `name.concat((" (", p.hobby(), ")"))`.
            concat(parts: impl TextParts) -> Text = |x| Ast::call("CONCAT", std::iter::once(x).chain(parts.into_parts()));
            /// Whether this text occurs in it.
            contains(text: impl Operand<Text>) -> Bool = |x| Ast::call("CONTAINS", [x, text.into_ast()]);
            /// Whether it starts with this text.
            starts_with(text: impl Operand<Text>) -> Bool = |x| Ast::call("STRSTARTS", [x, text.into_ast()]);
            /// Whether it ends with this text.
            ends_with(text: impl Operand<Text>) -> Bool = |x| Ast::call("STRENDS", [x, text.into_ast()]);
            /// From this character to the end; the first character is 1.
            substr(start: u32) -> Text = |x| Ast::call("SUBSTR", [x, Ast::Number(f64::from(start))]);
            /// This many characters from `start`; the first character is 1.
            substr_len(start: u32, length: u32) -> Text =
                |x| Ast::call("SUBSTR", [x, Ast::Number(f64::from(start)), Ast::Number(f64::from(length))]);
            /// What comes before the first occurrence of this text.
            before(text: impl Operand<Text>) -> Text = |x| Ast::call("STRBEFORE", [x, text.into_ast()]);
            /// What comes after the first occurrence of this text.
            after(text: impl Operand<Text>) -> Text = |x| Ast::call("STRAFTER", [x, text.into_ast()]);
            /// Every match of the regular expression replaced.
            replace(pattern: &str, by: &str) -> Text =
                |x| regex_call("REPLACE", vec![x, Ast::Text(pattern.into()), Ast::Text(by.into())], "");
            /// As `replace`, with any of the flags `i`, `m`, `s`.
            replace_with_flags(pattern: &str, by: &str, flags: &str) -> Text =
                |x| regex_call("REPLACE", vec![x, Ast::Text(pattern.into()), Ast::Text(by.into())], flags);
            /// Whether the regular expression matches somewhere in it.
            matches(pattern: &str) -> Bool = |x| regex_call("REGEX", vec![x, Ast::Text(pattern.into())], "");
            /// As `matches`, with any of the flags `i`, `m`, `s`.
            matches_with_flags(pattern: &str, flags: &str) -> Bool =
                |x| regex_call("REGEX", vec![x, Ast::Text(pattern.into())], flags);
            /// In capitals.
            ucase() -> Text = |x| Ast::call("UCASE", [x]);
            /// In small letters.
            lcase() -> Text = |x| Ast::call("LCASE", [x]);
            /// The number of characters.
            strlen() -> Number [i64] = |x| Ast::call("STRLEN", [x]);
            /// Escaped for use in an IRI.
            encode_for_uri() -> Text = |x| Ast::call("ENCODE_FOR_URI", [x]);
        }
    };
}

macro_rules! number_methods {
    () => {
        methods! {
            /// Without its sign.
            abs() -> Number = |x| Ast::call("ABS", [x]);
            /// To the nearest whole number.
            round() -> Number = |x| Ast::call("ROUND", [x]);
            /// Up to a whole number.
            ceil() -> Number = |x| Ast::call("CEIL", [x]);
            /// Down to a whole number.
            floor() -> Number = |x| Ast::call("FLOOR", [x]);
            /// Multiplied by itself, for an exponent from 1 to 20.
            power(exponent: u32) -> Number = |x| power(x, exponent);
        }
    };
}

macro_rules! moment_methods {
    () => {
        methods! {
            /// The year.
            year() -> Number [i64] = |x| Ast::call("YEAR", [x]);
            /// The month, from 1.
            month() -> Number [i64] = |x| Ast::call("MONTH", [x]);
            /// The day of the month.
            day() -> Number [i64] = |x| Ast::call("DAY", [x]);
            /// The hour of the day.
            hours() -> Number [i64] = |x| Ast::call("HOURS", [x]);
            /// The minutes of the hour.
            minutes() -> Number [i64] = |x| Ast::call("MINUTES", [x]);
            /// The seconds of the minute.
            seconds() -> Number = |x| Ast::call("SECONDS", [x]);
            /// The time zone as a duration.
            timezone() -> Text = |x| Ast::call("TIMEZONE", [x]);
            /// The time zone as text.
            tz() -> Text = |x| Ast::call("TZ", [x]);
        }
    };
}

macro_rules! logic_methods {
    () => {
        /// Holds when both do, as `&`.
        pub fn and<T>(&self, other: T) -> <Self as ops::BitAnd<T>>::Output
        where
            Self: ops::BitAnd<T>,
        {
            self.clone() & other
        }

        /// Holds when one of them does, as `|`.
        pub fn or<T>(&self, other: T) -> <Self as ops::BitOr<T>>::Output
        where
            Self: ops::BitOr<T>,
        {
            self.clone() | other
        }

        /// Holds when it does not, as `!`.
        pub fn not(&self) -> <Self as ops::Not>::Output {
            !self.clone()
        }
    };
}

macro_rules! calculation_methods {
    () => {
        /// The sum, as `+`.
        pub fn plus(&self, other: impl Operand<Number>) -> Expr<Number> {
            self.clone() + other
        }

        /// The difference, as `-`.
        pub fn minus(&self, other: impl Operand<Number>) -> Expr<Number> {
            self.clone() - other
        }

        /// The product, as `*`.
        pub fn times(&self, other: impl Operand<Number>) -> Expr<Number> {
            self.clone() * other
        }

        /// The quotient, as `/`.
        pub fn divide(&self, other: impl Operand<Number>) -> Expr<Number> {
            self.clone() / other
        }
    };
}

macro_rules! all_methods {
    ($([$($generics:tt)*] $type:ty => $kind:ty { $($group:ident)* })*) => {$(
        impl<$($generics)*> $type {
            literal_methods!($kind);
            $(all_methods!(@$group $kind);)*
        }
    )*};
    (@ordered $kind:ty) => { ordered_methods!($kind); };
    (@text $kind:ty) => { text_methods!(); };
    (@number $kind:ty) => { number_methods!(); calculation_methods!(); };
    (@logic $kind:ty) => { logic_methods!(); };
    (@moment $kind:ty) => { moment_methods!(); };
}

#[allow(clippy::should_implement_trait)]
mod inherent {
    use super::*;

    all_methods! {
        [V] Expr<Text, V> => Text { ordered text }
        [C: Single, V] Prop<Text, C, V> => Text { ordered text }
        [V] Expr<Number, V> => Number { ordered number }
        [C: Single, V] Prop<Number, C, V> => Number { ordered number }
        [V] Expr<Bool, V> => Bool { logic }
        [C: Single, V] Prop<Bool, C, V> => Bool { logic }
        [V] Expr<Moment, V> => Moment { ordered moment }
        [C: Single, V] Prop<Moment, C, V> => Moment { ordered moment }
        [T: Literal, V] Expr<T, V> => T {}
        [T: Literal, C: Single, V] Prop<T, C, V> => T {}
        [V] Expr<Any, V> => Any { ordered text number moment logic }
        [C: Single, V] Prop<Any, C, V> => Any { ordered text number moment logic }
    }

    impl Exists {
        logic_methods!();
    }

    impl Count {
        calculation_methods!();
    }
}

// ---------------------------------------------------------------------------------------------
// Operators
// ---------------------------------------------------------------------------------------------

macro_rules! arithmetic {
    ($([$($generics:tt)*] $type:ty;)*) => {$(
        arithmetic!(@add [$($generics)*] $type, Add add "+");
        arithmetic!(@add [$($generics)*] $type, Sub sub "-");
        arithmetic!(@add [$($generics)*] $type, Mul mul "*");
        arithmetic!(@add [$($generics)*] $type, Div div "/");
    )*};
    (@add [$($generics:tt)*] $type:ty, $trait:ident $method:ident $sign:literal) => {
        impl<T: Operand<Number>, $($generics)*> ops::$trait<T> for $type {
            type Output = Expr<Number>;
            fn $method(self, other: T) -> Expr<Number> {
                Expr::new(beside($sign, self.as_ast(), other))
            }
        }
    };
}
arithmetic! {
    [V] Expr<Number, V>;
    [C: Single, V] Prop<Number, C, V>;
    [] Count;
    [V] Expr<Any, V>;
    [C: Single, V] Prop<Any, C, V>;
}

/// Something that holds or does not: a comparison, a condition on the members of a relation, or a
/// boolean property, which holds when it is true: `Article::query().where_(|a| a.published())`.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a condition",
    label = "expected a condition, such as `p.name().equals(\"Moa\")`",
    note = "`where_` takes a comparison, or `some`, `every` or `none` of a relation",
    note = "a property by itself is a condition only when it holds a boolean"
)]
pub trait Condition {
    #[doc(hidden)]
    fn into_condition(self) -> Ast;
}

/// A condition on single values: every [`Condition`] but one on the members of a relation.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is no condition on single values",
    label = "expected a comparison",
    note = "`some`, `every` and `none` ask about the members of a relation; only `where_` can do that",
    note = "a property by itself is a condition only when it holds a boolean"
)]
pub trait SingleCondition: Condition {}

macro_rules! conditions {
    ($([$($generics:tt)*] $type:ty),*) => {$(
        impl<$($generics)*> Condition for $type {
            fn into_condition(self) -> Ast {
                self.as_ast()
            }
        }
        impl<$($generics)*> SingleCondition for $type {}
        combined!([$($generics)*] $type);
        impl<$($generics)*> ops::BitAnd<Exists> for $type {
            type Output = Exists;
            fn bitand(self, other: Exists) -> Exists {
                Exists { ast: other.ast.join(Logic::And, self.as_ast()) }
            }
        }
        impl<$($generics)*> ops::BitOr<Exists> for $type {
            type Output = Exists;
            fn bitor(self, other: Exists) -> Exists {
                Exists { ast: other.ast.join(Logic::Or, self.as_ast()) }
            }
        }
    )*};
}

/// What stands on the left of `&` and `|`, or after `!`.
macro_rules! combined {
    ($([$($generics:tt)*] $type:ty),*) => {$(
        impl<T: SingleCondition, $($generics)*> ops::BitAnd<T> for $type {
            type Output = Expr<Bool>;
            fn bitand(self, other: T) -> Expr<Bool> {
                Expr::new(self.as_ast().join(Logic::And, other.into_condition()))
            }
        }
        impl<T: SingleCondition, $($generics)*> ops::BitOr<T> for $type {
            type Output = Expr<Bool>;
            fn bitor(self, other: T) -> Expr<Bool> {
                Expr::new(self.as_ast().join(Logic::Or, other.into_condition()))
            }
        }
        impl<$($generics)*> ops::Not for $type {
            type Output = Expr<Bool>;
            fn not(self) -> Expr<Bool> {
                Expr::new(self.as_ast().negated())
            }
        }
    )*};
}
conditions!([V] Expr<Bool, V>, [V] Expr<Any, V>, [C: Single, V] Prop<Bool, C, V>, [C: Single, V] Prop<Any, C, V>);

impl Condition for Exists {
    fn into_condition(self) -> Ast {
        self.ast
    }
}

impl<T: Condition> ops::BitAnd<T> for Exists {
    type Output = Exists;
    fn bitand(self, other: T) -> Exists {
        Exists { ast: self.ast.join(Logic::And, other.into_condition()) }
    }
}

impl<T: Condition> ops::BitOr<T> for Exists {
    type Output = Exists;
    fn bitor(self, other: T) -> Exists {
        Exists { ast: self.ast.join(Logic::Or, other.into_condition()) }
    }
}

impl ops::Not for Exists {
    type Output = Exists;
    fn not(self) -> Exists {
        Exists { ast: self.ast.negated() }
    }
}

// ---------------------------------------------------------------------------------------------
// Functions
// ---------------------------------------------------------------------------------------------

/// The moment at which the query runs.
pub fn now() -> Expr<Moment> {
    Expr::call("NOW", [])
}

/// How many nodes there are; in a grouped select, how many each group has.
pub fn count() -> Expr<Number, Counted> {
    Expr::call("count", [Ast::Path(Vec::new(), Scope::INNERMOST, None)])
}

/// Texts one after the other, at least two: `concat((p.name(), " & ", p.hobby()))`.
pub fn concat(parts: impl TextParts) -> Expr<Text> {
    at_least_two("CONCAT", "concat", parts.into_parts())
}

/// The first of these that has a value, at least two: `first_defined((p.hobby(), p.name(), "none"))`.
pub fn first_defined<L: MixedOperands>(values: L) -> Expr<L::Kind> {
    at_least_two("COALESCE", "first_defined", values.into_mixed())
}

fn at_least_two<K: Kind>(name: &'static str, function: &str, args: Vec<Ast>) -> Expr<K> {
    if args.len() < 2 {
        return Expr::new(Ast::Invalid(format!("{function}() takes at least 2 values.")));
    }
    Expr::call(name, args)
}

/// One value where the condition holds, another where it does not.
pub fn if_then<A>(condition: impl SingleCondition, then: A, otherwise: impl Operand<A::Kind>) -> Expr<A::Kind>
where
    A: Typed + Operand<<A as Typed>::Kind>,
{
    Expr::call("IF", [condition.into_condition(), then.into_ast(), otherwise.into_ast()])
}

/// A list whose first item decides the kind of all.
#[diagnostic::on_unimplemented(
    message = "`{Self}` is not a list of values of one kind",
    label = "expected a tuple or a list, such as `(p.hobby(), p.name(), \"none\")`"
)]
pub trait MixedOperands {
    /// The kind of the values.
    type Kind: Kind;
    #[doc(hidden)]
    fn into_mixed(self) -> Vec<Ast>;
}

impl<T: Typed + Operand<<T as Typed>::Kind>, const N: usize> MixedOperands for [T; N] {
    type Kind = T::Kind;
    fn into_mixed(self) -> Vec<Ast> {
        self.into_asts()
    }
}

impl<T: Typed + Operand<<T as Typed>::Kind>> MixedOperands for Vec<T> {
    type Kind = T::Kind;
    fn into_mixed(self) -> Vec<Ast> {
        self.into_asts()
    }
}

macro_rules! mixed_tuples {
    ($(($($name:ident)*))*) => {$(
        impl<First, $($name),*> MixedOperands for (First, $($name,)*)
        where
            First: Typed + Operand<<First as Typed>::Kind>,
            $($name: Operand<<First as Typed>::Kind>,)*
        {
            type Kind = First::Kind;
            fn into_mixed(self) -> Vec<Ast> {
                #[allow(non_snake_case)]
                let (first, $($name,)*) = self;
                vec![first.into_ast(), $($name.into_ast()),*]
            }
        }
    )*};
}
mixed_tuples!(()(A)(A B)(A B C)(A B C D)(A B C D E)(A B C D E F)(A B C D E F G));

/// The constants of a declaration, for the checks on stored values.
impl PartialEq<Ast> for Constant {
    fn eq(&self, other: &Ast) -> bool {
        match (self, other) {
            (Constant::Text(a), Ast::Text(b)) => a == b,
            (Constant::Number(a), Ast::Number(b)) => a == b,
            (Constant::Bool(a), Ast::Bool(b)) => a == b,
            (Constant::Node(a), Ast::Node(b)) => a.as_str() == b,
            // Core compares two date objects by identity, so a date never equals a declared one.
            _ => false,
        }
    }
}
