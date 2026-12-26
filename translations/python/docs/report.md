---
summary: >
  `translations/python/`: a typed Python library that reads like core: shapes with restrictions,
  ontology modules, queries as functions with core's JSON, routing over datasets, the store of a data
  server, typed results, datasets from a file, shape catalogs, and shapes and
  ontologies synced as graphs.
packages: [core]
---

# Python translation

## PR

### Summary

`@_linked/core` for Python: the same shapes, the same queries, the same JSON on the wire, and any data server of `@_linked/server` answers it. An app looks like this. It is `examples/office`; `python examples/demo.py` runs it, with two small servers of its own.

The terms of an ontology are in a file of their own:

```python
# examples/office/ontologies/billing.py
NAMESPACE = "https://acme.example.org/ont/billing/"
ns = create_name_space(NAMESPACE)

Invoice = ns("Invoice")
InvoiceLine = ns("InvoiceLine")

number = ns("number")
status = ns("status")
```

Shapes are classes, with what their data must be like:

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

People are in one store, invoices in another. Where those are is in `linked.datasets.json`:

```python
# examples/office/stores.py
def connect() -> None:
    stores = load_stores(CONFIG)
    LinkedStorage.set_default_dataset(stores["people"])
    LinkedStorage.set_dataset_for_shapes(stores["billing"], [Invoice, InvoiceLine])
```

A query goes to the store of its shape, and gives instances of it. Editors, mypy and pyright know `p`:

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

What it sends is what core sends:

```python
from office.shapes import Person

(
    Person.select(lambda p: [p.name, p.birth_date, p.knows.name])
    .where(lambda p: p.knows.some(lambda k: k.name.equals("Semmy")))
    .order_by(lambda p: p.name)
    .to_json()
)
```

```json
{
  "v": "1.11",
  "shape": "https://acme.example.org/shape/acme-office/Person",
  "fields": ["name", "birthDate", "knows.name"],
  "where": {"knows.some": {"name": "Semmy"}},
  "sortBy": [{"name": "ASC"}]
}
```

Python 3.11 to 3.14, no dependencies; only writing ontologies to a store needs `pyoxigraph`, as the extra `linked-core[ontologies]`. Nothing is published, and this adds nothing outside `translations/python/` but its workflow. It builds on the contract in `translations/contract/`.

### Changes

- **Queries are functions of the node**: `where(lambda p: p.name.equals("Semmy"))`, with core's names in `snake_case`. The operators `==`, `<`, `&`, `|` and `~` work too.
- **Ontologies**: `linked.ontologies` has the terms core has, `create_name_space()` makes those of an app, and a package registers its ontologies with their data. Prefixes are the program's own.
- **Functions inside functions**: the inner one uses the parameter of the outer one, `p.knows.some(lambda k: k.hobby.equals(p.hobby))`. `Invoice.match(...)` reads nodes that no relation reaches, and `shared_as("name")` says that paths end at the same node.
- **Values of other datatypes**: `TypedLiteral`, or a class of the program's own. A `QueryExtension` gives it methods in queries, which type checkers know: `field.area.overlaps(Area("0,0 4,3"))`.
- **Running**: `query.exec()`, or `await query`. `LinkedStorage` sends a query to the dataset of its shape, and has transactions.
- **`RemoteDataset`**: the store of a data server, on the standard library.
- **Typed results**: a `Person`, a `date`, a `Decimal`. An answer that does not fit is an error that names the field.
- **`load_stores()`** reads core's `linked.datasets.json`. **`ShapeCatalog`** holds other shapes under the same IRIs, for a server of several projects.
- **Shapes** can be listed, hashed and written as Turtle, as before. `sync_shape_graphs_routed()` now writes them as whole graphs to every store that has them, which works through a data server.
- **Ontologies in a store**: `sync_ontologies_routed()` writes the Turtle files of the registered ontologies, each package as a graph, so that a select also finds the nodes of a subclass:

