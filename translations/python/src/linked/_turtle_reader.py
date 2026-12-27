"""Turtle as N-Triples (section 30), with the parser of `pyoxigraph`."""

from __future__ import annotations

from collections.abc import Iterable
from typing import TYPE_CHECKING

from .errors import DatasetError

if TYPE_CHECKING:
    from pyoxigraph import BlankNode, Triple


def n_triples(texts: Iterable[str], names: Iterable[str]) -> str:
    """The triples of several files as one graph, in the order of the files. `names` are for the
    `SyntaxError` of a file that is no Turtle."""
    try:
        import pyoxigraph as ox
    except ImportError as error:
        raise DatasetError(
            "reading the files of ontologies needs pyoxigraph: "
            "pip install 'linked-core[ontologies]'"
        ) from error

    found: dict[Triple, None] = {}
    #: A label belongs to its file. Numbers make the text the same each time.
    labels: dict[tuple[int, str], BlankNode] = {}
    for number, (text, name) in enumerate(zip(texts, names, strict=True)):

        def of_graph(node: BlankNode, file: int = number) -> BlankNode:
            return labels.setdefault((file, node.value), ox.BlankNode(f"b{len(labels)}"))

        try:
            for quad in ox.parse(text, format=ox.RdfFormat.TURTLE):
                subject, value = quad.subject, quad.object
                if isinstance(subject, ox.Triple) or isinstance(value, ox.Triple):
                    raise SyntaxError("triples about triples are not supported")
                if isinstance(subject, ox.BlankNode):
                    subject = of_graph(subject)
                if isinstance(value, ox.BlankNode):
                    value = of_graph(value)
                found[ox.Triple(subject, quad.predicate, value)] = None
        except (SyntaxError, ValueError) as error:
            raise SyntaxError(f"{name}: {error}") from error
    written = ox.serialize(found, format=ox.RdfFormat.N_TRIPLES)
    assert written is not None  # as no file to write to is given
    return written.decode()
