//! The text whose hash says whether a stored shape is still the one that was declared.

use crate::ast::Ast;
use crate::date::DateTime;
use crate::json::{number_text, Json};
use crate::mutation::{Action, Data, NodeData};
use crate::registry::utf16;
use crate::sha256;
use crate::shape::Shape;
use crate::shapes::{NodeShape, PropertyShape};

/// The version of the algorithm: another one gives every shape another hash.
const HEADER: &str = "linked-shape-sync/5\n";

/// A value in the canonical form of the contract, where equal data gives equal text.
///
/// Public for the tests of the contract only.
#[allow(missing_docs)]
#[derive(Clone, Debug)]
pub enum Canonical {
    Null,
    Text(String),
    Number(f64),
    Bool(bool),
    Date(DateTime),
    /// The IRI of a shape, the kind of a node.
    Shape(String),
    /// Values without an order.
    Set(Vec<Canonical>),
    /// The members of one list, in order.
    List(Vec<Canonical>),
    /// Keys and values, in any order.
    Object(Vec<(String, Canonical)>),
}

impl Canonical {
    /// A node by its id.
    pub fn node(id: impl Into<String>) -> Self {
        Canonical::Object(vec![("id".to_owned(), Canonical::Text(id.into()))])
    }

    /// The text that is hashed for the thing with this IRI.
    pub fn text(&self, iri: &str) -> String {
        format!("{HEADER}{{\"data\":{},\"iri\":{}}}", self.write(), Json::string(iri).to_text())
    }

    /// Its SHA-256.
    pub fn hash(&self, iri: &str) -> String {
        sha256::hex(self.text(iri).as_bytes())
    }

    fn write(&self) -> String {
        let quoted = |text: &String| Json::string(text).to_text();
        let all = |items: &[Canonical]| items.iter().map(Canonical::write).collect::<Vec<_>>();
        match self {
            Canonical::Null => "null".to_owned(),
            Canonical::Text(text) => quoted(text),
            Canonical::Number(number) => format!("n:{}", number_text(*number)),
            Canonical::Bool(value) => format!("b:{value}"),
            Canonical::Date(moment) => format!("d:{moment}"),
            Canonical::Shape(iri) => format!("c:{}", quoted(iri)),
            Canonical::Set(items) => {
                let mut items = all(items);
                items.sort_by(|a, b| utf16(a).cmp(utf16(b)));
                format!("[{}]", items.join(","))
            }
            Canonical::List(items) => format!("({})", all(items).join(",")),
            Canonical::Object(entries) => {
                let mut entries: Vec<_> = entries.iter().collect();
                entries.sort_by(|(a, _), (b, _)| utf16(a).cmp(utf16(b)));
                let entries: Vec<_> =
                    entries.iter().map(|(key, value)| format!("{}:{}", quoted(key), value.write())).collect();
                format!("{{{}}}", entries.join(","))
            }
        }
    }

    /// The keys of a node that is described, without its id.
    pub(crate) fn of_changes(node: &NodeData) -> Vec<(String, Canonical)> {
        let changes =
            node.changes.iter().filter_map(|change| match (&change.action, change.trail.path.last()) {
                (Action::Set(data), Some(property)) => {
                    Some((property.label().to_owned(), Canonical::of(data, property.is_list())))
                }
                _ => None,
            });
        changes.collect()
    }

    fn of(data: &Data, ordered: bool) -> Self {
        match data {
            Data::Value(Ast::Text(text)) => Canonical::Text(text.clone()),
            Data::Value(Ast::Number(number)) => Canonical::Number(*number),
            Data::Value(Ast::Bool(value)) => Canonical::Bool(*value),
            Data::Value(Ast::Date(moment)) => Canonical::Date(*moment),
            Data::Value(Ast::Node(iri)) => Canonical::node(iri),
            // Shapes hold no contexts and nothing computed.
            Data::Value(_) => Canonical::Null,
            Data::List(items) => {
                let items = items.iter().map(|item| Canonical::of(item, false)).collect();
                if ordered {
                    Canonical::List(items)
                } else {
                    Canonical::Set(items)
                }
            }
            Data::Node(node) => {
                let id = node.exact_id();
                if let (Some(id), true) = (&id, node.changes.is_empty()) {
                    return Canonical::node(id);
                }
                let mut entries = Canonical::of_changes(node);
                // The shape of a named shape or property is known from the key that holds it.
                let known = [NodeShape::shape().id(), PropertyShape::shape().id()].contains(&node.shape.id());
                if !(known && id.is_some()) {
                    entries.push(("shape".to_owned(), Canonical::Shape(node.shape.id().to_owned())));
                }
                entries.extend(id.map(|id| ("__id".to_owned(), Canonical::Text(id))));
                Canonical::Object(entries)
            }
        }
    }
}
