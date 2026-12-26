"""The contract's cases of routing: which dataset gets a query, and what becomes of its answer."""

from __future__ import annotations

import warnings
from collections.abc import Callable, Iterator
from typing import Any

import pytest

import contract
import corpus
from fixtures import people
from linked import (
    Dataset,
    DatasetError,
    GraphQueryError,
    LinkedError,
    LinkedStorage,
    NamedGraph,
    OntologyGraph,
    TransactionEndedError,
    UnresolvedContextError,
    ValidationError,
)
from linked.query import Query
from linked.storage import execute
from stores import routing

corpus.load()

CASES = contract.layer("routing")
SHAPES = {**vars(people), "NamedGraph": NamedGraph, "OntologyGraph": OntologyGraph}
ERRORS = {
    "Error": LinkedError,
    "GraphQueryError": GraphQueryError,
    "ShapeValidationError": ValidationError,
    "TransactionEndedError": TransactionEndedError,
    "UnresolvedContextError": UnresolvedContextError,
}
STATES = {"rolledBack": "rolled_back"}


class StoreError(LinkedError):
    outcome_unknown = False


class Store(Dataset):
    """Expects exactly the calls of a step, and gives the answers they have there."""

    def __init__(self, name: str, play: Play, supports: Any) -> None:
        self.name, self.play, self.supports = name, play, supports

    def _next(self, method: str, **given: Any) -> Any:
        assert self.play.expected, f"{self.name}.{method} is not expected: {given}"
        call = self.play.expected.pop(0)
        assert (call["store"], call["method"]) == (self.name, method)
        for key, value in given.items():
            assert call[key] == value
        if "unset" in call:  # this store has no node for the context
            raise UnresolvedContextError(call["unset"])
        if "fails" in call:
            error = StoreError(call["fails"])
            error.outcome_unknown = call.get("outcomeUnknown", False)
            raise error
        return call.get("answer")

    def read_query(self, query: Query[Any]) -> Any:
        return self._next("readQuery", wire=query.to_json())

    def create_query(self, query: Query[Any]) -> Any:
        return self._next("createQuery", wire=query.to_json())

    def update_query(self, query: Query[Any]) -> Any:
        return self._next("updateQuery", wire=query.to_json())

    def delete_query(self, query: Query[Any]) -> Any:
        return self._next("deleteQuery", wire=query.to_json())

    def graph_query(self, query: Query[Any]) -> Any:
        return self._next("graphQuery", wire=query.to_json())

    def begin_transaction(self) -> Any:
        return self._next("beginTransaction")

    def commit(self, transaction: str) -> None:
        self._next("commit", txId=transaction)

    def rollback(self, transaction: str) -> None:
        self._next("rollback", txId=transaction)


class WithoutGraphs(Store):
    graph_query = Dataset.graph_query


class Play:
    """Does the steps of a case."""

    def __init__(self, case: dict[str, Any]) -> None:
        self.expected: list[dict[str, Any]] = []
        self.stores: dict[str | None, Dataset] = {
            name: (WithoutGraphs if store.get("without") else Store)(name, self, store["supports"])
            for name, store in case["stores"].items()
        }
        self.transactions: dict[str, Any] = {}

    def step(self, step: dict[str, Any]) -> None:
        action: Callable[[dict[str, Any]], Any] = getattr(
            self, "do_" + step["do"].replace("storeOf", "store_of")
        )
        nested = "steps" in step
        if not nested:
            self.expected = [{**call, "txId": call.get("txId")} for call in step["sent"]]
        with warnings.catch_warnings(record=True) as warned:
            warnings.simplefilter("always")
            if "error" in step:
                with pytest.raises(ERRORS[step["error"]["name"]]) as raised:
                    action(step)
                is_unknown = getattr(raised.value, "outcome_unknown", False)
                assert is_unknown is step["error"].get("outcomeUnknown", False)
            else:
                result = action(step)
                if "value" in step:
                    # Many nodes are a list here, also when the query waits for a context.
                    waits = any("unset" in call for call in step["sent"])
                    assert result == ([] if waits else step["value"])
        assert not self.expected
        # A warning of the case is one here, though in other words.
        assert not step.get("warnings") or warned
        if "state" in step:
            tx = self.transactions[step.get("in") or step["tx"]]
            assert tx.state == STATES.get(step["state"], step["state"])

    def do_default(self, step: dict[str, Any]) -> None:
        LinkedStorage.set_default_dataset(self.stores.get(step["store"]))

    def do_pin(self, step: dict[str, Any]) -> None:
        shapes = [SHAPES[name] for name in step["shapes"]]
        LinkedStorage.set_dataset_for_shapes(self.stores[step["store"]], shapes)

    def do_unpin(self, step: dict[str, Any]) -> None:
        LinkedStorage.unset_dataset_for_shape(SHAPES[step["shape"]])

    def do_store_of(self, step: dict[str, Any]) -> str | None:
        return getattr(
            LinkedStorage.get_dataset_for_shape_class(SHAPES[step["shape"]]), "name", None
        )

    def do_stores(self, _: dict[str, Any]) -> list[str]:
        return [store.name for store in LinkedStorage.get_datasets()]  # type: ignore[attr-defined]

    def do_send(self, step: dict[str, Any]) -> Any:
        target = (
            self.stores[step["to"]] if "to" in step else self.transactions.get(step.get("in", ""))
        )
        return execute({**corpus.CASES, **corpus.REFUSED}[step["query"]](), target)

    def do_begin(self, step: dict[str, Any]) -> None:
        self.transactions[step["tx"]] = LinkedStorage.begin()

    def do_commit(self, step: dict[str, Any]) -> None:
        self.transactions[step["tx"]].commit()

    def do_rollback(self, step: dict[str, Any]) -> None:
        self.transactions[step["tx"]].rollback()

    def do_nest(self, step: dict[str, Any]) -> None:
        # There is nothing to begin another one with.
        assert not hasattr(self.transactions[step["tx"]], "begin")
        raise DatasetError

    def do_transaction(self, step: dict[str, Any]) -> Any:
        with LinkedStorage.transaction() as tx:
            self.transactions[step["tx"]] = tx
            for inner in step["steps"]:
                self.step(inner)
            self.expected = list(step["sent"])
            if "throws" in step:
                raise StoreError(step["throws"])
        return step.get("value")


@pytest.fixture(autouse=True)
def nothing_is_set() -> Iterator[None]:
    with routing():
        yield


@pytest.mark.parametrize("case", CASES)
def test_routing(case: str) -> None:
    play = Play(CASES[case])
    for step in CASES[case]["steps"]:
        play.step(step)
