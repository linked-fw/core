"""Shape catalogs: queries on shapes that this program does not declare."""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Mapping
from dataclasses import replace
from keyword import iskeyword
from typing import Any, TypeAlias

from . import (
    metamodel,  # noqa: F401 - declares the shapes of core
    registry,
)
from ._calls import warn
from ._shape_reader import id_of, parent_of, read_shape
from .errors import ShapeError
from .metadata import PropertyInfo, ShapeInfo
from .nodes import Node
from .properties import Options, Property, problem_in_data
from .registry import CatalogIri
from .shape import TAKEN, Shape, class_of_data

#: A shape as data: JSON as core's `toWire()` and `ShapeInfo.to_data()` write it, or a `ShapeInfo`.
ShapeData: TypeAlias = "Mapping[str, Any] | ShapeInfo"


class ShapeCatalog(Mapping[str, Any]):
    """A set of shapes made from data, by IRI.

    There is one declared shape per IRI. A server for several projects, or several versions of
    one, has other properties under the same IRI, and makes a catalog of each:

    ```python
    draft = ShapeCatalog.from_(shapes, name="project-1#draft")
    tasks = draft["https://example.org/shape/Task"].select(["title", "assignee.name"]).exec()
    ```

    What `draft[iri]` gives is a shape class like any other, with the labels of its properties as
    attributes, and a query made with it keeps to this catalog. A catalog never changes. It also has
    core's own shapes, always as this library declares them; of the other declared shapes it has
    none.
    """

    def __init__(self) -> None:
        raise TypeError("a catalog is made with ShapeCatalog.from_(shapes)")

    @classmethod
    def from_(cls, shapes: Iterable[ShapeData], *, name: str | None = None) -> ShapeCatalog:
        """A catalog of these shapes. Of two with one IRI the last counts. `name` is for error
        messages."""
        catalog = object.__new__(cls)
        catalog.name = name
        if isinstance(shapes, Mapping):
            shapes = shapes.values()
        # Core's shapes, as this library has them.
        catalog._shapes = {
            shape.__iri__: shape for shape in registry.declared() if registry.is_built_in(shape)
        }
        catalog._owners = {}
        catalog._beyond = {}
        given = {id_of(data): data for data in shapes}
        for iri in given:
            catalog._add(iri, given)
        for iri in given:
            _warn_of_overrides(catalog._shapes[iri].__shape__)
        return catalog

    name: str | None
    _shapes: dict[str, type[Shape]]
    #: The shape that has a property, by the id of the property.
    _owners: dict[str, CatalogIri]
    #: Of a shape that extends one the catalog does not have, the IRI of that one.
    _beyond: dict[str, str]

    def _add(self, iri: str, given: Mapping[str, ShapeData]) -> None:
        """Adds a shape, after those it extends."""
        line: dict[str, ShapeData] = {}
        parent: str | None = iri
        while parent is not None and parent not in self._shapes and parent in given:
            if parent in line:
                raise ShapeError(f"the shape <{parent}> extends itself")
            line[parent] = given[parent]
            parent = parent_of(given[parent])
        if parent is not None and parent not in self._shapes:
            self._beyond[next(reversed(line))] = parent
            warn(
                f"{self!r} has <{next(reversed(line))}> without the shape <{parent}> that it "
                "extends, so without the properties and constraints of that one"
            )
        for data in reversed(line.values()):
            above = self._shapes.get(parent_of(data) or "")
            extended = None if above is None or above is Shape else above.__shape__
            shape = self._bound(data, extended)
            self._shapes[shape.id] = class_of_data(shape, above or Shape, _properties(shape))

    def _bound(self, data: ShapeData, parent: ShapeInfo | None) -> ShapeInfo:
        root = Shape.__shape__
        if isinstance(data, ShapeInfo):
            shape = replace(data, parent=parent, root=root)
        else:
            shape = read_shape(data, parent, root)
        iri = self._iri(shape.id)
        properties = tuple(self._bound_property(prop) for prop in shape.properties)
        self._owners.update((prop.id, iri) for prop in properties)
        return replace(shape, id=iri, properties=_with_attributes(properties, parent or root))

    def _bound_property(self, prop: PropertyInfo) -> PropertyInfo:
        value_shape = None if prop.value_shape is None else self._iri(prop.value_shape)
        return replace(prop, id=self._iri(prop.id), value_shape=value_shape)

    def _iri(self, iri: str) -> CatalogIri:
        return CatalogIri(iri, self)

    def __getitem__(self, iri: str | Node) -> Any:
        # `Any`, since only the data knows the properties.
        shape = self._shapes.get(str(iri))
        if shape is None:
            raise registry.unknown_shape(str(iri), self)
        return shape

    def get(self, iri: str | Node, default: Any = None) -> Any:
        return self._shapes.get(str(iri), default)

    def __contains__(self, iri: object) -> bool:
        return str(iri) in self._shapes

    def __iter__(self) -> Iterator[str]:
        return iter(self._shapes)

    def __len__(self) -> int:
        return len(self._shapes)

    def __eq__(self, other: object) -> bool:
        return self is other

    def __hash__(self) -> int:
        return id(self)

    def __repr__(self) -> str:
        name = "" if self.name is None else f" {self.name!r}"
        return f"<ShapeCatalog{name} of {len(self)} shapes>"


def _with_attributes(
    properties: tuple[PropertyInfo, ...], above: ShapeInfo
) -> tuple[PropertyInfo, ...]:
    """The attribute of a property is its label, with a `_` when Python or a shape uses the name."""
    used: set[str] = set(above.by_attribute)
    named = []
    for prop in properties:
        inherited = above.find(prop.label)
        attribute = inherited.attribute if inherited else prop.attribute or prop.label
        if not inherited:
            if attribute.startswith("_"):
                attribute = attribute.lstrip("_") + "_"
            while attribute in TAKEN or iskeyword(attribute) or attribute in used:
                attribute += "_"
            used.add(attribute)
        named.append(replace(prop, attribute=attribute))
    return tuple(named)


def _warn_of_overrides(shape: ShapeInfo) -> None:
    for prop in shape.properties:
        inherited = shape.parent.find(prop.label) if shape.parent else None
        problem = inherited and problem_in_data(shape, prop, inherited)
        if problem:
            warn(f"<{shape.id}>: {prop.label} overrides an inherited property: {problem}")


def _properties(shape: ShapeInfo) -> dict[str, Property]:
    return {prop.attribute: Property(Options(label=prop.label)) for prop in shape.properties}
