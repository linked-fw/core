"""Declare shapes as classes and query linked data with typed expressions.

```python
from linked import Many, Namespace, One, Shape, prop

ex = Namespace("https://example.org/")


class Person(Shape, target_class=ex.Person):
    name: One[str] = prop(ex.name)
    friends: Many[Person] = prop(ex.knows)


query = Person.select(Person.name, Person.friends.name).where(Person.name == "Moa")
query.to_json()
```
"""

from . import aio, graphs, metamodel, paths
from . import functions as fn
from ._encode import VERSION as WIRE_VERSION
from ._hash import shape_hash
from ._turtle import package_to_turtle, shapes_to_turtle, single_owner_turtle
from .errors import LinkedError, QueryError, ShapeError, UnknownPropertyError, ValidationError
from .fieldset import FieldSet
from .lists import rdf_list
from .metadata import PropertyInfo, ShapeInfo
from .metamodel import List
from .mutations import UNSET, change
from .named_graphs import (
    ComponentsGraph,
    Content,
    DraftGraph,
    NamedGraph,
    OntologyGraph,
    ShapesGraph,
    ntriples,
    turtle,
)
from .nodes import Namespace, Node, prefixes, rdf, rdfs, sh, xsd
from .properties import Many, One, Ordered, disallowed, prop
from .query import Dataset, Query
from .query_context import Context, context, set_context, use_context
from .registry import (
    Package,
    find_shape,
    packages,
    shape_by_iri,
    shapes,
    shapes_for_class,
    shapes_of,
    sub_shapes,
    super_shapes,
)
from .shape import Shape
from .sync import SyncTask, plan_sync, sync_shape, sync_shapes
from .triples import Triples

__version__ = "0.1.0"

__all__ = [
    "UNSET",
    "WIRE_VERSION",
    "ComponentsGraph",
    "Content",
    "Context",
    "Dataset",
    "DraftGraph",
    "FieldSet",
    "LinkedError",
    "List",
    "Many",
    "NamedGraph",
    "Namespace",
    "Node",
    "One",
    "OntologyGraph",
    "Ordered",
    "Package",
    "PropertyInfo",
    "Query",
    "QueryError",
    "Shape",
    "ShapeError",
    "ShapeInfo",
    "ShapesGraph",
    "SyncTask",
    "Triples",
    "UnknownPropertyError",
    "ValidationError",
    "aio",
    "change",
    "context",
    "disallowed",
    "find_shape",
    "fn",
    "graphs",
    "metamodel",
    "ntriples",
    "package_to_turtle",
    "packages",
    "paths",
    "plan_sync",
    "prefixes",
    "prop",
    "rdf",
    "rdf_list",
    "rdfs",
    "set_context",
    "sh",
    "shape_by_iri",
    "shape_hash",
    "shapes",
    "shapes_for_class",
    "shapes_of",
    "shapes_to_turtle",
    "single_owner_turtle",
    "sub_shapes",
    "super_shapes",
    "sync_shape",
    "sync_shapes",
    "turtle",
    "use_context",
    "xsd",
]
