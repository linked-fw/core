"""Names of graphs that mean the same in every store. They can be read, never written."""

from ..nodes import create_name_space

NAMESPACE = "https://linked.cm/pkg/core/graph/"
ns = create_name_space(NAMESPACE)

#: The graph without a name.
default = ns("default")
#: Every graph together.
union = ns("union")
all_ontologies = ns("all-ontologies")
all_shapes = ns("all-shapes")
#: The records of the named graphs themselves.
registry = ns("registry")

PORTABLE = frozenset({default, union, all_ontologies, all_shapes, registry})
