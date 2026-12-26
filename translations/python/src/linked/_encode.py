"""From the query model to the JSON of the wire contract.

Section numbers are those of the contract's `SPEC.md`. The order of keys is part of the format,
so every envelope is built key by key.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Iterator, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal

from . import _model as m
from . import registry
from ._json import Json, date_text, dumps
from .errors import LinkedError, QueryError, UnresolvedContextError, refuses_deep
from .extensions import extension_of
from .literals import TypedLiteral
from .metadata import TYPES, PropertyInfo
from .query_context import Context

VERSION = "1.11"

_Object = dict[str, Json]


# --- paths (3) ------------------------------------------------------------------------------


@dataclass(frozen=True, slots=True)
class At:
    """Where a path is written: the node that is read there, its shape, and the nodes around it."""

    shape: str
    scope: m.Scope | None = None
    outer: At | None = None

    def inside(self, scope: m.Scope, shape: str) -> At:
        return At(shape, scope, self)


def _path(path: m.Path, at: At) -> str:
    """The labels of a path, after a `^` for each node it goes out."""
    if path.scope is m.NODES:
        if at.outer is not None:
            raise QueryError("Expr.count() counts the nodes of the query, not those of a relation")
        return ""
    out = []
    node: At | None = at
    while node is not None and node.scope is not path.scope:
        out.append("^")
        node = node.outer
    if node is None:
        raise m.of_another_query(path)
    return ".".join((*out, *_labels(path, node.shape)))


def _labels(path: m.Path, shape: str) -> list[str]:
    """The labels, with `as(...)` where one is not of the shape it is read on."""
    parts = []
    current = shape
    for step in path.steps:
        if step.prop.is_match:
            parts.append(step.prop.label)
            current = step.prop.value_shape or current
            continue
        found = registry.shape_info(current).find(step.prop.label)
        if found is None or found.id != step.prop.id:
            current = registry.owner_of(step.prop)
            parts.append(f"as({registry.shape_info(current).name})")
        parts.append(step.prop.label)
        current = step.prop.value_shape or current
    return parts


def _natural_shape(prop: PropertyInfo) -> str | None:
    """The shape a relation says its members have, by itself or through its class."""
    if prop.value_shape or not prop.class_:
        return prop.value_shape
    return registry.shape_for_class(prop)


# --- values (4) -----------------------------------------------------------------------------


def _value(expression: m.Expression, at: At) -> Json:
    match expression:
        case m.Constant(TypedLiteral() as value):
            return {"@value": value.text, "@type": value.datatype.id}
        case m.Constant(datetime() as value):
            return {"@date": date_text(value)}
        case m.Constant(value):
            assert not isinstance(value, (datetime, TypedLiteral))
            return value
        case m.NodeRef(iri):
            return {"@id": iri}
        case m.ContextRef(name, path):
            return (
                {"@ctx": name, "@path": ".".join(_labels(path, at.shape))}
                if path
                else {"@ctx": name}
            )
        case m.PathValue(path):
            return {"@path": _path(path, at)}
        case m.Call(name, args):
            return [name, *(_value(arg, at) for arg in args)]
        case m.Membership(value, members, negated):
            parts = (_value(part, at) for part in (value, *members))
            return ["not-in" if negated else "in", *parts]
        case m.Logic(operator, left, right):
            return [operator, _value(left, at), _value(right, at)]
        case m.Not(operand):
            return ["not", _value(operand, at)]


# --- conditions (6) -------------------------------------------------------------------------

_COMPARISONS = frozenset({"=", "!=", ">", ">=", "<", "<="})
_COMBINATORS = frozenset({"and", "or", "not"})


def _condition(condition: m.Condition, at: At) -> Json:
    match condition:
        case m.Quantifier():
            return _quantifier(condition, at)
        case m.PathValue() | m.ContextRef():
            return ["and", _value(condition, at)]
        case m.Logic() | m.Not() if any(
            isinstance(part, (m.PathValue, m.ContextRef)) for part in m.parts_of(condition)
        ):
            # A boolean property has no object form, so what it is a part of has none.
            return _value(condition, at)
        case m.Logic("and", left, right):
            return _all_of(_condition(left, at), _condition(right, at))
        case m.Logic("or", left, right):
            return {"or": [_condition(left, at), _condition(right, at)]}
        case m.Not(operand):
            return {"not": _condition(operand, at)}
        case m.Membership(m.PathValue(path), members, negated):
            values = [_value(member, at) for member in members]
            return {_path(path, at): {"notOneOf" if negated else "oneOf": values}}
        case m.Call(operator, (m.PathValue(path), right)) if operator in _COMPARISONS:
            value = _value(right, at)
            return {_path(path, at): value if operator == "=" else {operator: value}}
        case _:
            return _value(condition, at)


def _all_of(left: Json, right: Json) -> Json:
    """Two conditions of one key each become one object."""
    if isinstance(left, dict) and isinstance(right, dict) and len(left) == len(right) == 1:
        merged = {**left, **right}
        if len(merged) == 2 and not merged.keys() & _COMBINATORS:
            return merged
    return {"and": [left, right]}


def _quantifier(quantifier: m.Quantifier, at: At) -> Json:
    path, predicate = quantifier.path, quantifier.predicate
    last = path.last
    assert last is not None
    kind = "none" if quantifier.negated else "some"
    if quantifier.negated and isinstance(predicate, m.Not):
        kind, predicate = "every", predicate.operand
    key = _path(path, at)
    member = path.member_shape
    if last is not TYPES and member != _natural_shape(last):
        key += f".as({registry.shape_info(member).name})"
    result: Json = {f"{key}.{kind}": _condition(predicate, at.inside(quantifier.scope, member))}
    # Unlike other conditions, those joined to a quantifier are never merged into one object.
    for operator, link in quantifier.links:
        result = {operator: [result, _condition(link, at)]}
    return result


# --- fields (8) and sorting (9) -------------------------------------------------------------


def _filter(filter_: m.Filter, path: m.Path, at: At, shape: str | None = None) -> _Object:
    """`shape` is for relations that do not say what shape their members have."""
    shape = path.steps[filter_.segment].prop.value_shape or shape or at.shape
    condition = _condition(filter_.condition, at.inside(filter_.scope, shape))
    return {"where": condition, "whereIndex": filter_.segment}


def field_json(field: m.Field, at: At) -> Json:
    if isinstance(field, m.ComputedField):
        entry: _Object = {"value": _value(field.value, at)}
        if field.name is not None:
            entry["customKey"] = field.name
        return entry

    path = field.path
    options: _Object = {}
    select = field.select
    if select and select.fields and path.last and path.member_shape != path.last.value_shape:
        options["shape"] = path.member_shape
    if field.count:
        options["aggregation"] = "count"
    if field.name is not None:
        options["customKey"] = field.name
    if field.shared is not None:
        options["sharedAs"] = field.shared
    if field.filter:
        options |= _filter(field.filter, path, at)
    if select:
        options |= _sub_select(select, at.inside(select.scope, path.member_shape))
    key = _path(path, at)
    if not options:
        return key
    return {key: options["fields"] if options.keys() == {"fields"} else options}


def _sub_select(select: m.SubSelect, at: At) -> _Object:
    options: _Object = {}
    if select.limit is not None:
        options["limit"] = select.limit
    if select.offset is not None:
        options["offset"] = select.offset
    if select.order:
        options["orderBy"] = [
            {str(key.key): "DESC" if key.descending else "ASC"} for key in select.order
        ]
    if select.fields:
        options["fields"] = [field_json(field, at) for field in select.fields]
    return options


def _sort_key(key: m.SortKey, at: At) -> Json:
    direction = "DESC" if key.descending else "ASC"
    if not isinstance(key.key, m.Path):
        return {"value": _value(key.key, at), "direction": direction}
    if key.filter is None:
        return {_path(key.key, at): direction}
    # Other than in a field, a relation with only a class counts as one of the shape it finds.
    natural = _natural_shape(key.key.steps[key.filter.segment].prop)
    return {
        _path(key.key, at): {
            "direction": direction,
            **_filter(key.filter, key.key, at, natural),
        }
    }


# --- envelopes ------------------------------------------------------------------------------


def _transaction(transaction: str | None) -> _Object:
    return {} if transaction is None else {"txId": transaction}


def _select(query: m.SelectQuery) -> _Object:
    """Sections 7 and 11."""
    assert query.shape is not None
    at = At(query.shape)
    fields = (*(query.fields or ()), *query.preloads)
    grouping = query.grouping
    used = features_of_select(query)
    requires: _Object = {"op": "select", "requires": used}

    result: _Object = {"v": VERSION, "shape": query.shape}
    if used not in ([], ["groupBy"]):
        result |= requires
    if query.fields is not None or fields:
        result["fields"] = [field_json(field, at) for field in fields]
    if query.limit is not None:
        result["limit"] = query.limit
    if query.offset is not None:
        result["offset"] = query.offset
    result |= _target(query, one=query.one)
    if query.where is not None:
        result["where"] = _condition(query.where, at)
    if query.order:
        result["sortBy"] = [_sort_key(key, at) for key in query.order]
    result |= _restrictions(query, query.graphs)
    if grouping:
        # A no-op when they are written already: they keep their place.
        result |= requires
        result["groupBy"] = grouping.keys
        if grouping.having is not None:
            result["having"] = _condition(grouping.having, at)
        if grouping.order:
            result["groupOrderBy"] = [
                {"field": name, "direction": "DESC" if descending else "ASC"}
                for name, descending in grouping.order
            ]
    return result | _transaction(query.transaction)


def features_of_select(query: m.SelectQuery) -> list[str]:
    """What a select requires, in the order it is written."""
    grouped = ["groupBy"] if query.grouping else []
    shared = ["sharedNodes"] if any(shared_in((*(query.fields or ()), *query.preloads))) else []
    core = (*shared, *grouped, *extremes(query)) if grouped else (*extremes(query), *shared)
    return [*core, *extensions_in(query)]


def shared_in(fields: Iterable[m.Field]) -> Iterator[str]:
    """The names that paths of these fields share their end with."""
    for field in fields:
        if isinstance(field, m.PathField):
            if field.shared is not None:
                yield field.shared
            yield from shared_in(field.select.fields if field.select else ())


def extensions_in(*parts: Any) -> list[str]:
    """The query extensions whose functions are called."""
    return sorted({name for call in m.calls_in(*parts) if (name := extension_of(call.name))})


def extensions_of_tally(query: m.TallyQuery) -> list[str]:
    """What a count requires: it leaves the fields out."""
    return extensions_in(query.select.where, query.select.exclusions)


def _requires(extensions: list[str]) -> _Object:
    return {"requires": extensions} if extensions else {}


def extremes(query: m.SelectQuery) -> list[Literal["min", "max"]]:
    """`min` and `max`, as far as fields and `where` use them. What components ask for and
    filters inside paths do not count."""
    expressions = list(_computed(query.fields or ()))
    if query.where is not None:
        expressions += m.expressions_of(query.where)
    names = {name for expression in expressions for name in m.aggregates_in(expression)}
    order: tuple[Literal["min", "max"], ...] = ("min", "max")
    return [name for name in order if name in names]


def _computed(fields: Iterable[m.Field]) -> Iterator[m.Expression]:
    for field in fields:
        if isinstance(field, m.ComputedField):
            yield field.value
        elif field.select and not field.preloaded:
            yield from _computed(field.select.fields)


def _target(query: m.SelectQuery, *, one: bool) -> _Object:
    result: _Object = {}
    if query.subject:
        result["subject"] = _id(query.subject)
    if query.subjects is not None:
        result["subjects"] = [_known(node) for node in query.subjects]
    if one:
        result["one"] = True
    return result


def _restrictions(query: m.SelectQuery, graphs: tuple[str, ...]) -> _Object:
    assert query.shape is not None or not query.exclusions
    result: _Object = {}
    if query.exclusions:
        result["minusEntries"] = [_exclusion(e, At(query.shape or "")) for e in query.exclusions]
    if query.no_subject:
        result["nullSubject"] = True
    if graphs:
        result["graphs"] = graphs
    return result


def _exclusion(exclusion: m.Exclusion, at: At) -> Json:
    """Section 10."""
    what = exclusion.what
    if isinstance(what, str):
        return {"shapeId": what}
    if isinstance(what, tuple):
        return {"propertyPaths": [[step.prop.id for step in path.steps] for path in what]}
    return {"where": _condition(what, at)}


def _id(node: m.NodeRef | m.ContextRef) -> Json:
    return node.iri if isinstance(node, m.NodeRef) else {"@ctx": node.name}


def _known(node: m.NodeRef | m.ContextRef) -> str:
    """The IRI of a node in a list. A context is the node it has when the query is written."""
    if isinstance(node, m.NodeRef):
        return node.iri
    known = Context(node.name).node
    if known is None:
        raise UnresolvedContextError(node.name)
    return known.id


def _tally(query: m.TallyQuery) -> _Object:
    """Section 12."""
    select = query.select
    result: _Object = {"v": VERSION, "op": query.operation}
    result |= _requires(extensions_of_tally(query))
    if select.shape is not None:
        result["shape"] = select.shape
    result |= _target(select, one=False)
    if select.where is not None:
        assert select.shape is not None
        result["where"] = _condition(select.where, At(select.shape))
    result |= _restrictions(select, query.graphs or select.graphs)
    return result | _transaction(query.transaction)


# --- mutations (13) -------------------------------------------------------------------------


def _data(value: m.Value, at: At) -> Json:
    match value:
        case m.Unset():
            return {"@unset": True}
        case m.ValueList(items):
            return {"@list": [_data(item, at) for item in items]}
        case m.SetChange(add, remove):
            change: _Object = {}
            if add is not None:
                change["@add"] = [_data(item, at) for item in add]
            if remove is not None:
                change["@remove"] = [_known(node) for node in remove]
            return change
        case m.NodeData(shape, id_, values):
            node: _Object = {}
            if id_ is not None:
                node["__id"] = id_
            if shape is not None:
                node["__shape"] = shape
            return node | {prop.label: _data(inner, at) for prop, inner in values}
        case _:
            return _value(value, at)


def _create(query: m.CreateQuery) -> _Object:
    if extensions_in(query):
        raise QueryError("a create has no node to compute from; give the value itself")
    return {
        "v": VERSION,
        "op": "create",
        "shape": query.shape,
        "data": _data(query.data, At(query.shape)),
    } | _transaction(query.transaction)


def _update(query: m.UpdateQuery) -> _Object:
    target = query.target
    if target is None:
        raise QueryError(
            "say which nodes to change: .for_(node)"
            + ("" if query.upsert else ", .where(condition) or .for_all()")
        )
    where: _Object = {}
    if isinstance(target, m.Everything):
        mode = "forAll"
    elif isinstance(target, m.Where):
        mode, where = "where", {"where": _condition(target.condition, At(query.shape))}
    else:
        mode, where = "for", {"targetId": _id(target)}
    return {
        "v": VERSION,
        "op": "upsert" if query.upsert else "update",
        **_requires(extensions_in(query)),
        "shape": query.shape,
        "mode": mode,
        "data": _data(query.data, At(query.shape)),
        **where,
        **_transaction(query.transaction),
    }


def _delete(query: m.DeleteQuery) -> _Object:
    result: _Object = {"v": VERSION, "op": "delete"} | _requires(extensions_in(query))
    if query.shape is not None:
        result["shape"] = query.shape
    target = query.target
    if isinstance(target, m.Everything):
        result["mode"] = "all"
    elif isinstance(target, m.Where):
        assert query.shape is not None
        result |= {"mode": "where", "where": _condition(target.condition, At(query.shape))}
    else:
        result["mode"] = "shapeless" if query.shape is None else "ids"
        result["ids"] = [_id(node) for node in target]
        if query.keep_incoming:
            result["keepIncoming"] = True
    return result | _transaction(query.transaction)


# --- below shapes: no version and no tags (16, 17) ------------------------------------------


def _triples(query: m.TriplesQuery) -> _Object:
    keys = {
        "kind": "triples",
        "subject": query.subject,
        "predicate": query.predicate,
        "object": query.object,
        "graphs": query.graphs or None,
        "limit": query.limit,
        "recordClass": query.record_class,
    }
    return _present(keys)


def _terms(query: m.TermsQuery) -> _Object:
    read = query.read
    keys = {
        "kind": "triples_terms",
        "subject": read.subject,
        "predicate": read.predicate,
        "object": read.object,
        "predicates": read.predicates,
        "objects": read.objects,
        "graphs": read.graphs or None,
    }
    return _present(keys)


def _graph(query: m.GraphQuery) -> _Object:
    keys = {
        "kind": f"graph_{query.kind}",
        "graph": query.graph,
        "recordClass": query.record_class,
        "record": query.record,
        "content": _content(query.content),
        "patch": {key: _content(content) for key, content in query.patch} or None,
        "contentHash": query.content_hash or None,
    }
    return _present(keys)


def _content(content: m.Content | None) -> Json:
    if content is None:
        return None
    if content.text_first:
        return {"text": content.text, "mediaType": content.media_type}
    return {"mediaType": content.media_type, "text": content.text}


def _present(keys: Mapping[str, Json]) -> _Object:
    return {key: value for key, value in keys.items() if value is not None}


def fieldset_json(shape: str, fields: tuple[m.Field, ...]) -> str:
    return dumps({"shape": shape, "fields": [field_json(field, At(shape)) for field in fields]})


# --- every query ----------------------------------------------------------------------------

_ENVELOPES: dict[type, Callable[[Any], _Object]] = {
    m.SelectQuery: _select,
    m.TallyQuery: _tally,
    m.CreateQuery: _create,
    m.UpdateQuery: _update,
    m.DeleteQuery: _delete,
    m.TriplesQuery: _triples,
    m.TermsQuery: _terms,
    m.GraphQuery: _graph,
}


@refuses_deep
def envelope(query: object) -> str:
    """The JSON text of a query model."""
    flaw: LinkedError | None = getattr(query, "flaw", None)
    if flaw is not None:
        raise flaw.with_traceback(None)  # it may be raised more than once
    return dumps(_ENVELOPES[type(query)](query))
