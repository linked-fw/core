use std::collections::BTreeSet;

use crate::ast::Ast;
use crate::dataset::QueryKind;
use crate::encode;
use crate::error::{Error, ErrorKind, Result};
use crate::expr::kind::Any;
use crate::expr::{Condition, Expr};
use crate::iri::GraphNames;
use crate::json::Json;
use crate::query::{impl_query, Transaction};
use crate::select::{Field, Item, Order, Select, SelectData};

/// A select whose nodes are put together in groups. Made by [`Select::group_by`].
#[derive(Clone)]
#[must_use = "a query does nothing until it is sent"]
pub struct GroupedSelect {
    select: SelectData,
    data: Grouping,
}

#[derive(Clone, Debug, Default)]
pub(crate) struct Grouping {
    pub keys: Vec<String>,
    pub having: Option<Ast>,
    pub order: Vec<(String, Order)>,
    pub transaction: Transaction,
    pub problems: Vec<String>,
}

impl std::fmt::Debug for GroupedSelect {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        encode::debug(f, "GroupedSelect", self.write())
    }
}

impl GroupedSelect {
    pub(crate) fn new(mut select: SelectData, keys: Vec<String>) -> Self {
        let mut data =
            Grouping { transaction: std::mem::take(&mut select.transaction), ..Grouping::default() };
        data.problems.extend(refusal(&select, &keys));
        data.keys = keys;
        GroupedSelect { select, data }
    }

    fn field(&mut self, name: &str, method: &str) -> Option<&Field> {
        let field = fields(&self.select).iter().find(|field| field.name.as_deref() == Some(name));
        if field.is_none() {
            self.data.problems.push(format!("{method}: \"{name}\" is not a field of the select."));
        }
        field
    }

    /// Keeps the groups whose field meets a condition: `.having("people", |n| n.gt(1))`. More than
    /// one call asks for all of them.
    pub fn having<T: Condition>(mut self, field: &str, condition: impl FnOnce(Expr<Any>) -> T) -> Self {
        let Some(field) = self.field(field, "having") else { return self };
        let value = match &field.item {
            Item::Computed(ast) => ast.clone(),
            Item::Count(trail) => Ast::call("count", [Ast::Path(trail.path.clone())]),
            Item::Path(trail) | Item::Sub(trail, _) => Ast::Path(trail.path.clone()),
        };
        let condition = condition(Expr::new(value)).into_condition();
        self.data.having = Some(match self.data.having.take() {
            Some(known) => Ast::call("and", [known, condition]),
            None => condition,
        });
        self
    }

    /// Sorts the groups by these fields, lowest first.
    pub fn order_by<'a>(self, fields: impl IntoIterator<Item = &'a str>) -> Self {
        self.sorted(fields, Order::Ascending)
    }

    /// Sorts the groups by these fields, highest first.
    pub fn order_by_desc<'a>(self, fields: impl IntoIterator<Item = &'a str>) -> Self {
        self.sorted(fields, Order::Descending)
    }

    fn sorted<'a>(mut self, names: impl IntoIterator<Item = &'a str>, order: Order) -> Self {
        self.data.order.clear();
        for name in names {
            if self.field(name, "order_by").is_some() {
                self.data.order.push((name.to_owned(), order));
            }
        }
        self
    }

    /// At most this many groups.
    pub fn limit(mut self, count: u64) -> Self {
        self.select.limit = Some(count);
        self
    }

    /// Skips this many groups.
    pub fn offset(mut self, count: u64) -> Self {
        self.select.offset = Some(count);
        self
    }

    /// Reads from this graph, or from these graphs, instead of the shape's own.
    pub fn from_graph(mut self, graphs: impl GraphNames) -> Self {
        let shape = self.select.shape;
        let select = std::mem::replace(&mut self.select, Select::<()>::on(shape).data);
        self.select = Select::<()>::of(select).from_graph(graphs).data;
        self
    }

    fn write(&self) -> Result<Json> {
        Error::many(ErrorKind::Query, self.data.problems.clone())?;
        encode::select(&self.select, Some(&self.data))
    }
}

impl_query!([] GroupedSelect, QueryKind::Select);

fn fields(select: &SelectData) -> &[Field] {
    select.fields.as_deref().unwrap_or_default()
}

/// Why a select cannot be grouped by these keys.
fn refusal(select: &SelectData, keys: &[String]) -> Option<String> {
    if select.one || select.nobody {
        return Some("group_by groups many rows: it cannot follow for_node() or one().".to_owned());
    }
    if !select.order.is_empty() {
        return Some(
            "group_by: this select already sorts its members, which a grouped query cannot do. Sort the groups \
             after group_by(): `.order_by([\"field\"])`."
                .to_owned(),
        );
    }
    if !select.preloads.is_empty() {
        return Some(
            "group_by: a select with preloads cannot be grouped; a grouped row holds keys and aggregates only."
                .to_owned(),
        );
    }
    if select.filter.as_ref().is_some_and(Ast::is_aggregate) {
        return Some(
            "group_by: the filter holds an aggregate. It chooses the members before they are grouped; choose \
             groups with having(): `.having(\"n\", |n| n.gt(1))`."
                .to_owned(),
        );
    }
    let fields = fields(select);
    let names: Option<BTreeSet<&str>> = fields.iter().map(|field| field.name.as_deref()).collect();
    let Some(names) = names.filter(|names| !names.is_empty()) else {
        return Some(
            "group_by needs a name for every field: `|p| fields! { hobby: p.hobby(), n: expr::count() }`."
                .to_owned(),
        );
    };
    if let Some(unknown) = keys.iter().find(|key| !names.contains(key.as_str())) {
        return Some(format!("group_by: \"{unknown}\" is not a field of the select."));
    }
    if keys.is_empty() {
        return Some("group_by needs at least one key field.".to_owned());
    }
    fields.iter().find_map(|field| {
        let name = field.name.as_deref().unwrap_or_default();
        let reason = field_refusal(field, keys.iter().any(|key| key == name))?;
        Some(format!("group_by: the field \"{name}\" {reason}"))
    })
}

fn field_refusal(field: &Field, is_key: bool) -> Option<&'static str> {
    let aggregate = match &field.item {
        Item::Sub(..) => return Some("is a nested select; a grouped row holds keys and aggregates only."),
        Item::Path(trail) | Item::Count(trail) if trail.filter.is_some() => {
            return Some("filters its path; filter the members with filter() before group_by().");
        }
        Item::Path(_) => false,
        Item::Count(_) => true,
        Item::Computed(ast) => ast.is_aggregate(),
    };
    match (&field.item, is_key, aggregate) {
        (_, true, true) => Some("is an aggregate and cannot be a group key."),
        (Item::Computed(_), true, _) => Some("is a computed value; group keys are paths."),
        (Item::Path(trail), true, _) if trail.path.last().is_some_and(|property| property.is_list()) => {
            Some("is a list property and cannot be a group key: a list is read as a whole.")
        }
        (Item::Computed(ast), false, true) if ast.reads_outside_aggregates() => Some(
            "combines an aggregate with a member's own value; a group has one value per field. Aggregate every \
             path it reads.",
        ),
        (_, false, false) => {
            Some("is neither a group key nor an aggregate. Add it to the keys, or aggregate it, for example with max().")
        }
        _ => None,
    }
}
