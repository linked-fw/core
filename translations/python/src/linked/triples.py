"""Reading triples as they are, without a shape."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import Any, Self, TypeAlias

from . import _model as m
from ._answers import read_triples
from ._values import listed
from .errors import QueryError
from .nodes import Node, graph_iris, is_absolute_iri
from .query import Query
from .results import Triple

#: One node, or several to ask which of them occur.
Terms: TypeAlias = "Node | str | Iterable[Node | str]"


class _WithPredicate:
    """A step of a read, and a way to start one: `TriplesBuilder.with_predicate(rdf.type)`."""

    def __get__(
        self, read: TriplesBuilder | None, owner: type[TriplesBuilder]
    ) -> Callable[[Terms], TriplesBuilder]:
        start = owner(m.TriplesQuery()) if read is None else read
        return start._with_predicate


class TriplesBuilder(Query[list[Triple]]):
    """Reads the triples from a node, to a node or with a predicate.

    `TriplesBuilder.for_node(node).with_predicate(rdf.type)`. With a list of objects or predicates
    the read asks which of them occur: end it with `.which_exist()`.
    """

    __slots__ = ()
    _model: m.TriplesQuery

    @classmethod
    def for_node(cls, node: Node | str) -> TriplesBuilder:
        """Triples with this subject."""
        return cls(m.TriplesQuery(subject=_term(node, "subject")))

    @classmethod
    def to_node(cls, node: Terms) -> TriplesBuilder:
        """Triples with this object, or with one of these objects."""
        if isinstance(node, (Node, str)):
            return cls(m.TriplesQuery(object=_term(node, "object")))
        return cls(m.TriplesQuery(objects=_terms(node, "object")))

    @classmethod
    def _of_graph(cls, graph: Node | str, record_class: str) -> TriplesBuilder:
        return cls(m.TriplesQuery(graphs=graph_iris(graph), record_class=record_class))

    #: Only triples with this predicate, or with one of these. As the first step it reads them in
    #: the graphs of `.from_()`.
    with_predicate = _WithPredicate()

    def _with_predicate(self, predicate: Terms) -> Self:
        if isinstance(predicate, (Node, str)):
            return self._with(predicate=_term(predicate, "predicate"), predicates=None)
        if self._model.objects is not None:
            raise QueryError("only one position can have a list, the objects have one already")
        return self._with(predicate=None, predicates=_terms(predicate, "predicate"))

    def from_(self, graphs: Node | str | Iterable[Node | str]) -> Self:
        """Reads from this named graph only, or from these."""
        if self._model.record_class is not None:
            raise QueryError("this reads the graph it names; from_() has no place here")
        return self._with(graphs=graph_iris(graphs))

    def limit(self, count: int) -> Self:
        if not isinstance(count, int) or isinstance(count, bool) or count < 1:
            raise QueryError(f"limit() of a triples read takes a whole number above 0, got {count}")
        return self._with(limit=count)

    def exists(self) -> TriplesExist:
        """Asks whether there is any such triple."""
        return TriplesExist((self.which_exist() if self._has_list() else self.limit(1))._model)

    def which_exist(self) -> TermsRead:
        """Asks which of the listed objects or predicates occur."""
        if not self._has_list():
            raise QueryError(
                "which_exist() asks about a list; give one to to_node() or with_predicate()"
            )
        self._check()
        return TermsRead(m.TermsQuery(self._model))

    def to_json(self) -> str:
        if self._has_list():
            raise QueryError(
                "a read with a list of terms has no triples; end it with .which_exist()"
            )
        self._check()
        return super().to_json()

    def _read(self, answer: Any) -> list[Triple]:
        return read_triples(answer)

    def _has_list(self) -> bool:
        return self._model.objects is not None or self._model.predicates is not None

    def _check(self) -> None:
        query = self._model
        has_object = query.object or query.objects is not None
        if query.subject and has_object and (query.predicate or query.predicates is not None):
            raise QueryError("subject, predicate and object are all given; leave one open")
        if not (query.subject or has_object or query.graphs):
            raise QueryError("a read without a node reads whole graphs; name them with .from_()")


class TriplesExist(Query[bool]):
    """Whether there is any such triple."""

    __slots__ = ()

    def _read(self, answer: Any) -> bool:
        return bool(answer)


class TermsRead(Query[list[Node]]):
    """Which of a list of terms occur."""

    __slots__ = ()
    _model: m.TermsQuery

    def _read(self, answer: Any) -> list[Node]:
        return [Node(term) for term in answer]


def _term(term: Node | str, position: str) -> str:
    iri = str(term)
    if not is_absolute_iri(iri):
        raise QueryError(f"the {position} of a triples read is an absolute IRI, got {iri!r}")
    return iri


def _terms(terms: Iterable[Node | str], position: str) -> tuple[str, ...]:
    return tuple(dict.fromkeys(_term(term, position) for term in listed(terms)))