```python
from linked import sync_ontologies_routed


def write_ontologies() -> None:
    done = sync_ontologies_routed()
    for dataset, result in done.targets:
        print(dataset, "wrote", result.written, "had", result.skipped)
```

### For reviewers

- A query takes an instance wherever it takes a `Node`: `Invoice.delete(invoice)`. A relation refuses one that is of another shape.
- The function `headers` of a `RemoteDataset` runs for the user whose code runs the query, also when it is awaited. `tests/test_users.py` has several users at once in tasks, threads and transactions.
- An answer with another node than the one asked for, or without a count, is an error. Core gives it to the caller.
- A write with wrong data raises when it runs, not in `create()`. In a transaction it ends the transaction, also when the program catches the error. A write that got no answer of the server itself has `outcome_unknown`, and so has the error of a commit.
- After `change()` the relation is `person["knows"]`, a `Changed(added, removed)`; `person.knows` is an error, as what it holds is not known.
- `sync_shapes()`, which writes shape by shape, does not work through a data server: the server refuses its deletes and creates. The error and the README say so, and name `sync_shape_graphs()`.
- Before its first write to a store the ontology sync makes two small graphs there, to try whether the store infers from such graphs, and deletes them. Core does the same.
- Not here: reading a query back from its JSON.

### Verification

`pytest`, `mypy` (strict), `pyright`, `ruff check` and `ruff format --check` are clean on Python 3.11, and `pytest` passes on 3.12 to 3.14. The workflow runs all of them on the four versions.

| Run | Tests |
| --- | --- |
| Contract 1.11.0 | 3207 passed |

| Cases of contract 1.11.0 | Count |
| --- | --- |
| Queries: JSON, byte for byte | 1227 of 1227 |
| Queries: refused with an error | 213 |
| Queries: refused because they cannot be written | 18 |
| Queries: `where.quantifier-logic/condition-first`, `condition-first-or`, written with the quantifier first | 2 |
| Shapes: registry, Turtle, hashes, syncing | 182 of 182 |
| Ontologies, results, stores, routing, config | 502 of 502 |
| Sync of shapes as graphs | 31 of 31 |
| Sync of ontologies | 49 of 49 |
| Turtle files | 33 of 33; `turtle.other/graph` is refused, which the contract allows |
| Shape catalogs | 23 of 45; the other 22 read a query from its JSON |

`RemoteDataset` and the example run against local HTTP servers that check every request. The results and the syncs of shapes and of ontologies also ran against the reference server of the contract.

## Details

### Design

- **The parameter of a function is a class.** `p` is typed `type[Person]`, whose attributes are descriptors: `p.name` is a text expression, `p.knows` a relation, on an instance they are the values. So a checker knows a path of any length without a plugin. `Person.name` outside a function is an error that names the right form.
- **Layers.** Metadata (`metadata.py`, `registry.py`) → DSL (`shape.py`, `expressions.py`, `relations.py`, `select.py`, …) → model (`_model.py`, frozen dataclasses) → encoder (`_encode.py`, `_json.py`) → `LinkedStorage` (`storage.py`) → a `Dataset` → `_answers.py`. The DSL builds no JSON, the encoder knows no DSL, and an answer is read by the model of its query.
- **A shape is stored as any other data.** `_shape_data.py` describes a shape as a `NodeShape(...)`, and it goes through the same checks and encoder as every create. `_turtle.py` and `_hash.py` read the same data, so the three cannot differ.
- **An answer is not trusted.** Only what the query asked for is read, to the depth of the query. JSON that is nested too deep, values of another kind and numbers that do not fit are an `AnswerError`.

### Differences from core

