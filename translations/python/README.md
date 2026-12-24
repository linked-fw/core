# linked-core for Python

Declare SHACL shapes as Python classes, query linked data with typed functions, and get typed results
back. It is `@_linked/core` for Python: a query becomes the same JSON as in TypeScript, and any data
server of `@_linked/server` answers it.

Python 3.11 or later, no dependencies. Not published yet; install it from a checkout:

```bash
pip install -e translations/python
```

## An app

This is [`examples/office`](examples/office): people in one store, invoices in another. The tests run
it, against two servers.

**Terms** are in a module for each ontology:

```python
# examples/office/ontologies/schema.py
NAMESPACE = "https://schema.org/"
ns = create_name_space(NAMESPACE)

Person = ns("Person")
```

**Shapes** are classes, and say what their data must be like:

```python
# examples/office/shapes.py
class Person(Shape, target_class=schema.Person):
    """Someone the office knows."""

    name: One[str] = literal_property(path=schema.name, required=True, max_length=80)
    email: One[str] = literal_property(path=schema.email, pattern=r"^[^@\s]+@[^@\s]+$")
    birth_date: One[date] = literal_property(path=schema.birthDate)
    homepage: One[Node] = object_property(path=schema.url, node_kind=shacl.IRI)
    nationality: One[Node] = object_property(path=schema.nationality, class_=schema.Country)
    knows: Many[Person] = object_property(path=schema.knows)


class InvoiceLine(Shape, target_class=billing.InvoiceLine, dependent=True):
    """What an invoice asks money for. It is deleted with its invoice."""

    description: One[str] = literal_property(path=billing.description, min_length=3, max_length=200)
    quantity: One[int] = literal_property(path=billing.quantity, min_inclusive=1, max_inclusive=999)
    price: One[Decimal] = literal_property(path=billing.price, required=True, min_exclusive=0)


class Invoice(Shape, target_class=billing.Invoice):
    """An invoice to one person."""

    number: One[str] = literal_property(path=billing.number, required=True, pattern=r"^INV-\d{4}$")
    status: One[Literal["draft", "sent", "paid"]] = literal_property(path=billing.status)
    customer: One[Person] = object_property(path=billing.customer, required=True)
    lines: Many[InvoiceLine] = object_property(path=billing.line, contains=True, min_count=1)
```

**Stores** come from `linked.datasets.json`; which shape is where is code:

```python
# examples/office/stores.py
def connect() -> None:
    stores = load_stores(CONFIG)
    LinkedStorage.set_default_dataset(stores["people"])
    LinkedStorage.set_dataset_for_shapes(stores["billing"], Invoice, InvoiceLine)
```

**Queries** go to the store of their shape. The result is a list of `Person`:

```python
# examples/office/__main__.py
    people = (
        Person.select(lambda p: [p.name, p.birth_date, p.knows.name])
        .where(lambda p: p.knows.some(lambda k: k.name.equals("Semmy")))
        .order_by(lambda p: p.name)
        .exec()  # goes to the store of people
    )
    for person in people:
        # A `Person`: `birth_date` is a date or None, `knows` a list of `Person`.
        names = [friend.name for friend in person.knows]
        print(person.name, person.birth_date, names)
```

The examples below use these shapes:

```python
from datetime import date
from decimal import Decimal

from linked import Node
from office.ontologies import schema
from office.shapes import Invoice, InvoiceLine, Person

semmy = Node("https://acme.example.org/semmy")
```

## Terms and ontologies

The library has the terms it uses itself: `from linked.ontologies import rdf, rdfs, xsd, shacl, owl`.
Write the terms of your own ontologies as above. A term is a `Node`, and `schema.ns("Thing")` is a
term the module does not name.

A package can register its ontologies, with their data. That records them and loads nothing:

```python
# examples/office/__init__.py
__linked_package__ = Package("acme.office", base_uri="https://acme.example.org/")
__linked_package__.register_ontologies(
    [
        OntologyDeclaration(
            name="billing",
            namespace=billing.NAMESPACE,
            terms=billing,
            data=["ontologies/billing.ttl"],
            suggested_prefix="billing",
        )
    ],
    __file__,
)
```

`get_registered_ontologies()` lists them. Prefixes belong to the program: there are none until
`Prefix.load({"schema": "https://schema.org/"})`. After that `"schema:name"` works wherever a text can
be an IRI, and a name with another prefix is an error.

## Shapes

