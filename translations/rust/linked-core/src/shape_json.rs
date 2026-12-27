//! Shapes from JSON, in the form in which the libraries of this family exchange them.

use serde_json::{Map, Value};

use crate::error::{Error, Result};
use crate::iri::iri;
use crate::meta::{Constant, NodeKind};
use crate::path::{self, Path};
use crate::shape_data::{PropertyData, ShapeData};
use crate::DateTime;

type Read<T> = Result<T, String>;

impl ShapeData {
    /// Reads a shape from its JSON: `{"id": …, "targetClass": {"id": …}, "propertyShapes": […]}`, with
    /// the keys that core gives a shape as data. Terms are `{"id": …}`.
    ///
    /// A value of the wrong kind is an error. A key that this version does not know is left out, and
    /// the log warns of it.
    ///
    /// ```
    /// # use linked_core::ShapeData;
    /// let note = ShapeData::from_json(&serde_json::json!({
    ///     "id": "https://example.org/shapes/Note",
    ///     "targetClass": {"id": "https://example.org/Note"},
    ///     "propertyShapes": [
    ///         {"label": "text", "path": {"id": "https://example.org/text"}, "maxCount": 1}
    ///     ]
    /// }))?;
    /// assert_eq!(note.properties[0].max_count, Some(1));
    /// # Ok::<_, linked_core::Error>(())
    /// ```
    pub fn from_json(json: &Value) -> Result<Self> {
        let refused = |problem: String| Error::shape(format!("A shape in JSON: {problem}"));
        let shape = json.as_object().ok_or_else(|| refused("expected an object.".to_owned()))?;
        let id = shape.get("id").and_then(Value::as_str).filter(|id| !id.is_empty());
        let mut out = ShapeData::new(id.ok_or_else(|| refused("it has no \"id\".".to_owned()))?);
        for (key, value) in filled(shape) {
            let read = out.read(key, value);
            read.map_err(|problem| refused(format!("{key:?} of {}: {problem}.", out.id)))?;
        }
        Ok(out)
    }

    fn read(&mut self, key: &str, value: &Value) -> Read<()> {
        match key {
            "label" => self.label = Some(text(value)?),
            "targetClass" => self.target_class = Some(term(value)?),
            "description" => self.description = Some(text(value)?),
            "extends" => self.extends = Some(term(value)?),
            "dependent" => self.dependent = flag(value)?,
            "sharedTargetClass" => self.shared_target_class = flag(value)?,
            "closed" => self.closed = Some(flag(value)?),
            "ignoredProperties" => self.ignored_properties = list(value, term)?,
            "name" => self.name = Some(text(value)?),
            "targetSubjectsOf" => self.target_subjects_of = list(value, term)?,
            "deactivated" => self.deactivated = Some(flag(value)?),
            "message" => self.messages = list(value, text)?,
            "severity" => self.severity = Some(term(value)?),
            "andShapes" => self.and_shapes = list(value, term)?,
            "xoneShapes" => self.xone_shapes = list(value, term)?,
            "notShape" => self.not_shape = Some(term(value)?),
            "propertyShapes" => self.properties = list(value, PropertyData::from_json)?,
            "id" | "package" | "builtIn" => {}
            _ => log::warn!("{key:?} of the shape {} is not known to this version and is left out.", self.id),
        }
        Ok(())
    }
}

impl PropertyData {
    fn from_json(json: &Value) -> Read<Self> {
        let property = json.as_object().ok_or("expected objects")?;
        let label = property.get("label").and_then(Value::as_str).ok_or("a property has no \"label\"")?;
        let path = property.get("path").ok_or_else(|| format!("the property {label:?} has no \"path\""))?;
        let problem = |key: &str, problem: String| format!("{key:?} of the property {label:?}: {problem}");
        let mut out = PropertyData::new(label, read_path(path).map_err(|text| problem("path", text))?);
        for (key, value) in filled(property) {
            out.read(key, value).map_err(|text| problem(key, text))?;
        }
        Ok(out)
    }

