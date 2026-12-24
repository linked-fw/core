"""From the query model to the JSON of the wire contract.

Section numbers are those of the contract's `SPEC.md`. The order of keys is part of the format,
so every envelope is built key by key.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Iterator, Mapping
from datetime import datetime
from typing import Any, Literal

from . import _model as m
from . import registry
from ._json import Json, date_text, dumps
from .errors import QueryError, refuses_deep
from .metadata import TYPES, PropertyInfo
from .query_context import Context

VERSION = "1.10"

_Object = dict[str, Json]


# --- paths (3) ------------------------------------------------------------------------------


def _path(path: m.Path, start: str) -> str:
    """The labels of a path, with `as(...)` where a label is not one of the shape it is read on."""
    parts = []
    current = start
    for step in path.steps:
        found = registry.shape_info(current).find(step.prop.label)
        if found is None or found.id != step.prop.id:
            current = step.prop.id.rpartition(".")[0]
            parts.append(f"as({registry.shape_info(current).name})")
        parts.append(step.prop.label)
        current = step.prop.value_shape or current
    return ".".join(parts)


def _natural_shape(prop: PropertyInfo) -> str | None:
    """The shape a relation says its members have, by itself or through its class."""
    if prop.value_shape or not prop.class_:
        return prop.value_shape
    return registry.shape_for_class(prop.class_.id)


# --- values (4) -----------------------------------------------------------------------------


def _value(expression: m.Expression, start: str | None) -> Json:
    """`start` is the shape paths are written from; without one, casts are left out (19)."""
    match expression:
        case m.Constant(value):
            return {"@date": date_text(value)} if isinstance(value, datetime) else value
        case m.NodeRef(iri):
            return {"@id": iri}
        case m.ContextRef(name, None):
            return {"@ctx": name}
        case m.ContextRef(name, label):
            return {"@ctx": name, "@path": label}
        case m.PathValue(path):
            return {"@path": str(path) if start is None else _path(path, start)}
        case m.Call(name, args):
            return [name, *(_value(arg, start) for arg in args)]
        case m.Membership(value, members, negated):
            parts = (_value(part, start) for part in (value, *members))
            return ["not-in" if negated else "in", *parts]
        case m.Logic(operator, left, right):
            return [operator, _value(left, start), _value(right, start)]
        case m.Not(operand):
            return ["not", _value(operand, start)]


def _computed_value(expression: m.Expression) -> Json:
    """Without the casts of its paths, as core has it. No reader finds the property then, so only
    what core writes that way is written."""
    lost = next((path for path in _paths_in(expression) if _loses_cast(path)), None)
    if lost and not _core_writes(expression):
        raise QueryError(
            f"{lost.in_python()} is found with .as_(), and this computed value would lose the "
            "cast; put that property first in the expression, or read it and compute afterwards"
        )
    return _value(expression, None)


def _paths_in(expression: m.Expression) -> Iterator[m.Path]:
    if isinstance(expression, m.PathValue):
        yield expression.path
    for part in m.parts_of(expression):
        yield from _paths_in(part)


def _core_writes(expression: m.Expression, *, by_itself: bool = True) -> bool:
    """Whether core's builder has this expression. `by_itself` says whether it takes a property
    in this place, or only something computed from one."""
    match expression:
        case m.PathValue(path):
            return by_itself and _follows(path)
        case m.Call(name, (m.Call("count", (m.PathValue(path),)), right)) if name in _COMPARISONS:
            return _follows(path) and _core_writes(right, by_itself=False)
        case m.Call("count", (m.PathValue(path),)):
            return path.is_single and _follows(path)
        case m.Call("IF", args):
            return all(_core_writes(arg, by_itself=False) for arg in args)
        case m.Call() if _is_power(expression):
            return _core_writes(expression.args[1])
    left, *others = m.parts_of(expression) or (None,)
    if left is None:
        return True
    # A literal property with one value takes other properties; what is computed takes none.
    takes = (
        isinstance(left, m.PathValue)
        and left.path.is_single
        and left.path.last is not None
        and left.path.last.is_literal
        and not isinstance(expression, m.Membership)
    )
    return _core_writes(left) and all(_core_writes(other, by_itself=takes) for other in others)


def _loses_cast(path: m.Path) -> bool:
    return _path(path, path.root) != str(path)


def _follows(path: m.Path) -> bool:
    """Whether core follows the casts of a path: each to another shape than the relation has, and
    none on what a relation with several members leads to."""
    single = True
    before: PropertyInfo | None = None
    for step in path.steps:
        if step.cast and before and (not single or step.cast == before.value_shape):
            return False
        if before and not before.is_single:
            single = False
        before = step.prop
    return True


def _is_power(expression: m.Expression) -> bool:
    """Whether it is one value multiplied by itself, which `**` writes."""
    match expression:
        case m.Call("*", (left, right)):
            while isinstance(left, m.Call) and left.name == "*" and left.args[1] == right:
                left = left.args[0]
            return left == right
    return False


# --- conditions (6) -------------------------------------------------------------------------

_COMPARISONS = frozenset({"=", "!=", ">", ">=", "<", "<="})
_COMBINATORS = frozenset({"and", "or", "not"})


def _condition(condition: m.Condition, start: str) -> Json:
    match condition:
        case m.Quantifier():
            return _quantifier(condition, start)
        case m.Logic("and", left, right):
            return _all_of(_condition(left, start), _condition(right, start))
        case m.Logic("or", left, right):
            return {"or": [_condition(left, start), _condition(right, start)]}
        case m.Not(operand):
            return {"not": _condition(operand, start)}
        case m.Membership(m.PathValue(path), members, negated):
            values = [_value(member, start) for member in members]
            return {_path(path, start): {"notOneOf" if negated else "oneOf": values}}
        case m.Call(operator, (m.PathValue(path), right)) if operator in _COMPARISONS:
            value = _value(right, start)
            return {_path(path, start): value if operator == "=" else {operator: value}}
        case _:
            return _value(condition, start)


def _all_of(left: Json, right: Json) -> Json:
    """Two conditions of one key each become one object."""
    if isinstance(left, dict) and isinstance(right, dict) and len(left) == len(right) == 1:
        merged = {**left, **right}
        if len(merged) == 2 and not merged.keys() & _COMBINATORS:
            return merged
    return {"and": [left, right]}


def _quantifier(quantifier: m.Quantifier, start: str) -> Json:
    path, predicate = quantifier.path, quantifier.predicate
    last = path.last
    assert last is not None
    kind = "none" if quantifier.negated else "some"
    if quantifier.negated and isinstance(predicate, m.Not):
        kind, predicate = "every", predicate.operand
    key = _path(path, start)
    member = path.member_shape
    if last is not TYPES and member != _natural_shape(last):
        key += f".as({registry.shape_info(member).name})"
    result: Json = {f"{key}.{kind}": _condition(predicate, member)}
    # Unlike other conditions, those joined to a quantifier are never merged into one object.
    for operator, link in quantifier.links:
        result = {operator: [result, _condition(link, start)]}
    return result


# --- fields (8) and sorting (9) -------------------------------------------------------------


def _filter(filter_: m.Filter, path: m.Path, start: str) -> _Object:
    """`start` is for relations that do not say what shape their members have."""
    shape = path.steps[filter_.segment].prop.value_shape or start
    return {"where": _condition(filter_.condition, shape), "whereIndex": filter_.segment}


def _field(field: m.Field, scope: str) -> Json:
    if isinstance(field, m.ComputedField):
        entry: _Object = {"value": _computed_value(field.value)}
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
    if field.filter:
        options |= _filter(field.filter, path, scope)
    if select:
        options |= _sub_select(select, path.member_shape)
    key = _path(path, scope)
    if not options:
        return key
    return {key: options["fields"] if options.keys() == {"fields"} else options}


def _sub_select(select: m.SubSelect, scope: str) -> _Object:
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
        options["fields"] = [_field(field, scope) for field in select.fields]
    return options


def _sort_key(key: m.SortKey, scope: str) -> Json:
    direction = "DESC" if key.descending else "ASC"
    if not isinstance(key.key, m.Path):
        return {"value": _computed_value(key.key), "direction": direction}
    if key.filter is None:
        return {_path(key.key, scope): direction}
    # Other than in a field, a relation with only a class counts as one of the shape it finds.
    natural = _natural_shape(key.key.steps[key.filter.segment].prop)
    return {
        _path(key.key, scope): {
            "direction": direction,
            **_filter(key.filter, key.key, natural or scope),
        }
    }


# --- envelopes ------------------------------------------------------------------------------


def _transaction(transaction: str | None) -> _Object:
    return {} if transaction is None else {"txId": transaction}


def _select(query: m.SelectQuery) -> _Object:
    """Sections 7 and 11."""
    scope = query.shape
    assert scope is not None
    fields = (*(query.fields or ()), *query.preloads)
    used = extremes(query)
    grouping = query.grouping
    requires: _Object = {"op": "select", "requires": [*(["groupBy"] if grouping else []), *used]}

    result: _Object = {"v": VERSION, "shape": scope}
    if used:
        result |= requires
    if query.fields is not None or fields:
        result["fields"] = [_field(field, scope) for field in fields]
    if query.limit is not None:
        result["limit"] = query.limit
    if query.offset is not None:
        result["offset"] = query.offset
    result |= _target(query, one=query.one)
    if query.where is not None:
        result["where"] = _condition(query.where, scope)
    if query.order:
        result["sortBy"] = [_sort_key(key, scope) for key in query.order]
    result |= _restrictions(query, query.graphs)
    if grouping:
        # A no-op when `op` and `requires` are written already: they keep their place.
        result |= requires
        result["groupBy"] = grouping.keys
        if grouping.having is not None:
            result["having"] = _condition(grouping.having, scope)
        if grouping.order:
            result["groupOrderBy"] = [
                {"field": name, "direction": "DESC" if descending else "ASC"}
                for name, descending in grouping.order
            ]
    return result | _transaction(query.transaction)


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
    if query.subjects:
        result["subjects"] = query.subjects
    if one:
        result["one"] = True
    return result


def _restrictions(query: m.SelectQuery, graphs: tuple[str, ...]) -> _Object:
    assert query.shape is not None or not query.exclusions
    result: _Object = {}
    if query.exclusions:
        result["minusEntries"] = [_exclusion(e, query.shape or "") for e in query.exclusions]
    if query.no_subject:
        result["nullSubject"] = True
    if graphs:
        result["graphs"] = graphs
    return result


def _exclusion(exclusion: m.Exclusion, scope: str) -> Json:
    """Section 10."""
    what = exclusion.what
    if isinstance(what, str):
        return {"shapeId": what}
    if isinstance(what, tuple):
        return {"propertyPaths": [[step.prop.id for step in path.steps] for path in what]}
    return {"where": _condition(what, scope)}


def _id(node: m.NodeRef | m.ContextRef) -> Json:
    return node.iri if isinstance(node, m.NodeRef) else {"@ctx": node.name}


def _known(node: m.NodeRef | m.ContextRef) -> str:
    """The IRI of a node to remove. A context is the node it has when the query is written."""
    if isinstance(node, m.NodeRef):
        return node.iri
    known = Context(node.name).node
    if known is None:
        raise QueryError(f"nothing is set for the context {node.name!r}, so it cannot be removed")
    return known.id


def _tally(query: m.TallyQuery) -> _Object:
    """Section 12."""
    select = query.select
    result: _Object = {"v": VERSION, "op": query.operation}
    if select.shape is not None:
        result["shape"] = select.shape
    result |= _target(select, one=False)
    if select.where is not None:
        assert select.shape is not None
        result["where"] = _condition(select.where, select.shape)
    result |= _restrictions(select, query.graphs or select.graphs)
    return result | _transaction(query.transaction)


# --- mutations (13) -------------------------------------------------------------------------


def _data(value: m.Value) -> Json:
    match value:
        case m.Unset():
            return {"@unset": True}
        case m.ValueList(items):
            return {"@list": [_data(item) for item in items]}
        case m.SetChange(add, remove):
            change: _Object = {}
            if add is not None:
                change["@add"] = [_data(item) for item in add]
            if remove is not None:
                change["@remove"] = [_known(node) for node in remove]
            return change
        case m.NodeData(shape, id_, values):
            node: _Object = {}
            if id_ is not None:
                node["__id"] = id_
            if shape is not None:
                node["__shape"] = shape
            return node | {prop.label: _data(inner) for prop, inner in values}
        case _:
            return _computed_value(value)


def _create(query: m.CreateQuery) -> _Object:
    return {
        "v": VERSION,
        "op": "create",
        "shape": query.shape,
        "data": _data(query.data),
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
        mode, where = "where", {"where": _condition(target.condition, query.shape)}
    else:
        mode, where = "for", {"targetId": _id(target)}
    return {
        "v": VERSION,
        "op": "upsert" if query.upsert else "update",
        "shape": query.shape,
        "mode": mode,
        "data": _data(query.data),
        **where,
        **_transaction(query.transaction),
    }


def _delete(query: m.DeleteQuery) -> _Object:
    result: _Object = {"v": VERSION, "op": "delete"}
    if query.shape is not None:
        result["shape"] = query.shape
    target = query.target
    if isinstance(target, m.Everything):
        result["mode"] = "all"
    elif isinstance(target, m.Where):
        assert query.shape is not None
        result |= {"mode": "where", "where": _condition(target.condition, query.shape)}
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
    return dumps({"shape": shape, "fields": [_field(field, shape) for field in fields]})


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
    return dumps(_ENVELOPES[type(query)](query))
