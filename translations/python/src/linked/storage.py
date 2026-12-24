"""Which dataset a query goes to."""

from __future__ import annotations

import threading
from collections.abc import Iterable, Mapping
from types import MappingProxyType
from typing import TYPE_CHECKING, Any

from . import _model as m
from . import registry
from ._calls import warn
from ._identity import unique
from .dataset import Dataset, check_support, name_of, send
from .errors import DatasetError, QueryError
from .nodes import Node
from .transaction import Transaction, TransactionScope, warn_outside

if TYPE_CHECKING:
    from .query import Query
    from .shape import Shape


class LinkedStorage:
    """The datasets of this program. A query runs in the dataset of its shape:

    ```python
    LinkedStorage.set_default_dataset(main)
    LinkedStorage.set_dataset_for_shapes(archive, [Report, Invoice])
    ```

    It is the same for all threads and tasks. Set it when the program starts.
    """

    _default: Dataset | None = None
    # By the IRI of the shape. Replaced as a whole, so a query never sees half a change.
    _pinned: Mapping[str, Dataset] = MappingProxyType({})
    _lock = threading.Lock()

    @classmethod
    def set_default_dataset(cls, dataset: Dataset | None) -> None:
        """The dataset for every shape without one of its own."""
        if dataset is not None:
            _check_dataset(dataset)
        with cls._lock:
            cls._default = dataset

    @classmethod
    def get_default_dataset(cls) -> Dataset | None:
        return cls._default

    @classmethod
    def set_dataset_for_shapes(cls, dataset: Dataset, shapes: Iterable[type[Shape] | str]) -> None:
        """The dataset for these shapes, and for shapes that extend them and have none."""
        _check_dataset(dataset)
        if isinstance(shapes, (str, type)) or not isinstance(shapes, Iterable):
            raise DatasetError("set_dataset_for_shapes() takes a list of shapes: [Report]")
        shapes = tuple(shapes)
        for shape in shapes:
            if registry.catalog_of(_iri(shape)) is not None:
                raise DatasetError(
                    f"{shape!r} is a shape of a catalog; those are all in the default dataset"
                )
        with cls._lock:
            cls._pinned = MappingProxyType(
                {**cls._pinned, **{_iri(shape): dataset for shape in shapes}}
            )

    @classmethod
    def unset_dataset_for_shape(cls, shape: type[Shape] | str) -> None:
        with cls._lock:
            iri = _iri(shape)
            cls._pinned = MappingProxyType({k: v for k, v in cls._pinned.items() if k != iri})

    @classmethod
    def get_datasets(cls) -> tuple[Dataset, ...]:
        """Every dataset once: the default, then those of shapes."""
        first = () if cls._default is None else (cls._default,)
        return unique((*first, *cls._pinned.values()))

    @classmethod
    def get_dataset_for_shape_class(cls, shape: type[Shape] | str) -> Dataset | None:
        """The dataset of a shape: its own, else that of the nearest shape it extends, else the
        default."""
        pinned, iri = cls._pinned, _iri(shape)
        catalog = registry.catalog_of(iri) or registry.active_shape_catalog()
        if catalog is not None and not registry.is_built_in(catalog[iri]):
            return cls._default  # a dataset is set for a declared shape, not for all with its IRI
        if iri in pinned:
            return pinned[iri]
        declared = registry.find_shape(iri)
        for parent in registry.super_shapes(declared) if declared is not None else ():
            if parent.__iri__ in pinned:
                return pinned[parent.__iri__]
        return cls._default

    @classmethod
    def init(cls) -> None:
        """Gets every dataset ready, and fails when one is not. A program does this when it
        starts; setting a dataset does not, so nothing is sent while modules are imported."""
        for dataset in cls.get_datasets():
            dataset.init()

    # --- transactions

    @classmethod
    def begin(cls) -> Transaction:
        """Begins a transaction, to commit or roll back by hand."""
        return Transaction(cls._dataset_in_transaction)

    @classmethod
    def transaction(cls) -> TransactionScope:
        """One transaction as a block: `with LinkedStorage.transaction() as tx:`."""
        return TransactionScope(cls.begin)

    # --- queries

    @classmethod
    def _send(cls, query: Query[Any]) -> Any:
        model = query._model
        match model:
            case m.TallyQuery(select=m.SelectQuery(shape=None)):
                return cls._ask_all(query)
            case m.DeleteQuery(shape=None):
                return send(query, cls._only_dataset())
            case m.TriplesQuery() | m.TermsQuery():
                return cls._read_triples(query)
            case m.GraphQuery():
                return send(query, cls._dataset_of_graph(model.record_class))
        return send(query, cls._dataset_of(_shape_of(model)))

    @classmethod
    def _dataset_of(cls, shape: str) -> Dataset:
        return _found(cls.get_dataset_for_shape_class(shape))

    @classmethod
    def _dataset_of_graph(cls, record_class: str) -> Dataset:
        for shape in registry.shapes_for_class(record_class):
            return cls._dataset_of(shape.__iri__)
        return _found(cls._default)

    @classmethod
    def _ask_all(cls, query: Query[Any]) -> bool:
        datasets = cls._several("ask")
        return any(send(query, dataset) for dataset in datasets)

    @classmethod
    def _only_dataset(cls) -> Dataset:
        datasets = cls.get_datasets()
        if len(datasets) > 1:
            raise DatasetError(
                "Shape.delete() deletes in every graph of a dataset, and there are "
                f"{len(datasets)} datasets; name the one you mean: Shape.delete(node).exec(dataset)"
            )
        return _found(*datasets)

    @classmethod
    def _read_triples(cls, query: Query[Any]) -> list[Any]:
        model = query._model
        read: m.TriplesQuery = model.read if isinstance(model, m.TermsQuery) else model
        if read.record_class is not None:
            answer: list[Any] = send(query, cls._dataset_of_graph(read.record_class))
            return answer
        datasets = cls._several("read of triples")
        terms = (read.objects or read.predicates or ()) if isinstance(model, m.TermsQuery) else ()
        for dataset in datasets:
            check_support(dataset, model)
        found: list[Any] = []
        for dataset in datasets:
            found += send(query, dataset)
            if read.limit is not None and len(found) >= read.limit:
                return found[: read.limit]
            if terms and set(terms) <= set(found):
                break
        return [term for term in terms if term in set(found)] if terms else found

    @classmethod
    def _several(cls, what: str) -> tuple[Dataset, ...]:
        datasets = cls.get_datasets()
        if len(datasets) > 1:
            warn(
                f"this {what} names no shape, so it goes to all {len(datasets)} datasets, one "
                "after the other; to ask one, name it: .exec(dataset)"
            )
        return datasets or (_found(),)

    @classmethod
    def _dataset_in_transaction(cls, query: Query[Any]) -> Dataset:
        shape = _shape_of(query._model)
        if shape is not None:
            return cls._dataset_of(shape)
        datasets = cls.get_datasets()
        if len(datasets) > 1:
            raise DatasetError(
                "a query without a shape has no dataset to run in, in a transaction that knows "
                f"{len(datasets)}; ask through a shape, or run it outside with .exec(dataset)"
            )
        return _found(*datasets)


