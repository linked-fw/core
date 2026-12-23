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

A path can be more than one step: `prop("^ex:knows/ex:name")`, `prop([ex.knows, ex.name])` or
`prop(paths.one_or_more(ex.knows))`. A subclass inherits all properties and may narrow them
(`name: One[str] = prop(max_length=40)`) or forbid one (`hobby = disallowed()`).

To put `__linked_package__` in one place, set it in the `__init__.py` of a package.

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

Queries never change; each method gives a new one. A second `where`, `order_by` or `select`
replaces the first; join conditions with `&`.

**Conditions** use `==`, `!=`, `<`, `<=`, `>`, `>=`, `.in_()`, `.is_defined()` and `.is_missing()`,
joined with `&`, `|`, `~` and parentheses. Python's own `and`, `or`, `not` and `1 < x < 5` cannot
work, and raise an error that says so.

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

Conditions on members combine with others in any order; in the JSON they come first. Inside one,
attributes belong to the member, never to the outer node.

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

Dates with a time need a time zone. Numbers travel as doubles: one that a double cannot hold exactly
is refused rather than rounded.

## Values that are known later

`context("user")` stands for a node that is set when the query runs, wherever a node can stand:

```python
from linked import context, set_context

Person.select(Person.name).where(Person.best_friend == context("user"))
Person.select().where(Person.name == context("user")[Person.name])
set_context("user", semmy)
```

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

## Running a query

This library writes queries; a dataset runs them. It is any object with a `send` method:

```python
class Endpoint:
    def send(self, envelope: str, /) -> object: ...  # post it to a store


Person.select(Person.name).run(Endpoint())
```

## What there is

[`FEATURES.md`](FEATURES.md) lists every feature with how it reads here. Writing shapes as Turtle
and syncing them with a store are not there yet. `linked.shapes()` lists the declared shapes, and
`Person.__shape__` is what a shape says as data.

## Types

The package is typed. A type checker knows that `Person.friends.name` is text, that
`Person.name + 1` cannot be, and which keywords `Person.create()` takes. `mypy --strict` and pyright
both work without a plugin.

## Development

```bash
pip install -e . pytest mypy ruff
pytest && mypy && ruff check . && ruff format --check .
```

`tests/corpus/` has the cases of the wire contract in [`../contract`](../contract), or wherever
`LINKED_CONTRACT_DIR` points. A case of the contract that is not written there fails the tests, and
so does a contract that differs from the one in `contract.lock.json`. To move to a newer contract:
write what is new, then update the lock.
