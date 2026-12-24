---
summary: >
  `translations/python/`: a typed Python library that declares shapes as classes, writes the queries
  of core as identical wire JSON, and lists, prints, hashes and syncs shapes as core does. Every case
  of contract 1.10.4 passes, apart from 13 refusals that cannot be written in Python.
packages: [core]
---

# Python translation

## PR

### Summary

Python developers can declare SHACL shapes as classes, write every query of core's DSL with the same JSON on the wire, and sync the shapes to a store. Class attributes are the query language, as in SQLAlchemy:

```python
Person.select(Person.name, Person.friends.name).where(
    (Person.name == "Semmy") & (Person.hobby == "Go")
)

sync_shapes(store)  # or: await aio.sync_shapes(store)
```

Python 3.11 to 3.14, no dependencies, typed. Nothing is published, and this adds nothing outside `translations/python/` but its workflow. It builds on the contract in `translations/contract/`.

### Changes

- `src/linked/`: shapes and metadata, the DSL, one immutable query model, one encoder with its own JSON writer.
- `src/linked/` for shapes themselves: the registry, the shapes that shapes are stored with (`linked.metamodel`), Turtle, the hash, and syncing for datasets that answer at once and for asynchronous ones (`linked.aio`).
- `tests/corpus/` and `tests/shapes_corpus/`: every case of the contract, written in this library. The suite fails when a case is missing.
- `tests/test_silent_mistakes.py`: what would otherwise give another query than the one written.
- `tests/`: metadata of all shapes, the contract lock, declarations, ergonomics, error messages, types, 102 combinations of features with core's own JSON, and 20 queries that only core's reader takes.
- `README.md` (its examples run as a test) and `FEATURES.md` (checked against `features.json`).
- `.github/workflows/translations-python.yml`: tests, mypy, pyright and ruff on Python 3.11 to 3.14.

### For reviewers

- A second `.where()` adds to the first, on reads, updates and deletes, as SQLAlchemy does. In core it replaces the first. The JSON is that of one `.where()` with both conditions.
- `disallowed()` does nothing for a property whose last declaration gives no `max_count`, because core does that and the hash depends on it. This library gives a warning.

### Verification

`pytest`: 1806 passed. `mypy` (strict) and `pyright`: no errors. `ruff check` and `ruff format --check`: clean. The workflow runs the same on four Python versions.

| Cases of contract 1.10.4 | Count |
| --- | --- |
| Queries: JSON, byte for byte | 1007 of 1007 |
| Queries: refused with an error | 152 |
| Queries: refused because they cannot be written | 13 |
| Queries: `where.quantifier-logic/condition-first`, `condition-first-or`, written with the quantifier first | 2 |
| Shapes: registry, Turtle, hashes, syncing | 175 of 175 |

The 46 sync cases run twice, with a dataset that answers at once and with an asynchronous one.

## Details

### Design

- **One class per shape, three uses.** `Person` is the shape and the start of queries, `Person.name` a typed expression, `Person(name="Moa")` the description of a node to write. Type checkers see a relation as `type[Person]`, so completion works through any number of steps, without a plugin.
- **Layers.** Metadata (`metadata.py`, `registry.py`) → DSL (`shape.py`, `expressions.py`, `relations.py`, `select.py`, …) → model (`_model.py`, frozen dataclasses) → encoder (`_encode.py`, `_json.py`). The DSL builds no JSON, and the encoder knows no DSL.
- **A shape is stored as any other data.** `_shape_data.py` describes a shape as a `NodeShape(...)`, the way a user would describe a person. The data goes through the same checks and encoder as every create. `_turtle.py` and `_hash.py` read the same data, so the three cannot differ.
- **Syncing is written once.** `sync.py` has the steps as generators that yield a query and get its answer. `linked` and `linked.aio` only differ in how they send it.
- **Paths are rooted late.** `Person.name` inside `Employee.friends.any(...)` is followed again from the shape it is used on. That makes inherited attributes work, and an attribute of another shape an error.
- **Datatypes from annotations.** `One[int]`, `One[date]` and the like give the XSD datatype. `str` gives none, as the shapes of core that have plain text state none; `datatype=xsd.string` adds it.

### Decisions

