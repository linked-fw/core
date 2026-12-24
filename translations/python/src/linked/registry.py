"""Packages, and every declared shape by IRI."""

from __future__ import annotations

import re
import sys
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from typing import TYPE_CHECKING

from . import ontology
from ._json import utf16
from .errors import QueryError, ShapeError
from .metadata import ROOT_SHAPE, ShapeInfo
from .nodes import Node
from .ontology import OntologyDeclaration

if TYPE_CHECKING:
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


def register(iri: str, shape: type[Shape]) -> type[Shape] | None:
    """Gives the class it replaces: the same one, declared again, as when a module is reloaded."""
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
    return iter(tuple(_shapes.values()))


def find_shape(iri: str | Node) -> type[Shape] | None:
    """The class declared for a shape IRI, if there is one."""
    return _shapes.get(str(iri))


def shape_by_iri(iri: str | Node) -> type[Shape]:
    """The class declared for a shape IRI. An error when there is none."""
    shape = find_shape(iri)
    if shape is None:
        raise QueryError(f"no shape <{iri}> is declared; import the module that has it")
    return shape


def shape_info(iri: str) -> ShapeInfo:
    return shape_by_iri(iri).__shape__


# --- packages


def is_built_in(shape: type[Shape]) -> bool:
    return shape.__module__.rpartition(".")[0] == __package__


def is_in_package(shape: type[Shape]) -> bool:
    """Whether the shape counts for a package. Others that claim the core package do not."""
    return is_built_in(shape) or shape.__shape__.package != CORE_PACKAGE


def packages() -> tuple[Package, ...]:
    """The packages that have shapes, by name."""
    names = {shape.__shape__.package for shape in shapes() if is_in_package(shape)}
    return tuple(package_named(name) for name in sorted(names, key=utf16))


def shapes_of(package: Package | str) -> tuple[type[Shape], ...]:
    """The shapes of a package, by IRI."""
    name = package.name if isinstance(package, Package) else package
    found = (s for s in shapes() if is_in_package(s) and s.__shape__.package == name)
    return tuple(sorted(found, key=lambda shape: utf16(shape.__iri__)))


# --- hierarchy


def super_shapes(shape: type[Shape]) -> tuple[type[Shape], ...]:
    """The shapes a shape extends, nearest first, up to `Shape`."""
    return tuple(cls for cls in shape.__mro__[1:] if "__shape_options__" in cls.__dict__)


def sub_shapes(shape: type[Shape]) -> tuple[type[Shape], ...]:
    """The shapes that extend a shape, those nearest to it first.

    `Shape` gives none, as in core: a shape that extends nothing else has no super-shape in the
    metadata.
    """
    if shape.__iri__ == ROOT_SHAPE:
        return ()
    found = [shape]
    for parent in found:  # grows on the way
        found += (child for child in shapes() if parent in child.__bases__)
    return tuple(found[1:])


def is_sub_shape(iri: str, of: str) -> bool:
    """Whether a shape is another one, or extends it."""
    return issubclass(shape_by_iri(iri), shape_by_iri(of))


def shapes_for_class(target_class: str | Node) -> tuple[type[Shape], ...]:
    """The shapes with this target class, by IRI, without those that extend another of them."""
    targeting = [shape for shape in shapes() if _target_of(shape) == str(target_class)]
    general = [
        shape
        for shape in targeting
        if not any(shape is not other and issubclass(shape, other) for other in targeting)
    ]
    return tuple(sorted(general, key=lambda shape: utf16(shape.__iri__)))


def shape_for_class(class_iri: str) -> str | None:
    """The shape a relation with only a class reads its members as."""
    found = shapes_for_class(class_iri)
    return found[0].__iri__ if found else None


def _target_of(shape: type[Shape]) -> str | None:
    # Read from the declarations, so a shape that is not complete yet does no harm here.
    for ancestor in shape.__mro__:
        options = ancestor.__dict__.get("__shape_options__")
        if options is not None and options.target_class is not None:
            return str(options.target_class)
    return None
