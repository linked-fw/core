"""The ontologies of a package, as `Package.register_ontologies()` records them."""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from types import ModuleType

from .errors import ShapeError
from .nodes import Node, is_prefix


@dataclass(frozen=True, slots=True, kw_only=True)
class OntologyDeclaration:
    """One ontology of a package."""

    #: Its name within the package: lowercase letters and digits, in words joined by `-` or `_`.
    name: str
    namespace: str
    #: The module with its terms.
    terms: ModuleType | Mapping[str, object]
    #: Its Turtle files, relative to the module that registers it.
    data: Sequence[str] | None = None
    #: A prefix for programs that use it. It is only a suggestion, see `suggested_prefixes()`.
    suggested_prefix: str | None = None


@dataclass(frozen=True, slots=True)
class OntologyRegistration:
    """A registered ontology."""

    package_name: str
    name: str
    namespace: str
    terms: Mapping[str, Node]
    files: tuple[Path, ...] = ()
    suggested_prefix: str | None = None

    def load(self) -> tuple[str, ...]:
        """The text of its Turtle files."""
        return tuple(file.read_text(encoding="utf-8") for file in self.files)


@dataclass(frozen=True, slots=True)
class SuggestedPrefix:
    """The prefix an ontology suggests for its namespace."""

    package_name: str
    name: str
    namespace: str
    prefix: str


_NAME = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*")
_registered: dict[tuple[str, str], OntologyRegistration] = {}


def register(
    package_name: str, ontologies: Iterable[OntologyDeclaration], module_file: str | None
) -> None:
    """Checks all of them before it registers one."""
    found: dict[str, OntologyRegistration] = {}
    for declared in ontologies:
        name, where = declared.name, f"register_ontologies() of {package_name}"
        if not isinstance(name, str) or not _NAME.fullmatch(name):
            raise ShapeError(
                f"{where}: {name!r} is not a valid ontology name; it has lowercase letters and "
                "digits, in words joined by - or _"
            )
        if name in found:
            raise ShapeError(f"{where}: the ontology name {name!r} is declared twice")
        if not isinstance(declared.namespace, str) or not declared.namespace:
            raise ShapeError(f"{where}: the ontology {name!r} has no namespace")
        prefix = declared.suggested_prefix
        if prefix is not None and (not prefix or not is_prefix(prefix)):
            raise ShapeError(f"{where}: the suggested prefix {prefix!r} of {name!r} is not valid")
        files: tuple[Path, ...] = ()
        if declared.data is not None:
            if isinstance(declared.data, str) or not declared.data:
                raise ShapeError(f"{where}: the data of {name!r} is a list of files")
            if module_file is None:
                raise ShapeError(f"{where}: pass __file__, which the data of {name!r} is beside")
            files = tuple(Path(module_file).parent / file for file in declared.data)
        terms = vars(declared.terms) if isinstance(declared.terms, ModuleType) else declared.terms
        nodes = {key: term for key, term in terms.items() if isinstance(term, Node)}
        found[name] = OntologyRegistration(
            package_name, name, declared.namespace, nodes, files, prefix
        )
    _registered.update({(package_name, name): entry for name, entry in found.items()})


def get_registered_ontologies() -> tuple[OntologyRegistration, ...]:
    """Every registered ontology, in the order they were registered."""
    return tuple(_registered.values())


def suggested_prefixes() -> tuple[SuggestedPrefix, ...]:
    """The prefixes that registered ontologies suggest. None of them is in use: a program chooses
    its own with `Prefix.load()`."""
    return tuple(
        SuggestedPrefix(entry.package_name, entry.name, entry.namespace, entry.suggested_prefix)
        for entry in _registered.values()
        if entry.suggested_prefix
    )
