"""Shapes as Turtle: the same text for the same shapes, in whatever order (section 22)."""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator, Mapping
from datetime import datetime
from typing import Any

from . import _model as m
from . import registry
from ._json import date_text, number, utf16
from ._shape_data import AnyShape, checked, info_of, shape_data, single_owner_shapes
from .errors import ShapeError
from .literals import TypedLiteral
from .metadata import PropertyInfo, ShapeInfo
from .metamodel import NodeShape
from .nodes import is_absolute_iri, is_prefix
from .ontologies import linked_core, rdf, rdfs, shacl, xsd

_FIXED = {
    "core": linked_core.NAMESPACE,
    "rdf": rdf.NAMESPACE,
    "rdfs": rdfs.NAMESPACE,
    "sh": shacl.NAMESPACE,
    "xsd": xsd.NAMESPACE,
}
_LOCAL_NAME = re.compile(r"(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?")
_SURROGATE = re.compile("[\ud800-\udfff]")
_UNSAFE_IN_IRI = re.compile(r'[\ud800-\udfff\s\ufeff<>"{}|^`\\]')
_ESCAPES = str.maketrans(
    {
        "\\": "\\\\",
        '"': '\\"',
        "\n": "\\n",
        "\r": "\\r",
        "\t": "\\t",
        "\b": "\\b",
        "\f": "\\f",
    }
)
_NUMERIC = frozenset({xsd.integer, xsd.long, xsd.decimal, xsd.float, xsd.double})
_FIRST, _REST, _NIL = rdf.first.id, rdf.rest.id, rdf.nil.id


def shapes_to_turtle(
    shapes: Iterable[AnyShape],
    *,
    prefixes: Mapping[str, str] | None = None,
    own_namespace: str | None = None,
) -> str:
    """Shapes as SHACL in Turtle, for a file or a named graph.

    `prefixes` shorten IRIs, beside `core`, `rdf`, `rdfs`, `sh` and `xsd`; `own_namespace` gets
    the empty prefix. The text is the same for the same shapes and prefixes, so it can be
    compared and hashed.
    """
    writer = _Writer(prefixes, own_namespace)
    for info in _distinct(shapes):
        writer.add(shape_data(info, generated=False))
    return writer.text()


def single_owner_turtle(
    shapes: Iterable[AnyShape],
    *,
    prefixes: Mapping[str, str] | None = None,
    own_namespace: str | None = None,
) -> str | None:
    """What `shapes_to_turtle()` leaves out and a sync writes: the shapes that say that an owned
    node has one owner. `None` when nothing is owned. A shape without a target class gets none, as
    its instances cannot be named."""
    writer = _Writer(prefixes, own_namespace)
    for info in _distinct(shapes):
        for constraint in single_owner_shapes(info):
            generated = writer.add(checked(constraint))
            writer.state(info.id, linked_core.generatedShape.id, generated)
    return writer.text() if writer.blocks else None


def package_to_turtle(
    package: registry.Package | str, *, prefixes: Mapping[str, str] | None = None
) -> str | None:
    """All shapes of a package, whose own IRIs get the empty prefix. `None` without shapes."""
    if not isinstance(package, registry.Package):
        package = registry.package_named(package)
    shapes = registry.shapes_of(package)
    if not shapes:
        return None
    return shapes_to_turtle(shapes, prefixes=prefixes, own_namespace=package.shape_iri(""))


def _distinct(shapes: Iterable[AnyShape]) -> Iterable[ShapeInfo]:
    found: dict[str, ShapeInfo] = {}
    for info in map(info_of, shapes):
        if found.setdefault(info.id, info) != info:
            raise ShapeError(
                f"two different shapes, both named {info.name}, have the IRI <{info.id}>; "
                "give one of them another name or package"
            )
    return found.values()