An annotation says how many values a property has and of which type: `One`, `Many`, or `Ordered` for
one list whose order counts. The type gives the datatype (`int`, `Decimal`, `float`, `bool`, `date`,
`datetime`), the shape of the nodes (`Person`), or neither (`Node`, `Any`). `str` states no datatype,
as in core; `datatype=xsd.string` adds it.

`literal_property()`, `object_property()` and `linked_property()` (literals or nodes) give the path
and the constraints. Those are core's: `required`, `min_count`, `max_count`, `datatype`, `node_kind`,
`class_`, `in_`, `pattern` and `pattern_flags`, `min_length`, `max_length`, `min_inclusive` and the
like, `equals`, `disjoint`, `less_than`, `has_value`, `contains`, `default_value`, `sort_by`, `order`,
`group` and others. An editor lists them.

Attributes are `snake_case` and their labels in JSON `camelCase` (`birth_date` → `birthDate`);
`label=` picks another. Every shape has `id`, `label` and `type`. An underscore comes only after a
word that Python reserves, or that shapes use themselves (`select_`).

A path can be more than one step: `[schema.knows, schema.name]`, `paths.inverse(schema.knows)` or
`paths.one_or_more(schema.knows)`. A text such as `"^schema:knows"` works too, but is stored as
written: use full IRIs (`"^<https://schema.org/knows>"`), as a store does not know your prefixes.

A subclass has all properties. It may narrow them, or forbid one with `disallowed()`:

```python
from linked import One, create_name_space, literal_property

staff = create_name_space("https://acme.example.org/ont/staff/")


class Colleague(Person, package="acme.office", target_class=staff("Colleague")):
    name: One[str] = literal_property(required=True, max_length=40)
    level: One[int] = literal_property(path=staff("level"), min_inclusive=1)
```

A property that is declared again keeps its counts, type and path, but not its `pattern`, lengths,
ranges and `in_`: repeat those.

`__linked_package__` in a module, or in the `__init__.py` of its package, says the package that the
IRIs of the shapes have. Without it that is the top-level Python package. A script started by its
file name (`python things.py`) has none, which is an error.

A `pattern` is a JavaScript regular expression, since every library reads the same shapes. The few
that Python cannot run, such as `\p{L}` and a lookbehind of varying length, are stored but not
checked, with a warning. A reference to a group inside a repeated group, as in `^(?:(a)|b)*\1$`, can
find another text than in JavaScript, so a value that core accepts may be refused.

## Reading

The parameter of a function is the node that is read. It is where a query gets its properties, in
`select`, `where`, `order_by`, `minus` and everywhere else:

```python
query = (
    Person.select(lambda p: [p.name, p.knows.name])
    .where(lambda p: p.name.equals("Semmy").and_(p.birth_date.lt(date(2000, 1, 1))))
    .order_by(lambda p: p.birth_date, "DESC")
    .limit(10)
)
query.to_json()
```

```json
{
  "v": "1.10",
  "shape": "https://acme.example.org/shape/acme-office/Person",
  "fields": ["name", "knows.name"],
  "limit": 10,
  "where": {"name": "Semmy", "birthDate": {"<": {"@date": "2000-01-01T00:00:00.000Z"}}},
  "sortBy": [{"birthDate": "DESC"}]
}
```

A query never changes; each method gives a new one. A second `where` adds to the first, on updates and
deletes too. A second `order_by` or `select` replaces.

**Conditions** are `equals`, `not_equals`, `lt`, `lte`, `gt`, `gte`, `one_of`, `not_one_of`,
`is_defined` and `is_not_defined`, joined with `and_`, `or_` and `not_`. The operators `==`, `!=`, `<`,
`<=`, `>`, `>=`, `&`, `|` and `~` say the same:

```python
Person.select().where(lambda p: (p.name == "Semmy") & (p.birth_date < date(2000, 1, 1)))
Person.select().where(lambda p: p.knows.name.equals("Moa"))  # one of them is
Person.select().where(lambda p: p.nationality.equals(schema.ns("NL")))
Person.select().minus(lambda p: p.email.ends_with("@example.org"))
```

Python's own `and`, `or`, `not` and `1 < x < 5` cannot work, and raise an error that says so. Two texts
can be compared with `==`, but type checkers find a wrong type only with `equals`.

**Members of a relation.** `some`, `every` and `none` ask about them, `where` filters what is read,
`select` reads several of their fields, `size` counts them, `as_` reads them as another shape:

```python
Person.select().where(lambda p: p.knows.some(lambda k: k.name.equals("Moa")))
Person.select(lambda p: p.knows.where(lambda k: k.email.is_defined()).name)
Person.select(
    lambda p: p.knows.select(lambda k: [k.name, k.knows.size()]).order_by(lambda k: k.name).limit(3)
)
Person.select(lambda p: p.knows.as_(Colleague).level)
```

