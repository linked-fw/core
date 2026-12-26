"""What a shape says, as plain immutable data. `Person.__shape__` gives it.

`to_data()` writes it the way the wire contract's `shapes.json` does.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date, datetime
from functools import cached_property
from typing import TYPE_CHECKING, TypeAlias

from ._json import Json, date_text
from .nodes import Node
from .ontologies import rdf, shacl
from .paths import Path, path_data

if TYPE_CHECKING:
    from .properties import Declared

ROOT_SHAPE = "https://linked.cm/shape/core/Shape"
LIST_SHAPE = "https://linked.cm/shape/core/List"

#: A value a shape can name: a literal, or a node.
Term: TypeAlias = "str | bool | int | float | Node"

NODE_KINDS = frozenset({shacl.IRI, shacl.BlankNode, shacl.BlankNodeOrIRI})


_LINE_ENDS = {"\n": "n", "\r": "r", "\u2028": "u2028", "\u2029": "u2029"}


@dataclass(frozen=True, slots=True, kw_only=True)
class PropertyInfo:
    """One property of a shape: a SHACL property shape."""

    id: str
    label: str
    path: Path
    name: str | None = None
    description: str | None = None
    min_count: int | None = None
    max_count: int | None = None
    datatype: Node | None = None
    node_kind: Node | None = None
    class_: Node | None = None
    value_shape: str | None = None
    contains: bool = False
    is_list: bool = False
    list_member_kind: Node | None = None
    in_: tuple[Term, ...] | None = None
    equals: Node | None = None
    disjoint: Node | None = None
    less_than: Node | None = None
    less_than_or_equals: Node | None = None
    has_value: Term | None = None
    min_inclusive: float | None = None
    max_inclusive: float | None = None
    min_exclusive: float | None = None
    max_exclusive: float | None = None
    min_length: int | None = None
    max_length: int | None = None
    pattern: str | None = None
    pattern_flags: str = ""
    default_value: Term | date | datetime | None = None
    sort_by: Path | None = None
    order: float | None = None
    group: Node | None = None
    display_rank: float | None = None
    display_hidden: bool | None = None
    deactivated: bool | None = None
    # No option of a declaration; for metadata that is made as data.
    message: tuple[str, ...] = ()
    severity: Node | None = None
    flags: str | None = None
    language_in: tuple[str, ...] | None = None
    unique_lang: bool | None = None
    qualified_min_count: int | None = None
    #: The ids of properties that the values have in turn (`sh:property`).
    properties: tuple[str, ...] = ()
    #: The attribute of the class, and the Python type of one value. Not part of the metadata.
    attribute: str = field(default="", compare=False)
    python_type: type = field(default=object, compare=False)
    #: What the annotation says, for shapes that declare it again; not there in data.
    declared: Declared | None = field(default=None, compare=False, repr=False)

    @property
    def pattern_source(self) -> str | None:
        """The pattern as JavaScript, which reads it, writes it back: with `/` and the ends of
        lines escaped."""
        if self.pattern is None:
            return None
        text, escaped, in_class = [], False, False
        for char in self.pattern:
            if char in _LINE_ENDS:
                text.append(_LINE_ENDS[char] if escaped else f"\\{_LINE_ENDS[char]}")
            elif char == "/" and not escaped and not in_class:
                text.append("\\/")
            else:
                text.append(char)
            if not escaped and char in "[]":
                in_class = char == "["
            escaped = char == "\\" and not escaped
        return "".join(text) or "(?:)"

    @property
    def shacl_flags(self) -> str:
        """The flags SHACL has for the pattern: those stated, or those of the pattern it knows."""
        return self.flags or "".join(flag for flag in "ims" if flag in self.pattern_flags)

    @property
    def is_single(self) -> bool:
        """Whether the property reads as one value rather than a set."""
        return self.max_count is not None and self.max_count <= 1

    @property
    def is_literal(self) -> bool:
        if self.node_kind is not None:
            return self.node_kind == shacl.Literal
        return self.datatype is not None and self.value_shape is None and self.class_ is None

    @property
    def is_relation(self) -> bool:
        """Whether its values are read as nodes. One of unknown kind is so when it is a set."""
        if self.datatype is not None or self.node_kind in (shacl.Literal, shacl.BlankNodeOrLiteral):
            return bool(self.datatype is None and (self.value_shape or self.class_))
        if self.node_kind in NODE_KINDS or self.value_shape or self.class_:
            return True
        return not self.is_single

    @property
    def is_open(self) -> bool:
        """Whether its values can be nodes and literals."""
        if self.node_kind is None:
            return not (self.value_shape or self.class_ or self.datatype)
        return self.node_kind in (shacl.IRIOrLiteral, shacl.BlankNodeOrLiteral)

    @property
    def is_match(self) -> bool:
        """Whether it stands for the nodes of `Shape.match()`."""
        return not self.id

    def to_data(self) -> dict[str, Json]:
        data: dict[str, Json] = {
            "id": self.id,
            "label": self.label,
            "path": path_data(self.path),
            "name": self.name or None,
            "description": self.description or None,
            "minCount": self.min_count,
            "maxCount": self.max_count,
            "datatype": _ref(self.datatype),
            "nodeKind": _ref(self.node_kind),
            "class": _ref(self.class_),
            "valueShape": _ref(self.value_shape),
            "contains": self.contains or None,
            "list": self.is_list or None,
            "listMemberKind": _ref(self.list_member_kind),
            "in": None if self.in_ is None else [_term(term) for term in self.in_],
            "equalsConstraint": _ref(self.equals),
            "disjoint": _ref(self.disjoint),
            "lessThan": _ref(self.less_than),
            "lessThanOrEquals": _ref(self.less_than_or_equals),
            "hasValueConstraint": _term(self.has_value),
            "minInclusive": self.min_inclusive,
            "maxInclusive": self.max_inclusive,
            "minExclusive": self.min_exclusive,
            "maxExclusive": self.max_exclusive,
            "minLength": self.min_length,
            "maxLength": self.max_length,
            "pattern": self.pattern_source,
            "patternFlags": self.pattern_flags or None,
            "defaultValue": _term(self.default_value),
            "sortBy": None if self.sort_by is None else path_data(self.sort_by),
            "order": self.order,
            "group": _ref(self.group),
            "displayRank": self.display_rank,
            "displayHidden": self.display_hidden,
            "deactivated": self.deactivated,
            "message": self.message or None,
            "severity": _ref(self.severity),
            "flags": self.flags or None,
            "languageIn": self.language_in,
            "uniqueLang": self.unique_lang,
            "qualifiedMinCount": self.qualified_min_count,
            "properties": [_ref(id_) for id_ in self.properties] or None,
        }
        return {key: value for key, value in data.items() if value is not None}


#: The types of a node, a property every shape has beside its own (`Person.types()`).
TYPES = PropertyInfo(id=f"{ROOT_SHAPE}.$type", label="$type", path=rdf.type)


def every_node_of(shape: ShapeInfo) -> PropertyInfo:
    """What leads to all nodes of a shape from any node: no property, but written as a relation."""
    label = f"match({shape.name})"
    return PropertyInfo(id="", label=label, path=rdf.type, value_shape=shape.id)


@dataclass(frozen=True, kw_only=True)
class ShapeInfo:
    """A shape: a SHACL node shape."""

    id: str
    name: str
    package: str
    #: Own properties, in the order they are declared.
    properties: tuple[PropertyInfo, ...]
    #: The shape this one extends; `None` for the root and for direct children of the root.
    parent: ShapeInfo | None = field(default=None, repr=False)
    target_class: Node | None = None
    description: str | None = None
    closed: bool | None = None
    ignored_properties: tuple[Node, ...] = ()
    dependent: bool = False
    shared_target_class: bool = False
    # No option of a class; for shapes that are made as data, with `dataclasses.replace(...)`.
    #: `sh:name`, a name for people. `name` is that of the shape itself.
    display_name: str | None = None
    target_subjects_of: tuple[Node, ...] = ()
    deactivated: bool | None = None
    message: tuple[str, ...] = ()
    severity: Node | None = None
    #: The IRIs of shapes: all of them, exactly one of them, or not that one.
    and_shapes: tuple[str, ...] = ()
    xone_shapes: tuple[str, ...] = ()
    not_shape: str | None = None
    root: ShapeInfo | None = field(default=None, repr=False)

    def lineage(self) -> Iterator[ShapeInfo]:
        """This shape, its ancestors, and the root shape last."""
        shape: ShapeInfo | None = self
        while shape is not None:
            yield shape
            shape = shape.parent
        if self.root is not None:
            yield self.root

    @cached_property
    def _by_label(self) -> dict[str, PropertyInfo]:
        found: dict[str, PropertyInfo] = {}
        for shape in self.lineage():
            for prop in shape.properties:
                found.setdefault(prop.label, prop)
        return found

    @property
    def all_properties(self) -> tuple[PropertyInfo, ...]:
        """Every property by label once, own first, then those of the ancestors."""
        return tuple(self._by_label.values())

    @cached_property
    def by_attribute(self) -> dict[str, PropertyInfo]:
        """The properties by the name of the attribute that declares them."""
        return {prop.attribute: prop for prop in reversed(self.all_properties)}

    @property
    def labels(self) -> tuple[str, ...]:
        return tuple(self._by_label)

    def find(self, label: str, *, inherited: bool = True) -> PropertyInfo | None:
        """The property with this label, own or inherited."""
        if not inherited:
            return next((prop for prop in self.properties if prop.label == label), None)
        return TYPES if label == TYPES.label else self._by_label.get(label)

    def to_data(self) -> dict[str, Json]:
        data: dict[str, Json] = {
            "id": self.id,
            "name": self.name,
            "package": self.package,
            "description": self.description or None,
            "targetClass": _ref(self.target_class),
            "extends": _ref(self.parent.id if self.parent else None),
            "closed": self.closed,
            "ignoredProperties": [_ref(node) for node in self.ignored_properties] or None,
            "dependent": self.dependent or None,
            "sharedTargetClass": self.shared_target_class or None,
            "displayName": self.display_name or None,
            "targetSubjectsOf": [_ref(node) for node in self.target_subjects_of] or None,
            "deactivated": self.deactivated,
            "message": self.message or None,
            "severity": _ref(self.severity),
            "andShapes": [_ref(iri) for iri in self.and_shapes] or None,
            "xoneShapes": [_ref(iri) for iri in self.xone_shapes] or None,
            "notShape": _ref(self.not_shape),
            "propertyShapes": [prop.to_data() for prop in self.properties],
            "labels": self.labels,
        }
        return {key: value for key, value in data.items() if value is not None}


def _ref(node: Node | str | None) -> Json:
    return None if node is None else {"id": str(node)}


def _term(term: Term | date | None) -> Json:
    if isinstance(term, Node):
        return _ref(term)
    if isinstance(term, date):
        from ._values import moment

        return {"@date": date_text(moment(term))}
    return term
