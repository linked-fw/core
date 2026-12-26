"""Shape catalogs: the cases of the contract, and what is of this library."""

from __future__ import annotations

import asyncio
import json
import threading
from collections.abc import Iterator
from datetime import date
from typing import Any

import pytest

import contract
import linked
from fixtures import shapes_layer
from fixtures.field_notes import Topic
from linked import (
    DatasetError,
    LinkedError,
    LinkedStorage,
    Node,
    QueryError,
    Shape,
    ShapeCatalog,
    ShapeError,
    UnknownPropertyError,
    ValidationError,
    active_shape_catalog,
    find_shape,
    registry,
    shape_by_iri,
    shape_catalog,
    shape_hash,
    shapes_to_turtle,
    sync_shape,
    sync_shapes,
)
from linked._json import dumps
from linked.query import Query
from stores import Stub, routing

#: Without those that read a query from its JSON, which this library does not do.
CASES = {id: case for id, case in contract.layer("catalogs").items() if ".decode/" not in id}
DATA: list[dict[str, Any]] = contract.read("shapes-layer.json")["data"]
TASK = "https://example.org/catalog/shape/Task"


class Kept(Stub):
    """Keeps what it is sent, and the catalog that is active then."""

    def __init__(self) -> None:
        super().__init__()
        self.sent: list[tuple[str, ShapeCatalog | None]] = []

    def answer(self, wire: str) -> Any:
        self.sent.append((wire, active_shape_catalog()))
        return {"id": "https://data.example.org/1"} if '"create"' in wire else []


class Play:
    """Does the steps of a case. A step is done twice where a language can choose: in a block, and
    with the catalog as a value."""

    def __init__(self, case: dict[str, Any]) -> None:
        self.catalogs: dict[str | None, ShapeCatalog | None] = {
            name: ShapeCatalog.from_(shapes, name=name) for name, shapes in case["catalogs"].items()
        }
        self.catalogs[None] = None
        self.queries: list[Query[Any]] = []
        self.stores = {name: Kept() for name in ("default", *case.get("pinned", {}).values())}
        LinkedStorage.set_default_dataset(self.stores["default"])
        for iri, name in case.get("pinned", {}).items():
            LinkedStorage.set_dataset_for_shapes(self.stores[name], [iri])

    def step(self, step: dict[str, Any]) -> None:
        catalog = self.catalogs[step["in"]]
        action = getattr(self, f"do_{step['do']}")
        with shape_catalog(catalog):
            if "error" in step:
                with pytest.raises(LinkedError):
                    action(step)
                return
            found = action(step)
            if "value" in step:
                assert found == step["value"]
        if not isinstance(found, Query):
            return
        if catalog is not None:
            assert self.written(step, catalog[step.get("shape", TASK)]) == step["wire"]
        with shape_catalog(self.catalogs[step.get("then")]):
            assert found.to_json() == step["wire"]
            if step.get("send"):
                found.exec()
                assert self.stores[step["store"]].sent.pop() == (step["wire"], None)

    def written(self, step: dict[str, Any], shape: Any) -> str:
        return step["wire"] if step["do"] == "limit" else self.query(step, shape).to_json()

    def query(self, step: dict[str, Any], shape: Any) -> Query[Any]:
        query: Any
        match step["do"]:
            case "select" | "count":
                query = shape.select(step.get("fields", []))
                if "where" in step:
                    path = step["where"]["path"].split(".")
                    query = query.where(lambda p: follow(p, path).equals(step["where"]["equals"]))
                return query.count() if step["do"] == "count" else query  # type: ignore[no-any-return]
            case "create":
                return shape.create(**values(step["data"], shape))  # type: ignore[no-any-return]
            case "update":
                return shape.update(**values(step["data"], shape)).for_(step["for"])  # type: ignore[no-any-return]
            case "delete":
                return shape.delete([Node(id) for id in step["ids"]])  # type: ignore[no-any-return]
        raise AssertionError(step["do"])

    def do_select(self, step: dict[str, Any]) -> Query[Any]:
        query = self.query(step, shape_by_iri(step["shape"]))
        self.queries.append(query)
        return query

    do_count = do_create = do_update = do_delete = do_select

    def do_limit(self, step: dict[str, Any]) -> Query[Any]:
        query: Any = self.queries[step["from"]]
        self.queries.append(query.limit(step["limit"]))
        return self.queries[-1]

    def do_shapes(self, _: dict[str, Any]) -> list[str]:
        return [shape.__iri__ for shape in linked.shapes()]

    def do_shape(self, step: dict[str, Any]) -> dict[str, str] | None:
        shape = find_shape(step["shape"])
        if shape is None:
            return None
        every = [prop for owner in shape.__shape__.lineage() for prop in owner.properties]
        return {prop.label: prop.id for prop in reversed(every)}  # the nearest declaration counts

    def do_register(self, _: dict[str, Any]) -> None:
        class New(Shape, package="catalog-tests"):
            pass

    def do_active(self, _: dict[str, Any]) -> str | None:
        catalog = active_shape_catalog()
        return None if catalog is None else catalog.name

    def do_nest(self, step: dict[str, Any]) -> None:
        for inner in step["steps"]:
            self.step(inner)


