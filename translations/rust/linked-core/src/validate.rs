//! Data against its shape, before it is sent.

use std::sync::LazyLock;

use crate::ast::Ast;
use crate::iri::Iri;
use crate::json::number_text;
use crate::meta::{Constant, NodeKind, PropertyMeta, ShapeMeta};
use crate::mutation::{changed_property, Action, Change, Data};
use crate::ontologies::xsd;
use crate::select::read_data_id;

/// Whether a required property may be left out.
#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum Mode {
    /// A new node: all that is required is there.
    Complete,
    /// A change: what is not mentioned stays.
    Partial,
}

pub(crate) fn check(shape: &'static ShapeMeta, changes: &[Change], mode: Mode) -> Vec<String> {
    let mut problems = Vec::new();
    node(shape, changes, mode, &mut problems);
    problems
}

fn node(shape: &'static ShapeMeta, changes: &[Change], mode: Mode, problems: &mut Vec<String>) {
    let given: Vec<_> = changes
        .iter()
        .filter_map(|change| Some((changed_property(change, shape).ok()?, &change.action)))
        .collect();
    if mode == Mode::Complete {
        for property in shape.all_properties() {
            let least = property.min_count().unwrap_or(0);
            if least > 0
                && !property.deactivated
                && !given.iter().any(|(known, _)| known.label() == property.label())
            {
                problems.push(format!(
                    "Property '{}' requires at least {least} value(s), but none were provided.",
                    property.label()
                ));
            }
        }
    }
    for (property, action) in given {
        if !property.deactivated {
            self::property(property, action, mode, problems);
        }
    }
}

fn property(property: &'static PropertyMeta, action: &Action, mode: Mode, problems: &mut Vec<String>) {
    let label = property.label();
    let least = property.min_count().unwrap_or(0);
    let adds = match action {
        Action::Unset { .. } => false,
        Action::Edit { add, .. } => add.as_ref().is_some_and(|values| !values.is_empty()),
        Action::Set(Data::List(values)) => !values.is_empty(),
        Action::Set(_) => true,
    };
    if adds && property.max_count() == Some(0) {
        problems.push(format!("Property '{label}' is disallowed here: it takes no value."));
        return;
    }
    let values: &[Data] = match action {
        Action::Unset { forced: true } => return,
        Action::Unset { forced: false } => {
            if least > 0 {
                problems.push(format!(
                    "Property '{label}' requires at least {least} value(s) and cannot be cleared."
                ));
            }
            return;
        }
        Action::Edit { .. } if property.is_list() => {
            problems.push(not_a_list(label));
            return;
        }
        Action::Edit { add, .. } => add.as_deref().unwrap_or_default(),
        Action::Set(Data::Value(Ast::Context { .. } | Ast::Call(..) | Ast::Path(..))) => return,
        Action::Set(Data::List(members)) => {
            if property.is_list() {
                problems.extend(members.iter().filter_map(|member| list_member(property, member)));
                return;
            }
            members
        }
        Action::Set(_) if property.is_list() => {
            problems.push(not_a_list(label));
            return;
        }
        Action::Set(value) => std::slice::from_ref(value),
    };
    if matches!(action, Action::Set(_)) {
        let count = values.len();
        if let Some(most) = property.max_count().filter(|most| count > *most as usize) {
            problems.push(format!(
                "Property '{label}' allows at most {most} value(s), but {count} were provided."
            ));
        }
        if count < least as usize {
            problems.push(format!(
                "Property '{label}' requires at least {least} value(s), but {count} were provided."
            ));
        }
    }
    for value in values {
        if let Some(problem) = one_value(property, value) {
            problems.push(format!("Property '{label}' {problem}"));
        } else if let Data::Node(description) = value {
            if description.reference().is_none() {
                node(description.shape, &description.changes, mode, problems);
            }
        }
    }
}

fn not_a_list(label: &str) -> String {
    format!("Property '{label}' is a list: give it the array of its members, in order.")
}

