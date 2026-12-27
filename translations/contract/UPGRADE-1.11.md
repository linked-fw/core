# From contract 1.10.8 to 1.11.1

For the author of a library that passes the draft 1.10.8. Neither 1.10.9 nor 1.11.0 was released; both are included. The steps are in the order of work: each builds on those before it and can be committed alone. For each: what core offers, the JSON, the cases, and what goes wrong easily. SPEC has the full rule; its section is in brackets. The spelling in your language is yours, the JSON is not.

The JSON of a query that could be written before differs in `v` alone, with one exception: `.forAll([])` (step 2). 269 cases are new and none is gone. Beside the form of errors (step 1), 45 changed, 23 of them in a mark, title or note only.

| Step | New cases | What it needs |
| --- | --- | --- |
| [1 Fixtures, `v` and the suite](#1-fixtures-v-and-the-suite) | | first |
| [2 An empty list, and shapes](#2-an-empty-list-is-nobody) | 24 | |
| [3 Conditions](#3-conditions-a-boolean-property-and-bare-quantifiers) | 26 | |
| [4 Arguments, casts, field sets, names in answers](#4-arguments-casts-field-sets-names-in-answers) | 23 | |
| [5 Paths of the nodes around](#5-paths-of-the-nodes-around) | 48 | the largest |
| [6 A filter before a later quantifier](#6-a-filter-before-a-later-quantifier) | 6 | 5 |
| [7 `match`](#7-match) | 30 | 5, 6 |
| [8 Literals of any datatype](#8-literals-of-any-datatype) | 12 | |
| [9 Paths that end at the same node](#9-paths-that-end-at-the-same-node) | 26 | |
| [10 Query extensions](#10-query-extensions) | 30 | 8 |
| [11 Transactions and unknown outcomes](#11-transactions-and-unknown-outcomes) | 14 | |
| [12 Only if your library reads JSON](#12-only-if-your-library-reads-json) | 12 | |
| [13 What had no case before](#13-what-had-no-case-before) | 18 | |

## 1. Fixtures, `v` and the suite

- `v` is `"1.11"` in every envelope, whatever the query uses (34).
- New shapes to declare for the tests, in `shapes.json`: `Booking`. In `shapes-layer.json`: `Dormant` and `Awake`, registered by their own cases only, like `Sealed`.
- `Booking` has properties with the datatypes `https://example.org/field/span` and `…/code`, which no library knows. Declaring them must work before step 8.
- `extension.json` is new, for step 10.
- **Core's messages are gone from the cases**, as they never had to match. An `error` has `name`, and `when` or the other fields as before; a `message` only when the case itself gives that text, as the failure of a store. `messageStart` is gone, `rejects` and `undecodable` are `true`, `warnings` is a number, and in `routing` a `cause` is an object like an `error`. A suite that checks for the presence of `message`, or of texts in `warnings`, must look at the key itself.
- `store.json` has `released: false` and a pull request in place of a version. `version.json` has `coreVersion`, to read only. `CASES.md` and `CASES-SHAPES.md` are not in the folder any more.
- **The mark `library` is gone** from the layers `routing` and `store`, since core follows those rules now. In `routing`, `state` is the state in your library too. In `store`, each write and commit that fails has `outcomeUnknown`, `true` or `false`: your flag for an unknown outcome. For a commit that is refused or lost in a transaction of its own, `false` means the state `rolledBack` and `true` the state `unknown`. A suite that looks for `library` finds nothing and passes without testing: remove it.
- In `routing`, an answer that `fails` may have `outcomeUnknown: true`: let your test store raise an error that carries your flag.
- Other cases with a new outcome: `select.target/several-none`, `/none-after-one`, `routing.shapes/nobody` (step 2); `results.labels/subselect`, `/filtered` (step 4). In `routing.transactions/unsupported`, `/unsupported-fails`, `/unsupported-block`, `/mixed-rollback` and `/mixed-commit-fails` only the place of `failed` changed, from `library` to `state`. `store.transactions/commit-page` and `/write-page` end with a 501 (step 11). The rest are notes and messages.
- Lists of refused cases: 10 are written now. `where.quantifiers/outer-path`, `/outer-alone`, `/outer-prebuilt`, `select.inline-filter/outer-path`, `select.subselect/outer-path`, `/outer-computed` (step 5), `where.quantifiers/filtered-earlier` (step 6), `where.logic/boolean-property-alone` with `/boolean-property-last` and `/boolean-property-last-or` (step 3).

## 2. An empty list is nobody

`Person.select(…).forAll([])` read everyone. It reads nobody (7):

```json
{"v":"1.11","shape":"…/Person","fields":["name"],"subjects":[],"nullSubject":true}
```

- The same on a count, an ask and before `groupBy`.
- It is not sent, also not in a transaction (which then opens nothing). The answer is `[]` for a list and for groups, `null` after `.one()`, `0` for a count and `false` for an ask.
- `.forAll()` **without** a list is still everyone. If your language gives both the same signature (an empty varargs call, a default of an empty list), keep them apart: `forAll(ids)` with an empty collection must never be everyone.
- `.for(x)`, `.for(null)` and `.forAll()` after it take it back. `.one()` after it adds `"limit":1` and `"one":true`.
- `.for(null)` is as before: `"one":true,"nullSubject":true`, answer `null`.
- **A write to every instance takes no list** (13). Core refuses an argument to `forAll()` of an update and to `all()` and `deleteAll()`, for ignored it would write to everyone. When your methods have no parameter, the compiler does it and those cases go on the list of what cannot be written. When a surplus argument is dropped in silence, as in PHP, check for it.

Cases: `select.target/several-none`, `/none-after-one` (both changed), `/one-after-none`, `/all-after-none`, `/null-after-none`, `/none-first`, `count/nobody-list`, `ask/nobody-list`, `group-by/nobody`, `results.scalars/*nobody-list*`, `results.grouped/nobody`, `routing.shapes/nobody`, `routing.transactions/nobody`, `update.bulk/all-list`, `/all-empty-list`, `delete/all-list`, `/all-builder-list`.

### Shapes

An override may only narrow (2). Refuse when the shape is declared, and warn for a shape that is given as data:

| Refused | Case |
| --- | --- |
| a `maxCount` below the `minCount` of any shape above, also one further up | `shape.inheritance/max-below-min` |
| disallowing a required property, which is `maxCount: 0` | `/disallow-required`, `/disallow-required-above` |
| a `minCount` (or `required`) above the `maxCount` of any shape above | `/min-above-max` |
| requiring a property that a shape above disallows | `/require-disallowed` |

- Compare with **every** shape above, not with the merged property: the nearest one may only have inherited the number.
- A `deactivated` property above does not count. A required one that is deactivated can be disallowed: the copy is `deactivated: false`, `maxCount: 0`, without `minCount`, `hasValue` and `equals`. Cases `turtle.shapes/Awake`, `shape-hash.shapes/Awake`.
- An app that disallows a required property is refused now. Say so in your release notes.

## 3. Conditions: a boolean property, and bare quantifiers

**A property as a condition** (6, rule 5). Which paths may stand there:

| Path | Alone: `where`, a filter, a quantifier | A part of `and`, `or`; before `.not()` |
| --- | --- | --- |
| a literal property that states `xsd:boolean` | yes | yes |
| a literal property that states no datatype | refused | yes |
| another datatype, a relation, a node, a text | refused | refused |

| Core | JSON |
| --- | --- |
| `where(p => p.isRealPerson)` | `["and",{"@path":"isRealPerson"}]` |
| `p.name.equals('Moa').and(p.isRealPerson)` | `["and",["=",{"@path":"name"},"Moa"],{"@path":"isRealPerson"}]` |
| `p.friends.some(f => f.isRealPerson)` | `{"friends.some":["and",{"@path":"isRealPerson"}]}` |
| `p.friends.some(…).and(p.isRealPerson)` | `{"and":[{"friends.some":…},["and",{"@path":"isRealPerson"}]]}` |

- The array form goes for the whole `and` or `or` that has the path as a direct part, with all its other parts; what holds that node keeps its form.
- After a quantifier the path is wrapped in an `and` of one, not put in the list bare.
- `every(f => f.isRealPerson)` is `{"friends.every":["and",{"@path":"isRealPerson"}]}`, by the usual rule for `every`.
- A missing value is not true: `.not()` also finds the nodes without one.
- In a typed language a method on boolean properties alone gives the first row; the second needs a check when the query is built.
- In `.minus` a property alone means "has a value", not "is true": `.minus(p => p.isRealPerson)` is `{"propertyPaths":…}` as before (10).

Cases: `where.logic/boolean-property*`, `/untyped-property*`, `/other-datatype*`, `/relation*`, `/node`, `where.quantifiers/boolean-property-alone`, `/boolean-property-every-one`, `/relation-alone`, `where.quantifier-logic/and-boolean-property`, `/and-relation`, `results.conditions/boolean*`. `where.quantifiers/not-a-condition` and `select.inline-filter/not-a-condition` stay refused.

**`some()` and `none()` without a condition** (6): `{"friends.some":["BOUND",{"@path":""}]}`. With a filter before it: `{"friends.some":{"and":[{"hobby":"Chess"},["BOUND",{"@path":""}]]}}`. Cases: `where.quantifier-bare/some`, `/none`, `/filtered-some`, `/filtered-none`, `/nested`.

## 4. Arguments, casts, field sets, names in answers

**Arguments** (5). Every method and `Expr` function takes a property, a relation (as its path) and a count, and so does the method of a computed value:

| Core | JSON |
| --- | --- |
| `Expr.concat(p.name, ' ', p.hobby)` | `["CONCAT",{"@path":"name"}," ",{"@path":"hobby"}]` |
| `p.name.strlen().gt(p.friends.size())` | `[">",["STRLEN",{"@path":"name"}],["count",{"@path":"friends"}]]` |
| `Expr.ifThen(p.isRealPerson, …)`, `Expr.not(p.isRealPerson)` | `["IF",{"@path":"isRealPerson"},…]`, `["not",{"@path":"isRealPerson"}]` |
| `p.bestFriend.equals(p.firstPet)`, `equals(p)` | `{"bestFriend":{"@path":"firstPet"}}`, `{"bestFriend":{"@path":""}}` |

Cases: `expr.functions/concat-properties`, `/first-defined-size`, `/if-then-property`, `/not-property`, `/computed-argument*`, `/relation-argument`, `where.node-path`.

**Casts** (3): to the shape a path already has, `p.bestFriend.as(Person).name`, which writes no segment; and on a relation behind a set, `a.related.topics.as(Topic).some(…)`. `select.cast/same-shape`, `/behind-set`.

**Field sets** (8). `merge` and `add` leave a field out only when path, count, filter, name and computed value are all the same. Two sub-selects of one relation become one, with the fields of both. Compare the encoded field, name included. `fieldset.compose/merge-*`, `/add-*`.

**Names in answers** (26). A sub-select and a filtered relation without fields answer under the name the query gives them, no longer under the label of the property. One relation can stand in a select several times, each with a name: do not key the fields of a query, or of a row, by path.

```json
{"fields":[{"friends":{"customKey":"names","fields":["name"]}},{"friends":{"customKey":"hobbies","fields":["hobby"]}}]}
```

Cases: `select.subselect/twice*`, `results.labels/subselect`, `/filtered` (both changed), `/subselect-twice*`.

## 5. Paths of the nodes around

A condition or a sub-select may use the nodes around it (3). One `^` for each scope that is left:

| Core | JSON |
| --- | --- |
| `p.friends.some(f => f.name.equals(p.name))` | `{"friends.some":{"name":{"@path":"^.name"}}}` |
| `p.friends.some(f => f.bestFriend.equals(p))` | `{"friends.some":{"bestFriend":{"@path":"^"}}}` |
| `p.friends.some(f => p.name.equals(f.name))` | `{"friends.some":{"^.name":{"@path":"name"}}}` |
| `p.friends.some(f => p.friends.some(g => g.name.equals(f.hobby)))` | `{"friends.some":{"^.friends.some":{"name":{"@path":"^.hobby"}}}}` |
| `p.friends.some(f => f.friends.some(g => g.name.equals(p.name)))` | `{"friends.some":{"friends.some":{"name":{"@path":"^.^.name"}}}}` |
| `p.friends.where(f => f.hobby.equals(p.hobby)).name` | `{"friends.name":{"where":{"hobby":{"@path":"^.hobby"}},"whereIndex":0}}` |
| `p.friends.select(f => ({name: f.name, of: p.name}))` | `{"friends":[{"name":{"customKey":"name"}},{"value":{"@path":"^.name"},"customKey":"of"}]}` |

How to build it:

1. Each callback opens a scope with an identity of its own: the select, the predicate of a quantifier, the filter of a relation, a sub-select. Every path remembers the scope of the node it starts at.
2. The encoder keeps the stack of open scopes. A path of the scope `n` places below the top gets `n` times `^`.
3. A path whose scope is not on the stack belongs to another query, or to a callback that has returned: refuse it (`where.outer/other-query`).

What goes wrong:

- **Do not count when the user builds.** A condition made in one scope and used two further in needs two (`where.quantifiers/outer-prebuilt`).
- **Scopes the user did not write count.** `p.friends.equals(p.bestFriend)` is a hidden `some`: `{"friends.some":{"":{"@path":"^.bestFriend"}}}` (`where.outer/implicit-some`). So does the quantifier of step 6.
- `^` stands before the cast, and the cast is that of the scope the path starts in: `^.pets.as(Dog).guardDogLevel`.
- It is a key, too, and takes part in the rules that merge conditions of an `and` in one object. In a count it is `["count",{"@path":"^.friends"}]`.
- As a field of a sub-select it is always a computed item, `{"value":…}`, and only a single literal or an expression may stand there. A relation, a set, a count or the node itself of the select around is refused (`select.subselect/outer-relation`, `/outer-set`, `/outer-size`, `/outer-node`).
- Two members called `name` in one sub-select collide in the answer: name the outer one.
- The `orderBy` of a sub-select still refuses it (`select.nested-paging/order-outer`).
- In a language with closures that borrow (Rust), a scope is best an id or a counted reference held by the path, not a reference to the outer builder.

Cases: `where.outer`, `where.logic/boolean-property-outer`, `where.quantifiers/outer-*`, `select.inline-filter/outer-*`, `select.subselect/outer-*`, `results.outer`, `results.nested/outer*`.

## 6. A filter before a later quantifier

`p.friends.where(f).friends.some(q)` was refused. It is a quantifier on the filtered relation (6):

| Core | JSON |
| --- | --- |
| `….some(q)` | `{"friends.some":{"and":[{"friends.some":q},f]}}` |
| `….none(q)` | `{"friends.none":{"and":[{"friends.some":q},f]}}` |
| `….every(q)` | `{"friends.none":{"and":[{"friends.some":{"not":q}},f]}}` |

- The quantifier stands before the filter. In a filter on the **same** relation as the quantifier, the filter stands first.
- `q` is one scope deeper than the user wrote, so its outer paths get one `^` more: `where.quantifier-bare/earlier-outer`.
- `equals` after such a filter is a `some`. A `.size()` or a property after it stays refused (`/earlier-size`, `where.quantifiers/filtered-path`).

Cases: `where.quantifiers/filtered-earlier`, `where.quantifier-bare/earlier-*`.

## 7. `match`

All nodes of a shape for which a condition holds, without a relation to them (3):

```ts
Person.select(p => ({articles: Article.match(a => a.author.equals(p)).select(a => [a.title])}))
```
```json
{"match(Article)":{"customKey":"articles","where":{"author":{"@path":"^"}},"whereIndex":0,"fields":["title"]}}
```

- Treat it as a relation with several values whose segment is `match(<label of the shape>)` and whose filter is the condition. Then fields, sub-selects, `.size()`, quantifiers and sort keys follow from what you have.
- As a condition: `{"match(Article).some":{"and":[{"author":{"@path":"^"}},["BOUND",{"@path":""}]]}}`, by steps 3 and 6.
- Without a condition there is no `where` and no `whereIndex`.
- The label is that of the **shape**, which may differ from the name of the class.
- Outside a callback of another query it is refused (`select.match/outside`), and so is a filtered `.size()` in a condition (`where.match/filtered-size`).
- Without a name it answers under `match(Article)`.

Cases: `select.match`, `where.match`, `results.match`.

## 8. Literals of any datatype

A type with a text and a datatype IRI, `new TypedLiteral('A-1', 'https://example.org/field/code')` (4, 13): `{"@value":"A-1","@type":"https://example.org/field/code"}`.

- Wherever a literal may stand: compared, in `oneOf`, as an argument, in the data of a write and in a list.
- Both texts go as given: no prefix is expanded, and the text may be empty. An empty datatype is refused.
- A property that states an XSD datatype refuses another one (`values.typed-literals/other-datatype`).
- Options of a property (`in`, `hasValue`, `defaultValue`) take none.
- How an answer gives such a value is open (26). Today a data server sends `{"lexical","datatype"}`, and it should be `{"@value","@type"}`. Read both.

Cases: `values.typed-literals`.

## 9. Paths that end at the same node

`path.as('name')`: all paths with one name end at a common node or value (8).

```ts
Person.select(p => [p.name, p.friends.hobby.as('hobby'), p.hobby.as('hobby')])
```
```json
{"…":"…","op":"select","requires":["sharedNodes"],"fields":["name",{"friends.hobby":{"sharedAs":"hobby"}},{"hobby":{"sharedAs":"hobby"}}]}
```

- `sharedAs` stands after `customKey`. `sharedNodes` stands in `requires` after `min` and `max`; in a grouped select it is first, before `groupBy`.
- It is written for one name used once, too, and for a name anywhere in a sub-select or a preloaded field. In a condition the name writes nothing.
- `path.matches(other)` is the same with the name of `other`. In core `.matches('x')` on **one text** is the regular expression, on several values a name. Give the two different methods.
- `as` is also the cast. A name such as `sharedAs('hobby')` avoids the clash.
- Refused: an empty name, a name for the subject, a path that goes on from a named one, `matches` with an unnamed path, a count and an ask of such a select.
- A store must list `sharedNodes` in `supports`, else nothing is sent (27). The store of a data server does not list it yet, so the query is refused there.

Cases: `select.shared-nodes`, `fieldset.compose/shared-nodes`, `results.shared-nodes`, `routing.features/shared-nodes`.

## 10. Query extensions

A package can add functions, aggregates and value types (35). A library needs:

1. **A registry**: a name (`^[a-z][A-Za-z0-9]*$`, not a feature of core), functions and aggregates with their IRIs, datatypes. `extensions.register` has the refusals. Registering a name again replaces it.
2. **A call** as an expression: `["span.overlaps",{"@path":"during"},{"@value":"1..5","@type":"https://example.org/field/span"}]`. The result has the methods of its type, and further calls can follow.
3. **Its name in `requires`**, wherever it is called: also in sort keys, filters, `minus` and preloaded fields. A select has it after the features of core, sorted. A count, an ask, an update, an upsert and a delete have **only** extensions there, in `requires` after `op`, and no key without one:

   ```json
   {"v":"1.11","op":"count","requires":["span"],"shape":"…/Booking","where":[…]}
   ```
4. **Its name in `supports`** of a store, checked before sending, for writes as well (27).

- A value of the datatype alone is a literal and requires nothing (`extensions.calls/value-only`, `/create`).
- Build `span` in your tests from the table in SPEC 35, on properties of its datatype. `equals` is replaced there, `["span.same",…]`; a set has the aggregate `hull` only.
- Typed languages: extension methods (C#), a trait (Rust), a function that takes the property (Java) are all fine. Nothing of `span` belongs in the library.
- A value of a query context in the data of an update is no expression: do not look for calls in it.

Cases: `extensions.calls`, `extensions.register`, `routing.features/extension`.

## 11. Transactions and unknown outcomes

What was a rule for libraries is core's now (27, points 5 and 7; 28). A library that passed 1.10.8 has to change its suite (step 1) and check these new cases:

| A commit | State |
| --- | --- |
| refused, nothing kept | `rolledBack` |
| no clear answer, nothing kept for certain | `unknown` |
| either, after another store had committed | `failed`, and the flag when the outcome is unknown |
| either, when a store without transactions kept a write | `failed`, and the flag likewise |

| A store without transactions, when the transaction ends without a commit | State |
| --- | --- |
| only reads, or writes that were refused | `rolledBack` |
| a write without a clear answer | `unknown` |
| a write that was kept, whatever else | `failed` |

- The store that gave no clear answer gets a `rollback` too, and the state stays `unknown`. A later rollback does nothing; a query and a commit are refused.
- **The error has the flag** when it is that of an unclear commit, or of an unclear write in a store without transactions or outside the transaction. It has not when a begin, a read or a write got lost **inside** a transaction of a store: all of it was rolled back, and the state is `rolledBack`. So the transaction decides, not the error of the store: clear the flag, or wrap the error.
- A function that runs in a transaction: when the transaction may have kept something, whatever error the call ends with has the flag, also one the function threw itself (`routing.transactions/unsupported-block-throws`). An unclear write it sent outside the transaction has the flag on its own error only (`routing.transactions/block-outside-unknown`).
- **A 501 is always a refusal**, whatever its body, for a write and a commit as for a whole-graph query (28). Up to 1.10.8 a page with 501 counted as unknown for a write and a commit: `store.transactions/commit-page`, `/write-page`.
- If your library tells the caller which writes were applied, report the unclear one once, as unknown and without a result.

Cases: `routing.transactions/commit-unknown*`, `/block-unknown`, `/block-query-unknown`, `/block-outside-unknown`, `/begin-unknown`, `/query-unknown`, `/unsupported-unknown*`, `/unsupported-block-unknown`, `/unsupported-block-throws`, and `outcomeUnknown` in `store`.

An update that computes a value (`{score: m.score.plus(m.bonus)}`) keeps the old value when the computation has no result, where it cleared it before. Nothing changes on the wire. Say it in your documentation.

## 12. Only if your library reads JSON

`catalogs.decode` (13, 34): take any `1.x` and a missing `v`, refuse another major (`/version`, `/other-major`); an unknown name in `requires` (`/requires`); an extension that is not there (`/unknown-extension`); a `^` that leaves the query (`/outer-path`); an unknown or ambiguous `match(…)`; a malformed literal. An empty `subjects` is nobody, also without `nullSubject` (`/empty-subjects`). On an update, upsert or delete `subjects` is refused in every mode, also `[]` and `null` (`/write-subjects`): ignored, it would write to everyone. A relation is no condition (`/not-a-condition`).

## 13. What had no case before

None of this is new in core. Look whether your library does it:

| What | Case |
| --- | --- |
| **A path through a set is a set** (3): `p.friends.bestFriend.equals(x)` is `{"friends.bestFriend.some":{"":{"@id":…}}}`, not `{"friends.bestFriend":…}` | `where.implicit-some/through-set`, `/through-set-further`, `/through-set-some`, `/through-set-one-of`, `/in-quantifier`, `results.conditions/through-set` |
| A list (`list: true`) has a value, sorts and stands in `minus` (5) | `where.existence/list-defined`, `select.sort/list`, `select.minus/list` |
| `$type` in `minus`, and a property of a type (3, 10) | `select.minus/type`, `select.type/property` |
| `min` and `max` in `minus` write no `requires` (7) | `select.minus/aggregate` |
| A shared name only one path has is dropped by a count (8) | `select.shared-nodes/count-one` |
| A property as it is, as the value of an update, is refused; a reader takes it (13) | `update.expression/property`, `catalogs.decode/property-value` |
| A computed value in an upsert is written, and no store runs it, as in a create (13) | `upsert/expression` |
| In a condition the datatype of a literal is not compared with that of the property (4) | `values.typed-literals/other-datatype-compared` |
| The members of a list are checked by their kind only (13) | `mutation.lists/any-literal` |

Read SPEC 19 again as well: "Mistakes of core, not to copy" is new. NaN and infinity, a list given to `for`, an id that is no text, and `ifThen` with something that is no condition are to be refused.

## Done when

- The digest of the folder is the one in `version.json`, and `contract.lock.json` has it with `1.11.1`.
- Every case of the layers you implement runs or is in a list with a reason. No list still has a case that is written now (step 1).
- No code of the suite reads `library` in `store` or `routing`.
- The release notes name what breaks: `.forAll([])`, the result key of a named sub-select, the refused overrides, a refused list on a write to everyone, and that a server has to be upgraded before its clients (34).