- **Conditions add up.** `.where(a).where(b)` is `.where(a & b)`. The case `select.builder/where-replaced` is written as the query that core ends up with. A target and a condition on one update or delete are refused in either order: core keeps the last and drops the other, which would write to other nodes. Two targets on one update or upsert are refused for the same reason. `update.bulk/one-after-where`, `one-after-one` and `all-after-one` are written as the query that core ends up with.
- **The dataset interface stays one method.** `send(envelope)` answers a select with its rows. A sync needs no more.
- **Graph content is `turtle(...)` or `ntriples(...)`**, which write the media type first. Content can also be a dictionary with the keys of the JSON, and keeps their order. Its keys and media type are checked at once; in core only the reader checks them.
- **Three functions sync.** `sync_shapes()` does everything and gathers failures in an `ExceptionGroup`, so one bad shape does not stop the others. `plan_sync()` gives the tasks, to look first or show progress. `sync_shape()` writes one shape. Core gives functions to run in every case.
- **A dataset that answers with a coroutine is refused** by the functions of `linked`, with the name of the right ones.
- **`orphans="owned_namespaces"`** is core's `ownedNamespaces`.
- **Patterns have the meaning they have in JavaScript**, down to UTF-16 units. `_patterns.py` translates them, with its own comparison of upper and lower case for the flag `i`, since `re.IGNORECASE` takes the Kelvin sign for a `k`. 150,000 random patterns, tried on 888,000 texts, gave the answers of Node wherever Python can run them, but for one text: Node finds `\B` inside a character of two UTF-16 units, also with the flag `u`. The few it cannot (`\p{L}`, a lookbehind of varying length, a reference to a group that does not exist) accept every value, with a warning. A reference to a group inside a repeated group can find another text than in Node; the README says so. The metadata, Turtle and hash have a pattern as JavaScript writes it.
- **A group is tested by the value of a key** with `.having(lambda group: group.friend == node)`. A condition on a relation with several values would otherwise mean its members.
- **Inside a condition on members a class attribute means the member.** Python cannot tell `Person.name` of the member from that of the outer node, and the README says what it means. In a `lambda` the two can be told apart. A path that is not of its parameter is written as core writes it in a select, refused in the condition of an update or delete, and refused everywhere when it would be compared with a node, where core fails. `Person.friends == Person.best_friend` is refused too: it read as a relation of the friend.
- **A name in the result is there once.** Two fields that would have it, one of them named by hand, are refused.
- **Properties that would be ignored are errors**: those of a base class that is no shape, those set after the class is made, and annotations without `prop(...)`.
- **A property of a context needs the context to be set** when the query is written, as in core.
- **Contexts are read when core reads them**: in `for_id()` and `for_ids()` at the call, in `change(remove=...)` when the JSON is written, elsewhere by the store. They belong to a thread or task, and `use_context()` sets them for a block.
- **What is easily mistaken fails loudly**: a query, relation, condition or context used as a truth value, a loop over one, a mapping or bytes as data.
- **A name in an annotation means the shape of its own module**, also when that is declared later and another module, or the library, has a shape of the same name. Two candidates in other modules are an error that asks for an import.
- **Conditions on members combine in either order** (rule K-g). `(Person.name == "x") & Person.friends.any(...)` writes what `quantifier & condition` writes.
- **A boolean property by itself is a condition only where core takes it**: first, negated, or after another one. Elsewhere it is refused, and the error names `== True` and `.is_(True)`. Core cannot read the bare form back in a condition.
- **A computed value loses the casts of its paths only in expressions core's builder writes**; no reader finds such a property. Others with a cast are refused.
- **A filter before a count** is left out where core has a case for it, `friends.where(...).size()`. With a step between, on a literal, or in a condition or computation, it is refused.
- **`in_transaction()` comes last.** Core loses the transaction when another step follows it.
- **The package of a shape** is that of `__linked_package__`, or the top-level Python package. A script started by its file name has neither and is refused.
- **Two shapes cannot share an IRI**, and two attributes no label. A module may be reloaded, which declares its shapes again. With only the built-in shapes declared, a sync with `orphans="all"` is refused, as it would delete every stored shape; core does not refuse it. Any other sync writes the built-in ones, as in core.
- **Sets are refused as values**: their order differs from run to run, and the JSON with it. Iterators are read once, when given.
- **An expression has no `str()`**, so an f-string cannot turn it into a literal. `repr()` works, and that of a query shows its JSON.
- **A pattern is text.** Compiled Python patterns are refused.
- **Nesting has a limit.** About 900 conditions joined one by one fit; more are refused with an error that proposes `.in_()`. Core stops between 1,000 and 3,000. Lists can have any length.
- **Text of a `Literal[...]` property is not checked in comparisons.** Type checkers accept `==` between any text, through `str.__eq__`, whatever this library declares.
- **Never other bytes than core** (rule K-g). Where core loses part of a query without a case that shows it, this library refuses and names the fix.
- **Names that are whole numbers come first**, by number, in named fields and in JSON objects, as JavaScript orders them.
- **Reversed operands.** Python lets the right side of a comparison answer first when its class extends the left one's. No expression class extends another, so `count > size` stays as written.
- **`None` in a comparison is refused**; `.is_missing()` says it. In data `None` and `UNSET` both clear.
- **Numbers a double cannot hold are refused**, as are NaN, infinity and datetimes without a time zone. Core rounds or writes `null`. A `date` is midnight UTC, and a `datetime` keeps its time, also for an `xsd:date`; microseconds are cut to milliseconds.
- **`limit(-1)` and `limit(1.5)` are refused**; core writes them.
- **A shape's own names are reserved** (`select`, `where`, `any`, …). The error proposes `select_`, whose label stays `select`.
- **Named graphs are not on mutations.** Core refuses to encode `.into()`, so there is no such method. These are most of the 13 that cannot be written.