fn list_member(property: &PropertyMeta, member: &Data) -> Option<String> {
    let label = property.label();
    let (literal, text) = match member {
        Data::Value(Ast::Text(text)) => (true, format!("\"{text}\"")),
        Data::Value(Ast::Number(number)) => (true, number_text(*number)),
        Data::Value(Ast::Bool(value)) => (true, value.to_string()),
        Data::Value(Ast::Date(date)) => (true, date.to_string()),
        Data::Value(Ast::Typed { text, .. }) => (true, format!("\"{text}\"")),
        Data::Value(Ast::Node(iri)) => (false, format!("<{iri}>")),
        Data::Node(node) if node.reference().is_some() => (false, "a node".to_owned()),
        Data::Value(Ast::Context { .. }) => return None,
        Data::Value(_) => return Some(format!("A member of the list '{label}' must be a value, got an expression.")),
        Data::Node(_) => {
            return Some(format!(
                "A member of the list '{label}' must be a literal or a node that exists, got the description of a new node."
            ))
        }
        Data::List(_) => return Some(format!("A member of the list '{label}' must be one value, got a list.")),
    };
    match property.list_member_kind {
        Some(NodeKind::Literal) if !literal => {
            Some(format!("A member of the list '{label}' must be a literal, got {text}."))
        }
        Some(NodeKind::Iri) if literal => {
            Some(format!("A member of the list '{label}' must be a node, got {text}."))
        }
        _ => None,
    }
}

/// What is wrong with one value, as the end of a sentence about the property.
fn one_value(property: &PropertyMeta, value: &Data) -> Option<String> {
    let literal = match value {
        Data::Node(node) => {
            let id = node.reference().and_then(|id| read_data_id(id.0.clone()).ok());
            return node_value(property, id.as_deref());
        }
        Data::Value(Ast::Node(iri)) => return node_value(property, Some(iri)),
        Data::Value(
            literal @ (Ast::Text(_) | Ast::Number(_) | Ast::Bool(_) | Ast::Date(_) | Ast::Typed { .. }),
        ) => literal,
        Data::Value(_) | Data::List(_) => return None,
    };
    let wants_node = match property.node_kind() {
        Some(kind) => matches!(kind, NodeKind::Iri | NodeKind::BlankNode | NodeKind::BlankNodeOrIri),
        None => property.value_shape().is_some() || property.class().is_some(),
    };
    if wants_node {
        return Some(format!(
            "is a relation (object) property but was given a literal ({}). Name a node with `iri(\"…\")`, or \
             describe a new one with `Shape::node(…)`.",
            match literal {
                Ast::Text(_) => "string",
                Ast::Number(_) => "number",
                Ast::Bool(_) => "boolean",
                Ast::Typed { .. } => "typed literal",
                _ => "Date",
            }
        ));
    }
    let text = xsd::string;
    // A literal with a datatype of its own is one on purpose, unless the shape states another.
    let own_type = matches!(literal, Ast::Typed { .. });
    let of_type = (property.text && !own_type).then_some(text.as_str());
    property
        .datatype()
        .or(of_type)
        .and_then(|datatype| datatype_problem(datatype, literal))
        .or_else(|| range_problem(property, literal))
        .or_else(|| text_problem(property, literal))
        .or_else(|| choice_problem(property, literal))
}

fn node_value(property: &PropertyMeta, id: Option<&str>) -> Option<String> {
    let wants_literal = match property.node_kind() {
        Some(kind) => kind == NodeKind::Literal,
        None => {
            property.datatype().is_some() && property.value_shape().is_none() && property.class().is_none()
        }
    };
    if wants_literal {
        return Some("is a literal property but was given a node/object value.".to_owned());
    }
    choice_problem(property, &Ast::Node(id?.to_owned()))
}

