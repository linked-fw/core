"""Where queries run: what a store does, and how a query is sent to one."""

from __future__ import annotations

from collections.abc import Collection
from dataclasses import replace
from typing import TYPE_CHECKING, Any, Literal, TypeAlias

from . import _model as m
from ._answers import shown
from ._encode import extensions_in, extensions_of_tally, extremes, features_of_select
from .errors import AnswerError, DatasetError, GraphQueryError, UnresolvedContextError

if TYPE_CHECKING:
    from .query import Query

#: What a store may have to know to answer a query. Every store selects, counts and writes. The
#: name of a query extension is one as well.
Feature: TypeAlias = Literal[
    "groupBy",
    "min",
    "max",
    "sharedNodes",
    "shapelessDelete",
    "triplesPattern",
    "ask",
    "triples",
    "triplesTerms",
    "transactions",
]


class Dataset:
    """A store that queries run on, or something that passes them on to stores.

    Extend it: each method gets the query, of which `query.to_json()` is what goes over the wire,
    and gives the answer as `json.loads()` has it; what the caller gets is made of that. Say in
    `supports` which features the store has: a query that needs another one is never sent.
    A method that the store does not have is left out.
    """

    supports: Collection[Feature | str] = ()
    #: The IRI that the data of the store is under. The sync of ontologies makes two graphs under it
    #: for a moment. Without one it is `DATA_ROOT` of the environment.
    data_root: str | None = None

    def init(self) -> Any:
        """Gets ready, such as by asking a server what it supports. `LinkedStorage.init()` calls it,
        and a transaction before it begins one; it can be called more than once."""

    def read_query(self, query: Query[Any]) -> Any:
        """Answers a select, count, ask, or read of triples."""
        raise _without(self, "queries that read")

    def create_query(self, query: Query[Any]) -> Any:
        raise _without(self, "queries that create")

    def update_query(self, query: Query[Any]) -> Any:
        raise _without(self, "queries that update")

    def delete_query(self, query: Query[Any]) -> Any:
        raise _without(self, "queries that delete")

    def graph_query(self, query: Query[Any]) -> Any:
        """Creates, changes or drops a named graph."""
        raise GraphQueryError(
            "unsupported-query-kind",
            f"the dataset {name_of(self)} does not support queries of whole graphs",
            query._model.graph,
        )

    def begin_transaction(self) -> str:
        """Begins a transaction and gives its id, which its queries carry."""
        raise _without(self, "transactions")

    def commit(self, transaction: str) -> None:
        raise _without(self, "transactions")

    def rollback(self, transaction: str) -> None:
        raise _without(self, "transactions")


def _without(dataset: Dataset, what: str) -> DatasetError:
    return DatasetError(f"the dataset {name_of(dataset)} does not support {what}")


def name_of(dataset: object) -> str:
    return type(dataset).__name__


def features_of(model: Any) -> tuple[Feature | str, ...]:
    """What a store must support to be sent a query."""
    needed: list[Feature | str] = []
    match model:
        case m.SelectQuery():
            needed += features_of_select(model)
        case m.TallyQuery():
            needed += (*extremes(model.select), *extensions_of_tally(model))
        case m.UpdateQuery():
            needed += extensions_in(model)
        case m.DeleteQuery():
            needed += extensions_in(model) if model.shape else ["shapelessDelete"]
        case m.TriplesQuery():
            needed.append("triples")
            if model.predicate or model.object:
                needed.append("triplesPattern")
        case m.TermsQuery():
            needed += ("triplesTerms", "triplesPattern")
    if getattr(model, "transaction", None) is not None:
        needed.append("transactions")
    return tuple(needed)


def check_support(dataset: Dataset, model: Any) -> None:
    missing = [feature for feature in features_of(model) if feature not in dataset.supports]
    if missing:
        raise DatasetError(
            f"this query needs {', '.join(missing)}, which the dataset {name_of(dataset)} does "
            "not list in `supports`. It is not sent: a store that does not know a feature may "
            "answer without it, and the answer would look right"
        )


def without_node(model: Any) -> Any:
    """What a read finds that waits for the node of a context; the error is the one of now.

    As in core it finds nothing. How many nodes meet a condition that cannot be asked is not 0.
    """
    if isinstance(model, m.SelectQuery):
        return None if model.one else []
    if not isinstance(model, m.TallyQuery) or model.select.subject is None:
        raise
    return 0 if model.operation == "count" else False


def send(query: Query[Any], dataset: Dataset) -> Any:
    """Sends a query to one dataset, checked, and gives the answer, checked for its kind."""
    check_support(dataset, query._model)
    try:
        return _send(query, dataset)
    except UnresolvedContextError:
        if query._kind != "read":
            raise
        return without_node(query._model)


def _send(query: Query[Any], dataset: Dataset) -> Any:
    model = query._model
    if query._kind != "read":
        method = f"{query._kind}_query"
        return getattr(dataset, method)(query)
    if isinstance(model, m.TallyQuery):
        if model.operation == "count":
            return _count(dataset.read_query(query))
        if "ask" not in dataset.supports:
            return _ask_by_select(query, dataset)
        return _yes_or_no(dataset.read_query(query))
    if isinstance(model, m.TermsQuery):
        terms = model.read.objects if model.read.objects is not None else model.read.predicates
        if not terms:
            return []
        found = set(_list(dataset.read_query(query), "a list of IRIs", str))
        return [term for term in terms if term in found]
    if isinstance(model, m.TriplesQuery):
        return _list(dataset.read_query(query), "a list of triples", dict)
    return dataset.read_query(query)


def _ask_by_select(query: Query[Any], dataset: Dataset) -> bool:
    """An ask of a store that does not know them: a select of one node."""
    model = query._model
    pattern: m.SelectQuery = model.select
    if pattern.shape is None:
        raise DatasetError(
            f"the dataset {name_of(dataset)} does not list `ask` in `supports`, and whether a "
            "node of any shape exists cannot be asked with a select; ask through a shape"
        )
    from .select import Select

    select: Select[Any, Any] = Select._make(
        replace(
            pattern,
            fields=None,
            preloads=(),
            order=(),
            offset=None,
            limit=1,
            graphs=model.graphs or pattern.graphs,
            transaction=model.transaction,
        )
    )
    check_support(dataset, select._model)
    answer = dataset.read_query(select)
    if answer is None or isinstance(answer, (list, dict)):
        return answer is not None and answer != []
    raise AnswerError(f"a select is answered with rows, one row or null, not with {shown(answer)}")


def _count(answer: Any) -> int:
    if type(answer) is not int or answer < 0:
        raise AnswerError(
            f"a count is answered with a whole number from 0, not with {shown(answer)}"
        )
    return answer


def _yes_or_no(answer: Any) -> bool:
    if type(answer) is not bool:
        raise AnswerError(f"an ask is answered with true or false, not with {shown(answer)}")
    return answer


def _list(answer: Any, what: str, of: type) -> list[Any]:
    if not isinstance(answer, list) or not all(isinstance(item, of) for item in answer):
        raise AnswerError(f"this read is answered with {what}, not with {shown(answer)}")
    return answer