def follow(node: Any, path: list[str]) -> Any:
    for label in path:
        node = getattr(node, label)
    return node


def values(data: Any, shape: Any) -> Any:
    def one(label: str, value: Any) -> Any:
        if isinstance(value, list):
            return [one(label, item) for item in value]
        if not isinstance(value, dict):
            return value
        if value.keys() == {"id"}:
            return Node(value["id"])
        member: Any = registry.shape_of(shape.__shape__.find(label).value_shape)
        return member(**values(value, member))

    return {label: one(label, value) for label, value in data.items()}


@pytest.fixture(autouse=True)
def nothing_is_set() -> Iterator[None]:
    with routing():
        yield


@pytest.mark.parametrize("case", CASES)
def test_catalogs(case: str) -> None:
    play = Play(CASES[case])
    for step in CASES[case]["steps"]:
        play.step(step)


# --- shapes as data

SHAPES_LAYER = contract.layer("shapes")
OTHERS = [shape.__shape__ for shape in shapes_layer.ALL.values()]


@pytest.mark.parametrize("data", DATA, ids=lambda data: str(data["label"]))
def test_shapes_as_data_say_the_same(data: dict[str, Any]) -> None:
    shape = ShapeCatalog.from_([*OTHERS, data])[data["id"]]
    name = data["label"]
    assert shape_hash(shape) == SHAPES_LAYER[f"shape-hash.shapes/{name}"]["hash"]
    prefixes = {"field": "https://example.org/field/"}
    turtle = SHAPES_LAYER[f"turtle.shapes/{name}"]["turtle"]
    assert shapes_to_turtle([shape], prefixes=prefixes) == turtle


def test_what_shapes_say_as_data_makes_the_same_shapes() -> None:
    catalog = ShapeCatalog.from_([json.loads(dumps(info.to_data())) for info in OTHERS])
    for info in OTHERS:
        assert catalog[info.id].__shape__.to_data() == info.to_data()


IRI = "https://example.org/shape/"


def data(name: str, *properties: dict[str, Any], **more: Any) -> dict[str, Any]:
    own = [{"path": {"id": f"urn:x:{prop['label']}"}, **prop} for prop in properties]
    return {"id": IRI + name, "label": name, "propertyShapes": own, **more}


def literal(label: str, datatype: str | None = None, **more: Any) -> dict[str, Any]:
    kind = {"nodeKind": {"id": "http://www.w3.org/ns/shacl#Literal"}}
    if datatype:
        kind["datatype"] = {"id": f"http://www.w3.org/2001/XMLSchema#{datatype}"}
    return {"label": label, "maxCount": 1, **kind, **more}


PERSON = data(
    "Person",
    literal("name", minCount=1, maxLength=5),
    literal("bornOn", "date"),
    {"label": "knows", "valueShape": {"id": IRI + "Person"}},
    {"label": "worksFor", "class": {"id": "urn:x:Company"}},
    literal("class"),
    literal("select"),
    literal("_id"),
)
COMPANY = data("Company", literal("name"), targetClass={"id": "urn:x:Company"})


@pytest.fixture
def person() -> Any:
    return ShapeCatalog.from_([PERSON, COMPANY], name="draft")[IRI + "Person"]


def test_a_query_with_typed_results(person: Any) -> None:
    class Moa(Stub):
        def answer(self, wire: str) -> Any:
            born = {"__dt": "1990-04-01T00:00:00.000Z"}
            return [{"id": "urn:x:moa", "name": "Moa", "bornOn": born, "knows": []}]

    query = person.select(lambda p: [p.name, p.bornOn, p.knows]).where(
        lambda p: p.name.lcase().starts_with("m").and_(p.knows.some(lambda k: k.name.equals("Jo")))
    )
    (moa,) = query.exec(Moa())
    assert isinstance(moa, person)
    assert (moa.name, moa.bornOn, moa.knows) == ("Moa", date(1990, 4, 1), [])
    assert '"fields":["name","bornOn","knows"]' in query.to_json()


