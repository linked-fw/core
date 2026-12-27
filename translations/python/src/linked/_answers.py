"""From what a store answers to Python values.

An answer comes from outside, so nothing of it is trusted: only what the query asked for is read,
to the depth of the query, and a value that cannot be what the property holds is an error.
"""

from __future__ import annotations

import json
import math
import re
from collections.abc import Callable, Iterable, Sequence
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any, NoReturn, TypeAlias

from . import _model as m
from . import registry
from .errors import AnswerError
from .extensions import ValueType, read_as, value_of
from .literals import TypedLiteral
from .metadata import ROOT_SHAPE, PropertyInfo
from .nodes import Node
from .ontologies import xsd
from .results import Changed, DeleteResult, GraphResult, LiteralTerm, Triple

# From an answer, and where it stands in the whole, to a value.
_Reader: TypeAlias = Callable[[Any, str], Any]

#: What a value of a datatype is in Python.
VALUE_TYPES: dict[Node | None, type] = {
    xsd.boolean: bool,
    xsd.integer: int,
    xsd.long: int,
    xsd.decimal: Decimal,
    xsd.double: float,
    xsd.float: float,
    xsd.dateTime: datetime,
    xsd.date: date,
    xsd.string: str,
}
_MOMENT = re.compile(r"\d{4}-\d\d-\d\d(T\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d))?")


def loads(text: str | bytes) -> Any:
    """JSON from outside. A `ValueError` when it is not that, however it fails."""
    try:
        return json.loads(text, parse_constant=_no_constant)
    except RecursionError:
        raise ValueError("the JSON is nested too deep") from None


def _no_constant(name: str) -> NoReturn:
    raise ValueError(f"{name} is not JSON")


# --- rows -----------------------------------------------------------------------------------


class _Row:
    """How to read a row: a reader for each of its keys."""

    def __init__(self, shape: str) -> None:
        self.shape = shape
        #: The keys that are properties read as they are. The others only have a name.
        self.properties: set[str] = set()
        self.keys: dict[str, _Reader] = {}
        self.nested: dict[str, _Row] = {}

    def add(self, field: m.Field) -> None:
        if isinstance(field, m.ComputedField):
            self.keys[_key(field.name) or "expr"] = _computed(field.value)
            return
        *relations, last = field.path.steps or (None,)
        row = self
        for position, step in enumerate(relations):
            assert step is not None
            row = row._relation(step.prop, _shape_after(field.path, position))
        if last is None:
            # The node itself is in every row as its `id`; with a name it is there twice.
            if field.name:
                self.keys[_key(field.name)] = _node_reader(self.shape)
            return
        prop = last.prop
        name = _key(field.name) or prop.label
        if field.count:
            row.keys[name] = _whole_number
        elif field.select is not None:
            inner = row._relation(prop, field.path.member_shape, name)
            for selected in field.select.fields:
                inner.add(selected)
        else:
            if name in row.nested:
                return
            row.keys[name] = _property(prop, field.path.cast)
            if name == prop.label and not prop.is_match:
                row.properties.add(name)

    def _relation(self, prop: PropertyInfo, shape: str, name: str | None = None) -> _Row:
        """The rows of a relation, which several fields can read of."""
        name = name or prop.label
        found = self.nested.get(name)
        if found is None:
            found = self.nested[name] = _Row(shape)
            self.keys[name] = _as_many(prop, found.read)
            if name == prop.label and not prop.is_match:
                self.properties.add(name)
        elif registry.is_sub_shape(shape, found.shape):
            found.shape = shape
        return found

    def values(self, answer: Any, where: str) -> dict[str, Any]:
        if not isinstance(answer, dict):
            _misfit(where, "a row", answer)
        return {
            key: read(answer.get(key), f"{where}.{key}" if where else key)
            for key, read in self.keys.items()
        }

    def read(self, answer: Any, where: str) -> Any:
        """A row as a node of its shape."""
        values = self.values(answer, where)
        values["id"] = _id(answer, where)
        return _instance(self.shape, values, self.properties)

    def read_named(self, answer: Any, where: str) -> dict[str, Any]:
        values = self.values(answer, where)
        return {"id": _id(answer, where), **values}


def _key(name: str | None) -> str:
    # Of a name with dots the stores keep what comes after the last one.
    return (name or "").rpartition(".")[2]


def _shape_after(path: m.Path, position: int) -> str:
    """The shape in which the step after this one looks up its property."""
    cast = path.steps[position + 1].cast
    return cast or path.steps[position].prop.value_shape or ROOT_SHAPE


def _instance(shape: str, values: dict[str, Any], properties: Iterable[str]) -> Any:
    cls = registry.shape_of(shape)
    node = cls.__new__(cls)
    node._id = values["id"]
    node._values = {key: values[key] for key in properties}
    node._read = values
    return node