A function uses its own parameter only: no query can compare a member with the outer node, so
`p` inside `lambda k: ...` is an error. `size()` right after `where()` counts all members, as in core.

**Names and computed values.** A dict names the fields, and makes each row a dict:

```python
from linked import Expr

Person.select(lambda p: {"title": p.name.ucase(), "born": p.birth_date.year(), "n": p.knows.size()})
Person.select(lambda p: {"who": Expr.first_defined(p.name, p.email)}).where(
    lambda p: p.name.strlen().gt(3)
)
Invoice.select(lambda i: {"status": i.status, "n": Expr.count()}).group_by("status").having(
    "n", lambda n: n.gt(1)
)
```

**Which nodes:**

```python
Person.select(lambda p: p.name).for_(semmy)  # one node: a Person, or None
Person.select_all().for_all([semmy, schema.ns("someone")])
Person.select(lambda p: p.name).order_by(lambda p: p.name).one()
Person.select().where(lambda p: p.knows.size().gt(5)).count()
Person.select().where(lambda p: p.name.equals("Moa")).exists()
Person.exists(semmy)
Person.select(lambda p: p.name).from_("https://acme.example.org/graph/draft")
```

Beware: `for_all([])` is no restriction, as in core. It reads every node, so check for an empty list
first.

**By labels**, for a shape that is known only when the program runs:

```python
from linked import shape_by_iri

shape_by_iri("https://acme.example.org/shape/acme-office/Person").select(["name", "knows.name"])
```

## Writing

An instance describes a node. Values are checked against the shape, and a `ValidationError` lists
every problem at once, before anything is sent.

```python
from linked import UNSET, change

Person.create(name="Moa", knows=[semmy, Person(name="Jinx")])
Person.update(email="moa@example.org").for_(semmy)
Person.update(email=None).for_(semmy)  # None or UNSET clears; what is left out stays
Person.update(knows=change(add=[semmy], remove=[schema.ns("someone")])).for_(semmy)
InvoiceLine.update(lambda i: {"price": i.price.times(2)}).where(lambda i: i.quantity.lt(3))
Person.upsert(name="Semmy").for_(semmy)
Person.delete(semmy)
Person.delete_where(lambda p: p.name.equals("Semmy"))
```

An update or upsert is told once which nodes to write to: `for_()`, `for_all()` for every node, or
`where()`. A second one is an error, where core forgets the first.

Dates with a time need a time zone. Numbers travel as doubles: one that a double cannot hold exactly
is refused rather than rounded. Give several values as a list: a `set` has no fixed order and is
refused.

## Running a query

`query.exec()` runs it and gives its result. `await query` does the same without holding up the event
loop: the query runs in a thread, with the context variables of the task.

| Query | Result |
| --- | --- |
| `Person.select(...)` | `list[Person]`; with a dict of fields a list of `Row`, which is a `dict` |
| `.for_(node)`, `.one()` | `Person` or `None` |
| `.count()`, `.exists()` | `int`, `bool` |
| `Person.create(...)`, `.update(...)`, `.upsert(...)` | the `Person` that was written |
| `Person.delete(...)` | `DeleteResult(deleted, count, failed)` |

A result has the types of the shape: a `Decimal`, a `date`, a `Person` with what was read of it. One
value that is not there is `None`, several are `[]`. Reading a property that was not asked for is an
error, not `None`. Computed fields without a name are under their name in the answer: `person["knows"]`
for `p.knows.size()`. An answer that does not fit is an `AnswerError` that names the field.

What a write gives is an echo of what was asked, not a new read: a node that did not exist gives the
same answer, a computed value is `None`, and `count` of a `delete_where` is 0. Only a read says what is
in the store.

`print(query)` shows the JSON, and `query.exec(dataset)` runs it in that dataset, whatever its shape.

## Stores

`LinkedStorage` knows which dataset has which shapes: the one that was set for the shape, else for the
nearest shape it extends, else the default. That is for the whole program, in every thread.

```python
from linked import LinkedStorage, RemoteDataset

people = RemoteDataset("http://localhost:4000", "t0ken")
billing = RemoteDataset("http://localhost:4001", timeout=10)
LinkedStorage.set_default_dataset(people)
LinkedStorage.set_dataset_for_shapes(billing, Invoice, InvoiceLine)
```

Setting a dataset sends nothing. `LinkedStorage.init()` asks every server whether it is there, which a
program does when it starts.