def test_writes_are_checked(person: Any) -> None:
    with pytest.raises(ValidationError, match=r"Person\.name"):
        person.create(name="Moa Moa").to_json()
    with pytest.raises(UnknownPropertyError, match="age"):
        person.create(name="Moa", age=5)
    assert '"name":"Moa"' in person.create(name="Moa", knows=[person(name="Jo")]).to_json()


def test_a_relation_with_only_a_class_finds_its_shape_in_the_catalog(person: Any) -> None:
    company = ShapeCatalog.from_([PERSON, COMPANY])[IRI + "Company"]
    named = person.select().where(
        lambda p: p.worksFor.as_(company).some(lambda c: c.name.equals("X"))
    )
    assert '"worksFor.some"' in named.to_json()


def test_names_that_are_taken_get_an_underscore(person: Any) -> None:
    query = person.select(lambda p: [p.class_, p.select_, p.id_])
    assert query.to_json().endswith('"fields":["class","select","_id"]}')
    assert query.to_json() == person.select(["class", "select", "_id"]).to_json()


@pytest.mark.parametrize(
    ("shapes", "message"),
    [
        ([5], "an `id`"),
        ([{"label": "A"}], "an `id`"),
        ([data("A", extends=5)], "`extends`"),
        ([data("A", extends={"id": IRI + "A"})], "extends itself"),
        ([data("A", extends={"id": IRI + "B"}), data("B", extends={"id": IRI + "A"})], "itself"),
        ([data("A") | {"propertyShapes": 1}], "`propertyShapes` should be a list"),
        ([data("A") | {"propertyShapes": [1]}], "`propertyShapes` should have objects"),
        ([data("A") | {"propertyShapes": [{"label": "a"}]}], "a label and a path"),
        ([data("A", {"label": "a.b"})], "cannot have this label"),
        ([data("A", {"label": "$a"})], "cannot have this label"),
        ([data("A", {"label": "a", "path": {"id": "a b"}})], "`path`"),
        ([data("A", {"label": "a", "path": {"nope": []}})], "`path`"),
        ([data("A", {"label": "a", "maxCount": "1"})], "`maxCount` should be a whole number"),
        ([data("A", {"label": "a", "in": [[]]})], "`in` should be a literal or a node"),
        ([data("A", {"label": "a", "datatype": "xsd:string"})], "`datatype` should be"),
    ],
)
def test_wrong_data(shapes: list[Any], message: str) -> None:
    with pytest.raises(ShapeError, match=message):
        ShapeCatalog.from_(shapes)


def test_a_path_without_end() -> None:
    path: Any = {"id": "urn:x:a"}
    for _ in range(100_000):
        path = {"inv": path}
    with pytest.raises(ShapeError, match="nested too deep"):
        ShapeCatalog.from_([data("A", {"label": "a", "path": path})])


# --- a catalog and the rest of the program


def test_the_catalog_as_a_mapping(person: Any) -> None:
    catalog = ShapeCatalog.from_([PERSON], name="draft")
    iri = IRI + "Person"
    assert iri in catalog
    assert catalog[Node(iri)] is catalog[iri]
    assert catalog.get(IRI + "Other") is None
    assert catalog[iri] is not person
    assert catalog != ShapeCatalog.from_([PERSON], name="draft")
    with pytest.raises(QueryError, match="Other> is not in <ShapeCatalog 'draft' of 14 shapes>"):
        catalog[IRI + "Other"]


def test_a_shape_the_catalog_lacks_is_no_declared_one() -> None:
    topic = Topic.__iri__
    about = {"label": "about", "valueShape": {"id": topic}}
    shape = ShapeCatalog.from_([data("A", about)])[IRI + "A"]
    with pytest.raises(QueryError, match=f"<{topic}> is not in <ShapeCatalog"):
        shape.select(lambda a: [a.about.label])