### Not expressible

`create` no-data, into, into-empty; `create.nested` unshaped; `update` no-data, into; `update.set-change` other-key; `upsert` for-all, where; `delete` no-mode, into; `delete.shapeless` all, into. The reasons are beside them in `tests/corpus/mutations.py`; `tests/typing_cases/refused.py` shows that a type checker refuses the ones that are a wrong call.

### Checks against core

Written for these checks only, and compared with what core itself gives:

- **Queries.** 150 queries that combine features beyond the corpus. None gives other bytes. 102 of them stay as `tests/test_combinations.py`.
- **Shapes.** 16,600 pairs of random shapes with every kind of constraint, path and awkward text. The Turtle with two sets of prefixes, the single-owner constraints, the hash and the JSON of the create are the same for all of them.
- **Syncing.** 1,600 random registries, stores and options. The queries sent, their order and the refusals are the same for `sync_shapes()` and `sync_shape()`.

An independent review compared 376 more queries, hashes, Turtle texts and syncs. None gives other bytes. This library refuses 3 that core writes (a step after a transaction, a sort by nothing, removing a context without a node); the 29 that only this library writes are of the kinds under "Beyond core".

They, and the contract's newer cases, found these mistakes, all fixed: comparisons that Python turned around, a filter written before a cast that was read as the cast shape, `x ** 1` as a sort key, `.max()` of a context's values that was read of the context and is read of the queried node by core, a `Decimal` refused at a bound it is equal to, `min` in a preloaded component that was written in `requires`, named fields such as `"10"` and `"2"` in the order written, patterns with `/` or line ends that were not escaped as in JavaScript, a filter lost before a `.size()` in a condition, values that a pattern with the flag `i` accepted and core does not, a context in `change(remove=...)` that was read too early, and properties of literals or blank nodes that were read as relations.

### Beyond core

Core's builder refuses these or crashes on them. Its `fromJSON` reads the JSON of each and writes the same bytes again; 20 examples are in `tests/test_beyond_core.py`.

- Arithmetic and other number methods on `.size()`, and `.size()` as an operand of another computed value or size.
- A property or relation as an argument of `fn.concat`, `fn.coalesce` and `fn.if_else`, and on the right of `==` for a relation to one node.
- A comparison compared with a boolean property; `.is_defined()` on an aggregate in `having()`.
- A cast after a relation with several values: `Person.friends.first_pet.as_(Dog)`.
- Labels nested deeper than one level in a `FieldSet` mapping.
- A filter on a literal property with several values: `Person.nick_names.where(...)`. Properties among the values of `.in_()` on a literal.
- `.size()` as the new value of a property in an update.
- A `Node` in `from_graphs()`, written as its IRI.
- A literal compared with a property whose values can be nodes and literals: `Article.sources == "x"`.

### Findings about core

What core writes but loses part of is in section 19 of the specification now; this library refuses all of it, except names that are whole numbers, which it orders as core does. Two more:

- With an unanswered (`null`) read of orphans core crashes. Here it counts as no rows.
- A property that owns its values gets no single-owner constraint when its shape has no target class. Core gives a warning in the console; here the docstring of `single_owner_turtle()` says it.

### Gaps in the specification

None left that a case or core's source did not answer.