A query goes to one store. The invoices here have a `customer`, whose name is in the other store:
`i.customer.name` is not found there, so read the person by itself.

**`RemoteDataset`** speaks to a data server of `@_linked/server`. Nothing is sent twice: after a write
that ends as unreachable with status 0, only a read tells whether it was carried out. A redirect is
not followed, as the token is for that server only. Failures are a `RemoteDatasetError` with `url`,
`status`, `code` and `detail`, or one of its kinds, `RemoteDatasetUnreachableError` and
`RemoteDatasetUnauthorizedError`. The token is in no message. `headers=` is a function that gives more
headers for each request, such as those of the signed-in user.

A grouped query is sent too, and names what it needs. When the store behind the server cannot group,
the server refuses it, and the error has its reason. A server also refuses a create that chooses the
IRI of the new node (403).

**`linked.datasets.json`** has what differs each time the program is deployed. It is core's file, so one
serves an app in several languages:

```json
{
  "datasets": {
    "people": {
      "store": "@_linked/server/shapes/quadstores/RemoteDataset",
      "config": {"url": "${PEOPLE_URL:-http://localhost:4000}", "token": "${PEOPLE_TOKEN}"}
    }
  }
}
```

`load_stores("linked.datasets.json")` gives the datasets by name. `${PEOPLE_TOKEN}` is read from the
environment and must be set; `${PEOPLE_URL:-...}` has a default. Keys that start with `_` are comments.
The name in `store` is only looked up. For a kind of store of your own say what makes it:
`load_stores(file, {"acme/Store": lambda config: AcmeStore(config["path"])})`.

**A store of your own** extends `Dataset`. It lists in `supports` what it can do beside plain reads and
writes; a query that needs something else is refused before it is sent:

```python
from typing import Any

from linked import Dataset, Query


class Printer(Dataset):
    supports = ("ask", "groupBy")

    def read_query(self, query: Query[Any]) -> Any:
        print(query.to_json())
        return []


Person.select(lambda p: p.name).exec(Printer())
```

## Transactions

```python
def pay(invoice: Node, customer: Node) -> None:
    with LinkedStorage.transaction() as tx:
        Invoice.update(status="paid").for_(invoice).exec(tx)
        Person.update(email="moa@example.org").for_(customer).exec(tx)
```

The queries that get `tx` belong to it. The end of the block commits, an error rolls back, and
`async with` works too. A query that fails ends the transaction. Each store has a transaction of its
own, begun by its first query: with several stores a warning says that they are not one whole. A store
without transactions runs the queries at once, with a warning.

`LinkedStorage.begin()` gives a transaction to `commit()` or `rollback()` by hand.

## Values that are known later

`get_query_context("user")` stands for a node that is set when the query runs, wherever a node can
stand. Set it for a block: it belongs to the thread or task.

```python
from linked import get_query_context, use_query_context

mine = Person.select(lambda p: p.name).where(lambda p: p.knows.equals(get_query_context("user")))
with use_query_context(user=semmy):
    Person.select_all().for_(get_query_context("user"))
```

## Reusable selections

```python
from linked import FieldSet

card = FieldSet.for_(Person, lambda p: [p.name, p.email])
Person.select(card.add(lambda p: p.birth_date))
Person.select(lambda p: [p.name, p.knows.preload_for(card)])
```

## Triples and named graphs

```python
from linked import DraftGraph, Shape, TriplesBuilder, turtle
from linked.ontologies import rdf

TriplesBuilder.for_node(semmy).with_predicate(rdf.type)
DraftGraph.create(id="https://acme.example.org/graph/draft").with_content(
    turtle("<urn:a> <urn:b> 1 .")
)
Shape.delete(semmy)  # a node of any shape
```

A data server does not answer reads of triples yet: a `RemoteDataset` refuses them.

## Shapes in a store

A store can hold the shapes themselves, as SHACL: those of each package in a named graph of their own.
Import every module with shapes first: only what is imported is declared.

```python
from linked import AppShapes, sync_shape_graphs_routed


def write_shapes() -> None:
    app = AppShapes("https://acme.example.org/graph/shapes", package="acme.office")
    done = sync_shape_graphs_routed(app_shapes=app)
    for dataset, result in done.targets:
        print(dataset, "wrote", result.written, "had", result.skipped)
```

Each store gets the packages of the shapes that `LinkedStorage` sends to it, and the store of
`NodeShape` gets all. A graph is replaced as a whole, and only when its shapes changed. `AppShapes`
names the graph for the shapes that say that an owned node (`contains`) has one owner. When a store
fails the others are still done, and a `RoutedSyncError` has the errors and, in `result`, what was
done. `sync_shape_graphs(dataset)` does it for one store.

