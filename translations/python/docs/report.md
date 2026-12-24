---
summary: >
  `translations/python/`: a typed Python library that reads like core: shapes with restrictions,
  ontology modules, queries as functions with core's JSON, routing over datasets, the store of a data
  server, typed results, datasets from a file, shape catalogs, and shapes synced as graphs. Ontology sync is not in it.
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
  "v": "1.10",
  "shape": "https://acme.example.org/shape/acme-office/Person",
  "fields": ["name", "birthDate", "knows.name"],
  "where": {"knows.some": {"name": "Semmy"}},
  "sortBy": [{"name": "ASC"}]
}
```

Python 3.11 to 3.14, no dependencies. Nothing is published, and this adds nothing outside `translations/python/` but its workflow. It builds on the contract in `translations/contract/`.

### Changes

- **Queries are functions of the node**: `where(lambda p: p.name.equals("Semmy"))`, with core's names in `snake_case`. The operators `==`, `<`, `&`, `|` and `~` work too.
- **Ontologies**: `linked.ontologies` has the terms core has, `create_name_space()` makes those of an app, and a package registers its ontologies with their data. Prefixes are the program's own.
- **Running**: `query.exec()`, or `await query`. `LinkedStorage` sends a query to the dataset of its shape, and has transactions.
- **`RemoteDataset`**: the store of a data server, on the standard library.
- **Typed results**: a `Person`, a `date`, a `Decimal`. An answer that does not fit is an error that names the field.
- **`load_stores()`** reads core's `linked.datasets.json`. **`ShapeCatalog`** holds other shapes under the same IRIs, for a server of several projects.
- **Shapes** can be listed, hashed and written as Turtle, as before. `sync_shape_graphs_routed()` now writes them as whole graphs to every store that has them, which works through a data server.

### For reviewers

- A query takes an instance wherever it takes a `Node`: `Invoice.delete(invoice)`.
- An answer with another node than the one asked for, or without a count, is an error. Core gives it to the caller.
- `sync_shapes()`, which writes shape by shape, does not work through a data server: the server refuses its deletes and creates. The error and the README say so, and name `sync_shape_graphs()`.
- Not here: writing ontologies to a store, and reading a query back from its JSON.

### Verification

`pytest`, `mypy` (strict), `pyright`, `ruff check` and `ruff format --check` are clean on Python 3.11, and `pytest` passes on 3.12 to 3.14. The workflow runs all of them on the four versions.

| Run | Tests |
| --- | --- |
| Pinned contract 1.10.4 | 2073 passed; the cases of the new layers are skipped |
| The newer contract, with the cases of the new layers | 2520 passed (commit 920c074 of core) |

| Cases of contract 1.10.4 | Count |
| --- | --- |
| Queries: JSON, byte for byte | 1007 of 1007 |
| Queries: refused with an error | 152 |
| Queries: refused because they cannot be written | 13 |
| Queries: `where.quantifier-logic/condition-first`, `condition-first-or`, written with the quantifier first | 2 |
| Shapes: registry, Turtle, hashes, syncing | 175 of 175 |

`RemoteDataset` and the example run against local HTTP servers that check every request.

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
| A commit without an answer of the server gives the state `"unknown"` | It may have been carried out, so it is not called rolled back. That is also so for 502, 504 and an empty answer. |
| On a store without transactions a rollback gives the state `"failed"`, core `rolledBack` | What was written stays. The test of `routing.transactions/unsupported` expects this. |
| An update of many nodes gives `None` | Core gives a node with an empty id. |
| Reading a relation after `change()` is an error | The property is typed as a sequence, and what it holds is not known. |
| `await query.exec_async(tx)` | `await query` has no place for a transaction, and `exec(tx)` would hold up the event loop. |
| `RemoteDataset` sends the node a context stands for, also in conditions | A server refuses contexts, as its own are not the caller's. Without a node a read gives nothing (`None`, and `[]` where core gives null for a list) and a write is an `UnresolvedContextError`. |
| A cancelled query makes its transaction fail; a block that ends with queries nobody awaited fails too, core waits for them | A commit without one of its queries would be wrong without a word, and a coroutine that never began cannot be waited for. |
| A pattern that is long, deep, or repeats a repeat is not checked, with a warning | Python cannot stop a pattern that runs. |
| A value must have the type of its annotation, also when the shape states no datatype | `Book.create(title=3)` would make every later read of a title fail. |
| A query in a transaction block that is not given the transaction gives a warning | It is easy to forget, and runs outside it. |
| The `timeout` is not for the `headers` function | Python cannot stop a function, and in a thread of its own it would lose the thread-locals that say who is signed in. |
| An answer has at most `max_answer_size` bytes, 256 MB by default | A server could fill the memory. |
| `headers` that gives something else than headers is an error; one that raises gives a warning, as in core | The first is a mistake in the program, and nothing is sent. |
| A function reads its own parameter only | The wire has no way to compare a member with the outer node. Core writes another query than the one meant. |
| `exec()` and `await`, no promise | One library for both kinds of program. `await` runs the query in a thread, with the context variables of the task. |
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

- **Graph content is `turtle(...)` or `ntriples(...)`**, or a dictionary with the keys of the JSON, which keeps their order.
- **Three functions sync shapes.** `sync_shapes()` does everything and gathers failures in an `ExceptionGroup`. `plan_sync()` gives the tasks, to look first. `sync_shape()` writes one shape. With only the built-in shapes declared, `orphans="all"` is refused, as it would delete every stored shape.
- **Patterns have the meaning they have in JavaScript**, down to UTF-16 units. `_patterns.py` translates them. The few that Python cannot run accept every value, with a warning. The README names them.
- **A name in the result is there once.** Two fields that would have it, one of them named by hand, are refused. Names that are whole numbers come first, as JavaScript orders them.
- **What is easily mistaken fails loudly**: a query, relation or condition used as a truth value, a loop over one, an f-string with an expression, a base class that is no shape, an annotation without a property.
- **A name in an annotation means the shape of its own module**, also when that is declared later. Two candidates in other modules are an error that asks for an import.
- **A computed value or count that would lose a cast or a filter** is refused, unless core has a case for it.
- **`in_transaction()` comes last.** Core loses the transaction when another step follows it.
- **Two shapes cannot share an IRI**, and two attributes no label. A module may be reloaded.
- **Nesting has a limit** of about 900 conditions joined one by one; the error proposes `.one_of()`.
- **`disallowed()` does nothing for a property whose last declaration gives no `max_count`**, because core does that and the hash depends on it. This library gives a warning.

### Not expressible

`create` no-data, into, into-empty; `create.nested` unshaped; `update` no-data, into; `update.set-change` other-key; `upsert` for-all, where; `delete` no-mode, into; `delete.shapeless` all, into. All are refusals. The reasons are beside them in `tests/corpus/mutations.py`, and `tests/typing_cases/refused.py` shows that a type checker refuses the ones that are a wrong call.

### Checks against core

Made for the queries, hashes, Turtle and shape syncs of the first round, and not repeated since: 150 queries beyond the corpus, 16,600 pairs of random shapes and 1,600 random syncs gave the same bytes as core. 102 of the queries stay as `tests/test_combinations.py`.

The 94 results cases that the contract marks for it were also read from the contract's own test server. 93 fit, and `results.writes/delete-shapeless` is refused before it is sent, as a data server does not list `shapelessDelete`. That server has no queries of whole graphs, so the sync of shape graphs ran only against the exchanges of the contract and a small server in the tests.

### Beyond core

Core's builder refuses these or crashes on them. Its `fromJSON` reads the JSON of each and writes the same bytes again; 20 examples are in `tests/test_beyond_core.py`.

- Arithmetic and other number methods on `.size()`, and `.size()` in another computed value.
- A property or relation as an argument of `Expr.concat`, `Expr.first_defined` and `Expr.if_then`, and in `equals()` of a relation to one node.
- A comparison compared with a boolean property; `.is_defined()` on an aggregate in `having()`.
- A cast after a relation with several values: `p.friends.first_pet.as_(Dog)`.
- A filter on a literal property with several values: `p.nick_names.where(...)`.
- `.size()` as the new value of a property in an update.

### Open points

- Ontology sync is not started. `LINKED_ONTOLOGY_GRAPH` is read and checked by `graph_targets_from_env()`, and has no use until then. `load_stores()` warns when a dataset in the file has `ontologyGraph` or `shapeGraph`.
- The pinned contract is 1.10.4. The cases of the new layers run from a newer one through `LINKED_NEXT_CONTRACT_DIR`; without it they are skipped. The workflow of the pull request tests the merge with the newer contract, so the tests that compare with the pin (the lock, the list of features, new cases, the new shape `Sparse`) fail there until the pin moves.
- After a sync through a data server, shapes that an older sync left in the default graph stay, and `sync_shape_graphs()` ends with an error that names the first. They have to be removed on the server. Core has the same.
- The five cases `catalogs.decode/*` need a reader of query JSON, which this library does not have.
- `src/linked/data/core.ttl` is a copy of core's file. Nothing tells when core's changes.
