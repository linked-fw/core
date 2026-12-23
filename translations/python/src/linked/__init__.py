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

from . import functions as fn
from . import graphs, paths
from ._encode import VERSION as WIRE_VERSION
from .errors import LinkedError, QueryError, ShapeError, UnknownPropertyError, ValidationError
from .fieldset import FieldSet
from .lists import List, rdf_list
from .metadata import PropertyInfo, ShapeInfo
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
from .query_context import Context, context, set_context
from .registry import Package, shape_by_iri, shapes
from .shape import Shape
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
    "Triples",
    "UnknownPropertyError",
    "ValidationError",
    "change",
    "context",
    "disallowed",
    "fn",
    "graphs",
    "ntriples",
    "paths",
    "prefixes",
    "prop",
    "rdf",
    "rdf_list",
    "rdfs",
    "set_context",
    "sh",
    "shape_by_iri",
    "shapes",
    "turtle",
    "xsd",
]
