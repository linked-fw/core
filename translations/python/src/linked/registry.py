"""Packages, and every declared shape by IRI."""

from __future__ import annotations

import re
import sys
from collections.abc import Generator, Iterable, Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass
from typing import TYPE_CHECKING, Self

from . import ontology
from ._json import utf16
from .errors import QueryError, ShapeError
from .metadata import ROOT_SHAPE, PropertyInfo, ShapeInfo
from .nodes import Node
from .ontology import OntologyDeclaration

if TYPE_CHECKING:
    from .catalog import ShapeCatalog
    from .shape import Shape

DEFAULT_BASE_URI = "https://linked.cm/"
CORE_PACKAGE = "@_linked/core"


@dataclass(frozen=True, slots=True)
class Package:
    """The package shapes belong to; its name and base URI make their IRIs.

    Name it once for a whole Python package, in its `__init__.py`:
    `__linked_package__ = Package("acme.inventory", base_uri="https://acme.example.org/")`.
    """

    name: str
    base_uri: str = DEFAULT_BASE_URI

    def __post_init__(self) -> None:
        if not self.slug:
            raise ShapeError(f"a package needs a name with letters or digits, got {self.name!r}")
        known = _packages.setdefault(self.name, self)
        if known.base_uri != self.base_uri:
            raise ShapeError(
                f"package {self.name!r} already has the base URI {known.base_uri}, "
                f"not {self.base_uri}"
            )

    def register_ontologies(
        self, ontologies: Iterable[OntologyDeclaration], module_file: str | None = None
    ) -> None:
        """Registers the ontologies of the package. `module_file` is `__file__` of the module that
        calls this, needed for ontologies with data. It loads nothing and adds no prefixes; the
        same name again replaces what was registered."""
        ontology.register(self.name, ontologies, module_file)

    @property
    def slug(self) -> str:
        unscoped = re.sub(r"^@[^/]*/", "", self.name)
        return re.sub(r"[^A-Za-z0-9]+", "-", unscoped).strip("-").lower()

    @property
    def iri(self) -> str:
        return f"{self.base_uri}pkg/{self.slug}"

    def shape_iri(self, shape_name: str) -> str:
        return f"{self.base_uri}shape/{self.slug}/{shape_name}"


_packages: dict[str, Package] = {}
_shapes: dict[str, type[Shape]] = {}


def package_named(name: str) -> Package:
    """The package declared with this name, or a new one with the default base URI."""
    return _packages.get(name) or Package(name)


def package_of_module(module_name: str) -> Package:
    """The package a module names with `__linked_package__`, itself or in a parent package.

    Without one it is the top-level Python package. A script has none: its module is `__main__`,
    and has another name when it is imported.
    """
    if module_name == "__main__":
        main = sys.modules.get(module_name)
        spec = getattr(main, "__spec__", None)  # of `python -m`
        if spec is not None and not hasattr(main, "__linked_package__"):
            module_name = spec.name
        elif not hasattr(main, "__linked_package__"):
            raise ShapeError(
                "a script has no name that the IRI of its shapes can be made of; say the package "
                'above them: __linked_package__ = "my-app"'
            )
    name = module_name
    while name:
        declared = getattr(sys.modules.get(name), "__linked_package__", None)
        if declared is not None:
            return declared if isinstance(declared, Package) else package_named(declared)
        name = name.rpartition(".")[0]
    return package_named(module_name.partition(".")[0].strip("_"))


# --- catalogs


_active: ContextVar[ShapeCatalog | None] = ContextVar("linked_catalog", default=None)


@contextmanager
def shape_catalog(catalog: ShapeCatalog | None) -> Generator[ShapeCatalog | None]:
    """A block in which shapes are looked up in a catalog: `with shape_catalog(draft):`.

    It is for code that finds shapes with `shape_by_iri()`, `find_shape()`, `shapes()` or
    `shapes_for_class()`; the innermost block counts, and `None` stands for the declared shapes.
    The block is of this thread and task only. A query keeps the shapes it was made with, inside
    and outside.
    """
    token = _active.set(catalog)
    try:
        yield catalog
    finally:
        _active.reset(token)


