use std::collections::{BTreeMap, BTreeSet};

use crate::ast::Ast;
use crate::error::{Error, Result};
use crate::iri::{is_absolute, is_safe, xsd};
use crate::json::number_text;
use crate::meta::PropertyMeta;
use crate::mutation::{Action, Data, NodeData, NIL};
use crate::registry::{same_iri, utf16, Registry};
use crate::shape_data::{Generated, ShapeData};

const TYPE: &str = "http://www.w3.org/1999/02/22-rdf-syntax-ns#type";
const FIRST: &str = "http://www.w3.org/1999/02/22-rdf-syntax-ns#first";
const REST: &str = "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest";
const LIST: &str = "http://www.w3.org/1999/02/22-rdf-syntax-ns#List";
const GENERATED_SHAPE: &str = "https://linked.cm/ont/core/generatedShape";

/// Prefixes that every text declares, used or not.
const FIXED: [(&str, &str); 5] = [
    ("core", "https://linked.cm/ont/core/"),
    ("rdf", "http://www.w3.org/1999/02/22-rdf-syntax-ns#"),
    ("rdfs", "http://www.w3.org/2000/01/rdf-schema#"),
    ("sh", "http://www.w3.org/ns/shacl#"),
    ("xsd", "http://www.w3.org/2001/XMLSchema#"),
];

/// Writes shapes as SHACL in Turtle. The same shapes and prefixes give the same text, in any order
/// and in every library of this family, so a file with it can be checked in and compared.
///
/// ```
/// use linked_core::{prelude::*, Turtle};
///
/// #[derive(Shape)]
/// #[shape(target_class = "https://example.org/Person")]
/// struct Person {
///     #[property(path = "https://example.org/name")]
///     name: Option<String>,
/// }
///
/// # fn main() -> Result<(), linked_core::Error> {
/// let text = Turtle::new().prefix("ex", "https://example.org/").shapes([Person::shape()])?;
/// assert!(text.contains("sh:targetClass ex:Person ."));
/// # Ok(())
/// # }
/// ```
#[derive(Clone, Debug, Default)]
pub struct Turtle {
    prefixes: Vec<(String, String)>,
    own_namespace: Option<String>,
}

impl Turtle {
    /// Turtle with the prefixes `core`, `rdf`, `rdfs`, `sh` and `xsd`.
    pub fn new() -> Self {
        Turtle::default()
    }

    /// Shortens the IRIs of a namespace. A name counts once, the last time it is given.
    pub fn prefix(mut self, name: impl Into<String>, namespace: impl Into<String>) -> Self {
        let name = name.into();
        self.prefixes.retain(|(known, _)| *known != name);
        self.prefixes.push((name, namespace.into()));
        self
    }

    /// Writes the IRIs of this namespace with the empty prefix: `:Person`.
    pub fn own_namespace(mut self, namespace: impl Into<String>) -> Self {
        self.own_namespace = Some(namespace.into());
        self
    }

    /// These shapes, each with the properties that it declares itself: `[Person::shape()]`, the
    /// [`shapes`](Registry::shapes) of a registry, or [`ShapeData`].
    pub fn shapes<T: Into<ShapeData>>(&self, shapes: impl IntoIterator<Item = T>) -> Result<String, Error> {
        let mut graph = Graph::new(self)?;
        for shape in distinct(shapes)? {
            graph.describe(&shape.to_node(Generated::LeftOut)?)?;
        }
        graph.finish()
    }

    /// The constraints that follow from the `contains` properties of these shapes: a node that is
    /// owned has one owner. `None` when there are none.
    pub fn single_owner_shapes<T: Into<ShapeData>>(
        &self,
        shapes: impl IntoIterator<Item = T>,
    ) -> Result<Option<String>, Error> {
        let mut graph = Graph::new(self)?;
        for shape in distinct(shapes)? {
            for (id, generated) in shape.generated_ids().zip(shape.generated()) {
                let link = format!("{} {}", graph.iri(GENERATED_SHAPE)?, graph.iri(&id)?);
                graph.state(&shape.id, GENERATED_SHAPE, link);
                graph.describe(&generated)?;
            }
        }
        if graph.subjects.is_empty() {
            Ok(None)
        } else {
            graph.finish().map(Some)
        }
    }

