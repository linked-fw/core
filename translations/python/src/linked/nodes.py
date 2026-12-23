"""Nodes, namespaces and the prefixes that shorten IRIs."""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass

from .errors import QueryError

#: Prefix to namespace, used wherever a string may be a prefixed name (`"ex:p1"`).
#: Empty at first: add the prefixes of your data.
prefixes: dict[str, str] = {}

# With one of these before its first colon a string is an IRI, not a prefixed name.
_SCHEMES = frozenset({"http", "https", "urn", "mailto", "did", "file", "data"})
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


class Namespace:
    """Makes nodes of one namespace: `ex = Namespace("https://example.org/")`, then `ex.name`.

    `ex["some-name"]` is for names that are no Python identifiers.
    """

    __slots__ = ("_base",)

    def __init__(self, base: str) -> None:
        self._base = base

    def __getattr__(self, name: str) -> Node:
        if name.startswith("__"):
            raise AttributeError(name)
        return Node(self._base + name)

    def __getitem__(self, name: str) -> Node:
        return Node(self._base + name)

    def __str__(self) -> str:
        return self._base

    def __repr__(self) -> str:
        return f"Namespace({self._base!r})"


rdf = Namespace("http://www.w3.org/1999/02/22-rdf-syntax-ns#")
rdfs = Namespace("http://www.w3.org/2000/01/rdf-schema#")
xsd = Namespace("http://www.w3.org/2001/XMLSchema#")
sh = Namespace("http://www.w3.org/ns/shacl#")


def is_absolute_iri(text: object) -> bool:
    return isinstance(text, str) and _ABSOLUTE_IRI.fullmatch(text) is not None


def expand(text: str) -> str:
    """The IRI a string stands for: itself, or a prefixed name written out."""
    prefix, colon, local = text.partition(":")
    if "://" in text or (colon and prefix.lower() in _SCHEMES):
        return text
    if colon and prefix in prefixes:
        return prefixes[prefix] + local
    if not colon:
        raise QueryError(f"{text!r} is not an IRI; write the full IRI, or `prefix:name`")
    raise QueryError(
        f"unknown prefix {prefix!r} in {text!r}; add it to `linked.prefixes`, or write the full IRI"
    )


def expand_target(text: str) -> str:
    """As `expand`, but plain ids and blank node labels (`_:b1`) stay as they are."""
    return text if ":" not in text or text.startswith("_:") else expand(text)


def graph_iris(graphs: Iterable[Node | str]) -> tuple[str, ...]:
    """Checked graph names, repeats dropped."""
    names = [graph.id if isinstance(graph, Node) else graph for graph in graphs]
    if not names:
        raise QueryError("name at least one graph")
    for name in names:
        if not is_absolute_iri(name):
            raise QueryError(f"a graph name is an absolute IRI, got {name!r}")
    return tuple(dict.fromkeys(names))