def active_shape_catalog() -> ShapeCatalog | None:
    """The catalog of the `shape_catalog()` block around this code."""
    return _active.get()


class CatalogIri(str):
    """The IRI of a shape or property of a catalog. The shapes of a query are known by their IRI,
    so this is how a query keeps to its catalog, wherever it goes."""

    __slots__ = ("catalog",)
    catalog: ShapeCatalog

    def __new__(cls, iri: str, catalog: ShapeCatalog) -> Self:
        self = super().__new__(cls, iri)
        self.catalog = catalog
        return self


def catalog_of(iri: str) -> ShapeCatalog | None:
    """The catalog an IRI is of. Plain ones are of the declared shapes."""
    return iri.catalog if isinstance(iri, CatalogIri) else None


def unknown_shape(iri: str, catalog: ShapeCatalog | None) -> QueryError:
    if catalog is not None:
        return QueryError(f"the shape <{iri}> is not in {catalog!r}")
    return QueryError(f"no shape <{iri}> is declared; import the module that has it")


# --- shapes


def register(iri: str, shape: type[Shape]) -> type[Shape] | None:
    """Gives the class it replaces: the same one, declared again, as when a module is reloaded."""
    if _active.get() is not None:
        raise ShapeError(
            f"{shape.__qualname__} is declared inside shape_catalog(), where only the shapes of "
            "the catalog are known; declare it, or import its module, outside"
        )
    known = _shapes.get(iri)
    if known is not None and _place(known) != _place(shape):
        raise ShapeError(
            f"{_place(shape)} and {_place(known)} are both the shape <{iri}>; "
            "give one of them another name (`name=`) or package (`package=`)"
        )
    _shapes[iri] = shape
    return known


def restore(iri: str, shape: type[Shape] | None) -> None:
    """Undoes a registration."""
    _shapes.pop(iri, None)
    if shape is not None:
        _shapes[iri] = shape


def _place(shape: type[Shape]) -> str:
    return f"{shape.__module__}.{shape.__qualname__}"


def shapes() -> Iterator[type[Shape]]:
    """Every declared shape, in the order of declaration; those of this library first."""
    return _all(_active.get())


def declared() -> Iterator[type[Shape]]:
    """As `shapes()`, also inside `shape_catalog()`."""
    return _all(None)


def _all(catalog: ShapeCatalog | None) -> Iterator[type[Shape]]:
    return iter(tuple((_shapes if catalog is None else catalog).values()))


def find_shape(iri: str | Node) -> type[Shape] | None:
    """The class declared for a shape IRI, if there is one."""
    catalog = _active.get()
    return (_shapes if catalog is None else catalog).get(str(iri))


def shape_by_iri(iri: str | Node) -> type[Shape]:
    """The class declared for a shape IRI. An error when there is none."""
    shape = find_shape(iri)
    if shape is None:
        raise unknown_shape(str(iri), _active.get())
    return shape


def shape_of(iri: str) -> type[Shape]:
    """The class for a shape IRI of a query: of the catalog of the IRI, whatever is active."""
    catalog = catalog_of(iri)
    shape = (_shapes if catalog is None else catalog._shapes).get(iri)
    if shape is None:
        raise unknown_shape(iri, catalog)
    return shape


def is_known(iri: str) -> bool:
    catalog = catalog_of(iri)
    return iri in (_shapes if catalog is None else catalog._shapes)


def shape_info(iri: str) -> ShapeInfo:
    return shape_of(iri).__shape__


def owner_of(prop: PropertyInfo) -> str:
    """The IRI of the shape that declares a property."""
    catalog = catalog_of(prop.id)
    if catalog is None:
        return prop.id.rpartition(".")[0]
    return catalog._owners[prop.id]


