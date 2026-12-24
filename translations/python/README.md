# linked-core for Python

Declare SHACL shapes as Python classes and query linked data with typed expressions. Queries become
the same JSON as those of the TypeScript library `@_linked/core`, so any store that understands one
understands the other.

Python 3.11 or later, no dependencies. Not published yet; install it from a checkout:

```bash
pip install -e translations/python
```

## Shapes

A shape is a class, a property is an annotated attribute. The annotation says how many values there
are (`One`, `Many`, `Ordered` for a list) and of which type; `prop()` gives the path and any
constraints.

```python
from datetime import date, datetime
from typing import Literal

from linked import Many, Namespace, Node, One, Ordered, Shape, fn, prop

__linked_package__ = "acme.people"  # part of the IRI of every shape in this module

ex = Namespace("https://example.org/")


class Person(Shape, target_class=ex.Person):
    name: One[str] = prop(ex.name, required=True, max_length=80)
    hobby: One[str] = prop(ex.hobby)
    born: One[date] = prop(ex.birthDate)
    best_friend: One["Person"] = prop(ex.bestFriend)
    friends: Many["Person"] = prop(ex.knows)
    pets: Many["Pet"] = prop(ex.pet)
    status: One[Literal["active", "away"]] = prop(ex.status)


class Pet(Shape, target_class=ex.Pet):
    name: One[str] = prop(ex.name)


class Dog(Pet, target_class=ex.Dog):
    guard_level: One[int] = prop(ex.guardLevel)
```

Attributes are `snake_case` and their labels in JSON `camelCase` (`best_friend` → `bestFriend`);
`prop(..., label="BFF")` picks another. Every shape has `id`, `label` and `type`. With
`from __future__ import annotations` the quotes around later names are not needed.

A path can be more than one step: `prop([ex.knows, ex.name])`, `prop(paths.inverse(ex.knows))` or
`prop(paths.one_or_more(ex.knows))`. A string such as `"^ex:knows"` works too, but it is stored as
written: write full IRIs (`"^<https://example.org/knows>"`), as a store that you sync the shapes to
does not know your prefixes.

A subclass inherits all properties and may narrow them (`name: One[str] = prop(max_length=40)`) or
forbid one (`hobby = disallowed()`). A property that is declared again keeps its counts, type and
path, but not its `pattern`, lengths, ranges and `in_`: repeat those.

A `pattern` is a JavaScript regular expression, since every library reads the same shapes. The few
that Python cannot run, such as `\p{L}` and a lookbehind of varying length, are stored but not
checked, with a warning. A reference to a group inside a repeated group, as in `^(?:(a)|b)*\1$`, can
find another text than in JavaScript, so a value that core accepts may be refused. A compiled `re.compile(...)` is refused, as Python's syntax and flags can
mean something else.

To put `__linked_package__` in one place, set it in the `__init__.py` of a package. Without it the
name of the top-level Python package is used. A script started by its file name (`python things.py`)
has no such name and raises an error: the IRIs of its shapes would depend on how it is started.

## Reading

Attributes of the class are the language of queries:

```python
query = (
    Person.select(Person.name, Person.friends.name)
    .where((Person.name == "Semmy") & (Person.born < date(2000, 1, 1)))
    .order_by(Person.born, descending=True)
    .limit(10)
)
query.to_json()
```

```json
{"v":"1.10","shape":"https://linked.cm/shape/acme-people/Person","fields":["name","friends.name"],"limit":10,"where":{"name":"Semmy","born":{"<":{"@date":"2000-01-01T00:00:00.000Z"}}},"sortBy":[{"born":"DESC"}]}
```

