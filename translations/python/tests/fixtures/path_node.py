"""Core's test shape `PathNode`. The library has a shape with the same IRI, so this one is
declared and used in a registry without that."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Any

from linked import (
    Many,
    One,
    Shape,
    literal_property,
    metamodel,
    paths,
    registry,
)

from . import Terms

__linked_package__ = "@_linked/core"

pp = Terms("linked://pp/")


@contextmanager
def _registry_with(path_node: dict[str, Any]) -> Iterator[None]:
    every = registry._shapes
    built_in = metamodel.PathNode.__iri__
    registry._shapes = {**{i: s for i, s in every.items() if i != built_in}, **path_node}
    try:
        yield
    finally:
        registry._shapes = every


with _registry_with({}):

    class PathNode(Shape, target_class=pp.Node):
        friend_name: One[str] = literal_property(path=[pp.knows, pp.name])
        contact: Many[str] = literal_property(path=paths.alt(pp.email, pp.phone))
        known_by_name: One[str] = literal_property(path=[paths.inverse(pp.knows), pp.name])
        report_names: Many[str] = literal_property(path=[paths.one_or_more(pp.manages), pp.name])
        knows_chain_names: Many[str] = literal_property(
            path=[paths.zero_or_more(pp.knows), pp.name]
        )
        maybe_known_names: Many[str] = literal_property(path=[paths.zero_or_one(pp.knows), pp.name])


def path_node_registered() -> Any:
    """Within this, the IRI means the fixture."""
    return _registry_with({PathNode.__iri__: PathNode})
