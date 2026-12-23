---
summary: What the wire contract showed about core's DSL-JSON encoder and builders - envelopes core cannot read back, refusals and types that disagree, documentation that differs from the wire. Nothing was changed; the contract records today's behaviour.
packages: [core]
---

# DSL-JSON encoder findings

Found while writing `translations/contract/` (reports 122 and 123). The cases named here pin today's behaviour, so a fix changes the contract: run `npm run contract:update` and raise `CONTRACT_REVISION` or the wire version.

## Envelopes core writes and cannot read back

1. **Casts are dropped in computed fields, sort keys and mutation values.** `p.firstPet.as(Dog).guardDogLevel.plus(1)` writes `firstPet.guardDogLevel`, which does not resolve on Pet (`expr.fields/cast`, `expr.fields/sort-cast`).
2. **A boolean property as a condition** writes `{"@path":"isRealPerson"}`, merged with other conditions under the key `@path` (`where.logic/boolean-property*`).
3. **The subject as a selected item** writes the field `""` (`select.fields/subject`).
4. **A path through a relation that has only a `class`**: `topics.label` (`select.class-relation/root-properties`).
5. **An empty selection** (`"fields":[]`) is written again without `fields`; `.for(null).for(id)` keeps `nullSubject` (`select.fields/empty-list`, `select.target/after-null`).

## Behaviour that looks unintended

6. `.size()` silently drops a filter on its path: `p.friends.where(…).size()` counts all friends (`select.inline-filter/count`; also backlog 108). `.size().as(label)` ignores the label.
7. `count` and `ask` carry no `requires` when their condition uses `min` or `max` (`count/aggregate-where`), so an older reader is not warned.
8. A relation with only a `class` is typed as that class, while its members are the root shape at run time: `a.topics.name` compiles and is refused. `topics.equals(x)` writes `topics.as(Shape).some`.
9. A sub-shape's override does not inherit `pattern`, lengths, ranges or `in`, so narrowing one thing widens the others: `PressRelease.title` loses `minLength`.
10. `undefined` clears a required property, and passes for one in a create, where `null` is refused (`validation/undefined-required*`).
11. Aggregates are accepted in update data and refused only where the query is lowered (`update.expression/aggregate`).
12. `{add}` / `{remove}` on multi-valued literals is impossible, with a message about `@objectProperty` (`update.set-change/add-literals`).
13. An unset context in `{remove}` serializes as `null`.
14. `languageIn` and `uniqueLang` are accepted by the decorators and dropped from the shape data.
15. A path of the outer node inside a quantifier or filter is written without a mark, so it reads as a path of the member (`where.quantifiers/outer-path`; backlog 108 has the inline filter).

## Errors and types

16. A property (`p.name`) is refused as an argument of `Expr.*` and in `oneOf` of a computed value, at run time only; `p.name.str()` works. The README's examples use the first form.
17. `condition.and(quantifier)` is refused with "Invalid expression input: [object Object]"; `quantifier.and(condition)` works.
18. `p.bestFriend.equals(p.bestFriend.bestFriend)` fails with a circular-structure error.
19. A cast after a multi-valued path crashes: `p.friends.firstPet.as(Dog)`.
20. `FieldSet.for` with an object nested twice crashes with `path.split is not a function`.
21. The types refuse a `nodeKind` list the documentation describes.

## Documentation

22. `documentation/dsl-json.md` and the README differ from the wire in places (`as`, `minus`, `$ctx`, `singleResult`, the old create envelope). `translations/contract/SPEC.md` describes the current one; the older document could become a pointer to it.

## Shapes: Turtle and sync

Changing what is written here also needs a new `SHAPE_HASH_VERSION`.

23. **Prefixed names in a path stay unexpanded.** `path: 'field:next*'` gives `sh:zeroOrMorePath <field:next>` in Turtle and `{"@id":"field:next"}` in the sync envelope: an IRI nobody means (`turtle.shapes/Trail`). A single-owner constraint takes over the same IRI.
24. **One negated property set blocks a package.** SHACL has no form for it, so `syncShapes` refuses to plan at all and `packageShapesTurtle` writes nothing, without naming the shape (`shape-sync.failures/negated-path-all`, `turtle.packages/negated-path`). With `force` only that task fails.
25. **Pattern flags are lost**: `/^a$/i` is stored as `sh:pattern "^a$"` without `sh:flags`, which is another constraint (`turtle.shapes/Entry`).
26. **Constraint values are not typed by the property's datatype.** An `xsd:decimal` limit of 0.5 is written as `xsd:double`, an `xsd:date` default as `xsd:dateTime`, an `xsd:time` default as a plain string; `in` and `hasValue` compare terms, so a decimal property never matches a double member. `1e21` becomes `"1e+21"^^xsd:integer`, which is no integer (`turtle.shapes/Specimen`).
27. A path chain in Turtle has cells without `rdf:type`, while the cells of `in` have it; both are valid.
28. `getSubShapes(Shape)` is empty, while `isSubShapeOf(x, Shape)` is true (`registry.inheritance/sub-root`).
29. The message of a failed read holds the stack trace of the store's error (`Error while executing query: …`).
30. Registering a second shape for a class changes the JSON of queries through a relation that names only that `class`: `topics.some` becomes `topics.as(Topic).some`. The same query then differs between two apps.
