"""Where a store has the ontologies and the shapes of the packages (section 29)."""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final

from .errors import DatasetError
from .nodes import Node, is_absolute_iri
from .ontologies import graphs

PACKAGE: Final = "package"
DEFAULT: Final = "default"
#: The name of the graph of one package.
OF_A_PACKAGE = re.compile(r"/pkg/[^/]+/graph/(ontology|shapes)\Z")


@dataclass(frozen=True, slots=True)
class GraphTargets:
    """In which graphs a store has the ontologies and the shapes.

    Each is `"package"` for a graph of each package, `"default"` for the default graph, or the IRI
    of one graph for all packages. Every program that reads or writes a store needs the same.
    """

    ontology_graph: str = PACKAGE
    shape_graph: str = PACKAGE

    def __post_init__(self) -> None:
        for name in ("ontology_graph", "shape_graph"):
            object.__setattr__(self, name, _checked(name, getattr(self, name)))
        if self.ontology_graph == self.shape_graph and is_shared(self.shape_graph):
            raise DatasetError(
                f"ontology_graph and shape_graph are both <{self.shape_graph}>; each needs a graph "
                "of its own, as a sync replaces it as a whole"
            )


def set_graph_targets(targets: GraphTargets) -> None:
    """Sets the graphs for the whole program. Do it when the program starts:
    `set_graph_targets(graph_targets_from_env())`."""
    global _targets
    _targets = targets


def get_graph_targets() -> GraphTargets:
    """What was set, else a graph of each package."""
    return _targets


def graph_targets_from_env(env: Mapping[str, str] | None = None) -> GraphTargets:
    """The graphs that `LINKED_ONTOLOGY_GRAPH` and `LINKED_SHAPE_GRAPH` name, the variables that
    core's server reads. This does not set them."""
    env = os.environ if env is None else env
    given = [env.get(name) or PACKAGE for name in ("LINKED_ONTOLOGY_GRAPH", "LINKED_SHAPE_GRAPH")]
    return GraphTargets(*given)


def is_shared(target: str) -> bool:
    return target not in (PACKAGE, DEFAULT)


def _checked(name: str, target: object) -> str:
    target = str(target) if isinstance(target, Node) else target
    if target in (PACKAGE, DEFAULT):
        return str(target)
    if not isinstance(target, str) or not is_absolute_iri(target):
        raise DatasetError(
            f"{name} is 'package', 'default' or the absolute IRI of a graph, got {target!r}"
        )
    if Node(target) in graphs.PORTABLE or target.startswith("urn:x-arq:"):
        raise DatasetError(f"{name}: <{target}> can be read, but not written")
    if OF_A_PACKAGE.search(target):
        raise DatasetError(f"{name}: <{target}> is the graph of one package, not of all")
    return target


_targets = GraphTargets()