def test_no_dataset_and_no_sync_for_shapes_of_a_catalog(person: Any) -> None:
    with pytest.raises(DatasetError, match="is one version of a shape"):
        LinkedStorage.set_dataset_for_shapes(Stub(), [person])
    with pytest.raises(ShapeError, match="shape of a catalog"):
        sync_shape(person, Stub())
    with shape_catalog(ShapeCatalog.from_([])):
        with pytest.raises(ShapeError, match="outside shape_catalog"):
            sync_shapes(Stub())
        with pytest.raises(ShapeError, match="outside shape_catalog"):
            sync_shape(Topic, Stub())


def test_the_dataset_of_a_shape_inside_a_block() -> None:
    topics, default = Stub(), Stub()
    LinkedStorage.set_default_dataset(default)
    LinkedStorage.set_dataset_for_shapes(topics, [Topic])
    of = LinkedStorage.get_dataset_for_shape_class
    with shape_catalog(ShapeCatalog.from_([data("Topic") | {"id": Topic.__iri__}])):
        assert of(Topic.__iri__) is topics
        with shape_catalog(None):
            assert of(Topic.__iri__) is topics


def test_the_dataset_of_a_shape_of_a_catalog() -> None:
    parents, others, default = Stub(), Stub(), Stub()
    LinkedStorage.set_default_dataset(default)
    LinkedStorage.set_dataset_for_shapes(parents, [IRI + "Parent"])
    LinkedStorage.set_dataset_for_shapes(others, [IRI + "Other"])
    of = LinkedStorage.get_dataset_for_shape_class

    def child(iri: str, of: str) -> dict[str, Any]:
        return data(iri) | {"extends": {"id": IRI + of}}

    both = ShapeCatalog.from_([data("Parent"), child("A", "Parent"), child("B", "A"), data("C")])
    assert of(both[IRI + "Parent"]) is of(both[IRI + "B"]) is parents
    assert of(both[IRI + "C"]) is default
    with pytest.warns(UserWarning, match="without the shape"):
        part = ShapeCatalog.from_([child("A", "Parent"), child("B", "A"), child("Other", "Parent")])
    assert of(part[IRI + "B"]) is parents
    assert of(part[IRI + "Other"]) is others


def test_a_catalog_warns_of_an_override_that_no_node_can_meet() -> None:
    def shape(name: str, extends: str | None = None, **counts: Any) -> dict[str, Any]:
        prop = {"id": f"{IRI}{name}.a", "label": "a", "path": {"id": "https://ex.org/a"}, **counts}
        above = {"extends": {"id": IRI + extends}} if extends else {}
        return data(name) | above | {"propertyShapes": [prop]}

    required, copy = shape("Required", minCount=1), shape("Copy", "Required", minLength=3)
    with pytest.warns(UserWarning, match=r"max_count 0 is below the min_count 1 of Required"):
        made = ShapeCatalog.from_([required, copy, shape("Without", "Copy", maxCount=0)])
    assert IRI + "Without" in made
    ShapeCatalog.from_([required, copy])  # what the data leaves out is no widening
    off = shape("Required", minCount=1, deactivated=True)
    ShapeCatalog.from_([off, shape("Without", "Required", maxCount=0, deactivated=False)])


def test_declared_shapes_work_as_ever_inside_a_block() -> None:
    query = Topic.select(lambda t: [t.label])
    with shape_catalog(ShapeCatalog.from_([])):
        again = Topic.select(lambda t: [t.label])
        assert again.to_json() == query.to_json()


def test_a_block_is_of_one_thread() -> None:
    found: list[ShapeCatalog | None] = []
    with shape_catalog(ShapeCatalog.from_([])):
        thread = threading.Thread(target=lambda: found.append(active_shape_catalog()))
        thread.start()
        thread.join()
    assert found == [None]


def test_a_block_is_of_one_task() -> None:
    async def look(name: str) -> bool:
        catalog = ShapeCatalog.from_([], name=name)
        with shape_catalog(catalog):
            for _ in range(5):
                await asyncio.sleep(0)
                if active_shape_catalog() is not catalog:
                    return False
        return active_shape_catalog() is None

    async def main() -> list[bool]:
        return list(await asyncio.gather(*(look(str(number)) for number in range(10))))

    assert asyncio.run(main()) == [True] * 10


def test_awaiting_a_query_of_a_catalog(person: Any) -> None:
    class Empty(Stub):
        def answer(self, wire: str) -> Any:
            assert active_shape_catalog() is None
            return []

    LinkedStorage.set_default_dataset(Empty())

    async def main() -> Any:
        with shape_catalog(ShapeCatalog.from_([])):
            return await person.select(["name"])

    assert asyncio.run(main()) == []
