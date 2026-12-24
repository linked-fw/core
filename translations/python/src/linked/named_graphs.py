"""Named graphs: their records in the registry, and changing them.

A graph is created, changed and deleted through the class of its record:
`DraftGraph.create(id="urn:graph:draft").with_content(turtle(...))`. The records are read like
any shape: `NamedGraph.select(lambda graph: graph.modified)`.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import replace
from datetime import datetime
from typing import Any, NoReturn, Self, TypedDict, Unpack, get_args

from . import _model as m
from ._answers import read_graph_result
from ._data import read_data
from ._json import Json
from .errors import QueryError
from .nodes import Node, create_name_space, is_absolute_iri
from .ontologies import graphs, linked_core, prov, sd, xsd
from .properties import Many, One, literal_property, object_property
from .query import Query
from .registry import CORE_PACKAGE, Package, package_named
from .results import GraphResult
from .shape import Shape
from .triples import TriplesBuilder

_dcterms = create_name_space("http://purl.org/dc/terms/")

Content = m.Content


def turtle(text: str) -> Content:
    """Content written in Turtle."""
    return Content(text)


def ntriples(text: str) -> Content:
    """Content written in N-Triples."""
    return Content(text, "application/n-triples")


class ContentData(TypedDict):
    """Content as core's JSON has it. The query keeps the order of its keys."""

    text: str
    mediaType: m.MediaType


class Patch(TypedDict, total=False):
    """What to add to a graph, and what to remove from it."""

    insert: Content | ContentData | None
    delete: Content | ContentData | None


class GraphWrite(Query[GraphResult]):
    """Creates, changes or deletes a named graph."""

    __slots__ = ()
    _model: m.GraphQuery
    _kind = "graph"

    def _read(self, answer: Any) -> GraphResult:
        return read_graph_result(answer)

    def with_content(
        self, content: Content | ContentData, *, content_hash: str | None = None
    ) -> Self:
        """The triples of a new graph."""
        if self._model.kind != "create":
            raise QueryError("with_content() is for create(); use replace_content()")
        return self._with(content=_content(content), content_hash=content_hash)


class GraphUpdate:
    """Changes to the record of a graph. Say which graph with `.for_()`."""

    __slots__ = ("_model",)

    def __init__(self, record_class: str, record: dict[str, Json]) -> None:
        self._model = m.GraphQuery("patch", "", record_class, record)

    def for_(self, graph: Node | str) -> GraphPatch:
        return GraphPatch(replace(self._model, graph=_writable(graph)))


class GraphPatch(Query[GraphResult]):
    """Changes the record of a named graph, and its content when asked to."""

    __slots__ = ()
    _model: m.GraphQuery
    _kind = "graph"

    def _read(self, answer: Any) -> GraphResult:
        return read_graph_result(answer)

    def replace_content(
        self, content: Content | ContentData, *, content_hash: str | None = None
    ) -> GraphWrite:
        """Also replaces all triples of the graph."""
        return GraphWrite(
            replace(
                self._model, kind="replace", content=_content(content), content_hash=content_hash
            )
        )

    def patch_content(
        self,
        *,
        content_hash: str | None = None,
        **patch: Unpack[Patch],
    ) -> GraphWrite:
        """Also adds and removes triples: `patch_content(insert=turtle(...))`."""
        return GraphWrite(_patched(self._model, patch, content_hash))


def _patched(query: m.GraphQuery, patch: Patch, content_hash: str | None) -> m.GraphQuery:
    given = []
    for name, content in patch.items():  # the JSON has them in the order given
        if name not in ("insert", "delete"):
            raise QueryError(f"patch_content() takes insert= and delete=, not {name}")
        if content is not None:
            given.append((name, _content(content)))
    if not given:
        raise QueryError("patch_content() needs something to insert or to delete")
    return replace(query, patch=tuple(given), content_hash=content_hash)


_MEDIA_TYPES = get_args(m.MediaType)


def _content(content: object) -> Content:
    if isinstance(content, Mapping) and content.keys() == {"text", "mediaType"}:
        first = next(iter(content)) == "text"
        content = Content(content["text"], content["mediaType"], text_first=first)
    if not isinstance(content, Content) or not isinstance(content.text, str):
        raise QueryError(f"the content of a graph is turtle(...) or ntriples(...), got {content!r}")
    if content.media_type not in _MEDIA_TYPES:
        raise QueryError(
            f"the media type of content is {' or '.join(_MEDIA_TYPES)}, got {content.media_type!r}"
        )
    return content


def _writable(graph: Node | str) -> str:
    iri = str(graph)
    if not is_absolute_iri(iri):
        raise QueryError(f"a graph name is an absolute IRI, got {iri!r}")
    if Node(iri) in graphs.PORTABLE:
        raise QueryError(f"<{iri}> can be read, but not written")
    return iri