fn datatype_problem(datatype: &str, value: &Ast) -> Option<String> {
    static TIME: LazyLock<Option<regress::Regex>> = LazyLock::new(|| {
        regress::Regex::new(r"^([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)?$")
            .ok()
    });
    let whole = |number: f64| number.is_finite() && number.fract() == 0.0;
    let is = |terms: &[Iri]| terms.iter().any(|term| term == datatype);
    let (fits, expected) = match () {
        () if is(&[xsd::string]) => (matches!(value, Ast::Text(_)), "a string"),
        () if is(&[xsd::boolean]) => (matches!(value, Ast::Bool(_)), "a boolean"),
        () if is(&[xsd::integer, xsd::long]) => {
            (matches!(value, Ast::Number(number) if whole(*number)), "a whole number")
        }
        () if is(&[xsd::decimal, xsd::float, xsd::double]) => {
            (matches!(value, Ast::Number(number) if number.is_finite()), "a number")
        }
        () if is(&[xsd::date]) => match value {
            // Which day it is depends on where one stands.
            Ast::Date(moment) if !moment.is_midnight() => {
                return Some(format!(
                    "expects xsd:date (a day), but was given the moment {moment}. Give a `Date`."
                ));
            }
            value => (matches!(value, Ast::Date(_)), "a date"),
        },
        () if is(&[xsd::dateTime]) => (matches!(value, Ast::Date(_)), "a date"),
        () if is(&[xsd::time]) => {
            let time = |text: &str| TIME.as_ref().is_some_and(|time| time.find(text).is_some());
            (
                matches!(value, Ast::Text(text) if time(text)),
                "a time string like \"14:30:00\", \"14:30:00.250\" or \"14:30:00Z\"",
            )
        }
        () => return None,
    };
    if fits {
        return None;
    }
    let given = match value {
        Ast::Text(text) if xsd::time == datatype => format!("\"{text}\""),
        Ast::Text(_) => "a string".to_owned(),
        Ast::Number(number) if whole(*number) => "a whole number".to_owned(),
        Ast::Number(_) => "a decimal number".to_owned(),
        Ast::Bool(_) => "a boolean".to_owned(),
        Ast::Typed { datatype, .. } => format!("a {} literal", in_short(datatype)),
        _ => "a date".to_owned(),
    };
    let name = datatype.rsplit('#').next().unwrap_or(datatype);
    Some(format!("expects xsd:{name} ({expected}), but was given {given}."))
}

fn in_short(datatype: &str) -> String {
    match datatype.strip_prefix(xsd::NAMESPACE) {
        Some(name) => format!("xsd:{name}"),
        None => datatype.to_owned(),
    }
}

fn range_problem(property: &PropertyMeta, value: &Ast) -> Option<String> {
    let Ast::Number(value) = value else { return None };
    let details = &property.details;
    type Check = (Option<f64>, fn(f64, f64) -> bool, &'static str);
    let checks: [Check; 4] = [
        (details.min_inclusive, |value, limit| value < limit, "at least"),
        (details.max_inclusive, |value, limit| value > limit, "at most"),
        (details.min_exclusive, |value, limit| value <= limit, "greater than"),
        (details.max_exclusive, |value, limit| value >= limit, "less than"),
    ];
    checks.into_iter().find_map(|(limit, broken, words)| {
        let limit = limit.filter(|limit| broken(*value, *limit))?;
        Some(format!("must be {words} {}, but was given {}.", number_text(limit), number_text(*value)))
    })
}

fn text_problem(property: &PropertyMeta, value: &Ast) -> Option<String> {
    let Ast::Text(text) = value else { return None };
    let details = &property.details;
    // Lengths count UTF-16 units, as every library of this family does.
    let length = text.encode_utf16().count();
    if let Some(least) = details.min_length.filter(|least| length < *least as usize) {
        return Some(format!("must be at least {least} character(s), but was given {length}."));
    }
    if let Some(most) = details.max_length.filter(|most| length > *most as usize) {
        return Some(format!("must be at most {most} character(s), but was given {length}."));
    }
    let (regex, pattern) = (property.regex.as_ref()?, details.pattern.as_ref()?);
    if pattern.matches(regex, text) {
        return None;
    }
    Some(format!("must match /{}/{}, but was given \"{text}\".", pattern.source, pattern.flags))
}

fn choice_problem(property: &PropertyMeta, value: &Ast) -> Option<String> {
    let choices = &property.details.one_of;
    if choices.is_empty() || choices.iter().any(|choice| choice == value) {
        return None;
    }
    let choices: Vec<_> = choices
        .iter()
        .map(|choice| match choice {
            Constant::Text(text) => format!("\"{text}\""),
            Constant::Number(number) => number_text(*number),
            Constant::Bool(value) => value.to_string(),
            Constant::Date(date) => date.to_string(),
            Constant::Node(iri) => iri.to_string(),
        })
        .collect();
    Some(format!("must be one of [{}].", choices.join(", ")))
}