def _id(answer: Any, where: str) -> str:
    id = answer.get("id") if isinstance(answer, dict) else None
    if not isinstance(id, str):
        _misfit(f"{where}.id" if where else "id", "the id of a node", id)
    return id


def rows_of(query: m.SelectQuery) -> _Row:
    assert query.shape is not None
    row = _Row(query.shape)
    for field in (*(query.fields or ()), *query.preloads):
        if query.grouping is None:
            row.add(field)
        else:
            # The keys of a group are not of a node, so they are all beside each other.
            assert field.name is not None
            row.keys[field.name] = _value_of(field, query.shape)
    return row


def read_rows(query: m.SelectQuery, answer: Any, *, named: bool) -> list[Any]:
    row = rows_of(query)
    read = row.values if query.grouping else row.read_named if named else row.read
    if not isinstance(answer, list):
        raise AnswerError(f"a select is answered with a list of rows, not with {shown(answer)}")
    return [read(item, "") for item in answer]


def read_one(query: m.SelectQuery, answer: Any, *, named: bool) -> Any:
    if answer is None:
        return None
    if not isinstance(answer, dict):
        raise AnswerError(
            f"a select of one node is answered with a row or null, not with {shown(answer)}"
        )
    row = rows_of(query)
    if isinstance(query.subject, m.NodeRef):
        _same_node(answer, query.subject.iri)
    return row.read_named(answer, "") if named else row.read(answer, "")


def _same_node(answer: Any, asked: str) -> None:
    found = _id(answer, "")
    if found != asked:
        raise AnswerError(f"the answer has the id {found[:200]!r}, and <{asked}> was asked for")


# --- values ---------------------------------------------------------------------------------


def _property(prop: PropertyInfo, cast: str | None = None) -> _Reader:
    return _as_many(prop, _one(prop, cast))


def _one(prop: PropertyInfo, cast: str | None = None) -> _Reader:
    """Reads one value of a property."""
    of = prop.python_type
    shape = cast or prop.value_shape
    if prop.is_list:
        shape = getattr(of, "__iri__", None)
    literal = _literal_type(prop)
    is_relation = prop.is_relation and not prop.is_list
    node = _node_reader(shape)

    def read(answer: Any, where: str) -> Any:
        if answer is None:
            return None
        if is_relation or shape or (literal is object and _is_node(answer)):
            return node(answer, where)
        if isinstance(answer, str) and literal is TypedLiteral and prop.datatype:
            return value_of(answer, prop.datatype)
        return _literal(literal, answer, where)

    return read


def _literal_type(prop: PropertyInfo) -> type:
    of = prop.python_type
    if of in _LITERALS or issubclass(of, TypedLiteral):
        return of
    if prop.datatype is None or prop.datatype.id.startswith(_STANDARD):
        return VALUE_TYPES.get(prop.datatype, object)
    return TypedLiteral


def _as_many(prop: PropertyInfo, read: _Reader) -> _Reader:
    if prop.is_single and not prop.is_list:
        return lambda answer, where: None if answer is None else read(answer, where)

    def read_all(answer: Any, where: str) -> list[Any]:
        if answer is None:
            return []
        if not isinstance(answer, list):
            _misfit(where, "a list", answer)
        if None in answer:
            _misfit(where, "a value", None)
        return [read(item, where) for item in answer]

    return read_all


def _is_node(answer: Any) -> bool:
    return isinstance(answer, dict) and "id" in answer


def _node_reader(shape: str | None) -> _Reader:
    def read(answer: Any, where: str) -> Any:
        if not _is_node(answer) or not isinstance(answer["id"], str) or not answer["id"]:
            _misfit(where, "a node", answer)
        id = answer["id"]
        return Node(id) if shape is None else _instance(shape, {"id": id}, ())

    return read


def _value_of(field: m.Field, shape: str) -> _Reader:
    if isinstance(field, m.ComputedField):
        return _computed(field.value)
    if field.count:
        return _whole_number
    if field.path.last is None:
        return _node_reader(shape)
    # A group has one value of its key, also when a node has several.
    return _one(field.path.last, field.path.cast)


def _computed(expression: m.Expression) -> _Reader:
    """An aggregate that picks one of the values of a property gives such a value."""
    match expression:
        case m.Call("count"):
            return _whole_number
        case m.Call("min" | "max", (m.PathValue(path),)) if path.last and not path.last.is_relation:
            kind = _literal_type(path.last)
        case _:
            kind = object

    def read(answer: Any, where: str) -> Any:
        if answer is None:
            return None
        return (
            _node_reader(None)(answer, where)
            if _is_node(answer)
            else (_literal(kind, answer, where))
        )

    return read