Queries never change; each method gives a new one. A second `where` adds to the first, on updates and
deletes too (in core's TypeScript it replaces the first). A second `order_by` or `select` replaces:

```python
adults = Person.select(Person.name).where(Person.born < date(2008, 1, 1))
adults.where(Person.hobby == "Chess")  # both conditions
Dog.delete_where(Dog.guard_level == 0).where(Dog.name == "Rex")  # both conditions
```

**Conditions** use `==`, `!=`, `<`, `<=`, `>`, `>=`, `.in_()`, `.is_defined()` and `.is_missing()`,
joined with `&`, `|`, `~` and parentheses. Python's own `and`, `or`, `not` and `1 < x < 5` cannot
work, and raise an error that says so. Compare a boolean property with a value: `Dog.trained == True`,
or `Dog.trained.is_(True)` if your linter objects to that.

**Members of a relation** are written with their own class. `any`, `all` and `none` ask about them,
`where` filters what is read, `select` reads several of their fields:

```python
semmy = ex.semmy  # a Node

Person.select().where(Person.friends.any((Person.name == "Moa") & (Person.hobby == "Chess")))
Person.select().where(Person.friends.none(lambda friend: friend.hobby == "Chess"))
Person.select().where(Person.best_friend == semmy)
Person.select(Person.friends.where(Person.hobby == "Chess").name)
Person.select(Person.friends.select(Person.name, pets=Person.pets.size()).order_by(Person.name))
Person.select(Person.pets.as_(Dog).guard_level)  # the pets that are read as dogs
```

Conditions on members combine with others in any order; in the JSON they come first.

**A common mistake:** inside `any`, `all`, `none` and `where`, a class attribute always means the
member, never the node outside. `Person.friends.any(Person.name == Person.hobby)` finds friends whose
name is their *own* hobby. No query can compare a member with the outer node. The parameter of an
outer `lambda`, and a class attribute inside a `lambda`, mean the innermost member too; as that is
rarely what was meant, they are refused in the condition of an update or delete.

`.size()` right after `.where()` counts all members, as in core: the filter is not part of the count.

**Computed values and names.** Keywords name the fields of a result:

```python
Person.select(title=Person.name.upper(), born_in=Person.born.year, friends=Person.friends.size())
Person.select(who=fn.coalesce(Person.name, Person.hobby)).where(Person.name.length() > 3)
```

**Which nodes.** `.for_id(node)`, `.for_ids([...])`, `.one()`, `.exclude(...)`, `.from_graphs(...)`:

```python
Person.select_all().for_id("https://example.org/semmy")
Person.select(Person.name).exclude(Person.hobby == "Chess").from_graphs("https://example.org/graph")
```

Beware: `.for_ids([])` is no restriction, as in core. It reads every node, so check for an empty list
first.

**Counting, asking, grouping:**

```python
Person.select().where(Person.hobby == "Chess").count()
Person.exists(semmy)
Person.select(hobby=Person.hobby, n=fn.count()).group_by("hobby").having(fn.count() > 1)
```

## Writing

An instance describes a node. Values are checked against the shape, and a `ValidationError` lists
every problem at once.

```python
from linked import UNSET, change

Person.create(name="Moa", best_friend=semmy, friends=[Person(name="Jinx"), ex.kim])
Person.update(hobby="Go").for_id(semmy)
Person.update(hobby=None).for_id(semmy)  # None or UNSET clears; what is left out stays
Person.update(friends=change(add=[ex.kim], remove=[ex.moa])).for_id(semmy)
Dog.update(guard_level=Dog.guard_level + 1).where(Dog.guard_level < 3)
Person.upsert(name="Semmy").for_id(semmy)
Person.delete(semmy)
Person.delete_where(Person.hobby == "Chess")
```

An update or upsert is told once which nodes to write to: a second `for_id()` or `for_all()`, or a
`where()` beside them, is an error. Core forgets the first.

Dates with a time need a time zone. Numbers travel as doubles: one that a double cannot hold exactly
is refused rather than rounded. Give several values as a list: a `set` has no fixed order and is
refused.

Every query can run in a transaction of the store, by its id: `query.in_transaction("t-1")`. It comes
last; a step after it is refused.

## Values that are known later

`context("user")` stands for a node that is set when the query runs, wherever a node can stand:

```python
from linked import context, set_context

Person.select(Person.name).where(Person.best_friend == context("user"))

set_context("user", semmy)  # for this thread or task, until it is set again
Person.select().where(Person.best_friend.name == context("user")[Person.name])
```

A property of a context, as in the last line, needs the node to be set when the query is written.
Compare nodes instead where you can. Core's reader looks such a property up on the shape that is
queried, not on that of the context: when they are different shapes, a server may refuse the query
or read another property.

A server handles many requests in one thread, so set it for a block there:

```python
from linked import use_context

with use_context(user=semmy):
    ...  # run queries
```

`for_id(context("user"))` takes the node that is set at that moment; anywhere else the store or, for
`change(remove=...)`, `to_json()` looks it up.

## Reusable selections

```python
from linked import FieldSet

card = FieldSet(Person, Person.name, Person.best_friend.name)
Person.select(card.add(Person.hobby))
Person.select(Person.friends.preload(card))
```

## Triples and named graphs

```python
from linked import DraftGraph, Triples, rdf, turtle

Triples.for_node(semmy).with_predicate(rdf.type)
DraftGraph.create(id="https://example.org/draft").with_content(turtle("<urn:a> <urn:b> 1 ."))
```

Content can also be given as in the JSON, `{"text": ..., "mediaType": "text/turtle"}`; the query keeps
the order of the keys.

## Running a query

This library writes queries; a dataset runs them. It is any object with a `send` method:

```python
class Endpoint:
    def send(self, envelope: str, /) -> object: ...  # post it to a store


Person.select(Person.name).run(Endpoint())
```

With an asynchronous `send`, `await query.run(dataset)`. To look at a query, `print(query)` shows its
JSON.

## Shapes in a store

A store can hold the shapes themselves, as SHACL. A sync writes the declared shapes that the store
does not have, or has differently; nothing is sent for the others. Import every module with shapes
first: only what is imported is declared.

```python
from linked import plan_sync, sync_shape, sync_shapes


class Store:
    def send(self, envelope: str, /) -> object: ...  # a select must give its rows: [{"id": ...}]


sync_shapes(Store())  # gives the IRIs of what it wrote
sync_shape(Person, Store())  # one shape; True when it was written

for task in plan_sync(Store()):  # reads only; the tasks write
    print(task.action, task.shape)
    task.run()
```

`force=True` writes shapes that did not change too. When some shapes fail, `sync_shapes()` does the
others and raises an `ExceptionGroup`.

**`orphans=` deletes data.** It removes the stored shapes that this program has not declared, and a
shape in a module that was not imported counts as one of them. `orphans="owned_namespaces"` looks
only at the packages this program has shapes of; those must be imported completely. `orphans="all"`
looks at every stored shape: only for the one program that writes to the store, with every shape
imported. It is refused when no shapes but those of the library are declared.

To see what a sync covers before it runs, look at the shapes and at its plan. Nothing is written:

```python
from linked import shapes

print([shape.__iri__ for shape in shapes()])  # every shape a sync compares with the store
plan = plan_sync(Store(), orphans="owned_namespaces")
print([task.shape for task in plan if task.action == "delete"])
```

A shape you miss in the first list is in a module that was not imported. Without any shapes of your
own, a sync writes only those of the library.

With an asynchronous dataset use `linked.aio`: `await aio.sync_shapes(store)`, and the same for
`sync_shape` and `plan_sync`.

**As Turtle**, for a file or a named graph. The text is the same every time for the same shapes:

```python
from linked import ShapesGraph, package_to_turtle, shapes_to_turtle

shapes_to_turtle([Person, Pet], prefixes={"ex": "https://example.org/"})
people = package_to_turtle("acme.people")  # None for a package without shapes
ShapesGraph.create(id=ShapesGraph.iri_for("acme.people")).with_content(turtle(people or ""))
```

**Which shapes there are:**

```python
import linked

list(linked.shapes())  # every shape class, those of the library first
linked.shapes_of("acme.people")  # and linked.packages()
linked.shape_by_iri("https://linked.cm/shape/acme-people/Person")  # find_shape() gives None
linked.shapes_for_class(ex.Pet)
linked.sub_shapes(Pet)  # and super_shapes()
Person.__shape__.properties  # what a shape says, as data
linked.shape_hash(Person)  # changes when the shape does
```

The stored shapes read like any other data: `linked.metamodel` has `NodeShape` and `PropertyShape`.

## What there is

[`FEATURES.md`](FEATURES.md) lists every feature with how it reads here.

## Types

The package is typed. A type checker knows that `Person.friends.name` is text, that
`Person.name + 1` cannot be, and which keywords `Person.create()` takes. `mypy --strict` and pyright
both work without a plugin.

## Development

```bash
pip install -e . pytest mypy pyright ruff
pytest && mypy && pyright && ruff check . && ruff format --check .
```

`tests/corpus/` has the cases of the wire contract in [`../contract`](../contract), or wherever
`LINKED_CONTRACT_DIR` points. A case of the contract that is not written there fails the tests, and
so does a contract that differs from the one in `contract.lock.json`. To move to a newer contract:
write what is new, then update the lock.
