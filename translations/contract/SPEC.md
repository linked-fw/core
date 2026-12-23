# DSL-JSON: the encoder

How a query becomes JSON, as core writes it. Wire version **1.10**. Every rule names the cases that pin it (`cases/dsl/<feature>.json`, readable in [`CASES.md`](CASES.md)); where this text and a case disagree, the case is right and this text has a bug.

Contents: [1 JSON](#1-json-text) · [2 Shapes](#2-shapes) · [3 Paths](#3-paths) · [4 Values](#4-values-and-expressions) · [5 Expression methods](#5-expression-methods) · [6 Conditions](#6-conditions) · [7 Select](#7-select) · [8 Fields](#8-fields) · [9 Sort](#9-sorting) · [10 Minus](#10-minus) · [11 Groups](#11-grouped-select) · [12 Count, ask](#12-count-and-ask) · [13 Mutations](#13-mutations) · [14 Validation](#14-validation) · [15 Graph names, transactions, contexts](#15-graph-names-transactions-contexts) · [16 Triples](#16-triples) · [17 Graph queries](#17-graph-queries) · [18 Refusals](#18-refusals) · [19 Surprises](#19-surprises)

## 1. JSON text

One line, no spaces, UTF-8. **Key order is part of the contract**: each envelope below lists its keys in the order they are written. A key described as "when …" is left out otherwise; nothing writes `null` except a cleared graph record field (section 17).

- **Strings**: `"` → `\"`, `\` → `\\`, U+0008 `\b`, U+0009 `\t`, U+000A `\n`, U+000C `\f`, U+000D `\r`, every other character below U+0020 → `\u00xx` with lowercase hex. A lone surrogate → `\udxxx`, lowercase (a language whose strings cannot hold one cannot express `values.strings/lone-surrogate`). Everything else is written raw: `/`, `<`, `>`, `&`, `'`, U+007F, U+2028, U+2029, all non-ASCII. Turn off the "HTML safe" and "ASCII only" options of your JSON library.
- **Numbers**: every number is an IEEE double, printed as ECMAScript prints it: the shortest digits that read back as the same double. With `d` the digits and `e` the decimal exponent of the first one (`d.ddd × 10^e`): plain notation when `-7 < e < 21`, otherwise exponent notation `1.5e+300`, `1e-7` (sign always, no leading zeros, no `.0`). So `1.0` → `1`, `1e20` → `100000000000000000000`, `1e21` → `1e+21`, `0.000001` stays, `0.0000001` → `1e-7`. `-0` → `0`. (`values.numbers`)
- **Dates**: `YYYY-MM-DDTHH:mm:ss.sssZ`, UTC, always three fraction digits, whatever the property's datatype (an `xsd:date` is a midnight). Years 0–9999 have four digits; others `±YYYYYY`. (`values.dates`)
- **Booleans** as they are.

## 2. Shapes

### IRIs

| What | IRI |
| --- | --- |
| package | `{base}pkg/{slug}` |
| shape | `{base}shape/{slug}/{Name}` |
| property shape | `{shape IRI}.{label}` |
| ontology and shapes graph of a package | `{package IRI}/graph/ontology`, `{package IRI}/graph/shapes` |

`{base}` is `https://linked.cm/` unless the package declares its own `baseUri`. `{Name}` is the class name unless the shape gives a name. `{slug}` comes from the package name: drop a leading `@scope/`, replace each run of characters outside `[A-Za-z0-9]` by one `-`, trim `-` at both ends, lowercase. `shapes.json#slugs` has examples. (`shape.iri`)

A property's **label** is its name in the DSL. Use the label of `shapes.json` on the wire even where the language spells the member differently (`birth_date`, `BirthDate` → `birthDate`). A label may not start with `$` and may not be `and`, `or` or `not`. (`shape.labels`)

### What `shapes.json` holds

The metadata core derives from the declarations (`ts` is the declaration). Your declaration API must arrive at the same values, which is testable against this file.

- `propertyShapes` holds a shape's own properties. A property inherited from an ancestor belongs to the shape that declares it: its id names the ancestor (`…/Person.hobby`, also when read on `Employee`).
- `extends` is absent when the parent is the root `Shape`. The root itself declares two properties every shape has, `label` (`rdfs:label`, one value) and `type` (`rdf:type`, many).
- **Finding a property by label**: the shape's own first, then its parent's, and so on, the root last. `$type` is found on every shape: the types of a node, multi-valued, without a value shape, id ending in `$type`.
- `labels` is every label once, own first, in declaration order: what `selectAll` writes.

How options become metadata:

| Option | Metadata |
| --- | --- |
| `required` | `minCount: 1`, whatever `minCount` says |
| literal / object / untyped property | `nodeKind` `sh:Literal` / `sh:IRI` / none, unless given |
| `nodeKind: [a, b]` | blank + IRI → `BlankNodeOrIRI`; literal + IRI → `IRIOrLiteral`; literal + blank → `BlankNodeOrLiteral`; otherwise the first |
| `shape` | `valueShape`: the target shape's id |
| `equals`, `hasValue` | `equalsConstraint`, `hasValueConstraint` |
| `pattern` | `pattern` (source) and `patternFlags` |
| `list: true` | `list`, `listMemberKind` (`sh:Literal` / `sh:IRI` for a literal / object property, none for an untyped one), `maxCount: 1`, `contains: true`, `valueShape` = `…/shape/core/List`, no `nodeKind` |

A list refuses `shape`, `class`, `datatype`, `nodeKind`, `contains` and `maxCount` beside it (`shape.lists`). `contains: true` needs `shape` (`shape.owned-refusals`).

### Property paths

A path is written in the metadata (never on the wire of a query) as one of: a string (the IRI or prefixed name as given; prefixes are not expanded), `{"id"}`, `{"seq":[…]}`, `{"alt":[…]}`, `{"inv":p}`, `{"zeroOrMore":p}`, `{"oneOrMore":p}`, `{"zeroOrOne":p}`, `{"negatedPropertySet":[p | {"inv":p}]}`.

The input is an `{id}`, one of those objects, a list (a sequence; one item is the item itself) or a string. A string that is one bare IRI, or has none of `/ | ^ * + ? ( ) ! <`, is that string. Any other is parsed as a SPARQL path:

```
alt   = seq ("|" seq)*            one branch: the branch itself
seq   = unary ("/" unary)*        one step: the step itself
unary = "^" unary | primary [ "*" | "+" | "?" ]
primary = "(" alt ")" | "!" negated | iri
negated = "(" item ("|" item)* ")" | item          item = ["^"] iri
iri   = "<" … ">"                 with "://" inside: the string; otherwise {"id": …}
      | prefixed name             up to white space or one of / | * + ? ( ) ^ !
```

White space between tokens is ignored; anything left over is an error. A step that is empty or no safe IRI is refused (`shape.paths`). The shape `Route` has every form.

### Overrides

A sub-shape may declare an inherited label again, to narrow it. What it leaves out it takes from the inherited property: `minCount`, `maxCount`, `nodeKind`, `datatype` (unless a datatype, class or value shape is given), `class` (unless a class or datatype is given), `valueShape` (unless a value shape or datatype is given), `contains`, `deactivated`, `list` with `listMemberKind`. Everything else (`pattern`, lengths, ranges, `in`, …) is **not** taken over. `shape.inheritance` has the refusals: lower `minCount`, higher `maxCount`, wider `nodeKind`, another datatype or path, a value shape that is not the same or a sub-shape, dropping `contains`, becoming a list, deactivating, and the same path under a second label.

*Disallowing* an inherited property declares a copy of it on the sub-shape, under the sub-shape's own id, with `maxCount: 0`.

## 3. Paths

A path is the labels joined by `.`: `bestFriend.friends.name`. The subject itself, or the member inside a quantifier, a filter or a sub-select, is the empty string `""`. `$type` is a label like any other, last in its path.

**One or many.** A property with `maxCount: 1` reads one value; any other, `$type` included, reads a set. The path does not show it; it decides which methods exist and how a relation compares (section 6).

**Casts.** `.as(Shape)` reads a relation as another shape. The cast itself is not written; it shows where the path takes a property the relation's own shape does not have. Writing a path that starts at shape `S`:

```
current = S
for each segment (a property shape, as the DSL resolved it):
    found = the property with this label on current        (own, then ancestors)
    if found is missing or has another id:
        owner = the shape that declares the segment       (its id up to the last ".")
        write "as(<name of owner>)"; current = owner
    write the label
    if the property has a value shape: current = that shape   (otherwise unchanged)
```

So `pets.as(Dog).guardDogLevel` is written in full, `pets.as(Dog).bestFriend` is `pets.bestFriend` (Pet declares it), and a cast with nothing after it leaves no trace. The name is the one that **declares** the property, not the one cast to. (`select.cast`)

Casts are written in selected paths, in sort paths and anywhere inside a condition. They are **left out** in computed fields, computed sort keys and computed mutation values: there the path is labels only (`expr.fields/cast`).

**A relation without a value shape** (only `class`, or nothing) gives members of the root shape: `label`, `type`, node methods. To reach more, cast: `topics.as(Topic).name`. (`select.class-relation`)

## 4. Values and expressions

`encodeValue`, used for the right side of a condition, for arguments and for computed fields:

| Value | JSON |
| --- | --- |
| string, number, boolean | itself |
| date | `{"@date":"…"}` |
| node `{id}` | `{"@id":"…"}` |
| a context (section 15) | `{"@ctx":"name"}` |
| a property read off a context | `{"@ctx":"name","@path":"label"}`: the last label only |
| a property | `{"@path":"a.b"}` |
| the subject or member itself | `{"@path":""}` |
| arithmetic, comparison | `[op, left, right]` with `+ - * / = != < <= > >=` |
| membership | `["in", value, m1, m2, …]`, `["not-in", …]` |
| logic | `["and", a, b]`, `["or", a, b]`, `["not", a]` |
| function | `[NAME, arg, …]` |
| aggregate | `["count", x]`, `["min", x]`, `["max", x]` |

Each `.and` and `.or` call makes one two-part node; nothing is flattened.

## 5. Expression methods

`x` is the receiver, encoded; other arguments are encoded values unless the table says otherwise. Every method gives a new expression, so all of them chain. The names in brackets are second names for the same output; offer one or both.

| Method | JSON | On |
| --- | --- | --- |
| `equals` (`eq`) | `["=",x,v]` | any |
| `notEquals` (`neq`) | `["!=",x,v]` | any literal, computed |
| `oneOf(list)`, `notOneOf(list)` | `["in",x,…]`, `["not-in",x,…]` | any |
| `gt` (`greaterThan`), `gte` (`greaterThanOrEqual`), `lt` (`lessThan`), `lte` (`lessThanOrEqual`) | `[">",x,v]`, `[">=",…]`, `["<",…]`, `["<=",…]` | number, string, date |
| `isDefined()` | `["BOUND",x]` | any |
| `isNotDefined()` | `["not",["BOUND",x]]` | any |
| `defaultTo(v)` | `["COALESCE",x,v]` | literal |
| `str()` | `["STR",x]` | any |
| `lang()`, `datatype()`, `iri()` | `["LANG",x]`, `["DATATYPE",x]`, `["IRI",x]` | literal |
| `isIri()`, `isBlank()` | `["isIRI",x]`, `["isBlank",x]` | any |
| `isLiteral()`, `isNumeric()` | `["isLiteral",x]`, `["isNumeric",x]` | literal |
| `md5()`, `sha256()`, `sha512()` | `["MD5",x]`, `["SHA256",x]`, `["SHA512",x]` | literal |
| `plus`, `minus`, `times`, `divide` | `["+",x,v]`, `["-",…]`, `["*",…]`, `["/",…]` | number |
| `abs()`, `round()`, `ceil()`, `floor()` | `["ABS",x]`, `["ROUND",x]`, `["CEIL",x]`, `["FLOOR",x]` | number |
| `power(n)` | `x` for 1, `["*",x,x]` for 2, `["*",["*",x,x],x]` for 3, … | number; `n` a whole number 1–20 |
| `concat(v, …)` | `["CONCAT",x,v,…]` | string |
| `contains(v)`, `startsWith(v)`, `endsWith(v)` | `["CONTAINS",x,v]`, `["STRSTARTS",x,v]`, `["STRENDS",x,v]` | string |
| `substr(start)`, `substr(start, length)` | `["SUBSTR",x,start]`, `["SUBSTR",x,start,length]` | string; plain numbers, the first character is 1 |
| `before(v)`, `after(v)` | `["STRBEFORE",x,v]`, `["STRAFTER",x,v]` | string |
| `replace(pattern, by, flags?)` | `["REPLACE",x,pattern,by]`, with flags `[…,flags]` | string; plain strings |
| `matches(pattern, flags?)` | `["REGEX",x,pattern]`, with flags `[…,flags]` | string; plain strings |
| `ucase()`, `lcase()`, `strlen()`, `encodeForUri()` | `["UCASE",x]`, `["LCASE",x]`, `["STRLEN",x]`, `["ENCODE_FOR_URI",x]` | string |
| `year()` `month()` `day()` `hours()` `minutes()` `seconds()` `timezone()` `tz()` | `["YEAR",x]` `["MONTH",x]` `["DAY",x]` `["HOURS",x]` `["MINUTES",x]` `["SECONDS",x]` `["TIMEZONE",x]` `["TZ",x]` | date |
| `and(v)`, `or(v)`, `not()` | `["and",x,v]`, `["or",x,v]`, `["not",x]` | boolean, any condition |
| `countDistinct()` | `["count",x]` | literal, one node, computed |
| `min()`, `max()` | `["min",x]`, `["max",x]` | literal (also multi-valued), computed |

| Function | JSON |
| --- | --- |
| `Expr.now()` | `["NOW"]` |
| `Expr.count()` | `["count",{"@path":""}]` |
| `Expr.concat(a, b, …)` | `["CONCAT",a,b,…]`, at least two |
| `Expr.firstDefined(a, b, …)` | `["COALESCE",a,b,…]`, at least two |
| `Expr.ifThen(condition, then, else)` | `["IF",c,a,b]` |
| `Expr.not(condition)` | `["not",c]` |

- Regex flags are any of `i`, `m`, `s`; others are refused, an empty string is the same as none.
- "On" is what core's types offer. A property without a datatype offers the literal methods that fit the type of the TypeScript member: read it from the `ts` of the shape.
- **Sets.** A multi-valued literal has `equals`, `size`, `min`, `max`. A multi-valued relation has `equals`, `some`, `every`, `none`, `size`, `where`, `as`, `select`, `selectAll`, `preloadFor` and the properties of its members. `set.size()` is `["count",{"@path":"set"}]` with every comparison and arithmetic method of a number.
- **One node** has `equals`, `oneOf`, `notOneOf`, `isDefined`, `isNotDefined`, `str`, `isIri`, `isBlank`, `countDistinct`, `as`, `$type`, `select`, `selectAll`, `preloadFor`.
- **A list** (`list: true`) is only selected whole. Any method on it is refused (`select.list-refusals`).
- A comparison of a node takes a node (`{id}`, a context or a path), not a string.

`expr.*` has a case for each row.

## 6. Conditions

A condition is `encodeCondition(expression, shape)`; it is `where` everywhere, and `having`. It turns the expression of section 4 into an object where it can, and falls back to the array form where it cannot.

1. **`and`**: encode the parts as conditions. When each is an object (not an array) with exactly one key, that key is not `and`, `or` or `not`, and no key repeats → one object holding them all in order. Otherwise `{"and":[…]}`.
2. **`or`** → `{"or":[…]}`. **`not`** → `{"not":…}`; a double `not` stays double.
3. **Membership of a path** → `{path:{"oneOf":[…]}}` or `{path:{"notOneOf":[…]}}`.
4. **Comparison with a path on the left** → `=` : `{path: value}`; the others: `{path:{op: value}}` with `op` one of `!= > >= < <=`. The right side is an encoded value of any kind, computed values and paths included.
5. **A path alone** (a boolean property) → `{"@path":"label"}`. It counts as an object with one key in rule 1.
6. Anything else → the array form of section 4: a computed or aggregated left side, a function (`["CONTAINS",…]`, `["BOUND",…]`), a context on the left. Inside an array form everything is array form (logic too).

A path in rules 3 and 4 that is exactly `and`, `or` or `not` would take the array form; labels cannot be those names.

Because `.and` is a chain of two-part nodes, `a.and(b)` merges and `a.and(b).and(c)` is `{"and":[{a,b},{c}]}`: the first part has two keys. `a.and(b.and(c))` is `{"and":[{a},{b,c}]}`. (`where.logic`)

**Many values.** `nickNames.equals(v)` and `friends.name.equals(v)` are written like single values: they hold when some value meets them. A multi-valued **relation** (and `$type`, `type`) compared itself is a quantifier: `friends.equals(node)` is `friends.some(f => f.equals(node))`, so `{"friends.some":{"":{"@id":…}}}`. (`where.implicit-some`)

### Quantifiers

`some`, `every`, `none` take a condition on a member. Paths in it start at the member, and the member itself is `""`. A path of the **outer** node used inside the callback is written the same way, by its own labels, with nothing that tells them apart: `p.friends.some(f => f.name.equals(p.bestFriend.name))` gives `{"friends.some":{"name":{"@path":"bestFriend.name"}}}` (`where.quantifiers/outer-path`). A library may refuse it instead only by listing the case. Keep a quantifier as `{path, predicate, negated, chain}`:

- `some(p)`: predicate `p`, not negated
- `none(p)`: predicate `p`, negated
- `every(p)`: predicate **`p.not()`**, negated

Writing it: the key is `<path>.<kind>`, the value is the predicate as a condition on the member shape.

| predicate | not negated | negated |
| --- | --- | --- |
| an expression that is `not x` (`isNotDefined()` is one) | `some`: predicate | **`every`: x** |
| any other expression | `some`: predicate | `none`: predicate |
| itself a quantifier (or a chain of them) | `some`: predicate | `none`: predicate |

`not()` of a quantifier flips `negated`. With a chain it also turns `and` into `or` and back, and negates every link: a quantifier link by the same rule, an expression link `x` into `not x`, and `not x` into `x`. So `none(not x)` is written `every: x`, `every(x).not()` is `some: {"not": x}`, and `every(f => f.friends.some(g))` becomes `{"friends.none":{"friends.none":…}}`. (`where.quantifiers`, `where.quantifier-nesting`)

**Chains.** `quantifier.and(c)` and `.or(c)`, with `c` a quantifier or a condition, fold from the left and are never merged: `{"and":[{"and":[Q,c1]},c2]}`. The links are conditions on the shape the quantifier is on, not on the member. (`where.quantifier-logic`)

The other order, `condition.and(quantifier)`, is refused by core: put the quantifier first. A library may accept it only by writing what the contract writes for a case, so refuse it too.

**Member shape and the key.** The members have the relation's value shape; without one, the first shape whose `targetClass` is the relation's `class`; without that, the root. A quantifier used with another shape than that says so: `pets.as(Dog).some`. Two results that surprise: `topics.as(Topic).some(…)` is `topics.some` (Topic is what `class` finds), and `topics.equals(x)`, whose members core reads as the root shape, is `topics.as(Shape).some`. The path before the kind is written with casts (section 3). (`where.cast`, `select.class-relation`)

## 7. Select

| Key | When |
| --- | --- |
| `v` | always, `"1.10"` |
| `shape` | always, the shape IRI |
| `op` | `"select"`, together with `requires` |
| `requires` | when `min` or `max` occurs in a computed field (of the select, a sub-select or a preload) or in `where`; the names in the order `min`, `max` |
| `fields` | when anything is selected or preloaded; `[]` when the selection is empty |
| `limit`, `offset` | when set, zero included |
| `subject` | after `.for(node)`: the IRI, or `{"@ctx":name}` |
| `subjects` | after `.forAll(nodes)` with at least one: the IRIs |
| `one` | `true` after `.for(…)` or `.one()` |
| `where` | section 6 |
| `sortBy` | section 9 |
| `minusEntries` | section 10 |
| `nullSubject` | `true` after `.for(null)` |
| `graphs` | after `.from(…)`, section 15 |
| `txId` | in a transaction, section 15 |

Neither sorting nor a filter inside a path counts for `requires`; `count` never does.

The builder is immutable: every call gives a new query, and the call order does not show, except:

- `select`, `where`, `orderBy`, `limit`, `offset`, `from` replace what was there; `minus` and `preload` add.
- `.one()` sets `limit` 1.
- `.for(node)` clears `subjects`; `.forAll(nodes)` and `.forAll()` clear `subject` and `one`; `.for(null)` writes `one` and `nullSubject` and no `subject`.
- An empty `.forAll([])` writes nothing: the query reads **all** instances.

**Ids in strings.** `.for`, `.forAll` and `exists` resolve a string: with `://` in it, or with one of the schemes `http https urn mailto did file data` before its first colon (any case), it is an IRI and stays. Otherwise the part before the first colon is a prefix, replaced by its namespace; an unknown prefix, or no colon at all, is refused. An `{id}` is never touched. (`select.target`)

`.from()` does not appear for a shape's own default graphs: those are applied where the query runs.

## 8. Fields

`fields` is a list with one entry per selected item, in the order written, repeats kept. A callback may return one item, a list or named fields; the last gives each entry a `customKey`.

An **item without options** is its path string. A **computed** item is

```
{"value": <encoded, casts left out>, "customKey": name}
```

Any **other item** is `{path: options}`, where options is

- the plain list of sub-fields, when that is the only option: `{"friends":["name","hobby"]}`;
- otherwise an object with these keys, each when present:

| Key | Value |
| --- | --- |
| `shape` | IRI of the sub-select's shape, when it is not the value shape of the property (always for a relation without one) |
| `aggregation` | `"count"` for `.size()` |
| `customKey` | the field's name |
| `where`, `whereIndex` | a filter inside the path, see below |
| `limit`, `offset` | of the sub-select |
| `orderBy` | `[{"label":"ASC"}, …]` of the sub-select: the last label of each path |
| `fields` | the sub-fields |

(The key `as`, beside `customKey`, exists in the format. No DSL call writes it.)

- An empty sub-select is a bare path. `null` or absent items in a sub-select list are skipped.
- `.selectAll()` is a sub-select, or a select, of `labels` (`shapes.json`).
- A cast before a sub-select shows as `shape`, never in the key: `{"pets":{"shape":"…/Dog","fields":[…]}}`.
- `.size()` drops a filter on the same path, and its label: `friends.where(…).size()` is `{"friends":{"aggregation":"count"}}`.
- `relation.preloadFor(component)` is a sub-select of the component's fields. `query.preload(relation, component)` adds the same entry after all selected fields, in call order.

**Filter in a path.** `friends.where(f => …).name` is `{"friends.name":{"where":…,"whereIndex":0}}`: the whole path, and the number of the segment filtered, from 0. The condition is on the member. Its paths are written starting from the segment's **value shape**, so a member that was cast shows it: `pets.as(Dog).where(d => d.guardDogLevel.gt(2))` filters on `as(Dog).guardDogLevel`. Without a value shape they start from the shape of the enclosing select, with the same visible effect (`topics.as(Topic).where(t => t.name…)` → `as(Topic).name`). On a literal the member is `""`. One filter per path; a second is refused. (`select.inline-filter`)

**Selections by name.** A select also takes labels and dotted paths as strings (`$type` allowed, casts not), and a `FieldSet`:

- `FieldSet.for(shape, items)` where an item is a string, another field set (its entries are spliced in), or `{relation: [strings]}` / `{relation: fieldSet}`, which flatten to dotted paths (`{friends: ['name']}` is `friends.name`). Of a nested field set only the paths and their filters are kept.
- `.set(items)` and `.select(items)` replace; `.add(items)` appends paths not there yet; `.remove(labels)` and `.pick(labels)` go by the **last** label of each path, `pick` keeping the set's own order; `FieldSet.merge(sets)` appends in order, skipping a path (with the same aggregation) already there.
- `FieldSet.all(shape, {depth})` is every label; from depth 2 on, a relation with a value shape becomes a sub-select of that shape, each shape at most once in the whole result (the root counts as used), depth first.
- Alone it encodes as `{"shape","fields"}`, without `v`.

(`fieldset`, `fieldset.all`, `fieldset.compose`)

## 9. Sorting

`sortBy` is one entry per key; one direction for all keys, `ASC` unless given.

| Key | Entry |
| --- | --- |
| a path | `{"path":"ASC"}` |
| the subject | `{"":"ASC"}` |
| computed | `{"value":<encoded, casts left out>,"direction":"ASC"}` |
| a path with a filter | `{"path":{"direction":"ASC","where":…,"whereIndex":0}}` |

The filter follows the rules of section 8. Aggregates and `.size()` are refused. (`select.sort`)

## 10. Minus

One entry per `.minus` call, in call order:

- a shape → `{"shapeId":"…"}`
- a condition → `{"where":…}`
- one path or a list of paths → `{"propertyPaths":[[id, …], …]}`: for each path the **property shape IRIs** of its segments. An inherited property has the IRI of the shape that declares it. (`select.minus`)

## 11. Grouped select

`select({…}).groupBy(keys…)` writes the select, then adds. If the select already wrote `op` and `requires` (it uses `min` or `max`), they keep their place near the top; otherwise they come after everything the select wrote:

| Key | When |
| --- | --- |
| `op`, `requires` | always: `"select"` and `["groupBy"]`, then `"min"`, `"max"` as used |
| `groupBy` | always: the names of the key fields, in call order |
| `having` | a condition |
| `groupOrderBy` | `[{"field":name,"direction":"ASC"}, …]` |
| `txId` | in a transaction |

`limit`, `offset`, `from` after grouping change the select, so they stand in their select positions.

`having(name, condition)` gives the callback the field's expression: a key is its path, an aggregate is itself, `.size()` is `["count",{"@path":…}]`. A second `having` is joined with `and`. `orderBy` replaces. (`group-by`)

What cannot be grouped, checked on `.groupBy()`: see `group-by.refusals`. Every field needs a name; a key is a plain path (not computed, aggregated, filtered, nested or a list); every other field is an aggregate that reads nothing outside its aggregates; no `for`, `one`, `orderBy` or `preload` before it; no aggregate in `where`.

## 12. Count and ask

| Key | When |
| --- | --- |
| `v` | always |
| `op` | `"count"` or `"ask"` |
| `shape` | always for count; for ask unless it asks about a node of any type |
| `subject`, `subjects`, `where`, `minusEntries`, `nullSubject`, `graphs`, `txId` | as in a select |

Made from a select, they drop its fields, preloads, sorting, `limit`, `offset` and `one`. There is no `requires`, also when `where` holds `min` or `max`. `Person.exists(id)` is the ask of `Person.select().for(id)`; `Shape.exists(id)` on the root is an ask without `shape`; `exists(null)` answers false and sends nothing; `Shape.count()` is refused. (`count`, `ask`)

## 13. Mutations

| | Keys |
| --- | --- |
| create | `v`, `op:"create"`, `shape`, `data`, `txId` |
| update, upsert | `v`, `op`, `shape`, `mode`, `data`, then `targetId` for mode `"for"`, `where` for mode `"where"`, nothing for `"forAll"`; `txId` |
| delete | `v`, `op:"delete"`, `shape`, `mode`, then `ids` for mode `"ids"`, `where` for `"where"`, nothing for `"all"`; `txId` |
| delete, any type (`Shape.delete`) | `v`, `op:"delete"`, `mode:"shapeless"`, `ids`; `txId` |

An upsert has mode `"for"` only. `ids` is always a list, repeats kept; an id or a `targetId` is a string or `{"@ctx":name}`. (`delete` with ids may carry `"keepIncoming":true` as last key; only core's own shape sync writes it.)

Ids given as strings follow section 7, except that a string without a colon and a blank node label (`_:b1`) are kept as they are.

### Data

A node is an object: `__id` first when an id is given, then `__shape`, then the properties by label **in the order the caller gave them** (keep insertion order; a language with typed constructors must keep the order of the builder calls).

| Value given | JSON |
| --- | --- |
| string, number, boolean | itself |
| date | `{"@date":"…"}` |
| `{id}` and nothing else | `{"@id":"…"}` |
| context | `{"@ctx":"name"}` |
| expression | array form, paths without casts |
| node description | the object, nested |
| list of the above | `{"@list":[…]}`, also when empty; one level only |
| `{add, remove}` | `{"@add":[values],"@remove":["id", …]}`, each when given, in this order; one value is wrapped in a list |
| null, or an explicit "undefined" | `{"@unset":true}` |
| property not mentioned | nothing |

- `id` (or `__id`) in a description, or `.withId(id)` on a create, gives `__id`. At the top level of an update or upsert it is refused.
- **`__shape`**: a nested node may name its shape (`shape` in the description). It must be the property's value shape or a sub-shape, and is written only when it is another than the value shape. A property without a value shape needs it, and then it is always written.
- `{add}` / `{remove}` need a property with a value shape. An object with any other key beside them is a node description. `remove` takes `{id}`s (contexts: section 15).
- A list property (`list: true`) takes the list of its members, literals or `{id}`s as `listMemberKind` says, or an unset; nothing else.
- An update may take a callback that gives the data, with the node's properties for expressions. Core also accepts aggregates there; the store refuses them.
- `create({})` writes `"data":{}`.
- `.into(graph)` has no JSON form: refused when serialized.

`rdfList(items, {base})` describes a linked list by hand: nested `…/shape/core/List` nodes `{first, rest}` ending in `{"@id":"http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"}`; with `base`, each cell has `__id` `<base>.<i>` from 0. No items: the nil reference. Its shape is written on the first cell only, by the rule above. (`mutation.lists`)

## 14. Validation

Data is checked when the mutation is serialized; everything wrong is reported at once, one message per line. (`validation`)

Mode **complete** for a create, nested nodes included; **partial** for update and upsert, nested nodes included. The difference is one rule: only in complete mode is a property with `minCount` above 0 that is not mentioned at all an error.

For each property given (looked up by label, own first; the rules are those of the property found, ancestors are not added):

- unknown label: refused. A `deactivated` property is not checked.
- "undefined": not checked. `null`: refused when `minCount` is above 0.
- expressions, contexts: not checked.
- `{add}`: the values are checked, their number is not.
- otherwise, in this order: `maxCount`, `minCount` (number of values; one value counts 1), then for each value:
  - **node kind**: literal expected when `nodeKind` is `sh:Literal`, or absent with a datatype and no value shape or class; node expected when it is `IRI`, `BlankNode` or `BlankNodeOrIRI`, or absent with a value shape or class.
  - **datatype**: `string`; `boolean`; `integer`, `long`: a finite whole number (`1.0` is whole); `decimal`, `float`, `double`: a finite number; `date`, `dateTime`: a date object; `time`: a string matching `^([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)?$`. Other datatypes are not checked.
  - **range**, for numbers: `minInclusive`, `maxInclusive`, `minExclusive`, `maxExclusive`
  - **length**, for strings, in UTF-16 units
  - **pattern**, for strings: a JavaScript regular expression, found anywhere in it (anchors are the pattern's own), with `patternFlags`
  - **in**: the same literal, or the same node id
- nested descriptions are checked against their own shape, to depth 10.

Not checked, though declared: `equals`, `disjoint`, `lessThan`, `lessThanOrEquals`, `hasValue`, `uniqueLang`, `class` (it needs data).

## 15. Graph names, transactions, contexts

**Graphs.** `.from(graph | [graphs])`: a string or `{id}`, at least one. Repeats are dropped, first kept, order kept. Each must be an absolute IRI: a scheme (`[A-Za-z][A-Za-z0-9+.-]*`), a colon, then only characters other than white space and `< > " { } | ^ \` and the backtick; prefixes are not expanded. The portable names are ordinary graph names under `https://linked.cm/pkg/core/graph/`: `default`, `union`, `all-ontologies`, `all-shapes`, `registry`. (`select.graphs`)

**Transactions.** `inTransaction(query, id)` adds `"txId":id` as the last key of the envelope. The same id again changes nothing; another id, or an empty one, is refused. (`transactions`)

**Contexts.** `getQueryContext('user')` stands for a node known by name where the query runs, whether or not it has a value now: in a condition it is always `{"@ctx":"user"}`. So it is as a value in mutation data and among the ids of a delete. In `.for` of a select, update or upsert it is the reference only while it has **no** value; a context with a value gives its id (`context/subject`, `context/subject-set`). In `{remove}` it is always its id, so there it needs a value. A property read off it is `{"@ctx":"user","@path":"name"}`, which needs a value (the shape is known from it).

## 16. Triples

Reads below shapes; no `v` (the envelope is versioned by its transport), no JSON-specific tags. Keys in this order, each when set:

- `kind:"triples"`, `subject`, `predicate`, `object`, `graphs`, `limit`, `recordClass`
- `kind:"triples_terms"`, `subject`, `predicate`, `object`, `predicates`, `objects`, `graphs`

The second is a read with a **list** in one position (`toNode([…])`, `withPredicate([…])`): which of these terms occur. `limit` is dropped, repeated terms too.

Start from `forNode(subject)`, `toNode(object)`, `withPredicate(predicate)`, or `SomeGraph.readContent(graph)`, which sets `graphs` and `recordClass` (the `targetClass` of the graph class) and takes no `.from`. `exists()` is the query with `limit` 1 (a terms read stays as it is).

Refused: a term that is no absolute IRI (as in section 15), `limit` not a whole number above 0, two lists, a predicate, or a list, without a node and without graphs, all three positions fixed, `exec()` on a terms read, `whichExist()` on one without a list. (`triples`, `triples.terms`)

## 17. Graph queries

`{"kind","graph","recordClass"}`, then `record`, `content` or `patch`, `contentHash`, each when set; no `v`.

| Call | `kind` | Adds |
| --- | --- | --- |
| `G.create({id, …fields})` | `graph_create` | `record`: the other fields, `{}` when none |
| `….withContent(content, {contentHash})` | same | `content`, `contentHash` |
| `G.update(graph).set(fields)` | `graph_patch` | `record` |
| `….replaceContent(content, …)` | `graph_replace` | `content`, `contentHash` |
| `….patchContent({insert, delete}, …)` | `graph_patch` | `patch`, `contentHash` |
| `G.replaceContent(graph, content, …)` | `graph_replace` | the same, without `record` |
| `G.patchContent(graph, patch, …)` | `graph_patch` | the same, without `record` |
| `G.delete(graph)` | `graph_drop` | |

`recordClass` is the `targetClass` of `G`. A record is plain JSON as given: a node is `{"id":"…"}`, not `{"@id"}`, a list is an array, and `null` clears a field. A content is `{"mediaType":"text/turtle"|"application/n-triples","text":"…"}`; keys are written in the order the caller has them, so build it in this order (and a patch as `insert`, `delete`).

When sent, not when built: the graph must be an absolute IRI and none of the portable names. `upsert`, `deleteAll`, `deleteWhere` do not exist on graph classes. Their records are read like any shape. (`graph-queries`)

## 18. Refusals

A case with `error` must fail in your library as well. The error's `message` and `name` are core's own, for reading; `when` says where core notices: `build` (a builder call), `serialize` (`toJSON`), `send` (the terminal call). Failing earlier is fine: a compiler that rejects the program is the best refusal. List such cases as *not expressible* rather than dropping them, see [`README.md`](README.md).

Core evaluates callbacks when it serializes, so mistakes inside them show there; a library may evaluate them at once.

## 19. Surprises

What core does and a careful reader may take for a mistake in this contract. Reproduce it; changes come with a new contract version.

- A cast disappears from computed fields, sort keys and values (`expr.fields/cast`), so such an envelope cannot be read back.
- A boolean property as a condition is `{"@path":…}` and merges with other conditions under the key `@path` (`where.logic/boolean-property`).
- `topics.equals(x)` on a relation with only a `class` is `topics.as(Shape).some`.
- `.size()` drops a filter on its path.
- A path of the outer node inside a quantifier or a filter reads as a path of the member.
- A required property can be cleared with "undefined", not with `null`, and `create({heading: undefined})` passes.
- `count` and `ask` never carry `requires`.
- An override of a property loses the pattern, lengths, ranges and `in` of the one it narrows.
- `.forAll([])` reads everything.
- `.for(null).for(id)` keeps `nullSubject`.

Cases marked `reencoded` or `undecodable` show where core cannot read back exactly what it wrote. That matters only to a library that decodes.