#: The datatypes that JSON has values for, or a text.
_STANDARD = ("http://www.w3.org/2001/XMLSchema#", "http://www.w3.org/1999/02/22-rdf-syntax-ns#")
_LITERALS = frozenset({str, bool, int, float, Decimal, date, datetime})


def _literal(kind: type, answer: Any, where: str) -> Any:
    if (typed := _typed(kind, answer)) is not None:
        return typed.text if kind is str else typed
    if issubclass(kind, TypedLiteral):
        _misfit(where, "a literal with its datatype", answer)
    if kind is object:
        kind = _kind_of(answer, where)
    if kind in (date, datetime):
        found = _moment(answer)
        if found is not None:
            return found if kind is datetime else found.date()
        _misfit(where, "a date from the year 1 to 9999", answer)
    if kind in (str, bool):
        if type(answer) is not kind:
            _misfit(where, "a text" if kind is str else "true or false", answer)
        if isinstance(answer, str) and not _is_whole(answer):
            _misfit(where, "a text of whole characters (half of a surrogate pair is in it)", answer)
        return answer
    if type(answer) not in (int, float) or not math.isfinite(answer):
        _misfit(where, "a number", answer)
    if kind is int:
        if answer != int(answer):
            _misfit(where, "a whole number", answer)
        return int(answer)
    try:
        return float(answer) if kind is float else Decimal(repr(answer))
    except (OverflowError, ValueError):
        _misfit(where, "a number", answer)


def _typed(kind: type, answer: Any) -> TypedLiteral | None:
    """A literal that says its datatype itself, as a data server writes it or should."""
    if isinstance(answer, str) and issubclass(kind, ValueType):
        return read_as(kind, answer)
    if not isinstance(answer, dict) or not (
        kind in (object, str) or issubclass(kind, TypedLiteral)
    ):
        return None
    for text, datatype in (("@value", "@type"), ("lexical", "datatype")):
        found, of = answer.get(text), answer.get(datatype)
        if isinstance(found, str) and isinstance(of, str) and of and not of.startswith(_STANDARD):
            return value_of(found, Node(of))
    return None


def _is_whole(text: str) -> bool:
    try:
        text.encode()
    except UnicodeEncodeError:
        return False
    return True


def _kind_of(answer: Any, where: str) -> type:
    if isinstance(answer, dict) and "__dt" in answer:
        return datetime
    if type(answer) not in (str, bool, int, float):
        _misfit(where, "a value", answer)
    return type(answer)


def _moment(answer: Any) -> datetime | None:
    text = answer.get("__dt") if isinstance(answer, dict) else answer
    if not isinstance(text, str) or not _MOMENT.fullmatch(text):
        return None
    try:
        found = datetime.fromisoformat(text)
        return found.astimezone(UTC) if found.tzinfo else found.replace(tzinfo=UTC)
    except (ValueError, OverflowError):
        return None


def _whole_number(answer: Any, where: str) -> int:
    if type(answer) is not int or answer < 0:
        _misfit(where, "a number of values", answer)
    return answer


def _misfit(where: str, expected: str, answer: Any) -> NoReturn:
    raise AnswerError(f"the answer has {shown(answer)} for {where or 'a row'}, not {expected}")


def shown(answer: Any) -> str:
    """What an answer is; a text only in part, since a store can answer anything."""
    if answer is None:
        return "null"
    if isinstance(answer, bool):
        return str(answer).lower()
    if isinstance(answer, (int, float)):
        return repr(answer)[:40]
    if isinstance(answer, str):
        return f"the text {answer[:40]!r}{'...' if len(answer) > 40 else ''}"
    return "a list" if isinstance(answer, list) else "an object"


# --- writes ---------------------------------------------------------------------------------


def read_written(data: m.NodeData, shape: str, answer: Any, where: str = "") -> Any:
    """The node that was written, with the values that were given. What was computed is `None`,
    since only the store knows it."""
    values: dict[str, Any] = {}
    if not isinstance(answer, dict):
        raise AnswerError(f"a write is answered with the node, not with {shown(answer)}")
    for prop, value in data.values:
        key = f"{where}.{prop.label}" if where else prop.label
        values[prop.label] = _written(prop, value, answer.get(prop.label), key)
    values["id"] = _id(answer, where)
    node = _instance(shape, values, values.keys() - {"id"})
    for key, value in values.items():
        if isinstance(value, Changed):
            node._values[key] = None  # what the relation holds now is not told
    return node


