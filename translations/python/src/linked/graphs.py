"""Names of graphs that mean the same in every store. They can be read, never written."""

from .nodes import Node

_BASE = "https://linked.cm/pkg/core/graph/"

#: The graph without a name.
default = Node(f"{_BASE}default")
#: Every graph together.
union = Node(f"{_BASE}union")
all_ontologies = Node(f"{_BASE}all-ontologies")
all_shapes = Node(f"{_BASE}all-shapes")
#: The records of the named graphs themselves.
registry = Node(f"{_BASE}registry")

PORTABLE = frozenset({default, union, all_ontologies, all_shapes, registry})
