---
summary: >
  `translations/python/`: a typed Python library that declares shapes as classes and writes the
  queries of core as identical wire JSON. All 923 JSON cases of the contract pass; of the 152
  refusals 136 raise, 14 cannot be written, and 2 work in either order.
packages: [core]
---

# Python translation

## PR

### Summary

Python developers can declare SHACL shapes as classes and write every query of core's DSL, with the same JSON on the wire. Class attributes are the query language, as in SQLAlchemy:

```python
Person.select(Person.name, Person.friends.name).where(
    (Person.name == "Semmy") & (Person.hobby == "Go")
)
```

Python 3.11 to 3.14, no dependencies, typed. Nothing is published, and nothing outside `translations/python/` and its workflow changes.

### Changes

- `src/linked/`: shapes and metadata, the DSL, one immutable query model, one encoder with its own JSON writer.
- `tests/corpus/`: every case of the contract as a query in this DSL. The suite fails when a case is missing.
- `tests/`: shape metadata against `shapes.json`, the contract lock, declarations, ergonomics, error messages, types, 102 combinations of features with core's own JSON, and 22 queries that only core's reader takes.
- `README.md` (its examples run as a test), `FEATURES.md` (checked against `features.json`).
- `.github/workflows/translations-python.yml`: tests, mypy and ruff on Python 3.11 to 3.14.

### Verification

`pytest`: 1353 passed. `mypy` (strict): no issues. `ruff check` and `ruff format --check`: clean. The workflow runs the same on four Python versions.

| Cases | Count |
| --- | --- |
| JSON, byte for byte | 923 of 923 |
| Refused with an error | 136 |
| Refused because they cannot be written | 14 |
| `where.quantifier-logic/condition-first`, `condition-first-or`: written with the quantifier first | 2 |

### Follow-ups

- Shapes as Turtle and syncing shapes with a store: `todo` in `FEATURES.md`. The registry (`shapes()`), the metadata (`Person.__shape__`) and the `Dataset` protocol are ready for them.

## Details

### Design

- **One class per shape, three uses.** `Person` is the shape and the start of queries, `Person.name` a typed expression, `Person(name="Moa")` the description of a node to write. Type checkers see a relation as `type[Person]`, so completion works through any number of steps, without a plugin.
- **Layers.** Metadata (`metadata.py`, `registry.py`) → DSL (`shape.py`, `expressions.py`, `relations.py`, `select.py`, …) → model (`_model.py`, frozen dataclasses) → encoder (`_encode.py`, `_json.py`). The DSL builds no JSON, and the encoder knows no DSL.
- **Paths are rooted late.** `Person.name` inside `Employee.friends.any(...)` is followed again from the shape it is used on. That makes inherited attributes work, and an attribute of another shape an error.
- **Datatypes from annotations.** `One[int]`, `One[date]` and the like give the XSD datatype. `str` gives none, as the shapes of core that have plain text state none; `datatype=xsd.string` adds it.

### Decisions

- **Conditions on members combine in either order** (rule K-g). `(Person.name == "x") & Person.friends.any(...)` writes what `quantifier & condition` writes. The suite compares the two refusal cases with `and-condition` and `or-condition`.
- **Never other bytes than core** (rule K-g). Where core loses part of a query without a case that shows it, this library refuses and names the fix.
- **Two `where` calls do not add up.** A second `.where()` replaces the first, as on the wire side of core. Python developers may expect "and"; the docstring and README say it.
- **Reversed operands.** Python lets the right side of a comparison answer first when its class extends the left one's. No expression class extends another, so `count > size` stays as written.
- **`None` in a comparison is refused**; `.is_missing()` says it. In data `None` and `UNSET` both clear.
- **Numbers a double cannot hold are refused**, as are NaN, infinity and datetimes without a time zone. Core rounds or writes `null`. Dates without a time are midnight UTC; microseconds are cut to milliseconds.
- **`limit(-1)` and `limit(1.5)` are refused**; core writes them.
- **A shape's own names are reserved** (`select`, `where`, `any`, …). The error proposes `select_`, whose label stays `select`.
- **Named graphs are not on mutations.** Core refuses to encode `.into()`, so there is no such method. These are most of the 14 that cannot be written.

### Not expressible

`create` no-data, into, into-empty; `create.nested` unshaped; `update` no-data, into; `update.set-change` other-key; `upsert` for-all, where; `delete` no-mode, into; `delete.shapeless` where, all, into. The reasons are beside them in `tests/corpus/mutations.py`; `tests/typing_cases/refused.py` shows that a type checker refuses the ones that are a wrong call.

### Checks against core

127 queries that combine features beyond the corpus were written in both languages and compared byte for byte: 103 are the same, 6 are refused by both, 3 are refused here because core loses part of them, and 15 are beyond what core's builder takes. None gives other bytes. 102 of them stay as `tests/test_combinations.py`. The comparison found three mistakes, all fixed: comparisons that Python turned around, a filter written before a cast that was read as the cast shape, and `x ** 1` as a sort key.

### Beyond core

Core's builder refuses these or crashes on them. Its `fromJSON` reads the JSON of each and writes the same bytes again; 22 examples are in `tests/test_beyond_core.py`.

- Arithmetic and other number methods on `.size()`, and `.size()` as an operand of another computed value or size.
- A property or relation as an argument of `fn.concat`, `fn.coalesce`, `fn.if_else` and `.in_()`, and on the right of `==` for relations and sets.
- A comparison compared with a boolean property; `.is_defined()` on an aggregate in `having()`.
- A cast after a relation with several values: `Person.friends.first_pet.as_(Dog)`.
- Labels nested deeper than one level in a `FieldSet` mapping.
- `context("user")[Person.name]` while no context is set.
- `.size()` as the new value of a property in an update.

### Findings about core

Not in the contract, and not in `docs/backlog/121`. Core writes these without the part named; this library refuses them.

1. `.size()` on the right of a property loses the count: `m.count.gt(m.scores.size())` writes `{"count":{">":{"@path":"scores"}}}`, and `a.wordCount.plus(a.sections.size())` adds the relation itself.
2. `p.friends.size().oneOf([1, 2])` loses the count: `{"friends":{"oneOf":[1,2]}}`.
3. `p.friends.where(…).preloadFor(card)` loses the filter.
4. A field set nested under a relation counts `whereIndex` one too far for a filter inside it (`bestFriend.friends.name` gives 2, the filter is on segment 1), turns a computed field into the relation itself, and loses names, counts and nested selects.
5. `FieldSet.merge` and `add` take all computed fields for the same one and keep the first; the same for one path with two filters or nested selects.
6. A filter in the `orderBy` of a nested select, or a path of more than one step there, is lost.

### Gaps in the specification

- Section 6 says a relation without a value shape has members of the root shape. When the relation has no class either, core still writes the cast: `sources.as(Shape).some`.
- Section 7 counts `min` and `max` in a preload for `requires`; core does not. Followed core.
- Section 9 does not say that a sort key with a filter on a relation with only a class starts from the shape that the class finds.
- Section 5 gives `size()` arithmetic; core's `size()` has comparisons only.
- Section 5 allows a path as any argument; core refuses a bare property in `Expr.*` and crashes on a relation.
- Section 15 lets `.from()` take `{id}`; core refuses it. A `Node` is accepted here and written as its IRI.
- `fixtures.counts/count-by-context-subject` needs the context `user` to be entity `p3`, which the case does not say.