| Decision | Why |
| --- | --- |
| An annotated class with class keywords, no `@linked_shape` decorator | A class cannot be forgotten to register, checkers know `p` from the annotation without a plugin, and a `target_class` in the body would be in the way of the property of that name. It reads as core's: `literal_property(path=..., required=True)`. |
| The operators beside the methods | Python users expect them. The methods are the documented form, as `==` between texts is not checked by type checkers. |
| Two targets on one write are refused | Core keeps the last and drops the other, which would write to other nodes. |
| A `datetime` for an `xsd:date` that is on another day in UTC is refused | It would be stored as the day before or after. A `date` is always written as that day. |
| `outcome_unknown` is on every `DatasetError`, and on the error that leaves a block, also one of the program; `tx.outcome_unknown` says it too | A program can tell by code that it must read before it writes again. |
| A sub-select with another page than one of the same relation is an error in `FieldSet.merge()` and `.add()` | One of the pages would be lost. |
| `shared_as("name")` and `shared_with(path)`, not `as` and `matches` | `as` is a word of Python, `as_()` is the cast, and `matches()` is the regular expression. |
| A type of values is a class, `Area("0,0 4,3")`, that names its two classes for queries: `ValueType[AreaExpr, AreaSet]` | Type checkers then know `field.area.overlaps(...)` from the annotation `One[Area]`, without a plugin. Core adds methods to its own classes. |
| `equals` of an extension also counts for `==`, but not for several values: `b.breaks.equals(...)` is the plain comparison | The second is what core writes. |
| A text that an extension refuses is read as a `TypedLiteral` | One bad value in a store would fail every read. |
| The name of a path of a node around, in a sub-select, is refused | Core drops the name without a word. |
| A node of a query that has ended, or of another one, is refused | The path would be read from another node. |
| What is wrong with the data of a write is told when it runs or becomes JSON, not by `create()`. Conditions and names are still checked at once | Core does the same. So the transaction hears of it and ends, also when the program catches the error. |
| An update of many nodes gives `None` | Core gives a node with an empty id. |
| After `change()` the attribute of the relation is an error, and `person["knows"]` is what was added and removed | The attribute is typed as a sequence of what the relation holds, which is not known. |
| A node that was read as another shape is refused in a relation | `Person.create(knows=[dog])` is a mistake. A node read as something more general is taken, and so is `Node(iri)`. |
| An awaited query runs in a new thread, not in one that asyncio has used before | In those another request may have left its user in a `threading.local`, which `headers` would read. |
| `await query.exec_async(tx)` | `await query` has no place for a transaction, and `exec(tx)` would hold up the event loop. |
| A select through a `RemoteDataset` that waits for a context gives `None` for one node, and `[]` for several | Core gives null for both. A list is what the caller has a type for, and the contract allows it. |
| A transaction inside the block of another gives a warning | They have nothing to do with each other, and it looks as if they had. |
| A cancelled query makes its transaction fail; a block that ends with queries nobody awaited fails too, core waits for them | A commit without one of its queries would be wrong without a word, and a coroutine that never began cannot be waited for. |
| A pattern that is long, deep, or repeats a repeat is not checked, with a warning | Python cannot stop a pattern that runs. |
| A value must have the type of its annotation, also when the shape states no datatype | `Book.create(title=3)` would make every later read of a title fail. |
| A query in a transaction block that is not given the transaction gives a warning | It is easy to forget, and runs outside it. |
| The `timeout` is not for the `headers` function | Python cannot stop a function, and in a thread of its own it would lose the thread-locals that say who is signed in. |
| An answer has at most `max_answer_size` bytes, 256 MB by default | A server could fill the memory. |
| `headers` that gives something else than headers is an error; one that raises gives a warning, as in core | The first is a mistake in the program, and nothing is sent. |
| `exec()` and `await`, no promise | One library for both kinds of program. `await` runs the query in a thread, with the context variables of the code that made the call. |
| `set_default_dataset()` sends nothing | `LinkedStorage.init()` asks the servers, when the program chooses. A transaction prepares its own store. |
| Queries of one transaction run one after another | Threads can share one. |
| Contexts belong to a thread or task | A server answers several users at once. `use_query_context()` sets them for a block. |
| Results are instances; a dict of fields gives `Row` dicts | Named fields are of no shape. A property that was not asked for is an error, not `None`. |
| A computed value in the echo of a write is `None` | The store does not say what it became. |
| `204` or `null` for a list is an error | An empty list would pass for data. |
| `RemoteDataset(headers=...)` | Core has one function for the whole program; here each store has its own. |
| The name of a store in the config file is looked up, never imported | A file with settings should not choose code. A program gives its own kinds with `stores={...}`. |
| `"config": null` is refused | It looks like a mistake; leaving it out is allowed. |
| `ShapeCatalog` is a value: `draft[iri]` is a shape class | A query keeps its catalog by itself, also in another thread. The block `shape_catalog(draft)` is for code that looks shapes up. |
| A catalog refuses shape data that is wrong | Dropping it would give a shape that accepts more. There is no `registerRuntimeShape`: a catalog does that. |
| When a store fails, `sync_shape_graphs_routed()` raises after the others are done; the result is on the error | Core lists it in `failed`, which a program that does not look would miss. `sync_shapes()` raises as well. |
| A sync of a package without declared shapes is refused, and `orphans="all"` with nothing declared | The first is a typing mistake or a missing import, the second deletes the shapes of every package. |
| No `turtleFor` and no `graphContent` | There is no build that writes `shapes.ttl` files in Python. |
| `limit(-1)`, `limit(1.5)`, NaN, a number a double cannot hold, a datetime without a zone and a `set` as a value are refused | Core writes, rounds or orders them; the reader would get something else than was meant. |
| Never other bytes than core | Where core loses part of a query and no case shows it, the query is refused with the way to write it. |