def execute(query: Query[Any], target: Dataset | Transaction | None) -> Any:
    """Runs a query where it belongs, or where it is told to, and gives the answer as it came."""
    # What is wrong with the query itself is said before any dataset is looked for.
    query.to_json()
    # A dataset has queries of its own, which are not on the shapes of a catalog.
    with registry.shape_catalog(None):
        return _execute(query, target)


def _execute(query: Query[Any], target: Dataset | Transaction | None) -> Any:
    model = query._model
    if getattr(model, "no_subject", False):
        return None
    if isinstance(model, m.TallyQuery) and model.select.no_subject:
        return 0 if model.operation == "count" else False
    if target is None:
        warn_outside()
        return LinkedStorage._send(query)
    if isinstance(target, Transaction):
        return target._send(query)
    if not isinstance(target, Dataset):
        raise QueryError(
            f"exec() takes a Dataset or a transaction, got {name_of(target)}; "
            "a store extends linked.Dataset"
        )
    return send(query, target)


def _check_dataset(dataset: object) -> None:
    if not isinstance(dataset, Dataset):
        raise DatasetError(
            f"a dataset is needed here, such as RemoteDataset(url), got {name_of(dataset)}; a "
            "store of your own extends linked.Dataset"
        )


def _iri(shape: type[Shape] | str | Node) -> str:
    iri = shape if isinstance(shape, (str, Node)) else getattr(shape, "__iri__", None)
    if iri is None:
        raise QueryError(f"a shape class or its IRI is needed, got {shape!r}")
    return iri.id if isinstance(iri, Node) else iri


def _shape_of(model: Any) -> Any:
    return model.select.shape if isinstance(model, m.TallyQuery) else model.shape


def _found(dataset: Dataset | None = None) -> Dataset:
    if dataset is None:
        raise DatasetError(
            "no dataset is set for this query; call LinkedStorage.set_default_dataset() first, "
            "or name one: .exec(dataset)"
        )
    return dataset