**Other graphs.** `LINKED_SHAPE_GRAPH` can be `package`, `default`, or the IRI of one graph for all
packages. Nothing reads it by itself, so a program sets it when it starts, as every program that uses
the store must:

```python
from linked import graph_targets_from_env, set_graph_targets

set_graph_targets(graph_targets_from_env())
```

A sync warns about shapes that another target left in the store, and does not move them.

**`orphans=` deletes data.** `orphans="all"` removes the graphs of packages that this program has not
declared, and a package that was not imported counts as one of them.

**One by one, in the default graph.** `sync_shapes(store)` writes each shape by itself, `sync_shape()`
only one, and `plan_sync()` says what would be done. A data server of `@_linked/server` refuses these
writes, and the error says so: they are for a dataset that reaches the store itself. For the same
reason a data server cannot remove the shapes that such a sync once left in the default graph:
`sync_shape_graphs()` writes the graphs, then says which shape it could not delete there.

```python
from linked import SyncTask, plan_sync, sync_shapes


def look_first(store: Dataset) -> list[SyncTask]:
    return plan_sync(store, orphans="owned_namespaces")  # reads only; task.run() writes


def write_each(store: Dataset) -> list[str]:
    return sync_shapes(store)  # gives the IRIs of what it wrote
```

**As Turtle**, the same text every time for the same shapes:

```python
from linked import package_to_turtle, shapes_to_turtle

shapes_to_turtle([Person, Invoice], prefixes={"schema": schema.NAMESPACE})
package_to_turtle("acme.office")  # None for a package without shapes
```

**Which shapes there are:**

```python
import linked

list(linked.shapes())  # every shape class, those of the library first
linked.shapes_of("acme.office")  # and linked.packages()
linked.shapes_for_class(schema.Person)
linked.sub_shapes(Person)  # and super_shapes()
Person.__shape__.properties  # what a shape says, as data
linked.shape_hash(Person)  # changes when the shape does
```

## Shape catalogs

There is one declared shape for an IRI. A server for several projects, or several versions of one, has
other properties under the same IRI. It makes a catalog of each, from the shapes as data (the JSON of
core's `toWire()`):

```python
from linked import ShapeCatalog

TASK = "https://example.org/shape/Task"
draft = ShapeCatalog.from_(
    [
        {
            "id": TASK,
            "label": "Task",
            "propertyShapes": [
                {
                    "label": "title",
                    "path": {"id": "https://example.org/title"},
                    "maxCount": 1,
                    "nodeKind": {"id": "http://www.w3.org/ns/shacl#Literal"},
                }
            ],
        }
    ],
    name="project-1#draft",
)
draft[TASK].select(["title"])
draft[TASK].select(lambda t: t.title).where(lambda t: t.title.contains("piano"))
draft[TASK].create(title="Tune the piano")
```

`draft[TASK]` is a shape class like any other. Its attributes are the labels of its properties, with a
`_` after a name that Python or shapes use. A query keeps to its catalog wherever it goes, and the JSON
has only IRIs. A catalog never changes. It has core's own shapes, and no other declared shape. All its
shapes are in the default dataset.

For code that finds shapes by itself, `with shape_catalog(draft):` makes `shape_by_iri()`, `shapes()`
and the like look in the catalog, in that block of that thread or task only.

## What there is

[`FEATURES.md`](FEATURES.md) lists every feature with how it reads here. Not here: ontologies are
registered but not written to a store (so `LINKED_ONTOLOGY_GRAPH` has no use yet), and queries are not read back from JSON.

## Types

The package is typed. In `lambda p: ...` an editor knows that `p` is a `Person`, that `p.knows.name` is
text and that `p.name.plus(1)` does not exist, and it knows which keywords `Person.create()` takes.
`mypy --strict` and pyright both work without a plugin.

## Development

```bash
pip install -e . pytest mypy pyright ruff
pytest && mypy && pyright && ruff check . && ruff format --check .
```

`tests/corpus/` has the cases of the wire contract in [`../contract`](../contract), or wherever
`LINKED_CONTRACT_DIR` points. A case of the contract that is not written there fails the tests, and
so does a contract that differs from the one in `contract.lock.json`. To move to a newer contract:
write what is new, then update the lock. `LINKED_NEXT_CONTRACT_DIR` points at a contract that is not
pinned yet, for its cases of stores, results, routing, ontologies, config and catalogs.