    fn read(&mut self, key: &str, value: &Value) -> Read<()> {
        match key {
            "nodeKind" => self.node_kind = Some(node_kind(value)?),
            "datatype" => self.datatype = Some(term(value)?),
            "minCount" => self.min_count = Some(count(value)?),
            "maxCount" => self.max_count = Some(count(value)?),
            "name" => self.name = Some(text(value)?),
            "description" => self.description = Some(text(value)?),
            "order" => self.order = Some(number(value)?),
            "group" => self.group = Some(term(value)?),
            "displayRank" => self.display_rank = Some(number(value)?),
            "displayHidden" => self.display_hidden = Some(flag(value)?),
            "class" => self.class = Some(term(value)?),
            "in" => self.one_of = Some(list(value, constant)?),
            "equalsConstraint" => self.equals = Some(term(value)?),
            "disjoint" => self.disjoint = Some(term(value)?),
            "lessThan" => self.less_than = Some(term(value)?),
            "lessThanOrEquals" => self.less_than_or_equals = Some(term(value)?),
            "minInclusive" => self.min_inclusive = Some(number(value)?),
            "maxInclusive" => self.max_inclusive = Some(number(value)?),
            "minExclusive" => self.min_exclusive = Some(number(value)?),
            "maxExclusive" => self.max_exclusive = Some(number(value)?),
            "minLength" => self.min_length = Some(count(value)?),
            "maxLength" => self.max_length = Some(count(value)?),
            "pattern" => self.pattern = Some(text(value)?),
            "patternFlags" => self.pattern_flags = Some(text(value)?),
            "hasValueConstraint" => self.has_value = Some(constant(value)?),
            "defaultValue" => self.default_value = Some(constant(value)?),
            "valueShape" => self.value_shape = Some(term(value)?),
            "contains" => self.contains = flag(value)?,
            "list" => self.list = flag(value)?,
            "listMemberKind" => self.list_member_kind = Some(node_kind(value)?),
            "sortBy" => self.sort_by = Some(read_path(value)?),
            "flags" => self.flags = Some(text(value)?),
            "languageIn" => self.language_in = Some(list(value, text)?),
            "uniqueLang" => self.unique_lang = Some(flag(value)?),
            "qualifiedMinCount" => self.qualified_min_count = Some(count(value)?),
            "deactivated" => self.deactivated = Some(flag(value)?),
            "message" => self.messages = list(value, text)?,
            "severity" => self.severity = Some(term(value)?),
            "properties" => self.properties = list(value, term)?,
            "id" | "label" | "path" => {}
            _ => log::warn!(
                "{key:?} of the property {:?} is not known to this version and is left out.",
                self.label
            ),
        }
        Ok(())
    }
}

/// `null` is as nothing.
fn filled(object: &Map<String, Value>) -> impl Iterator<Item = (&String, &Value)> {
    object.iter().filter(|(_, value)| !value.is_null())
}

fn text(value: &Value) -> Read<String> {
    value.as_str().map(str::to_owned).ok_or_else(|| "expected a text".to_owned())
}

fn flag(value: &Value) -> Read<bool> {
    value.as_bool().ok_or_else(|| "expected true or false".to_owned())
}

fn number(value: &Value) -> Read<f64> {
    value.as_f64().ok_or_else(|| "expected a number".to_owned())
}

fn count(value: &Value) -> Read<u32> {
    let number = number(value)?;
    let count = number as u32;
    (f64::from(count) == number).then_some(count).ok_or_else(|| "expected a whole number".to_owned())
}

fn term(value: &Value) -> Read<String> {
    value
        .get("id")
        .and_then(Value::as_str)
        .map(str::to_owned)
        .ok_or_else(|| "expected {\"id\": …}".to_owned())
}

fn list<T>(value: &Value, read: impl Fn(&Value) -> Read<T>) -> Read<Vec<T>> {
    value.as_array().ok_or_else(|| "expected a list".to_owned())?.iter().map(read).collect()
}

fn node_kind(value: &Value) -> Read<NodeKind> {
    let kind = term(value)?;
    let known = NodeKind::ALL.into_iter().find(|known| known.iri() == kind.as_str());
    known.ok_or_else(|| format!("{kind} is not a node kind of SHACL"))
}

fn constant(value: &Value) -> Read<Constant> {
    Ok(match value {
        Value::String(text) => Constant::Text(text.clone()),
        Value::Number(_) => Constant::Number(number(value)?),
        Value::Bool(value) => Constant::Bool(*value),
        _ => match value.get("@date").and_then(Value::as_str) {
            Some(date) => {
                Constant::Date(date.parse::<DateTime>().map_err(|_| format!("{date:?} is not a date"))?)
            }
            None => Constant::Node(iri(term(value)?)),
        },
    })
}

fn read_path(value: &Value) -> Read<Path> {
    if let Some(name) = value.as_str() {
        return Ok(Path::from(name));
    }
    let object = value.as_object().filter(|object| object.len() == 1).and_then(|object| object.iter().next());
    let (key, inner) = object.ok_or("expected {\"id\": …} or one path operator")?;
    let one = || read_path(inner);
    let several = || list(inner, read_path);
    Ok(match key.as_str() {
        "id" => Path::from(iri(term(value)?)),
        "seq" => path::seq(several()?),
        "alt" => path::alt(several()?),
        "inv" => path::inv(one()?),
        "zeroOrMore" => path::zero_or_more(one()?),
        "oneOrMore" => path::one_or_more(one()?),
        "zeroOrOne" => path::zero_or_one(one()?),
        "negatedPropertySet" => path::none_of(several()?),
        _ => return Err(format!("{key:?} is no path operator")),
    })
}