# --- packages


def is_built_in(shape: type[Shape]) -> bool:
    return shape.__module__.rpartition(".")[0] == __package__ and catalog_of(shape.__iri__) is None


def is_in_package(shape: type[Shape]) -> bool:
    """Whether the shape counts for a package. Others that claim the core package do not."""
    return is_built_in(shape) or shape.__shape__.package != CORE_PACKAGE


def packages() -> tuple[Package, ...]:
    """The packages that have shapes, by name."""
    names = {shape.__shape__.package for shape in declared() if is_in_package(shape)}
    return tuple(package_named(name) for name in sorted(names, key=utf16))


def shapes_of(package: Package | str) -> tuple[type[Shape], ...]:
    """The shapes of a package, by IRI."""
    name = package.name if isinstance(package, Package) else package
    found = (s for s in declared() if is_in_package(s) and s.__shape__.package == name)
    return tuple(sorted(found, key=lambda shape: utf16(shape.__iri__)))


# --- hierarchy


def super_shapes(shape: type[Shape]) -> tuple[type[Shape], ...]:
    """The shapes a shape extends, nearest first, up to `Shape`."""
    return tuple(cls for cls in shape.__mro__[1:] if "__shape_options__" in cls.__dict__)


def line_of(iri: str) -> Iterator[str]:
    """The IRIs of a shape and of those it extends, nearest first. Of a shape in a catalog the
    last can be one that the catalog does not have."""
    yield iri
    catalog = catalog_of(iri) or _active.get()
    shape = (_shapes if catalog is None else catalog._shapes).get(iri)
    if shape is None:
        if catalog is not None:
            raise unknown_shape(iri, catalog)
        return
    line = (shape, *super_shapes(shape))
    yield from (above.__iri__ for above in line[1:])
    if catalog is not None:
        yield from (catalog._beyond[one.__iri__] for one in line if one.__iri__ in catalog._beyond)


def sub_shapes(shape: type[Shape]) -> tuple[type[Shape], ...]:
    """The shapes that extend a shape, those nearest to it first.

    `Shape` gives none, as in core: a shape that extends nothing else has no super-shape in the
    metadata.
    """
    if shape.__iri__ == ROOT_SHAPE:
        return ()
    found = [shape]
    every = tuple(_all(catalog_of(shape.__iri__)))
    for parent in found:  # grows on the way
        found += (child for child in every if parent in child.__bases__)
    return tuple(found[1:])


def is_sub_shape(iri: str, of: str) -> bool:
    """Whether a shape is another one, or extends it."""
    return issubclass(shape_of(iri), shape_of(of))


def shapes_for_class(target_class: str | Node) -> tuple[type[Shape], ...]:
    """The shapes with this target class, by IRI, without those that extend another of them."""
    return _targeting(target_class, shapes())


def _targeting(target_class: str | Node, among: Iterable[type[Shape]]) -> tuple[type[Shape], ...]:
    targeting = [shape for shape in among if target_of(shape) == str(target_class)]
    general = [
        shape
        for shape in targeting
        if not any(shape is not other and issubclass(shape, other) for other in targeting)
    ]
    return tuple(sorted(general, key=lambda shape: utf16(shape.__iri__)))


def shape_for_class(relation: PropertyInfo) -> str | None:
    """The shape a relation with only a class reads its members as."""
    assert relation.class_ is not None
    found = _targeting(relation.class_, _all(catalog_of(relation.id)))
    return found[0].__iri__ if found else None


def target_of(shape: type[Shape]) -> str | None:
    # Read from the declarations, so a shape that is not complete yet does no harm here.
    for ancestor in shape.__mro__:
        options = ancestor.__dict__.get("__shape_options__")
        if options is not None and options.target_class is not None:
            return str(options.target_class)
    return None
