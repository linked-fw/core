"""Whether a store finds a node through the classes above its class, as the ontology graphs say
(section 31). Tried once for each store, with two small graphs that are deleted again."""

from __future__ import annotations

import os
import re
import secrets
from contextlib import suppress
from datetime import UTC, datetime, timedelta
from typing import Any, Literal, TypeAlias

from ._calls import warn
from ._identity import ByIdentity
from .catalog import ShapeCatalog
from .dataset import Dataset, name_of
from .errors import DatasetError, GraphQueryError
from .metadata import ROOT_SHAPE
from .mutations import change
from .named_graphs import NamedGraph, OntologyGraph, ntriples
from .nodes import Node
from .ontologies import linked_core, rdf, rdfs, sd
from .query import Query
from .storage import LinkedStorage, execute

#: What a store infers from.
Inference: TypeAlias = Literal["named graphs", "default graph", "nothing"]

_PACKAGE = "@_linked/inference-probe"
_GRAPH = re.compile(r"/graph/import/linked-inference-probe-([a-z0-9]+)(?:-data)?\Z")
_LEFT_BEHIND = timedelta(minutes=5)
_DATA_ROOT = "https://linked.cm"

#: Only for the trial, so it is no declared shape.
_CLASS_AXIOMS = "https://linked.cm/shape/core/ClassAxioms"
_axioms = ShapeCatalog.from_(
    [
        {
            "id": _CLASS_AXIOMS,
            "label": "ClassAxioms",
            "propertyShapes": [
                {
                    "label": "subClassOf",
                    "path": {"id": rdfs.subClassOf.id},
                    "valueShape": {"id": ROOT_SHAPE},
                }
            ],
        }
    ]
)[_CLASS_AXIOMS]

_found: ByIdentity[Dataset, Inference] = ByIdentity()
_told: ByIdentity[Dataset, None] = ByIdentity()


def try_inference(dataset: Dataset | None) -> None:
    """Warns, once for each store, when the ontologies will be of no use to it. Only a store that
    has no queries of whole graphs is an error."""
    store = dataset or LinkedStorage.get_default_dataset()
    if store is not None and store in _found:
        return
    try:
        found = _infers_from(dataset, store)
    except GraphQueryError as error:
        if error.code == "unsupported-query-kind":
            raise
        problem = f"what it infers from could not be tried ({error})"
    except Exception as error:
        problem = f"what it infers from could not be tried ({str(error) or type(error).__name__})"
    else:
        if store is not None:
            _found[store] = found
        if found == "named graphs":
            return
        problem = f"it infers from {'the default graph only' if found != 'nothing' else 'nothing'}"
    if store is None or store not in _told:
        warn(
            f"{name_of(store)} may not use the ontologies: {problem}. A select of a shape then "
            "misses the nodes of a subclass of its class. The ontologies are written all the same"
        )
        if store is not None:
            _told[store] = None


def _infers_from(dataset: Dataset | None, store: Dataset | None) -> Inference:
    def send(query: Query[Any]) -> Any:
        return execute(query, dataset)

    with suppress(Exception):
        _remove_left_behind(send)
    token = secrets.token_hex(10)
    root = (store and store.data_root) or os.environ.get("DATA_ROOT", "").strip() or _DATA_ROOT
    root = root.rstrip("/")
    classes = f"{root}/graph/import/linked-inference-probe-{token}"
    data = f"{classes}-data"
    term = linked_core.ns(f"inferenceProbe/{token}/").id

    def is_found(name: str) -> bool:
        node = NamedGraph.select().for_(Node(term + name)).from_(data)
        return send(node.exists()) is True

    in_default_graph = False
    try:
        # The nodes are in a graph of which the classes do not count: a store that finds them
        # found the class in another graph.
        send(
            OntologyGraph.create(id=data, package=_PACKAGE, feeds_hierarchy=False).with_content(
                ntriples(
                    f"<{term}named> <{rdf.type}> <{term}Named> .\n"
                    f"<{term}default> <{rdf.type}> <{term}Default> .\n"
                )
            )
        )
        send(
            OntologyGraph.create(id=classes, package=_PACKAGE).with_content(
                ntriples(f"<{term}Named> <{rdfs.subClassOf}> <{sd.NamedGraph}> .\n")
            )
        )
        if is_found("named"):
            return "named graphs"
        in_default_graph = True
        try:
            send(_axiom(token, add=[sd.NamedGraph]))
        except DatasetError as error:
            in_default_graph = error.outcome_unknown  # when it was refused nothing is there
            raise
        return "default graph" if is_found("default") else "nothing"
    finally:
        # When the class stays in the default graph so do the graphs: they tell the next trial.
        with suppress(Exception):
            if in_default_graph:
                send(_axiom(token, remove=[sd.NamedGraph]))
            for graph in (classes, data):
                with suppress(Exception):
                    send(OntologyGraph.delete(graph))


def _axiom(token: str, **changed: Any) -> Query[Any]:
    query: Query[Any] = _axioms.update(subClassOf=change(**changed)).for_(
        linked_core.ns(f"inferenceProbe/{token}/Default")
    )
    return query


def _remove_left_behind(send: Any) -> None:
    """Removes what a trial left that was cut off."""
    query = OntologyGraph.select(lambda graph: [graph.package, graph.modified])
    for row in query._read(send(query) or []):
        name = _GRAPH.search(str(row.id))
        if name is None or row.package != _PACKAGE:
            continue
        if row.modified is not None and datetime.now(UTC) - row.modified < _LEFT_BEHIND:
            continue
        send(_axiom(name[1], remove=[sd.NamedGraph]))
        send(OntologyGraph.delete(str(row.id)))
