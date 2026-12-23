"""What a shape says, as plain immutable data. `Person.__shape__` gives it.

`to_data()` writes it the way the wire contract's `shapes.json` does.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date, datetime
from functools import cached_property
from typing import TypeAlias

from ._json import Json
from .nodes import Node, rdf, sh
from .paths import Path, path_data

ROOT_SHAPE = "https://linked.cm/shape/core/Shape"
LIST_SHAPE = "https://linked.cm/shape/core/List"

#: A value a shape can name: a literal, or a node.
Term: TypeAlias = "str | bool | int | float | Node"

NODE_KINDS = frozenset({sh.IRI, sh.BlankNode, sh.BlankNodeOrIRI})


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
    in_: tuple[Term, ...] = ()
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
    default: Term | date | datetime | None = None
    sort_by: Path | None = None
    order: float | None = None
    group: Node | None = None
    display_rank: float | None = None
    display_hidden: bool | None = None
    deactivated: bool | None = None
    #: The attribute of the class, and the Python type of one value. Not part of the metadata.
    attribute: str = field(default="", compare=False)
    python_type: type = field(default=object, compare=False)

    @property
    def is_single(self) -> bool:
        """Whether the property reads as one value rather than a set."""
        return self.max_count is not None and self.max_count <= 1

    @property
    def is_literal(self) -> bool:
        if self.node_kind is not None:
            return self.node_kind == sh.Literal
        return self.datatype is not None and self.value_shape is None and self.class_ is None

    @property
    def is_relation(self) -> bool:
        """Whether its values are read as nodes. One of unknown kind is so when it is a set."""
        if self.node_kind in NODE_KINDS or self.value_shape or self.class_:
            return True
        return not self.is_literal and not self.is_single

    def to_data(self) -> dict[str, Json]:
        data: dict[str, Json] = {
            "id": self.id,
            "label": self.label,
            "path": path_data(self.path),
            "name": self.name,
            "description": self.description,
            "minCount": self.min_count,
            "maxCount": self.max_count,
            "datatype": _ref(self.datatype),
            "nodeKind": _ref(self.node_kind),
            "class": _ref(self.class_),
            "valueShape": _ref(self.value_shape),
            "contains": self.contains or None,
            "list": self.is_list or None,
            "listMemberKind": _ref(self.list_member_kind),
            "in": [_term(term) for term in self.in_] or None,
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
            "pattern": self.pattern,
            "patternFlags": self.pattern_flags or None,
            "defaultValue": _term(self.default),
            "sortBy": None if self.sort_by is None else path_data(self.sort_by),
            "order": self.order,
            "group": _ref(self.group),
            "displayRank": self.display_rank,
            "displayHidden": self.display_hidden,
            "deactivated": self.deactivated,
        }
        return {key: value for key, value in data.items() if value is not None}


#: The types of a node, a property every shape has beside its own (`Person.types()`).
TYPES = PropertyInfo(id=f"{ROOT_SHAPE}.$type", label="$type", path=rdf.type)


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
    closed: bool = False
    ignored_properties: tuple[Node, ...] = ()
    dependent: bool = False
    shared_target_class: bool = False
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

    def find(self, label: str) -> PropertyInfo | None:
        """The property with this label, own or inherited."""
        return TYPES if label == TYPES.label else self._by_label.get(label)

    def to_data(self) -> dict[str, Json]:
        data: dict[str, Json] = {
            "id": self.id,
            "name": self.name,
            "package": self.package,
            "description": self.description,
            "targetClass": _ref(self.target_class),
            "extends": _ref(self.parent.id if self.parent else None),
            "closed": self.closed or None,
            "ignoredProperties": [_ref(node) for node in self.ignored_properties] or None,
            "dependent": self.dependent or None,
            "sharedTargetClass": self.shared_target_class or None,
            "propertyShapes": [prop.to_data() for prop in self.properties],
            "labels": self.labels,
        }
        return {key: value for key, value in data.items() if value is not None}


def _ref(node: Node | str | None) -> Json:
    return None if node is None else {"id": str(node)}


def _term(term: Term | date | None) -> Json:
    if isinstance(term, Node):
        return _ref(term)
    return term.isoformat() if isinstance(term, date) else term
