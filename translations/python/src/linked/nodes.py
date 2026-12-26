"""Nodes, namespaces and the prefixes that shorten IRIs."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Mapping, Set
from dataclasses import dataclass

from .errors import QueryError, UnknownPrefixError

_ABSOLUTE_IRI = re.compile(r'[A-Za-z][A-Za-z0-9+.\-]*:[^\s\ufeff<>"{}|^`\\]*')


@dataclass(frozen=True, slots=True)
class Node:
    """A node of the graph, by IRI. The IRI is used as it is; prefixes are not expanded."""

    id: str

    def __post_init__(self) -> None:
        if not isinstance(self.id, str) or not self.id:
            raise QueryError(f"Node() takes the IRI of a node, got {self.id!r}")

    def __str__(self) -> str:
        return self.id


def create_name_space(namespace: str) -> Callable[[str], Node]:
    """A function from a name to the node with that name in a namespace.

    `ns = create_name_space("https://schema.org/")`, then `Person = ns("Person")`. A module with a
    constant per term is an ontology module, as those in `linked.ontologies`.
    """

    def ns(term: str) -> Node:
        return Node(namespace + term)

    return ns


class Prefix:
    """The prefixes of this program: `Prefix.load({"schema": "https://schema.org/"})`.

    They are used wherever a string may be a prefixed name (`"schema:name"`). There are none at
    first, and a name with an unknown prefix is an `UnknownPrefixError`. A `map` given to a method
    is used instead of them.
    """

    # The later of two prefixes of one namespace is the one that names are written with. A map is
    # replaced as a whole, so a thread never reads one that is half changed.
    _namespaces: Mapping[str, str] = {}

    @classmethod
    def load(cls, map: Mapping[str, str]) -> None:
        """Replaces all prefixes."""
        for prefix, namespace in map.items():
            if not is_prefix(prefix):
                raise QueryError(f"Prefix.load(): {prefix!r} is not a valid prefix")
            if not isinstance(namespace, str) or not namespace:
                raise QueryError(f"Prefix.load(): the namespace of {prefix!r} must be an IRI")
        cls._namespaces = dict(map)

    @classmethod
    def add(cls, prefix: str, namespace: str) -> None:
        cls.load({**cls._namespaces, prefix: namespace})

    @classmethod
    def delete(cls, prefix: str) -> None:
        cls._namespaces = {name: ns for name, ns in cls._namespaces.items() if name != prefix}

    @classmethod
    def clear(cls) -> None:
        cls._namespaces = {}

    @classmethod
    def to_map(cls) -> dict[str, str]:
        """A copy of the prefixes."""
        return dict(cls._namespaces)

    @classmethod
    def get_full_uri(cls, prefix: str, map: Mapping[str, str] | None = None) -> str | None:
        """The namespace of a prefix."""
        return (cls._namespaces if map is None else map).get(prefix)

    @classmethod
    def to_full(cls, name: str, map: Mapping[str, str] | None = None) -> str:
        """The IRI a string stands for: itself, or a prefixed name written out."""
        if cls.is_full_iri(name):
            return name
        # The local name may have colons itself.
        prefix, colon, local = name.partition(":")
        namespace = cls.get_full_uri(prefix, map) if colon else None
        if namespace is None:
            raise UnknownPrefixError(prefix, name)
        return namespace + local

    @classmethod
    def to_prefixed(cls, iri: str, map: Mapping[str, str] | None = None) -> str | None:
        """The prefixed name of an IRI, if a prefix fits and the rest is a name."""
        known = cls._namespaces if map is None else map
        for namespace, prefix in {ns: prefix for prefix, ns in known.items()}.items():
            if iri.startswith(namespace):
                local = iri[len(namespace) :]
                return f"{prefix}:{local}" if _LOCAL_NAME.fullmatch(local) else None
        return None

    @classmethod
    def to_prefixed_if_possible(cls, iri: str, map: Mapping[str, str] | None = None) -> str:
        """The prefixed name of an IRI, or the IRI."""
        return cls.to_prefixed(iri, map) or iri

    @staticmethod
    def is_full_iri(text: str) -> bool:
        """Whether a string is an IRI rather than a prefixed name."""
        prefix, colon, _ = text.partition(":")
        return "://" in text or bool(colon and prefix.lower() in _SCHEMES)


# With one of these before its first colon a string is an IRI, not a prefixed name.
_SCHEMES = frozenset({"http", "https", "urn", "mailto", "did", "file", "data"})
_PREFIX = re.compile(r"[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?")
_LOCAL_NAME = re.compile(r"(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?")


def is_prefix(text: object) -> bool:
    """Whether a text can be a prefix; the empty one can."""
    return isinstance(text, str) and (not text or _PREFIX.fullmatch(text) is not None)


def is_absolute_iri(text: object) -> bool:
    return isinstance(text, str) and _ABSOLUTE_IRI.fullmatch(text) is not None


def expand_target(text: str) -> str:
    """As `Prefix.to_full`, but plain ids and blank node labels (`_:b1`) stay as they are."""
    return text if ":" not in text or text.startswith("_:") else Prefix.to_full(text)


def graph_iris(graphs: Node | str | Iterable[Node | str]) -> tuple[str, ...]:
    """Checked graph names, one or several, repeats dropped."""
    if isinstance(graphs, (Node, str)) or not isinstance(graphs, Iterable):
        graphs = [graphs]
    if isinstance(graphs, Set):
        raise QueryError("a set of graphs has no fixed order; give a list")
    names = [graph.id if isinstance(graph, Node) else graph for graph in graphs]
    if not names:
        raise QueryError("name at least one graph")
    for name in names:
        if not is_absolute_iri(name):
            raise QueryError(f"a graph name is an absolute IRI, got {name!r}")
    return tuple(dict.fromkeys(names))
