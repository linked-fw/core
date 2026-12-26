use std::collections::BTreeSet;
use std::sync::Arc;

use crate::answer::{AnswerReader, Checked, Layout, Misfit, Read, Reader};
use crate::ast::Ast;
use crate::dataset::{QueryKind, Request};
use crate::encode;
use crate::error::{Error, ErrorKind, Result};
use crate::expr::kind::Any;
use crate::expr::{Condition, Expr};
use crate::iri::GraphNames;
use crate::json::Json;
use crate::query::{impl_query, TransactionId};
use crate::select::{Order, SelectData};
use crate::selection::{Item, RawField};
use crate::Value;

/// A select whose nodes are put together in groups. Made by
/// [`Select::group_by`](crate::Select::group_by). It answers the selected fields of each group, as
/// `R`; a group is no node and has no id.
#[must_use = "a query does nothing until it is sent"]
pub struct GroupedSelect<R> {
    select: SelectData,
    read: Reader<R>,
    data: Grouping,
}

impl<R> Clone for GroupedSelect<R> {
    fn clone(&self) -> Self {
        GroupedSelect { select: self.select.clone(), read: self.read.clone(), data: self.data.clone() }
    }
}

#[derive(Clone, Debug, Default)]
pub(crate) struct Grouping {
    pub keys: Vec<String>,
    pub having: Option<Ast>,
    pub order: Vec<(String, Order)>,
    pub transaction: TransactionId,
    pub problems: Vec<String>,
}

impl<R> std::fmt::Debug for GroupedSelect<R> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        encode::debug(f, "GroupedSelect", self.write())
    }
}

impl<R> GroupedSelect<R> {
    pub(crate) fn new(mut select: SelectData, read: Reader<R>, keys: Vec<String>) -> Self {
        let problems = refusal(&select, &keys).into_iter().collect();
        // Its id is the last key of the envelope.
        let transaction = std::mem::take(&mut select.transaction);
        let data = Grouping { keys, problems, transaction, ..Grouping::default() };
        GroupedSelect { select, read, data }
    }

    fn field(&mut self, name: &str, method: &str) -> Option<&RawField> {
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
            Item::Count(trail) => Ast::call("count", [Ast::Path(trail.path.clone(), trail.scope, None)]),
            Item::Path(trail) | Item::Sub(trail, _) | Item::Outer(trail) => {
                Ast::Path(trail.path.clone(), trail.scope, None)
            }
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
    pub fn from(mut self, graphs: impl GraphNames) -> Self {
        self.select.read_from(graphs);
        self
    }

    fn write(&self) -> Result<Json> {
        Error::many(ErrorKind::Query, self.data.problems.clone())?;
        encode::select(&self.select, Some(&self.data))
    }
}

impl<R: Send + 'static> GroupedSelect<R> {
    fn to_request(&self) -> Result<Request> {
        Ok(Request::new(QueryKind::Select, self.write()?)
            .about(self.select.shape)
            .answered_if(self.select.has_nobody(), Value::Array(Vec::new())))
    }

    fn checked(&self, answer: Value) -> Result<Value, Misfit> {
        Layout::groups(fields(&self.select)).check(answer, true)
    }

    fn answer_reader(&self) -> AnswerReader<Vec<R>> {
        let layout = Layout::groups(fields(&self.select));
        let read = self.read.clone();
        Arc::new(move |answer| {
            let rows = layout.check_all(answer)?;
            let row = |(index, row)| {
                read(Checked { row, grouped: true, scope: None })
                    .map_err(|misfit| misfit.inside(&format!("[{index}]")))
            };
            rows.iter().enumerate().map(row).collect::<Read<_>>()
        })
    }
}
impl_query!([R: Send + 'static] GroupedSelect<R>, QueryKind::Select, Vec<R>, in transactions);

fn fields(select: &SelectData) -> &[RawField] {
    select.fields.as_deref().unwrap_or_default()
}

/// Why a select cannot be grouped by these keys.
fn refusal(select: &SelectData, keys: &[String]) -> Option<String> {
    if select.one || select.nobody {
        return Some("group_by groups many rows: it cannot follow for_() or one().".to_owned());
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
            "group_by: the condition of where_() holds an aggregate. It chooses the members before they are grouped; choose \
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

fn field_refusal(field: &RawField, is_key: bool) -> Option<&'static str> {
    let aggregate = match &field.item {
        Item::Sub(..) => return Some("is a nested select; a grouped row holds keys and aggregates only."),
        Item::Path(trail) | Item::Count(trail) if trail.filter.is_some() => {
            return Some("filters its path; filter the members with where_() before group_by().");
        }
        Item::Path(_) | Item::Outer(_) => false,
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