### Smaller decisions

- **An override has a type that fits the one above it**: the same, one of a union, a shape for a node. `One[Any]` keeps the type of the shape above. An annotation that says something else is refused, as the rule of the parent would stay without a word.
- **`upsert()` with a function is unknown to type checkers**, as in core. It has the JSON of the contract, and a data server refuses it.
- **`!=` between literals of an unknown datatype** finds nobody in a SPARQL store. The JSON is core's; the README has the form that works.
- **Turtle is read by `pyoxigraph`**, from version 0.4. It passes all Turtle cases; `rdflib` changes the order of triples, the spelling of numbers and the case of languages. Without the extra the sync stops before it sends anything, and says what to install.
- **A trial in a store that goes wrong is a warning**, and the ontologies are written, as in core. `Dataset.data_root`, or `DATA_ROOT` of the environment, says where its two graphs are.
- **`sync_ontologies(orphans="all")` with only the library's own ontologies registered is refused**, as it is for shapes. A name in `packages=` that has no ontologies is no error, as in core.
- **Graph content is `turtle(...)` or `ntriples(...)`**, or a dictionary with the keys of the JSON, which keeps their order.
- **Three functions sync shapes.** `sync_shapes()` does everything and gathers failures in an `ExceptionGroup`. `plan_sync()` gives the tasks, to look first. `sync_shape()` writes one shape. With only the built-in shapes declared, `orphans="all"` is refused, as it would delete every stored shape.
- **Patterns have the meaning they have in JavaScript**, down to UTF-16 units. `_patterns.py` translates them. The few that Python cannot run accept every value, with a warning. The README names them.
- **A name in the result is there once.** Two fields that would have it, one of them named by hand, are refused. Names that are whole numbers come first, as JavaScript orders them.
- **What is easily mistaken fails loudly**: a query, relation or condition used as a truth value, a loop over one, an f-string with an expression, a base class that is no shape, an annotation without a property.
- **A name in an annotation means the shape of its own module**, also when that is declared later. Two candidates in other modules are an error that asks for an import.
- **A count with a filter** is refused in a condition, a computed value and an order, where core loses the filter. Selected by itself it keeps it.
- **A boolean property that states no datatype** is a condition only as a part of another one, as in core.
- **A node knows its function.** Every function gets a node with a mark of its own; the encoder compares the marks and writes a `^` for each function between, so nobody counts.
- **Two shapes cannot share an IRI**, and two attributes no label. A module may be reloaded.
- **Nesting has a limit** of about 900 conditions joined one by one; the error proposes `.one_of()`.