class _Writer:
    def __init__(self, prefixes: Mapping[str, str] | None, own_namespace: str | None) -> None:
        self._prefixes = _prefix_table(prefixes or {}, own_namespace)
        self._longest_first = sorted(self._prefixes.items(), key=lambda entry: -len(entry[1]))
        #: The statements of each subject, as predicate IRI and text.
        self.blocks: dict[str, set[tuple[str, str]]] = {}

    def text(self) -> str:
        header = "".join(
            f"@prefix {name}: {_full(namespace)} .\n" for name, namespace in self._prefixes.items()
        )
        blocks = (
            f"\n{self._iri(subject)}\n  "
            + " ;\n  ".join(self._ordered(self.blocks[subject]))
            + " .\n"
            for subject in sorted(self.blocks, key=utf16)
        )
        return header + "".join(blocks)

    def add(self, shape: m.NodeData) -> str:
        """Writes a `NodeShape`, and gives the term for it."""
        return self._node(shape, NodeShape.__iri__)

    def state(self, subject: str, predicate: str, term: str) -> None:
        verb = "a" if predicate == rdf.type.id else self._iri(predicate)
        self.blocks.setdefault(subject, set()).add((predicate, f"{verb} {term}"))

    # --- nodes

    def _node(self, node: m.NodeData, shape: str) -> str:
        if node.id is None:
            return self._blank(node)
        target_class = registry.shape_info(shape).target_class
        assert target_class is not None
        self.state(node.id, rdf.type.id, self._iri(target_class.id))
        for predicate, term in self._statements(node):
            self.state(node.id, predicate, term)
        return self._iri(node.id)

    def _blank(self, node: m.NodeData) -> str:
        items = _blank_list(node)
        if items is not None:
            return f"( {' '.join(self._term(value, prop) for prop, value in items)} )"
        statements = {
            (predicate, f"{self._iri(predicate)} {term}")
            for predicate, term in self._statements(node)
        }
        return f"[ {' ; '.join(self._ordered(statements))} ]"

    def _statements(self, node: m.NodeData) -> Iterator[tuple[str, str]]:
        for prop, value in node.values:
            predicate = str(prop.path)
            if not isinstance(value, m.ValueList):
                yield predicate, self._term(value, prop)
            elif prop.is_list:
                yield predicate, self._list(f"{node.id}.{prop.label}", value, prop)
            else:
                for item in value.items:
                    yield predicate, self._term(item, prop)

    def _list(self, base: str, members: m.ValueList, prop: PropertyInfo) -> str:
        rest = self._iri(_NIL)
        for index, member in reversed(tuple(enumerate(members.items))):
            cell = f"{base}.{index}"
            self.state(cell, rdf.type.id, self._iri(rdf.List.id))
            self.state(cell, _FIRST, self._term(member, prop))
            self.state(cell, _REST, rest)
            rest = self._iri(cell)
        return rest

    @staticmethod
    def _ordered(statements: Iterable[tuple[str, str]]) -> list[str]:
        def key(statement: tuple[str, str]) -> tuple[bool, bytes, bytes]:
            predicate, text = statement
            return predicate != rdf.type.id, utf16(predicate), utf16(text)

        return [text for _, text in sorted(statements, key=key)]

    # --- terms

    def _term(self, value: m.Value, prop: PropertyInfo) -> str:
        match value:
            case m.NodeRef(iri):
                return self._iri(iri)
            case m.NodeData(shape):
                return self._node(value, shape or prop.value_shape or "")
            case m.Constant(str() as text):
                return self._literal(text)
            case m.Constant(bool() as truth):
                return self._literal("true" if truth else "false", xsd.boolean.id)
            case m.Constant(datetime() as moment):
                return self._literal(date_text(moment), xsd.dateTime.id)
            case m.Constant(TypedLiteral() as literal):
                return self._literal(literal.text, literal.datatype.id)
            case m.Constant(int() | float() as amount):
                datatype = prop.datatype
                if datatype not in _NUMERIC:
                    datatype = xsd.integer if float(amount).is_integer() else xsd.double
                assert datatype is not None
                return self._literal(number(amount), datatype.id)
            case _:
                raise AssertionError(value)

    def _literal(self, text: str, datatype: str | None = None) -> str:
        if _SURROGATE.search(text):
            raise ShapeError(f"{text!r} has half a character, which Turtle cannot hold")
        literal = f'"{text.translate(_ESCAPES)}"'
        return f"{literal}^^{self._iri(datatype)}" if datatype else literal

    def _iri(self, iri: str) -> str:
        for name, namespace in self._longest_first:
            if iri.startswith(namespace) and _LOCAL_NAME.fullmatch(iri, len(namespace)):
                return f"{name}:{iri[len(namespace) :]}"
        return _full(iri)


def _full(iri: str) -> str:
    if _UNSAFE_IN_IRI.search(iri):
        raise ShapeError(f"<{iri}> has characters that an IRI in Turtle cannot have")
    return f"<{iri}>"


def _prefix_table(prefixes: Mapping[str, str], own_namespace: str | None) -> dict[str, str]:
    """All prefixes, by name."""
    table = dict(_FIXED)
    for name, namespace in prefixes.items():
        if not is_prefix(name):
            raise ShapeError(f"{name!r} cannot be a prefix in Turtle")
        if table.setdefault(name, namespace) != namespace:
            raise ShapeError(f"the prefix {name!r} is always <{table[name]}>")
    if own_namespace is not None:
        table[""] = own_namespace
    for namespace in table.values():
        if not is_absolute_iri(namespace):
            raise ShapeError(f"a prefix stands for an absolute IRI, got {namespace!r}")
    return dict(sorted(table.items()))


def _blank_list(node: m.NodeData) -> list[tuple[PropertyInfo, m.Value]] | None:
    """The members of a list whose cells are all blank nodes; `None` for any other node."""
    items = []
    cell: Any = node
    while cell != m.NodeRef(_NIL):
        if not isinstance(cell, m.NodeData) or cell.id is not None:
            return None
        parts = {str(prop.path): (prop, value) for prop, value in cell.values}
        if parts.keys() != {_FIRST, _REST}:
            return None
        items.append(parts[_FIRST])
        cell = parts[_REST][1]
    return items
