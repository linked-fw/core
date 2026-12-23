"""Packages, and every declared shape by IRI."""

from __future__ import annotations

import re
import sys
from collections.abc import Iterator
from dataclasses import dataclass
from typing import TYPE_CHECKING

from .errors import QueryError, ShapeError
from .metadata import ShapeInfo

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

    Without one it is the top-level Python package.
    """
    name = module_name
    while name:
        declared = getattr(sys.modules.get(name), "__linked_package__", None)
        if declared is not None:
            return declared if isinstance(declared, Package) else package_named(declared)
        name = name.rpartition(".")[0]
    return package_named(module_name.partition(".")[0].strip("_"))


def register(iri: str, shape: type[Shape]) -> None:
    known = _shapes.get(iri)
    if known is not None and _place(known) != _place(shape):
        raise ShapeError(
            f"{_place(shape)} and {_place(known)} are both the shape <{iri}>; "
            "give one of them another name (`name=`) or package (`package=`)"
        )
    _shapes[iri] = shape


def unregister(iri: str) -> None:
    _shapes.pop(iri, None)


def _place(shape: type[Shape]) -> str:
    return f"{shape.__module__}.{shape.__qualname__}"


def shapes() -> Iterator[type[Shape]]:
    """Every declared shape, those of this library included."""
    return iter(tuple(_shapes.values()))


def shape_by_iri(iri: str) -> type[Shape]:
    """The class declared for a shape IRI."""
    try:
        return _shapes[iri]
    except KeyError:
        raise QueryError(f"no shape <{iri}> is declared; import the module that has it") from None


def shape_info(iri: str) -> ShapeInfo:
    return shape_by_iri(iri).__shape__


def is_sub_shape(iri: str, of: str) -> bool:
    """Whether a shape is another one, or extends it."""
    return issubclass(shape_by_iri(iri), shape_by_iri(of))


def shape_for_class(class_iri: str) -> str | None:
    """The shape a relation with only a class reads its members as: the least specific one
    that targets the class, by IRI when there are several."""
    targeting = {iri: shape for iri, shape in _shapes.items() if _target_of(shape) == class_iri}
    general = [
        iri
        for iri, shape in targeting.items()
        if not any(shape is not other and issubclass(shape, other) for other in targeting.values())
    ]
    return min(general, default=None)


def _target_of(shape: type[Shape]) -> str | None:
    # Read from the declarations, so a shape that is not complete yet does no harm here.
    for ancestor in shape.__mro__:
        options = ancestor.__dict__.get("__shape_options__")
        if options is not None and options.target_class is not None:
            return str(options.target_class)
    return None