### Not expressible

`create` no-data, into, into-empty; `create.nested` unshaped; `update` no-data, into; `update.bulk` all-list, all-empty-list; `update.set-change` other-key; `upsert` for-all, where; `delete` no-mode, all-after-where, into, all-list, all-builder-list; `delete.shapeless` all, into. All are refusals. The reasons are beside them in `tests/corpus/mutations.py`, and `tests/typing_cases/refused.py` shows that a type checker refuses the ones that are a wrong call.

### Checks against core

For 1.11, 21 queries with paths of outer nodes and filters that no case has were written in both: the same JSON, or refused by both.

102 queries beyond the corpus are in `tests/test_combinations.py`, with what core writes for them; four changed with core's fixes and were made again. The comparison with core for 16,600 pairs of random shapes and 1,600 random syncs is of the first round, and was not repeated.

Against the reference server of the contract, on core's SPARQL store:

- Of the 163 results cases that are marked for it 159 fit. `results.writes/delete-shapeless` and the three of `results.shared-nodes` are refused before they are sent, as a data server lists neither `shapelessDelete` nor `sharedNodes`.
- `sync_shape_graphs()` wrote the packages of core and of the example and the graph of the app, and a second sync skipped all three. `sync_shape_graphs_routed()` found nothing to do after it.
- `sync_shape()` was refused, as it must be (`keepIncoming`).

- `sync_ontologies()` wrote the packages of core and of the example. A second sync skipped both, and nothing of the trial was left. With one shared graph the same. A select then found a node of a subclass, which it did not find before.

With `--store memory` the server has no queries of whole graphs, so a sync of shapes fails there with an error for each shape. A transaction ran and was committed.

### Beyond core

Core's builder refuses these. Its `fromJSON` reads the JSON of each and writes the same bytes again; the examples are in `tests/test_beyond_core.py`, beside twelve that core 1.11 writes too, with the same bytes.

- Arithmetic and other methods of numbers on `.size()`.
- `.is_defined()` on an aggregate in `having()`.
- A filter on a literal property with several values: `p.nick_names.where(...)`.
- `.size()` as the new value of a property in an update.

### What breaks with contract 1.11

- The server has to be upgraded before the programs that use it.
- `.for_all([])` of a read is nobody, and sends nothing. It was everyone.
- A named sub-select or filtered relation answers under its name, not under the label of the relation.
- A subclass can no longer forbid a required property, require a forbidden one, or have a `max_count` below the `min_count` of a shape above it. It can no longer give a property another type either, such as `Many[str]` over `One[str]`; the annotation was ignored.
- A computed value without a result keeps the old value in an update. It cleared it.
- The state of a transaction is `"unknown"` too after a write without a clear answer in a store without transactions. A 501 is a refusal.

### Open points

- In core, `equals` on several values of an extension is the plain comparison, on one value the function of the extension. This library does the same.
- A data server does not list `sharedNodes`, and no extension, so those queries cannot run there yet.

- `load_stores()` warns when a dataset in the file has `ontologyGraph` or `shapeGraph`.
- After a sync through a data server, shapes that an older sync left in the default graph stay, and `sync_shape_graphs()` ends with an error that names the first. They have to be removed on the server. Core has the same.
- The 22 cases `catalogs.decode/*` need a reader of query JSON, which this library does not have.
- `src/linked/data/core.ttl` is a copy of core's file. Nothing tells when core's changes. Two programs with different copies that share a store each write the graph of `@_linked/core` again.