class NamedGraph(
    Shape,
    package=CORE_PACKAGE,
    target_class=sd.NamedGraph,
    description="A named graph's record in the graph registry: name, content hash, load time, "
    "sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, "
    "named graph)",
):
    """The record of a named graph."""

    name: One[Node] = object_property(path=sd.name)
    content_hash: One[str] = literal_property(path=linked_core.contentHash, datatype=xsd.string)
    feeds_hierarchy: One[bool] = literal_property(path=linked_core.feedsHierarchy)
    modified: One[datetime] = literal_property(path=_dcterms("modified"))
    sources: Many[str] = literal_property(path=_dcterms("source"), datatype=xsd.string)
    attributed_to: One[Node] = object_property(path=prov.wasAttributedTo)

    @classmethod
    def create(cls, *, id: Node | str, **record: Any) -> GraphWrite:
        """Creates the graph `id`; the other arguments are properties of its record."""
        query = m.GraphQuery("create", _writable(id), _class_of(cls), _record(cls, record))
        return GraphWrite(query)

    @classmethod
    def update(cls, **record: Any) -> GraphUpdate:
        """Changes the record of a graph: `.update(version="2").for_("urn:graph:a")`."""
        return GraphUpdate(_class_of(cls), _record(cls, record))

    @classmethod
    def replace_content(
        cls, graph: Node | str, content: Content | ContentData, *, content_hash: str | None = None
    ) -> GraphWrite:
        """Replaces all triples of a graph."""
        return GraphWrite(
            m.GraphQuery(
                "replace",
                _writable(graph),
                _class_of(cls),
                content=_content(content),
                content_hash=content_hash,
            )
        )

    @classmethod
    def patch_content(
        cls,
        graph: Node | str,
        *,
        content_hash: str | None = None,
        **patch: Unpack[Patch],
    ) -> GraphWrite:
        """Adds triples to a graph and removes triples from it:
        `patch_content(graph, insert=turtle(...), delete=turtle(...))`."""
        query = m.GraphQuery("patch", _writable(graph), _class_of(cls))
        return GraphWrite(_patched(query, patch, content_hash))

    @classmethod
    def delete(cls, graph: Node | str) -> GraphWrite:
        """Deletes a graph and its record."""
        return GraphWrite(m.GraphQuery("drop", _writable(graph), _class_of(cls)))

    @classmethod
    def read_content(cls, graph: Node | str) -> TriplesBuilder:
        """Reads the triples of a graph."""
        return TriplesBuilder._of_graph(graph, _class_of(cls))

    @classmethod
    def upsert(cls, **_: Any) -> NoReturn:
        """Does not exist for graphs."""
        raise QueryError("a graph is made with create() and changed with update()")

    @classmethod
    def delete_all(cls) -> NoReturn:
        """Does not exist for graphs."""
        raise QueryError("graphs are deleted one by one, with delete(graph)")

    @classmethod
    def delete_where(cls, _: Any) -> NoReturn:
        """Does not exist for graphs."""
        raise QueryError("graphs are deleted one by one, with delete(graph)")


def _class_of(graph_class: type[NamedGraph]) -> str:
    target = graph_class.__shape__.target_class
    if target is None:
        raise QueryError(f"{graph_class.__name__} needs a target_class, it is the kind of graph")
    return target.id


_AUTOMATIC = frozenset({"name", "content_hash", "modified"})


def _record(graph_class: type[NamedGraph], values: dict[str, Any]) -> dict[str, Json]:
    refused = _AUTOMATIC & values.keys()
    if refused:
        raise QueryError(f"{min(refused)} is filled in by the store")
    if "feeds_hierarchy" in values and not issubclass(graph_class, OntologyGraph):
        raise QueryError("feeds_hierarchy is for ontology graphs only")
    data = read_data(graph_class(**values), complete=False)
    if data.id is not None:
        raise QueryError("say which graph with .for_(...)")
    return {prop.label: _plain(value) for prop, value in data.values}


def _plain(value: m.Value) -> Json:
    """Records are plain JSON, without the tags other values have."""
    match value:
        case m.Unset():
            return None
        case m.NodeRef(iri):
            return {"id": iri}
        case m.ValueList(items):
            return [_plain(item) for item in items]
        case m.Constant(str() | bool() as literal):
            return literal
        case _:
            raise QueryError("the record of a graph holds text, True, False and nodes only")


class OntologyGraph(
    NamedGraph,
    package=CORE_PACKAGE,
    target_class=linked_core.OntologyGraph,
    description="The registry record of a package's ontology graph. (graph registry, ontology "
    "graph)",
):
    """The record of the graph that holds the ontology of a package."""

    package: One[str] = literal_property(path=linked_core.package, datatype=xsd.string)
    version: One[str] = literal_property(path=linked_core.version, datatype=xsd.string)
    package_hashes: Many[str] = literal_property(path=linked_core.packageHash, datatype=xsd.string)

    @staticmethod
    def iri_for(package: Package | str) -> Node:
        """The name of a package's ontology graph."""
        return Node(f"{_package(package).iri}/graph/ontology")


class ShapesGraph(
    NamedGraph,
    package=CORE_PACKAGE,
    target_class=linked_core.ShapesGraph,
    description="The registry record of a package's shapes graph. (graph registry, shapes graph)",
):
    """The record of the graph that holds the shapes of a package."""

    package: One[str] = literal_property(path=linked_core.package, datatype=xsd.string)
    version: One[str] = literal_property(path=linked_core.version, datatype=xsd.string)
    package_hashes: Many[str] = literal_property(path=linked_core.packageHash, datatype=xsd.string)

    @staticmethod
    def iri_for(package: Package | str) -> Node:
        """The name of a package's shapes graph."""
        return Node(f"{_package(package).iri}/graph/shapes")


def _package(package: Package | str) -> Package:
    return package if isinstance(package, Package) else package_named(package)


class ComponentsGraph(
    NamedGraph,
    package=CORE_PACKAGE,
    target_class=linked_core.ComponentsGraph,
    description="The registry record of a package's component index graph. (graph registry, "
    "components graph)",
):
    """The record of the graph that lists the components of a package."""

    package: One[str] = literal_property(path=linked_core.package, datatype=xsd.string)
    version: One[str] = literal_property(path=linked_core.version, datatype=xsd.string)
    commit: One[str] = literal_property(path=linked_core.commit, datatype=xsd.string)


class DraftGraph(
    NamedGraph,
    package=CORE_PACKAGE,
    target_class=linked_core.DraftGraph,
    description="The registry record of a draft graph a dataset owns. (graph registry, draft "
    "graph)",
):
    """The record of a draft."""