def _written(prop: PropertyInfo, value: m.Value, answer: Any, where: str) -> Any:
    if isinstance(value, (m.Constant, m.NodeRef, m.ContextRef)):
        many = not prop.is_single
        return _property(prop)([answer] if many and not isinstance(answer, list) else answer, where)
    if isinstance(value, m.NodeData):
        shape = value.shape or prop.value_shape or ROOT_SHAPE
        if isinstance(answer, list) and len(answer) == 1:
            (answer,) = answer
        node = read_written(value, shape, answer, where)
        return node if prop.is_single and not prop.is_list else [node]
    if isinstance(value, m.ValueList):
        found = _written_values(prop, value.items, answer, where)
        if prop.is_single and not prop.is_list:
            return found[0] if found else None
        return found
    if isinstance(value, m.SetChange):
        if not isinstance(answer, dict):
            _misfit(where, "what was added and removed", answer)
        added = _written_values(prop, value.add or (), answer.get("added"), f"{where}.added")
        removed = _written_values(
            prop, value.remove or (), answer.get("removed"), f"{where}.removed"
        )
        return Changed(tuple(added), tuple(removed))
    if isinstance(value, m.Unset) and (prop.is_list or not prop.is_single):
        return []
    return None


def _written_values(
    prop: PropertyInfo, given: Sequence[m.Value], answer: Any, where: str
) -> list[Any]:
    if not isinstance(answer, list) or len(answer) != len(given):
        _misfit(where, f"the {len(given)} values that were given", answer)
    if None in answer:
        _misfit(where, "a value", None)
    read = _one(prop)
    return [
        read_written(item, item.shape or prop.value_shape or ROOT_SHAPE, found, where)
        if isinstance(item, m.NodeData)
        else read(found, where)
        for item, found in zip(given, answer, strict=True)
    ]


def check_nodes(query: Any, answer: Any) -> None:
    """Whether the answer of a write is about the nodes that were to be written, as far as the query
    names them."""
    if not isinstance(answer, dict):
        return  # which the reader of the answer refuses
    match query:
        case m.CreateQuery(data=m.NodeData(id=str() as iri)) | m.UpdateQuery(target=m.NodeRef(iri)):
            if "id" in answer:  # else the reader of the answer refuses it
                _same_node(answer, iri)
        case m.DeleteQuery(target=tuple() as target) if all(
            isinstance(one, m.NodeRef) for one in target
        ):
            asked = {one.iri for one in target if isinstance(one, m.NodeRef)}
            for name in ("deleted", "failed"):
                for node in _nodes(answer.get(name), name):
                    if node.id not in asked:
                        raise AnswerError(
                            f"the answer has <{node.id[:200]}>, which was not to be deleted"
                        )


def read_deleted(query: m.DeleteQuery, answer: Any) -> DeleteResult:
    if not isinstance(answer, dict):
        raise AnswerError(f"a delete is answered with what it deleted, not with {shown(answer)}")
    count = answer.get("count")
    if type(count) is not int or count < 0:
        _misfit("count", "a number of nodes", count)
    found = DeleteResult(
        _nodes(answer.get("deleted"), "deleted"), count, _nodes(answer.get("failed"), "failed")
    )
    check_nodes(query, answer)
    return found


def read_graph_result(answer: Any) -> GraphResult:
    if not isinstance(answer, dict):
        raise AnswerError(f"a query of a graph is answered with an object, not {shown(answer)}")
    graph = answer.get("graph")
    return GraphResult(
        _node_reader(None)({"id": graph}, "graph"),
        _literal(bool, answer.get("changed"), "changed"),
    )


def _nodes(answer: Any, where: str) -> tuple[Node, ...]:
    if answer is None:
        return ()
    if not isinstance(answer, list):
        _misfit(where, "a list of nodes", answer)
    return tuple(_node_reader(None)(item, where) for item in answer)


# --- triples --------------------------------------------------------------------------------


def read_triples(answer: list[Any]) -> list[Triple]:
    return [
        Triple(
            _term(item, "subject"),
            _term(item, "predicate"),
            _object(item.get("object")),
            None if item.get("graph") is None else _term(item, "graph"),
        )
        for item in answer
    ]


def _term(triple: dict[str, Any], position: str) -> Node:
    found: Node = _node_reader(None)(triple.get(position), position)
    return found


def _object(answer: Any) -> Node | LiteralTerm:
    if _is_node(answer):
        node: Node = _node_reader(None)(answer, "object")
        return node
    if not isinstance(answer, dict):
        _misfit("object", "a node or a literal", answer)
    language = answer.get("language")
    return LiteralTerm(
        _literal(str, answer.get("value"), "object.value"),
        _node_reader(None)(answer.get("datatype"), "object.datatype"),
        None if language is None else _literal(str, language, "object.language"),
    )