    /// The shapes of a package, whose own IRIs get the empty prefix. `None` when the registry has
    /// no shape of the package: its name is wrong, or its shapes are not registered.
    ///
    /// ```
    /// # use linked_core::{registry, Turtle};
    /// let text = Turtle::new().package(&registry::current(), "@_linked/core")?;
    /// # assert!(text.is_some());
    /// # Ok::<(), linked_core::Error>(())
    /// ```
    pub fn package(&self, registry: &Registry, package: &str) -> Result<Option<String>, Error> {
        registry.check()?;
        let shapes = registry.package_shapes(package);
        let Some(first) = shapes.first() else {
            return Ok(None);
        };
        let namespace = first.id().strip_suffix(first.name()).unwrap_or(first.id());
        self.clone().own_namespace(namespace).shapes(shapes).map(Some)
    }

    /// The prefixes to declare, by name.
    fn table(&self) -> Result<Vec<(String, String)>> {
        let mut table: BTreeMap<String, String> =
            FIXED.iter().map(|(name, namespace)| (name.to_string(), namespace.to_string())).collect();
        for (name, namespace) in &self.prefixes {
            if !is_prefix(name) {
                return Err(Error::shape(format!(
                    "\"{name}\" is not a name that a prefix can have in Turtle."
                )));
            }
            if !is_absolute(namespace) {
                return Err(Error::shape(format!(
                    "The namespace of the prefix \"{name}\" is not an absolute IRI: \"{namespace}\"."
                )));
            }
            match table.get(name) {
                Some(fixed) if fixed != namespace => {
                    return Err(Error::shape(format!("The prefix \"{name}\" always stands for <{fixed}>.")))
                }
                _ => table.insert(name.clone(), namespace.clone()),
            };
        }
        if let Some(namespace) = &self.own_namespace {
            if !is_absolute(namespace) {
                return Err(Error::shape(format!(
                    "The own namespace \"{namespace}\" is not an absolute IRI."
                )));
            }
            table.insert(String::new(), namespace.clone());
        }
        // Names are ASCII, so their order is the same in every language.
        Ok(table.into_iter().collect())
    }
}

/// The shapes, each once. Two that say different things under one IRI would be written as one.
fn distinct<T: Into<ShapeData>>(shapes: impl IntoIterator<Item = T>) -> Result<Vec<ShapeData>> {
    let mut found: Vec<ShapeData> = Vec::new();
    let mut places: BTreeMap<String, usize> = BTreeMap::new();
    for shape in shapes {
        let shape: ShapeData = shape.into();
        if shape.id.is_empty() {
            return Err(Error::shape("A shape needs an IRI to be written as Turtle."));
        }
        match places.get(&shape.id).map(|place| &found[*place]) {
            None => {
                places.insert(shape.id.clone(), found.len());
                found.push(shape);
            }
            Some(known) if *known == shape => {}
            Some(known) => return Err(Error::shape(same_iri(&shape.id, known.origin(), shape.origin()))),
        }
    }
    Ok(found)
}

/// `first`, then letters, digits and `others`; no dot at the end.
fn is_name(text: &str, first: impl Fn(char) -> bool, others: &str) -> bool {
    text.starts_with(first)
        && !text.ends_with('.')
        && text.chars().all(|c| c.is_ascii_alphanumeric() || others.contains(c))
}

fn is_prefix(name: &str) -> bool {
    is_name(name, |c| c.is_ascii_alphabetic(), "_.-")
}

fn is_local_name(name: &str) -> bool {
    name.is_empty() || is_name(name, |c| c.is_ascii_alphanumeric() || "_:".contains(c), "_:.-")
}

/// Statements by subject. A node without a name is written where it is used.
struct Graph {
    prefixes: Vec<(String, String)>,
    /// The namespaces with their prefixes, the longest first.
    namespaces: Vec<(String, String)>,
    /// Of each subject: predicate and text.
    subjects: BTreeMap<String, BTreeSet<Statement>>,
}

