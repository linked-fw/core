"""Declare shapes as classes and query linked data with typed expressions.

```python
from linked import Many, One, Shape, literal_property, object_property

from .ontologies import schema


class Person(Shape, target_class=schema.Person):
    name: One[str] = literal_property(path=schema.name, required=True, max_length=80)
    knows: Many[Person] = object_property(path=schema.knows)


query = Person.select(lambda p: [p.name, p.knows.name]).where(lambda p: p.name.equals("Moa"))
query.to_json()
```
"""

from . import metamodel, ontologies, paths
from ._encode import VERSION as WIRE_VERSION
from ._graph_sync import RoutedGraph, RoutedSyncError, RoutedSyncResult
from ._hash import shape_hash
from ._turtle import package_to_turtle, shapes_to_turtle, single_owner_turtle
from .catalog import ShapeCatalog
from .config import load_stores, parse_datasets_config
from .dataset import Dataset, Feature
from .errors import (
    AnswerError,
    DatasetError,
    GraphQueryError,
    LinkedError,
    QueryError,
    ShapeError,
    TransactionEndedError,
    UnknownPrefixError,
    UnknownPropertyError,
    UnresolvedContextError,
    ValidationError,
)
from .extensions import QueryExtension, QueryFunction, ValueType, query_extensions
from .fieldset import FieldSet
from .functions import Expr
from .graph_targets import (
    GraphTargets,
    get_graph_targets,
    graph_targets_from_env,
    set_graph_targets,
)
from .lists import rdf_list
from .literals import TypedLiteral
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
from .nodes import Node, Prefix, create_name_space
from .ontology import OntologyDeclaration, get_registered_ontologies, suggested_prefixes
from .ontology_sync import OntologiesResult, sync_ontologies, sync_ontologies_routed
from .properties import (
    Many,
    One,
    Ordered,
    disallowed,
    linked_property,
    literal_property,
    object_property,
)
from .query import Query
from .query_context import Context, get_query_context, set_query_context, use_query_context
from .registry import (
    Package,
    active_shape_catalog,
    find_shape,
    packages,
    shape_by_iri,
    shape_catalog,
    shapes,
    shapes_for_class,
    shapes_of,
    sub_shapes,
    super_shapes,
)
from .remote import (
    RemoteDataset,
    RemoteDatasetError,
    RemoteDatasetUnauthorizedError,
    RemoteDatasetUnreachableError,
)
from .results import Changed, DeleteResult, GraphResult, LiteralTerm, Row, Triple
from .shape import Shape
from .shape_graphs import (
    AppShapes,
    ShapeGraphsResult,
    sync_shape_graphs,
    sync_shape_graphs_routed,
)
from .storage import LinkedStorage
from .sync import SyncTask, plan_sync, sync_shape, sync_shapes
from .transaction import Transaction
from .triples import TriplesBuilder

__version__ = "0.1.0"

__all__ = [
    "UNSET",
    "WIRE_VERSION",
    "AnswerError",
    "AppShapes",
    "Changed",
    "ComponentsGraph",
    "Content",
    "Context",
    "Dataset",
    "DatasetError",
    "DeleteResult",
    "DraftGraph",
    "Expr",
    "Feature",
    "FieldSet",
    "GraphQueryError",
    "GraphResult",
    "GraphTargets",
    "LinkedError",
    "LinkedStorage",
    "List",
    "LiteralTerm",
    "Many",
    "NamedGraph",
    "Node",
    "One",
    "OntologiesResult",
    "OntologyDeclaration",
    "OntologyGraph",
    "Ordered",
    "Package",
    "Prefix",
    "PropertyInfo",
    "Query",
    "QueryError",
    "QueryExtension",
    "QueryFunction",
    "RemoteDataset",
    "RemoteDatasetError",
    "RemoteDatasetUnauthorizedError",
    "RemoteDatasetUnreachableError",
    "RoutedGraph",
    "RoutedSyncError",
    "RoutedSyncResult",
    "Row",
    "Shape",
    "ShapeCatalog",
    "ShapeError",
    "ShapeGraphsResult",
    "ShapeInfo",
    "ShapesGraph",
    "SyncTask",
    "Transaction",
    "TransactionEndedError",
    "Triple",
    "TriplesBuilder",
    "TypedLiteral",
    "UnknownPrefixError",
    "UnknownPropertyError",
    "UnresolvedContextError",
    "ValidationError",
    "ValueType",
    "active_shape_catalog",
    "change",
    "create_name_space",
    "disallowed",
    "find_shape",
    "get_graph_targets",
    "get_query_context",
    "get_registered_ontologies",
    "graph_targets_from_env",
    "linked_property",
    "literal_property",
    "load_stores",
    "metamodel",
    "ntriples",
    "object_property",
    "ontologies",
    "package_to_turtle",
    "packages",
    "parse_datasets_config",
    "paths",
    "plan_sync",
    "query_extensions",
    "rdf_list",
    "set_graph_targets",
    "set_query_context",
    "shape_by_iri",
    "shape_catalog",
    "shape_hash",
    "shapes",
    "shapes_for_class",
    "shapes_of",
    "shapes_to_turtle",
    "single_owner_turtle",
    "sub_shapes",
    "suggested_prefixes",
    "super_shapes",
    "sync_ontologies",
    "sync_ontologies_routed",
    "sync_shape",
    "sync_shape_graphs",
    "sync_shape_graphs_routed",
    "sync_shapes",
    "turtle",
    "use_query_context",
]