/// Ordered as they are written: `a` first, then by the predicate, then by the text.
#[derive(PartialEq, Eq, PartialOrd, Ord)]
struct Statement {
    not_type: bool,
    predicate: Vec<u16>,
    order: Vec<u16>,
    text: String,
}

impl Statement {
    fn new(predicate: &str, text: String) -> Self {
        Statement {
            not_type: predicate != TYPE,
            predicate: utf16(predicate).collect(),
            order: utf16(&text).collect(),
            text,
        }
    }
}

impl Graph {
    fn new(options: &Turtle) -> Result<Self> {
        let prefixes = options.table()?;
        let mut namespaces = prefixes.clone();
        namespaces.sort_by_key(|(_, namespace)| std::cmp::Reverse(utf16(namespace).count()));
        Ok(Graph { prefixes, namespaces, subjects: BTreeMap::new() })
    }

    fn state(&mut self, subject: &str, predicate: &str, text: String) {
        let statements = self.subjects.entry(subject.to_owned()).or_default();
        statements.insert(Statement::new(predicate, text));
    }

    /// States everything about a node with a name, and about the nodes with a name in it.
    fn describe(&mut self, node: &NodeData) -> Result<()> {
        node.check()?;
        self.node(node).map(drop)
    }

    /// The node as the object of a statement.
    fn node(&mut self, node: &NodeData) -> Result<String> {
        let id = node.exact_id();
        if let Some(id) = id.as_ref().filter(|_| node.changes.is_empty()) {
            return self.iri(id);
        }
        let Some(id) = id else {
            if let Some(members) = self.blank_list(node)? {
                return Ok(format!("( {} )", members.join(" ")));
            }
            let statements = self.statements(node, "")?.into_iter();
            let sorted: BTreeSet<_> =
                statements.map(|(predicate, text)| Statement::new(&predicate, text)).collect();
            let texts: Vec<_> = sorted.into_iter().map(|statement| statement.text).collect();
            return Ok(format!("[ {} ]", texts.join(" ; ")));
        };
        let statements = self.statements(node, &id)?;
        if let Some(class) = node.shape.target_class() {
            let text = format!("a {}", self.iri(class)?);
            self.state(&id, TYPE, text);
        }
        for (predicate, text) in statements {
            self.state(&id, &predicate, text);
        }
        self.iri(&id)
    }

    /// Predicate and text of each statement about a node.
    fn statements(&mut self, node: &NodeData, id: &str) -> Result<Vec<(String, String)>> {
        let mut statements = Vec::new();
        for change in &node.changes {
            let (Action::Set(data), Some(property)) = (&change.action, change.trail.path.last()) else {
                continue;
            };
            let predicate = property.path().canonical();
            let name = self.iri(&predicate)?;
            let objects = match data {
                Data::List(members) if property.is_list() => {
                    vec![self.cells(property, id, members)?]
                }
                Data::List(values) => {
                    values.iter().map(|value| self.object(property, value)).collect::<Result<_>>()?
                }
                value => vec![self.object(property, value)?],
            };
            statements
                .extend(objects.into_iter().map(|object| (predicate.clone(), format!("{name} {object}"))));
        }
        Ok(statements)
    }

    /// The cells of a list property, named after the node and the property. Gives the first.
    fn cells(&mut self, property: &'static PropertyMeta, id: &str, members: &[Data]) -> Result<String> {
        let cell = |index: usize| match index {
            index if index == members.len() => NIL.to_owned(),
            index => format!("{id}.{}.{index}", property.label()),
        };
        let (first, rest) = (self.iri(FIRST)?, self.iri(REST)?);
        for (index, member) in members.iter().enumerate() {
            let subject = cell(index);
            let kind = format!("a {}", self.iri(LIST)?);
            self.state(&subject, TYPE, kind);
            let member = self.object(property, member)?;
            self.state(&subject, FIRST, format!("{first} {member}"));
            let next = self.iri(&cell(index + 1))?;
            self.state(&subject, REST, format!("{rest} {next}"));
        }
        self.iri(&cell(0))
    }

    /// The members of a list whose cells have no names, when the node is one.
    fn blank_list(&mut self, node: &NodeData) -> Result<Option<Vec<String>>> {
        let mut members = Vec::new();
        let mut cell = node;
        loop {
            let mut parts = [None, None];
            for change in &cell.changes {
                let (Action::Set(data), Some(property)) = (&change.action, change.trail.path.last()) else {
                    return Ok(None);
                };
                match property.path().canonical().as_str() {
                    FIRST => parts[0] = Some((*property, data)),
                    REST => parts[1] = Some((*property, data)),
                    _ => return Ok(None),
                }
            }
            let [Some((property, first)), Some((_, rest))] = parts else {
                return Ok(None);
            };
            members.push(self.object(property, first)?);
            match rest {
                Data::Value(Ast::Node(end)) if end == NIL => return Ok(Some(members)),
                Data::Node(next) if next.id.is_none() => cell = next,
                _ => return Ok(None),
            }
        }
    }

    fn object(&mut self, property: &PropertyMeta, value: &Data) -> Result<String> {
        let literal = match value {
            Data::Node(node) => return self.node(node),
            Data::Value(literal) => literal,
            Data::List(_) => {
                return Err(Error::shape(format!("'{}' holds a list in a list.", property.label())))
            }
        };
        let (text, datatype) = match literal {
            Ast::Node(iri) => return self.iri(iri),
            Ast::Text(text) => return Ok(quoted(text)),
            Ast::Number(number) => (number_text(*number), number_type(property, *number)),
            Ast::Bool(value) => (value.to_string(), xsd::BOOLEAN),
            Ast::Date(moment) => (moment.to_string(), xsd::DATE_TIME),
            _ => {
                let label = property.label();
                return Err(Error::shape(format!("'{label}' is computed; a shape holds plain values.")));
            }
        };
        Ok(format!("{}^^{}", quoted(&text), self.iri(datatype)?))
    }

    /// The IRI, shortened with the longest namespace that leaves a name Turtle can write.
    fn iri(&self, iri: &str) -> Result<String> {
        for (prefix, namespace) in &self.namespaces {
            if let Some(local) = iri.strip_prefix(namespace.as_str()).filter(|local| is_local_name(local)) {
                return Ok(format!("{prefix}:{local}"));
            }
        }
        if !is_safe(iri) {
            return Err(Error::shape(format!("<{iri}> is not an IRI that Turtle can hold.")));
        }
        Ok(format!("<{iri}>"))
    }

    fn finish(self) -> Result<String> {
        let mut out = String::new();
        for (name, namespace) in &self.prefixes {
            out.push_str(&format!("@prefix {name}: <{namespace}> .\n"));
        }
        let mut subjects: Vec<_> = self.subjects.iter().collect();
        subjects.sort_by(|(a, _), (b, _)| utf16(a).cmp(utf16(b)));
        for (subject, statements) in subjects {
            let texts: Vec<_> = statements.iter().map(|statement| statement.text.as_str()).collect();
            out.push_str(&format!("\n{}\n  {} .\n", self.iri(subject)?, texts.join(" ;\n  ")));
        }
        Ok(out)
    }
}

fn quoted(text: &str) -> String {
    let mut out = String::from("\"");
    for c in text.chars() {
        match c {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{8}' => out.push_str("\\b"),
            '\u{c}' => out.push_str("\\f"),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// The datatype the property that holds the number is declared with, or what the number suggests.
fn number_type(property: &PropertyMeta, number: f64) -> &str {
    let numeric = [xsd::INTEGER, xsd::LONG, xsd::DECIMAL, xsd::FLOAT, xsd::DOUBLE];
    match property.datatype() {
        Some(datatype) if numeric.contains(&datatype) => datatype,
        _ if number.fract() == 0.0 => xsd::INTEGER,
        _ => xsd::DOUBLE,
    }
}
