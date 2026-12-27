# The rules of the contract

What core does, rule by rule, so that a library in another language does the same. Wire version **1.13**. Every rule names the cases that show it (`<feature>/<case>`, in `cases/<layer>/<feature>.json`; a `/<case>` alone is of the feature named before it). Where this text and a case disagree, the case is right and this text has a mistake.

| Part | Sections |
| --- | --- |
| **The JSON of a query** (layer `dsl`) | [1 JSON](#1-json-text) · [Words](#words) · [2 Shapes](#2-shapes) · [3 Paths](#3-paths) · [4 Values](#4-values-and-expressions) · [5 Expression methods](#5-expression-methods) · [6 Conditions](#6-conditions) · [7 Select](#7-select) · [8 Fields](#8-fields) · [9 Sort](#9-sorting) · [10 Minus](#10-minus) · [11 Groups](#11-grouped-select) · [12 Count, ask](#12-count-and-ask) · [13 Mutations](#13-mutations) · [14 Validation](#14-validation) · [15 Graph names, transactions, contexts](#15-graph-names-transactions-contexts) · [16 Triples](#16-triples) · [17 Graph queries](#17-graph-queries) · [18 Refusals](#18-refusals) · [19 Surprises and mistakes](#19-surprises) · [34 Versions, readers](#34-versions-of-the-wire) · [35 Extensions](#35-query-extensions) |
| **Shapes** (layer `shapes`) | [20 Registry](#20-registry) · [21 Shapes as data](#21-shapes-as-data) · [22 Turtle](#22-turtle) · [23 Hash](#23-hash) · [24 Sync](#24-sync) |
| **Everything around a query** (a layer each) | [25 Ontologies, prefixes](#25-ontologies-and-prefixes) · [26 Results](#26-results) · [27 Routing, transactions](#27-routing-and-transactions) · [28 The store of a data server](#28-the-store-of-a-data-server) · [29 The file of stores](#29-the-file-that-names-the-stores) · [30 Reading Turtle](#30-reading-turtle) · [31 Syncing ontologies](#31-syncing-ontologies) · [32 Syncing shapes as graphs](#32-syncing-shapes-as-graphs) · [33 Shape catalogs](#33-shape-catalogs) |

A section keeps its number, since cases and libraries refer to it: 34 and 35 are about the JSON and stand after 19.

## 1. JSON text

One line, no spaces, UTF-8. **Key order is part of the contract**: each envelope below lists its keys in the order they are written. A key described as "when …" is left out otherwise; nothing writes `null` except a cleared graph record field (section 17).

- **Strings**: `"` → `\"`, `\` → `\\`, U+0008 `\b`, U+0009 `\t`, U+000A `\n`, U+000C `\f`, U+000D `\r`, every other character below U+0020 → `\u00xx` with lowercase hex. A lone surrogate → `\udxxx`, lowercase (a language whose strings cannot hold one cannot express `values.strings/lone-surrogate`). Everything else is written raw: `/`, `<`, `>`, `&`, `'`, U+007F, U+2028, U+2029, all non-ASCII. Turn off the "HTML safe" and "ASCII only" options of your JSON library.
- **Numbers**: every number is an IEEE double, printed as ECMAScript prints it: the shortest digits that read back as the same double. With `d` the digits and `e` the decimal exponent of the first one (`d.ddd × 10^e`): plain notation when `-7 < e < 21`, otherwise exponent notation `1.5e+300`, `1e-7` (sign always, no leading zeros, no `.0`). So `1.0` → `1`, `1e20` → `100000000000000000000`, `1e21` → `1e+21`, `0.000001` stays, `0.0000001` → `1e-7`. `-0` → `0`. NaN and the infinities have no JSON: refuse them wherever a number stands. (`values.numbers`; core does not, section 19)
- **Dates**: `YYYY-MM-DDTHH:mm:ss.sssZ`, UTC, always three fraction digits, whatever the property's datatype. **An `xsd:date` value is a calendar day**: write the day type of your language as midnight UTC of that day, whatever the time zone of the machine, and read it back as that day. For an instant given to such a property, refuse it or take the day in the instant's own zone; never shift the day in silence. Core has only JavaScript's `Date`, an instant, and writes it with its time of day; the cases that show this have `untyped: true`, so leave them out (`values.dates/date-only-with-time`, `where.equals/date-with-time`). Years 0–9999 have four digits; others `±YYYYYY`. (`values.dates`)
- **Booleans** as they are.

## Words

| Word | Here it means |
| --- | --- |
| **core**, a **library** | `@_linked/core`, in TypeScript; the same for another language |
| **envelope** | the JSON object of one query |
| **writer**, **reader** | what turns a query into an envelope, and an envelope into a query |
| **store** | what runs queries. That of a **data server** sends them to one over HTTP (section 28) |
| **literal property**, **relation** | a property whose values are texts, numbers, dates; one whose values are nodes |
| **label**, **path**, **segment** | the name of a property; labels joined by dots; one of them |
| **value shape** | the shape a relation states for its values |
| **root shape** | `Shape`, which every shape extends |
| **set**, **member** | several values, and one of them, as a callback on the set gets it |
| **quantifier** | `some`, `every`, `none`: a condition on the members of a set |
| **sub-select** | `relation.select(…)`: fields of the members |
| **scope** | what a callback on members opens: the paths in it start at the member (section 3) |
| **cast** | `.as(Shape)`: reading a node as another shape |
| **nobody** | the target of a query for `null` or for an empty list. It is not everyone |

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
| `pattern` | `pattern`, normalised as below, and `patternFlags`: its flags in the order `d g i m s u v y` |
| `languageIn`, `uniqueLang` | the same, a list and a boolean |
| `list: true` | `list`, `listMemberKind` (`sh:Literal` / `sh:IRI` for a literal / object property, none for an untyped one), `maxCount: 1`, `contains: true`, `valueShape` = `…/shape/core/List`, no `nodeKind` |

A list refuses `shape`, `class`, `datatype`, `nodeKind`, `contains` and `maxCount` beside it (`shape.lists`). `contains: true` needs `shape` (`shape.owned-refusals`).

### Datatypes of native types

When the author names no datatype, it follows from the type in the language. Every library takes the same, since the datatype is in the hash: with `xsd:long` here and `xsd:integer` there, two services write the same shape back and forth for ever.

| Type in the language | Datatype |
| --- | --- |
| a whole number, of any width, signed or not (`int`, `i64`, `long`, `BigInteger`) | `xsd:integer`, never `xsd:long` or `xsd:int` |
| a binary float, of any width (`float`, `f32`, `double`) | `xsd:double`, never `xsd:float` |
| an exact decimal (`Decimal`, `BigDecimal`) | `xsd:decimal` |
| boolean | `xsd:boolean` |
| a day (`LocalDate`, `DateOnly`) | `xsd:date` |
| a moment (`Instant`, `DateTimeOffset`, `datetime`) | `xsd:dateTime` |
| a time of day (`TimeOnly`), where a library takes one | `xsd:time` |
| text | none, so that it may have a language |
| an enum of texts, a type for any literal, or a choice of several types | none |
| a value type of a query extension (section 35) | the datatype of the extension |

- **A datatype the author names always wins**, over the type and over this table. For a property of `xsd:long` or `xsd:float`, name it.
- It comes before what a sub-shape inherits only when the author names it: a property that is declared again keeps the inherited datatype.
- A type that is not here is refused at the declaration, or takes a datatype named with it. Never guess one.
- `shape-hash.shapes/NativeTypes` has the hash of a shape with one property for each. Declare it with native types and compare.

### Patterns

The metadata, the Turtle, the hash and the sync hold the text JavaScript's `RegExp.source` gives, not the text the user wrote. Take a plain pattern from the user (`^a/b$`) and normalise it once, when the shape is declared; the result does not change when normalised again. Read the pattern from left to right, outside a character class at first:

- The empty pattern is `(?:)`.
- A backslash and the character after it are copied as they are, and neither opens nor closes a class. When that character is a line end, the backslash is dropped and the line end is written as below.
- `[` opens a character class (inside one it is an ordinary character), `]` closes it.
- `/` outside a class becomes `\/`; inside a class it stays.
- A line end, inside or outside a class, becomes its escape: LF `\n`, CR `\r`, U+2028 `\u2028`, U+2029 `\u2029`.
- Everything else, tabs included, stays.

The same goes for the pattern of a shape given as data. The arguments of `matches` and `replace` (section 5) are strings and are not normalised. (`turtle.shapes/Patterns`, `shape-hash.shapes/Patterns`; metadata in `shapes-layer.json`)

### Property paths

A path is written in the metadata (never on the wire of a query) as one of: a string (the IRI or prefixed name as given: the metadata does not expand prefixes, what is stored does, section 21), `{"id"}`, `{"seq":[…]}`, `{"alt":[…]}`, `{"inv":p}`, `{"zeroOrMore":p}`, `{"oneOrMore":p}`, `{"zeroOrOne":p}`, `{"negatedPropertySet":[p | {"inv":p}]}`.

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

A sub-shape may declare an inherited label again, to narrow it. What it leaves out it takes from the inherited property: `minCount`, `maxCount`, `nodeKind`, `datatype` (unless a datatype, class or value shape is given), `class` (unless a class or datatype is given), `valueShape` (unless a value shape or datatype is given), `contains`, `deactivated`, `list` with `listMemberKind`. Everything else (`pattern`, lengths, ranges, `in`, …) is **not** taken over. `shape.inheritance` has the refusals: lower `minCount`, higher `maxCount`, a `maxCount` below the `minCount` of any shape it extends (disallowing a required property is that too), a `minCount` above the `maxCount` of any of them (requiring a disallowed property is that too), wider `nodeKind`, another datatype or path, a value shape that is not the same or a sub-shape, dropping `contains`, becoming a list, deactivating, and the same path under a second label. The refusal comes when the shape is declared. A shape given as data is registered all the same, with a warning.

*Disallowing* an inherited property declares a copy of it on the sub-shape, under the sub-shape's own id, with `maxCount: 0`, whatever the inherited one states: nothing, a number, or the 1 of a list. A sub-shape that declares a disallowed property again without a `maxCount` keeps the 0. Such a property takes no value: a value, a list, `{add}`, a computed value and a query context are refused (`validation/disallowed*`); clearing it and `{remove}` pass. A property that a shape above requires cannot be disallowed: no data would conform to both. One that is required and `deactivated` can. The copy then is active, `deactivated: false`, and drops `minCount`, `hasValue` and `equals`, which ask for a value; without that nothing would be disallowed (`Awake`). (`Sealed`, `Resealed`, `Reopened` and `Awake` in `shape-hash.shapes` and `turtle.shapes`)

## 3. Paths

A path is the labels joined by `.`: `bestFriend.friends.name`. The subject itself, or the member inside a quantifier, a filter or a sub-select, is the empty string `""`. `$type` is a label like any other. Its values are nodes of the root shape, so `$type.label` is a path too (`select.type/property`).

**One or many.** A property with `maxCount: 1` reads one value; any other, `$type` included, reads a set. The path does not show it; it decides which methods exist and how a relation compares (section 6).

**A path through a set is a set**, though its last property has one value: `p.friends.bestFriend` is the best friends of all friends. So a relation there has the methods of a set and compares by a quantifier, `p.friends.bestFriend.equals(x)` → `{"friends.bestFriend.some":{"":{"@id":…}}}`, and `oneOf` and `isDefined` are refused. A literal there has those of a multi-valued literal: `p.friends.name.equals('Moa')` → `{"friends.name":"Moa"}`, and no `gt` or `strlen`. In the callback of a quantifier, a filter or a sub-select the member is one node, and its paths begin anew: `p.friends.some(f => f.bestFriend.equals(x))` → `{"friends.some":{"bestFriend":{"@id":…}}}`. (`where.implicit-some/through-set*`, `/in-quantifier`)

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

Casts are written in every path: selected ones, sort paths, conditions, and in computed fields, computed sort keys and the values of an update (`expr.fields/cast`, `/sort-cast`, `/update-cast`). In a sub-select or a quantifier the path starts at the member, so its cast is not repeated.

**A relation without a value shape** (only `class`, or nothing) gives members of the root shape: `label`, `type`, node methods. To reach more, cast: `topics.as(Topic).name`. (`select.class-relation`)

**Paths of the nodes around.** The predicate of a quantifier, a filter in a path and a sub-select each open a *scope*: paths in it start at the member. A path of a scope further out is written with one `^` for each scope it leaves, joined by `.` like a label:

| Path | Written |
| --- | --- |
| a property one scope out | `^.name` |
| two scopes out | `^.^.name` |
| the node of that scope itself | `^`, `^.^` |
| with a cast | `^.pets.as(Dog).guardDogLevel` |
| a relation of it under a quantifier | the key `^.friends.some` |

It may stand wherever a path does: as a key or a value of a condition, in `{"@path"}`, in a count (`["count",{"@path":"^.friends"}]`). Remember for each path the scope it starts in, and count when you write, not when the user builds: a condition can be made in one scope and used two further in, and the scopes that count are those of the JSON. So one that a rule of this contract adds counts too: `p.friends.equals(p.bestFriend)` is `{"friends.some":{"":{"@path":"^.bestFriend"}}}`, and a filter on an earlier relation puts a quantifier one deeper (section 6). The cast rule above starts at the shape of the scope the path belongs to. (`where.outer`, `where.quantifiers/outer-*`, `select.inline-filter/outer-*`, `select.subselect/outer-*`)

A path of a query that is finished, or of another one, has no form and is refused (`where.outer/other-query`). The `orderBy` of a sub-select takes no outer path (`select.nested-paging/order-outer`). A reader refuses a `^` that leaves the outermost query (`catalogs.decode/outer-path`).

**Nodes no relation reaches.** `Shape.match(condition?)`, inside a callback of another query, is the set of all nodes of that shape for which the condition holds. It is written like a relation, with the segment `match(<label of the shape>)` first in the path; its members have that shape. The condition is a filter on that segment, so a scope: the node of the query is `^` in it.

```
Person.select(p => ({articles: Article.match(a => a.author.equals(p)).select(a => [a.title])}))
{"match(Article)":{"customKey":"articles","where":{"author":{"@path":"^"}},"whereIndex":0,"fields":["title"]}}
```

Without a condition there is no `where`, and the set is every node. What a filtered relation has, it has too: fields, `.select`, `.size()`, quantifiers, a sort key; and it lacks the same, such as a filtered `.size()` in a condition (`where.match/filtered-size`). Outside a callback it is refused. A reader finds the shape by its label among the shapes it reads with, and refuses a label no shape has, or two have. (`select.match`, `where.match`, `catalogs.decode/match*`)

## 4. Values and expressions

`encodeValue`, used for the right side of a condition, for arguments and for computed fields:

| Value | JSON |
| --- | --- |
| string, number, boolean | itself |
| date | `{"@date":"…"}` |
| a literal of any other datatype | `{"@value":"<its text>","@type":"<datatype IRI>"}` |
| node `{id}` | `{"@id":"…"}` |
| a context (section 15) | `{"@ctx":"name"}` |
| a path read off a context | `{"@ctx":"name","@path":"a.b"}`, the first property with a cast when it needs one (section 15) |
| a path read off a node by its IRI | `{"@id":"…","@path":"a.b"}`: only a store or a reader makes it (section 15) |
| a property | `{"@path":"a.b"}` |
| the subject or member itself | `{"@path":""}` |
| arithmetic, comparison | `[op, left, right]` with `+ - * / = != < <= > >=` |
| membership | `["in", value, m1, m2, …]`, `["not-in", …]` |
| logic | `["and", a, b]`, `["or", a, b]`, `["not", a]` |
| function | `[NAME, arg, …]` |
| aggregate | `["count", x]` (`x` is what a path or a computed value reads: a text, `null` or a node alone is refused, `catalogs.decode/count-argument`), `["min", x]`, `["max", x]` |
| function or aggregate of an extension (section 35) | `["<extension>.<name>", arg, …]` |

Each `.and` and `.or` call makes one two-part node; nothing is flattened. (An `["and", x]` of one part is written in one place, section 6.)

**Literals with a datatype.** A library has a type for a literal whose datatype it has no value for: its text and the IRI of the datatype, both as given (no prefix is expanded, and the text may be empty). It stands wherever a literal does: compared, in `oneOf`, as an argument, in the data of a write and in a list. Without a datatype it is refused. In the data of a write, one of another datatype than the XSD one its property states is refused as well; in a condition, an argument or a sort key nothing is compared (`values.typed-literals/other-datatype-compared`). The options of a property (`in`, `hasValue`, `defaultValue`) take none. A reader takes the object only with exactly these two keys, both texts. (`values.typed-literals`, `catalogs.decode/typed-literal*`)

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
- "On" is what core's types offer. A property without a datatype offers the literal methods that fit the type of the TypeScript member: read it from the `ts` of the shape. An untyped property (`@linkedProperty`) goes by its node kind: with `sh:Literal` it has the methods of a literal, one or many (`where.equals/literal-by-node-kind`); with any other, `IRIOrLiteral` included, it is a node, whose `equals` core refuses a literal, while its `oneOf` takes both (`where.one-of/nodes-and-literals`).
- **Sets.** A multi-valued literal has `equals`, `size`, `min`, `max`. A multi-valued relation has `equals`, `some`, `every`, `none`, `size`, `where`, `as`, `select`, `selectAll`, `preloadFor` and the properties of its members. `set.size()` is `["count",{"@path":"set"}]` with the comparison methods of a number and `oneOf`, `notOneOf`. Its argument is a number, a property or another count (`where.size/against-property`, `/two-sizes`). It has no arithmetic of its own.
- **A count as an argument** of a property's method, or of a count's, is that `["count",…]`: `m.count.gt(m.scores.size())` → `{"count":{">":["count",{"@path":"scores"}]}}`, `a.wordCount.plus(a.sections.size())` (`where.size/argument`, `expr.fields/size-argument`). So it is as the argument of a computed value's method and of the functions of `Expr` (`expr.functions/computed-argument-size`, `/first-defined-size`). A member of the list of a property's `oneOf` and `notOneOf` may be a count or a path (`where.size/one-of-member`). In the value of an update it is written too, but core refuses to run it, as any aggregate there (`update.expression/size`).
- **A filtered relation** (`friends.where(…)`) in a condition or a computed value is refused, also its `.size()`, unless a quantifier or `equals` follows it, at once or after more relations (section 6).
- **One node** has `equals`, `oneOf`, `notOneOf`, `isDefined`, `isNotDefined`, `str`, `isIri`, `isBlank`, `countDistinct`, `as`, `$type`, `select`, `selectAll`, `preloadFor`.
- **A list** (`list: true`) is one node, and is only read whole. It can be selected, asked for with `isDefined()` and `isNotDefined()` (`where.existence/list-defined`), used in `minus` (`select.minus/list`), as a sort key (`select.sort/list`) and as an argument; of the methods of a node it also has `str`, `isIri` and `isBlank`. Every method that would look at its members is refused, `equals`, `size`, `where`, `select` and `as` among them (`select.list-refusals`).
- `equals` of a node, or of a set of nodes, takes a node: `{id}` or a context. A string is refused. It also takes a path to a node: `p.bestFriend.equals(p)` is `{"bestFriend":{"@path":""}}` (`where.node-path`). `oneOf` and `notOneOf` take paths as members too (`where.one-of/node-paths`, `where.outer/one-of`).
- **Arguments** of a method, of a computed value's method and of the `Expr` functions are plain values, nodes, contexts, properties, counts and computed expressions; a relation is written as its path. A boolean property is a condition for `Expr.ifThen` and `Expr.not`; refuse what is no condition there (core does not in `ifThen`, section 19) (`expr.functions/concat-properties`, `/if-then-property`, `/not-property`, `/computed-argument`, `/relation-argument`).

`expr.*` has a case for each row.

## 6. Conditions

A condition is `encodeCondition(expression, shape)`; it is `where` everywhere, and `having`. It turns the expression of section 4 into an object where it can, and falls back to the array form where it cannot.

1. **`and`**: encode the parts as conditions. When each is an object (not an array) with exactly one key, that key is not `and`, `or` or `not`, and no key repeats → one object holding them all in order. Otherwise `{"and":[…]}`.
2. **`or`** → `{"or":[…]}`. **`not`** → `{"not":…}`; a double `not` stays double.
3. **Membership of a path** → `{path:{"oneOf":[…]}}` or `{path:{"notOneOf":[…]}}`.
4. **Comparison with a path on the left** → `=` : `{path: value}`; the others: `{path:{op: value}}` with `op` one of `!= > >= < <=`. The right side is an encoded value of any kind, computed values and paths included.
5. **A path alone** (a boolean property) has no object form.
   - As a direct part of an `and`, `or` or `not` it puts that node into the array form of section 4, with everything in it: `["and",{"@path":"isRealPerson"},["=",{"@path":"name"},"Moa"]]`. What holds the node keeps its own form: `{"or":[["and",…],{…}]}`. (`where.logic/boolean-property-nested`)
   - As a whole condition it is an `and` of one part, `["and",{"@path":"isRealPerson"}]`: in `where(p => p.isRealPerson)`, in a filter, in `some(f => f.isRealPerson)`, and in `none(f => f.active.not())`, which is `every` of the property. (`where.logic/boolean-property-alone`, `where.quantifiers/boolean-property-alone`, `/boolean-property-every`)
   - After a quantifier it is that whole condition too: `Q.and(p.isRealPerson)` is `{"and":[Q,["and",{"@path":"isRealPerson"}]]}`. (`where.quantifier-logic/and-boolean-property`)

   Which paths may stand there:

   | Path | alone: `where`, a filter, a quantifier | a part of `and`, `or`; before `.not()` |
   | --- | --- | --- |
   | a literal property that states `xsd:boolean` | yes | yes |
   | a literal property that states no datatype | refused | yes: it may hold a boolean |
   | a property with another datatype, a relation, a node, a text | refused | refused |

   A missing value is not true: `p.isRealPerson` leaves such a node out, and `.not()` finds it. (`where.logic/untyped-property*`, `/other-datatype*`, `/relation*`, `/node`, `results.conditions/boolean*`)
6. Anything else → the array form of section 4: a computed or aggregated left side, a function (`["CONTAINS",…]`, `["BOUND",…]`), a context on the left. Inside an array form everything is array form (logic too).

A path in rules 3 and 4 that is exactly `and`, `or` or `not` would take the array form; labels cannot be those names.

Because `.and` is a chain of two-part nodes, `a.and(b)` merges and `a.and(b).and(c)` is `{"and":[{a,b},{c}]}`: the first part has two keys. `a.and(b.and(c))` is `{"and":[{a},{b,c}]}`. (`where.logic`)

**Several `where` calls** all hold: each adds its condition with `and`, from the left, so `where(a).where(b).where(c)` is `a.and(b).and(c)`. A quantifier comes first, as in a chain below: `where(a).where(quantifier)` is `quantifier.and(a)`. The same on a select, a count, an ask, an update and a delete. (`select.builder/where-replaced`, `/where-three`, `/where-or`, `/where-quantifier`, `update.bulk/where-twice`, `delete/where-twice`)

**Missing values.** A comparison with a value the node does not have is false, and its negation is true, so `not`, `or`, `every` and `isNotDefined()` keep nodes that lack a value or a relation, and `every` fails for a member without the value. It is the server that does this; nothing on the wire shows it. Say it in your documentation, since an update or a delete with such a condition writes those nodes too. (`results.conditions`)

**Several values.** A comparison on a path with several values holds when one of them fits, and its negation when none does: `p.friends.name.equals('Moa').not()` finds everybody without a friend called Moa, those without friends included. That one value is another is `friends.some(f => f.name.neq('Moa'))`. This too is the server's work, and worth a sentence in your documentation. (`where.logic/several-*`, `results.conditions/several-*`)

**Many values.** `nickNames.equals(v)` and `friends.name.equals(v)` are written like single values: they hold when some value meets them. A **relation that is a set** (section 3: multi-valued itself, or behind a set; `$type` and `type` too) compared itself is a quantifier: `friends.equals(node)` is `friends.some(f => f.equals(node))`, so `{"friends.some":{"":{"@id":…}}}`. (`where.implicit-some`)

### Quantifiers

`some`, `every`, `none` take a condition on a member. Paths in it start at the member, and the member itself is `""`. Paths of the nodes around are written with `^` (section 3), at every depth, also in a condition that was made before and is used inside (`where.quantifiers/outer-prebuilt`). Keep a quantifier as `{path, predicate, negated, chain}`:

- `some(p)`: predicate `p`, not negated
- `none(p)`: predicate `p`, negated
- `every(p)`: predicate **`p.not()`**, negated

`some()` and `none()` take no condition as well: the predicate is that there is a member, `["BOUND",{"@path":""}]`. (`where.quantifier-bare`)

A filter on the relation, `friends.where(f).some(p)`, is a part of the predicate: `f.and(predicate)`, with a quantifier first as everywhere. So `every` becomes "none is `f` and not `p`": `{"friends.none":{"and":[{"hobby":"Chess"},{"not":{"name":"Moa"}}]}}`. `friends.where(f).equals(node)` is a `some` in the same way. A filter before a property (`friends.where(f).name.equals(…)`) is refused. (`where.quantifiers/filtered-*`)

**A filter on an earlier relation**, `friends.where(f).pets.some(p)`, is a quantifier on the filtered relation. Its predicate is `Q.and(f)`, with `Q` the quantifier on the rest of the path; the quantifier comes first, so the filter stands after it. `Q` is always a `some`, of the predicate above, and the negation goes to the outer one:

| Written | JSON |
| --- | --- |
| `friends.where(f).pets.some(p)` | `{"friends.some":{"and":[{"pets.some":p},f]}}` |
| `friends.where(f).pets.none(p)` | `{"friends.none":{"and":[{"pets.some":p},f]}}` |
| `friends.where(f).pets.every(p)` | `{"friends.none":{"and":[{"pets.some":{"not":p}},f]}}` |

So `f` and a member of `pets` belong to one friend. `p` stands two scopes in, though the user wrote one: its outer paths get one `^` more. (`where.quantifiers/filtered-earlier`, `where.quantifier-bare/earlier-*`, `where.match/then-relation`)

Writing it: the key is `<path>.<kind>`, the value is the predicate as a condition on the member shape.

| predicate | not negated | negated |
| --- | --- | --- |
| an expression that is `not x` (`isNotDefined()` is one) | `some`: predicate | **`every`: x** |
| any other expression | `some`: predicate | `none`: predicate |
| itself a quantifier (or a chain of them) | `some`: predicate | `none`: predicate |

`not()` of a quantifier flips `negated`. With a chain it also turns `and` into `or` and back, and negates every link: a quantifier link by the same rule, an expression link `x` into `not x`, and `not x` into `x`. So `none(not x)` is written `every: x`, `every(x).not()` is `some: {"not": x}`, and `every(f => f.friends.some(g))` becomes `{"friends.none":{"friends.none":…}}`. (`where.quantifiers`, `where.quantifier-nesting`)

**Chains.** `quantifier.and(c)` and `.or(c)`, with `c` a quantifier or a condition, fold from the left and are never merged: `{"and":[{"and":[Q,c1]},c2]}`. The links are conditions on the shape the quantifier is on, not on the member. (`where.quantifier-logic`)

Core refuses the other order, `condition.and(quantifier)`, only because its builder lacks it. A library takes both orders and writes the quantifier first in both: `condition.and(quantifier)` gives what `quantifier.and(condition)` gives, and the same for `or`. The cases `where.quantifier-logic/condition-first` and `/condition-first-or` are met by that, not by a refusal.

**Member shape and the key.** The members have the relation's value shape; without one, the first shape for the relation's `class` (section 20: registering another shape for that class can change it); without that, or when the relation names neither, the root. A quantifier used with another shape than the one the value shape or class gives says so: `pets.as(Dog).some`. With neither shape nor class there is nothing to compare with, so the root shows as well: `sources.as(Shape).some`, `sources.as(Shape).none` (`where.quantifiers/untyped-relation`). Two results that surprise: `topics.as(Topic).some(…)` is `topics.some` (Topic is what `class` finds), and `topics.equals(x)`, whose members core reads as the root shape, is `topics.as(Shape).some`. The path before the kind is written with casts (section 3). (`where.cast`, `select.class-relation`)

## 7. Select

| Key | When |
| --- | --- |
| `v` | always, `"1.13"` (section 34) |
| `shape` | always, the shape IRI |
| `op` | `"select"`, together with `requires` |
| `requires` | the features a reader must know, see below |
| `fields` | when anything is selected or preloaded; `[]` when the selection is empty |
| `limit`, `offset` | when set, zero included |
| `subject` | after `.for(node)`: the IRI, or `{"@ctx":name}` |
| `subjects` | after `.forAll(nodes)` with at least one: the IRIs |
| `one` | `true` after `.for(…)` or `.one()` |
| `where` | section 6 |
| `sortBy` | section 9 |
| `minusEntries` | section 10 |
| `nullSubject` | `true` after `.for(null)` and `.forAll([])` |
| `graphs` | after `.from(…)`, section 15 |
| `txId` | in a transaction, section 15 |

**`requires`** has these names, in this order, each once:

| Name | When |
| --- | --- |
| `min`, `max` | in a computed field (of the select or a sub-select) or in `where`. Sorting, `minus`, a filter inside a path and the fields of a preloaded component do not count (`select.preload/field-min`, `select.minus/aggregate`) |
| `sharedNodes` | when a field at any depth, preloaded ones included, has `sharedAs` (section 8) |
| the names of extensions, sorted | when a function or aggregate of one occurs **anywhere**: also in sort keys, filters, `minus` and preloaded fields (section 35) |

A count, an ask, an update, an upsert and a delete have `requires` after `op`, with the extensions they call and nothing else; without a call the key is absent. A create cannot call one. In a grouped select `sharedNodes` comes first, then `groupBy`, `min`, `max` and the extensions (`select.shared-nodes/grouped`, `extensions.calls/grouped`).

The builder is immutable: every call gives a new query, and the call order does not show, except:

- `select`, `orderBy`, `limit`, `offset`, `from` replace what was there; `where`, `minus` and `preload` add.
- `limit` and `offset` are whole numbers from 0, here and in a sub-select; others are refused. (`select.paging`)
- `.one()` sets `limit` to 1, whatever it was: `.limit(5).one()` writes `1`. `.for()` leaves the limit as it is.
- The last target counts: `.for(node)` clears `subjects` and `nullSubject`; `.forAll(nodes)` and `.forAll()` clear `subject`, `one` and `nullSubject` (an empty list sets it again); `.for(null)` clears `subject` and `subjects` and writes `one` and `nullSubject`. (`select.target`, `context/subject-after-null`, `/subject-set-after-null`)
- `.forAll(nodes)` and `.forAll()` after `.one()` drop `one` and keep `"limit":1`. (`select.target/several-after-first`, `/all-after-first`)
- **An empty `.forAll([])` is nobody**, never everyone: `"subjects":[],"nullSubject":true`. So it is on a count, an ask and before `groupBy`. `.forAll()` without a list is everyone. `.one()` after it adds `limit` and `one` as usual. A reader takes an empty `subjects` as nobody also without `nullSubject`. (`select.target/*none*`, `count/nobody-list`, `ask/nobody-list`, `group-by/nobody`, `catalogs.decode/empty-subjects`)

**Ids in strings.** `.for`, `.forAll` and `exists` resolve a string: with `://` in it, or with one of the schemes `http https urn mailto did file data` before its first colon (any case), it is an IRI and stays. Otherwise the part before the first colon is a prefix, replaced by its namespace; an unknown prefix, or no colon at all, is refused. An `{id}` is never touched. (`select.target`)

`.from()` does not appear for a shape's own default graphs: those are applied where the query runs.

## 8. Fields

`fields` is a list with one entry per selected item, in the order written, repeats kept. A callback may return one item, a list or named fields; the last gives each entry a `customKey`. Two computed fields without a name are written, but no store runs them, since both would answer as `expr` (`expr.fields/unnamed-list`): ask for a name. (In JavaScript, names that are array indexes, `'2'` and `'10'`, come first and in numeric order: section 19.)

An **item without options** is its path string. A **computed** item is

```
{"value": <encoded>, "customKey": name}
```

Any **other item** is `{path: options}`, where options is

- the plain list of sub-fields, when that is the only option: `{"friends":["name","hobby"]}`;
- otherwise an object with these keys, each when present:

| Key | Value |
| --- | --- |
| `shape` | IRI of the sub-select's shape, when it is not the value shape of the property (always for a relation without one) |
| `aggregation` | `"count"` for `.size()` |
| `customKey` | the field's name |
| `sharedAs` | the name of the node the path ends at, see below |
| `where`, `whereIndex` | a filter inside the path, see below |
| `limit`, `offset` | of the sub-select |
| `orderBy` | `[{"label":"ASC"}, …]` of the sub-select, by properties of the member itself; a longer path, a filtered one and one of another node are refused (`select.nested-paging/order-*`) |
| `fields` | the sub-fields |

(The key `as`, beside `customKey`, exists in the format. No DSL call writes it.)

- An empty sub-select is a bare path, and with a limit alone just that limit: the `shape` of a cast goes with the fields (`select.cast/subselect-empty`). `null` or absent items in a sub-select list are skipped.
- `.selectAll()` is a sub-select, or a select, of `labels` (`shapes.json`).
- A cast before a sub-select shows as `shape`, never in the key: `{"pets":{"shape":"…/Dog","fields":[…]}}`.
- `.size()` keeps a filter on its path: `friends.where(…).size()` is `{"friends":{"aggregation":"count","where":…,"whereIndex":0}}`, and counts what the filter keeps (`select.inline-filter/count*`). A label given to a count with `.as()` is not written.
- A path of a context that is selected is a computed item: `{"value":{"@ctx":"user","@path":"name"},"customKey":…}` (`context/path-field`). Without a name it answers as `expr`, not under the label of its property, which the node may have itself.
- **A property of a node around a sub-select** is a computed item, `{"value":{"@path":"^.name"}}`, with `customKey` when it is named. It must have one value: a relation, a set, a count or the node itself is refused there; select it beside the sub-select. (`select.subselect/outer-*`)
- **One relation twice**, each with a name of its own, is two entries and two answers (`select.subselect/twice*`).
- `relation.preloadFor(component)` is a sub-select of the component's fields, with the filter of the relation when it has one (`select.preload/filtered`). `query.preload(relation, component)` adds the same entry after all selected fields, in call order.

**Filter in a path.** `friends.where(f => …).name` is `{"friends.name":{"where":…,"whereIndex":0}}`: the whole path, and the number of the segment filtered, from 0. The condition is on the member. Its paths are written starting from the segment's **value shape**, so a member that was cast shows it: `pets.as(Dog).where(d => d.guardDogLevel.gt(2))` filters on `as(Dog).guardDogLevel`. Without a value shape they start from the shape of the enclosing select, with the same visible effect (`topics.as(Topic).where(t => t.name…)` → `as(Topic).name`). On a literal the member is `""`. One filter per path; a second is refused. (`select.inline-filter`)

**Paths that end at the same node** (`select.shared-nodes`). `path.as('name')` gives the end of a path a name, and a row fits only when all paths with one name have a node or value in common there: `[p.friends.hobby.as('h'), p.hobby.as('h')]`.

- Each writes the name as `sharedAs`, also when it is the only one, and the select has `sharedNodes` in `requires`, since a reader that drops the name answers another question.
- The names hold through the whole select, sub-selects included. In a condition the name says nothing and is not written.
- `path.matches(other)` gives a path the name `other` has; `path.matches('name')` does the same by name, except on one text, where it is the regular expression of section 5. In a list of labels it is `{path: 'bestFriend.hobby', as: 'hobby'}`.
- Refused: an empty name, a name for the subject, a path that goes on from a named one, `matches` with a path that has no name.
- A count or an ask of such a select is refused when a name stands on two paths, for it would answer without the comparison. A name only one path has compares nothing, and the count drops it (`/count-one`).
- A store may refuse a name through a filtered or paged relation.
- In your language give it another name than the cast when the two are hard to tell apart.

**Selections by name.** A select also takes labels (`$type` too) as strings, and a `FieldSet`. A dotted path as a string works in a `FieldSet` and as `{path: 'bestFriend.hobby', as: 'hobby'}`; `select(['bestFriend.name'])` is refused by core's builder, and a library that takes it writes what the callback writes. No string holds a cast.

- `FieldSet.for(shape, items)` where an item is a string, another field set (its entries are spliced in), or `{relation: [strings]}` / `{relation: fieldSet}`, which flatten to dotted paths (`{friends: ['name']}` is `friends.name`). Of a nested field set only the plain paths are kept; what else it may hold is in section 19.
- `.set(items)` and `.select(items)` replace; `.add(items)` appends the fields not there yet; `.remove(labels)` and `.pick(labels)` go by the **last** label of each path, `pick` keeping the set's own order; `FieldSet.merge(sets)` appends in order. For both a field is there already when path, aggregation, filter, name and computed value are all the same; two that differ in one of them both stay (`fieldset.compose/merge-*`, `/add-*`). Sub-selects of one relation come together in one entry, with the fields of both (`/merge-nested`).
- `FieldSet.all(shape, {depth})` is every label; from depth 2 on, a relation with a value shape becomes a sub-select of that shape, each shape at most once in the whole result (the root counts as used), depth first.
- Alone it encodes as `{"shape","fields"}`, without `v`.

(`fieldset`, `fieldset.all`, `fieldset.compose`)

## 9. Sorting

`sortBy` is one entry per key; one direction for all keys, `ASC` unless given.

| Key | Entry |
| --- | --- |
| a path | `{"path":"ASC"}` |
| the subject | `{"":"ASC"}` |
| computed | `{"value":<encoded>,"direction":"ASC"}` |
| a path with a filter | `{"path":{"direction":"ASC","where":…,"whereIndex":0}}` |

The filter follows the rules of section 8, with one difference: on a relation with only a `class`, its paths start from the shape found for that class, so `topics.as(Topic).where(t => t.name…)` filters on `name` here and on `as(Topic).name` in `fields` (`select.sort/filtered-class-relation`). `orderBy` given no keys at all writes `"sortBy":[]`, which reads back as no sorting. Aggregates, `.size()` and a bare property of a query context are refused. (`select.sort`, `context/sort`)

## 10. Minus

One entry per `.minus` call, in call order:

- a shape → `{"shapeId":"…"}`
- a condition → `{"where":…}`. A property alone is no condition here, a boolean one neither: `.minus(p => p.isRealPerson)` leaves out whoever **has** the property, by the next line, while `.where(p => p.isRealPerson)` keeps those for whom it is true
- one path or a list of paths → `{"propertyPaths":[[id, …], …]}`: for each path the **property shape IRIs** of its segments. An inherited property has the IRI of the shape that declares it. A path with a filter is refused. The segment `$type` has the IRI `https://linked.cm/shape/core/Shape.$type` (`/type`); a comparison with it is a condition as in section 6. (`select.minus`)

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

`having(name, condition)` gives the callback the field's expression: a key is its **plain path**, whatever it holds, since a group has one value: a multi-valued relation, `$type` or a relation with only a `class` is `{"friends":{"@id":…}}`, never `.some` and never with a cast to `Shape`. A key takes a literal or a node. An aggregate is itself, `.size()` is `["count",{"@path":…}]`. A second `having` is joined with `and`. `orderBy` replaces. (`group-by`)

What cannot be grouped, checked on `.groupBy()`: see `group-by.refusals`. Every field needs a name; a key is a plain path, of one step or several (`group-by/nested-key`), not computed, aggregated or filtered, no nested select and no list; every other field is an aggregate that reads nothing outside its aggregates; no `for`, `one`, `orderBy` or `preload` before it; no aggregate in `where`.

## 12. Count and ask

| Key | When |
| --- | --- |
| `v` | always |
| `op` | `"count"` or `"ask"` |
| `shape` | always for count; for ask unless it asks about a node of any type |
| `subject`, `subjects`, `where`, `minusEntries`, `nullSubject`, `graphs`, `txId` | as in a select |

Made from a select, they drop its fields, preloads, sorting, `limit`, `offset` and `one`. There is no `requires` for `min` or `max` in `where`, only for the extensions it calls, right after `op` (section 7); so it is for a write. `Person.exists(id)` is the ask of `Person.select().for(id)`; `Shape.exists(id)` on the root is an ask without `shape`; `exists(null)` answers false and sends nothing; `Shape.count()` is refused. (`count`, `ask`)

## 13. Mutations

| | Keys |
| --- | --- |
| create | `v`, `op:"create"`, `shape`, `data`, `txId` |
| update, upsert | `v`, `op`, `shape`, `mode`, `data`, then `targetId` for mode `"for"`, `where` for mode `"where"`, nothing for `"forAll"`; `txId` |
| delete | `v`, `op:"delete"`, `shape`, `mode`, then `ids` for mode `"ids"`, `where` for `"where"`, nothing for `"all"`; `txId` |
| delete, any type (`Shape.delete`) | `v`, `op:"delete"`, `mode:"shapeless"`, `ids`; `txId` |

An upsert has mode `"for"` only. **A target and a filter do not combine** on an update, upsert or delete, in either order: `.for(id).where(…)`, `.where(…).for(id)`, `.where(…).forAll()`, a delete by ids with a `where`. The envelope has room for one of them, and dropping the other changes more nodes than the code says, so refuse and name the form that works: `.where(p => p.equals(node).and(…))` (`update.bulk/where-node`). `.forAll().where(…)` and `.all().where(…)` are that filter. (`update.bulk`, `delete`)

**A write to every instance takes no list**: `forAll(ids)` of an update, `deleteAll(ids)` and `all(ids)` of a delete are refused, whatever is given, an empty list and `undefined` too. On a read a list says who is asked for; ignored here, it would change everyone. A signature without a parameter is the best refusal. (`update.bulk/all-*list`, `delete/all-*list`)

**A reader refuses a write that contradicts its mode**: a mode that is missing or unknown, that lacks its member (`targetId`, `ids`, `where`), or that stands beside one it does not use. Read by the mode alone, `{"op":"delete","mode":"all","where":…}` would delete every instance. A `null` for one of them counts as given, not as absent, since it can be a filter that got lost. An `op` that does not exist is refused, and a reader of one operation refuses an envelope of another: an update read as a delete would delete what it matches. `subjects` is for a read: on an update, upsert or delete it is refused in every mode, also `[]` and `null`. All this matters to a library that decodes. (`catalogs.decode/contradictions`, `/null-members`, `/write-subjects`, `/unknown-op`)

`ids` is always a list, repeats kept; an id or a `targetId` is a string or `{"@ctx":name}`. (`delete` with ids may carry `"keepIncoming":true` as last key; only core's own shape sync writes it.)

The **targets** of an update, upsert or delete given as strings follow section 7, except that a string without a colon and a blank node label (`_:b1`) are kept as they are. Every other id is written **as given**, prefix and all: a target or value given as `{id}`, `id` and `__id` in data, `.withId(id)`, the members of `{add}` and `{remove}`. `Person.create({id: 'ex:moa'})` writes `"__id":"ex:moa"`. (`create/prefixed-ids`, `create/with-prefixed-id`, `update/prefixed-references`, `delete/prefixed-reference`)

### Data

A node is an object: `__id` first when an id is given, then `__shape`, then the properties by label **in the order the caller gave them** (keep insertion order; a language with typed constructors must keep the order of the builder calls).

| Value given | JSON |
| --- | --- |
| string, number, boolean | itself |
| date | `{"@date":"…"}` |
| literal of another datatype | `{"@value":"…","@type":"…"}` |
| `{id}` and nothing else | `{"@id":"…"}` |
| context | `{"@ctx":"name"}` |
| expression | array form |
| node description | the object, nested |
| list of the above | `{"@list":[…]}`, also when empty; one level only |
| `{add, remove}` | `{"@add":[values],"@remove":["id", …]}`, each when given, in this order; one value is wrapped in a list |
| null, or an explicit "undefined" | `{"@unset":true}` |
| property not mentioned | nothing |

- `id` (or `__id`) in a description, or `.withId(id)` on a create, gives `__id`. At the top level of an update or upsert it is refused.
- **`__shape`**: a nested node may name its shape (`shape` in the description). It must be the property's value shape or a sub-shape, and is written only when it is another than the value shape. A property without a value shape needs it, and then it is always written.
- **A computed value** is for an update: it is worked out from what the node has. In a create and an upsert core writes one all the same, and no store runs it (`create/expression`, `upsert/expression`). Offer it on updates only where your types allow that.
- A property is no computed value: `{hobby: p.name}` is refused (`update.expression/property`), its text `p.name.str()` is one. A reader takes `{"@path":"name"}` there and it runs (`catalogs.decode/property-value`).
- `{add}` / `{remove}` need a property with a value shape. An object with any other key beside them is a node description. `remove` takes `{id}`s (contexts: section 15).
- A list property (`list: true`) takes the list of its members, literals or `{id}`s as `listMemberKind` says, or an unset; nothing else. That kind is all that is checked of a member: a list states no datatype, length or `in` (`mutation.lists/any-literal`).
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
  - **pattern**, for strings: a JavaScript regular expression, found anywhere in it (anchors are the pattern's own), with `patternFlags` (without `g` and `y`). Other engines differ, and data core accepts must not be refused (`validation.patterns`):
    - `\s` is tab, LF, VT, FF, CR, space, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF; not U+0085, U+180E or U+001C–U+001F.
    - `\d` is `[0-9]` and `\w` is `[A-Za-z0-9_]`; `\b` follows `\w`. With the flags `i` and `u` together `\w` also has U+017F (long s) and U+212A (Kelvin sign), `\W` lacks them, and `\b` and `\B` follow that set; with one of the two flags it is not so.
    - `.` is anything but LF, CR, U+2028 and U+2029; with the flag `s` anything.
    - `$` is the very end, not before a last line end; with the flag `m`, `^` and `$` are also at each of those four line ends.
    - Without the flag `u` the pattern reads UTF-16 units, so an emoji is two; with it, code points.
    - In a class, `-` beside `\d`, `\w` or `\s` is a plain `-`: `[\d-x]`.
    - The flag `i` without `u` compares the upper case of each character, where one character stays one, and a character outside ASCII never equals one inside it (the Kelvin sign is no `k`). With `u` it compares by simple case folding, and the Kelvin sign is a `k`.
  - **in**: the same literal, or the same node id. Compare a date by its instant (core does not, section 19)
- nested descriptions are checked against their own shape, at every level (`validation/deep`). The depth of the data may not overflow the stack. A description that contains itself has no JSON: refuse it.

Not checked, though declared: `equals`, `disjoint`, `lessThan`, `lessThanOrEquals`, `hasValue`, `uniqueLang`, `class` (it needs data).

## 15. Graph names, transactions, contexts

**Graphs.** `.from(graph | [graphs])`: strings, at least one; an `{id}` is refused. Repeats are dropped, first kept, order kept. Each must be an absolute IRI: a scheme (`[A-Za-z][A-Za-z0-9+.-]*`), a colon, then only characters other than white space and `< > " { } | ^ \` and the backtick; prefixes are not expanded. The portable names are ordinary graph names under `https://linked.cm/pkg/core/graph/`: `default`, `union`, `all-ontologies`, `all-shapes`, `registry`. (`select.graphs`)

**Transactions.** `inTransaction(query, id)` adds `"txId":id` as the last key of the envelope. It holds for every later step and for what is made of the query: a count and an ask (`toCount`, `count`, `exists`) carry it too (`transactions/step-after`, `/count-after`, `/exists-after`). The same id again changes nothing; another id, or an empty one, is refused. (`transactions`)

**Contexts.** `getQueryContext('user')` stands for a node known by name where the query runs, whether or not it has a value now: in a condition it is always `{"@ctx":"user"}`. So it is as a value in mutation data and among the ids of a delete. It is written in another way in three places:

| Place | Written | Decided |
| --- | --- | --- |
| `.for` of a select, update or upsert (and the count or ask of such a select) | its id when it has a value, else the reference | **at the call**: a value that is set or changed later does not count (`context/subject-then-changed`, `context/subject-then-set`) |
| `.forAll` | its id (`context/subjects-then-changed`) | at the call when it has a value then, else when the query is serialized; refused without one (`context/subjects-unset`) |
| `{remove}` | its id | when the query is **serialized** (`context/remove-then-changed`, `/remove-then-set`); refused without a value (`/remove-unset`) |

Everywhere else it is the reference, whatever happens to its value: conditions, data, `{add}`, the ids of a delete.

**A path read off it** is `{"@ctx":"user","@path":"bestFriend.name"}`, of any length, through single and set relations (`context/path-nested`, `/path-through-set`), with casts on the way (`/path-cast`). It needs a shape, since the properties are known from there: the one given in the call, `getQueryContext('user', Person)`, which also works before there is a value (`/path-shape`), or that of the value, given with `setQueryContext`. The one in the call wins (`/path-shape-override`). Without either, reading a property is refused (`/path-unset`).

- The path is written by the rule of section 3, starting at the shape the expression is read on (that of the query, or of the member in a quantifier or filter): a first property that shape does not have under this label, or has with another id, gets a cast, `"as(Person).name"` (`/path-other-shape`, `/path-override`). The later steps are read on the shape of the step before, as in any path.
- It stands wherever a path of the node itself may: compared with, as an argument, inside a computed value (`/update-computed-nested`), selected under a name (`/path-field`), and counted, `["count",{"@ctx":"user","@path":"friends"}]` (`/path-size*`). It is no sort key by itself, being the same for every row; a computed key may use it (`/sort`, `/sort-computed`).
- As a value in mutation data it is what the path ends at, not the node: a reader that looks at `@ctx` alone writes the wrong thing (`catalogs.decode/context-path`). A target (`subject`, `subjects`, `targetId`, `ids`) takes no `@path` (`catalogs.decode/target-path`).
- **A condition on a relation of the context** has a form of its own, since it has no property of the subject as its key: `["some",{"@ctx":"user","@path":"friends"},{"name":"Moa"}]`, and the same with `"none"` and `"every"`. The condition is on the member, by the rules of section 6; for `every` it is the one the caller wrote (`context/quantifier*`). It stands where a condition stands and is never a value.

**`{"@id":"<iri>","@path":"bestFriend.name"}`** is the same path from a node by its IRI, and is allowed in the same places (`catalogs.decode/node-path`). No DSL call writes it: it is what a path of a context becomes when the context is filled in (section 28). Any other member beside `@id` or `@ctx` is refused, and so is a `@path` that is no text, is empty, starts with `^` or ends at a cast (`/node-path-malformed`, `/context-path-malformed`). An IRI or a name that is empty or no text is refused wherever a reader takes one: here, as a target, among `subjects` and `ids`, as `__id` and in `@remove` (`/empty-id`). A store must never answer for a node that is lost: with a variable in its place, a delete reaches everyone.

**What such a path reads.** The node must be an instance of the shape the path starts at (the class of the shape or a subclass of it), as a node of `.for(id)` must. If it is not, the value is missing: a comparison is false and its negation true, a count is `0`, a quantifier has no members. That holds in a select, and in the conditions and values of a write. The nodes further on follow the rule of every path: a link is followed by the property, and the type of the node at its end is not asked for; a cast on the way only says on which shape the next property is read. This is the store's work; nothing on the wire shows it.

**A context behaves as the node it stands for.** Two contexts with one node read the same path as one path, just as `p.nickNames` used twice does: `user.nickNames.equals('Jin').and(author.nickNames.equals('J'))` asks for one value that is both (`context/path-same-node`). The JSON keeps the two names, and a filled in query, which has only the node, means the same.

**Without a value**, the JSON of a select can be written with the context as its subject or in its condition: it holds the reference. With the context in `.forAll` there is no form for it, so writing the JSON is refused. **Running** such a select gives `null` in all three cases, "not ready", and sends nothing; so it does in core for a list. A library whose type for a list is a list may give an empty one there, for one node no value. It then cannot tell "not ready" from "no match": say so in the documentation, and how to ask whether the context has a value. A count, an ask and a write are as in section 28.

**Server contexts.** The value of some contexts only the server knows: who is signed in. `defineServerContext('account', Person)` defines such a name with its shape, in code that the client and the server share, and gives what `getQueryContext('account')` gives from then on. (`context.server`)

- It is written as the reference in **every** place, so also in the three of the table above: `{"@ctx":"account"}` as `subject` and `targetId`, among `subjects` and among the nodes of `@remove`. Its paths are read on the shape of the definition.
- A name belongs to one side. Giving it a value in the client is refused, and so is defining it again with another shape, or defining a name that has a value already. The same definition again changes nothing.
- It is sent without a value: a client never waits for one, and never answers "not ready" itself.
- What a client keeps of the answers (a cache, a live query) is of who was signed in. It has to forget that when the login changes. Only the app can say so; offer a call for it (`refreshServerContexts()` in core).
- It is no access rule: a client can send any id in its place.

**A store that sends to a data server fills contexts in** (section 28). The encoder does not: the JSON of a query keeps the reference.

## 16. Triples

Reads below shapes; no `v` (the envelope is versioned by its transport), no JSON-specific tags. Keys in this order, each when set:

- `kind:"triples"`, `subject`, `predicate`, `object`, `graphs`, `limit`, `recordClass`
- `kind:"triples_terms"`, `subject`, `predicate`, `object`, `predicates`, `objects`, `graphs`

The second is a read with a **list** in one position (`toNode([…])`, `withPredicate([…])`): which of these terms occur. `limit` is dropped, repeated terms too.

Start from `forNode(subject)`, `toNode(object)`, `withPredicate(predicate)`, or `SomeGraph.readContent(graph)`, which sets `graphs` and `recordClass` (the `targetClass` of the graph class) and takes no `.from`. `exists()` is the query with `limit` 1 (a terms read stays as it is).

A list may be empty: `"objects":[]`, `"predicates":[]`.

A whole read needs a subject, an object, a list of objects or graphs. So `toNode([…])` stands alone, with or without a predicate, also when the list is empty; a predicate or a list of predicates does not.

Refused: a read without one of these, a term that is no absolute IRI (as in section 15), `limit` not a whole number above 0, two lists, all three positions fixed (a list counts), `exec()` on a terms read, `whichExist()` on one without a list. (`triples`, `triples.terms`)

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

`recordClass` is the `targetClass` of `G`. A record is plain JSON as given: a node is `{"id":"…"}`, not `{"@id"}`, a list is an array, and `null` clears a field. A content is `{"mediaType":"text/turtle"|"application/n-triples","text":"…"}`. Its two keys keep **the order the caller gives them**, also in a patch and when sent (`graph-queries/replace-text-first`); decoding puts `mediaType` first. An empty `contentHash` is left out. A patch has `insert` and `delete` **in the order the caller gives them**, also when sent (`graph-queries/patch-delete-first`); it needs one of the two.

When sent, not when built: the graph must be an absolute IRI and none of the portable names. `upsert`, `deleteAll`, `deleteWhere` do not exist on graph classes. Their records are read like any shape. (`graph-queries`)

## 18. Refusals

A case with `error` must fail in your library as well. The error's `name` is core's own, for reading; `when` says where core notices: `build` (a builder call), `serialize` (`toJSON`), `send` (the terminal call). Failing earlier is fine: a compiler that rejects the program is the best refusal. The two `condition-first` cases of section 6 are the exception: a library takes those. List such cases as *not expressible* rather than dropping them, see [`README.md`](README.md).

Core evaluates callbacks when it serializes, so mistakes inside them show there; a library may evaluate them at once.

## 19. Surprises

What core does and a careful reader may take for a mistake in this contract. Reproduce it: it is in the JSON, and changes come with a new contract version. For what core does wrong and you should not repeat, see [below](#mistakes-of-core-not-to-copy).

- `topics.equals(x)` on a relation with only a `class` is `topics.as(Shape).some`.
- A boolean property as a condition turns the `and`, `or` or `not` around it into the array form (section 6).
- A required property can be cleared with "undefined", not with `null`, and `create({heading: undefined})` passes.
- The `requires` of a count, an ask and a write names extensions only, never `min` or `max`.
- An override of a property loses the pattern, lengths, ranges and `in` of the one it narrows.
- An aggregate as the value of an update is written, though no store runs it (`update.expression/aggregate`, `/size`). So is a computed value in a create and an upsert (section 13).
- `min` and `max` in `minus` are not in `requires` (section 7).

### What a library may refuse

Core writes the queries below, but loses or garbles a part of them without a word. No case shows them. A library refuses them, saying how to write the query instead, or writes exactly what core writes; it never writes a third thing ([`README.md`](README.md), "Where a case is silent").

Size is no reason to refuse. Core overflows its stack on a list of 200,000 values in `oneOf` or a chain of 10,000 conditions; a library writes them by the rules above, or fails with an error, and does not crash the process.

| Query | What core writes |
| --- | --- |
| a filter, computed field, name, count or sub-select in a field set nested under a relation (`{bestFriend: fieldSet}`) | `whereIndex` one too high; the relation instead of the computed field; the bare path |
| named fields whose names are array indexes (`{'10': …, '2': …}`) | JavaScript's order, `2` before `10`, not the order written. A library that takes them must follow that order: names that are whole numbers from 0 to 4294967294 without leading zeros first, by value, then the others as written. The same goes for keys of a graph record. |
| a field with an empty name (`{'': p.name}`) | the field without a name |

### Mistakes of core, not to copy

Core takes these without a word, and what comes of them is wrong. No case shows them. Refuse them when the query is built, or do what the second column says.

| In core | In a library |
| --- | --- |
| A reader ignores a member of an envelope it does not know, also on a write: a delete of everything with a misspelled filter deletes everything | refuse an unknown member (section 34) |
| `select.for([a, b])` writes `"one":true` without a subject, which reads everyone; the same on an update or upsert writes no target | `for` takes one node; a list is refused |
| NaN and the infinities are written as `null`. In data that clears the property, in a condition it is compared as a text | refuse |
| An id is written as it is given (and refused when it is read, section 15): a number, a missing one as `null`, an empty text, a context without a value as `{"@id":{"contextName":…}}` | an id is a text that is not empty, or a context |
| `p.name.concat()` without an argument, `["CONCAT",x]` | refuse; `Expr.concat` does |
| `Expr.ifThen` takes a text, a number or a relation as its condition | take what section 6, rule 5 allows as a part |
| `orderBy` writes any text as its direction | `ASC` and `DESC` |
| In data, a literal with the very XSD datatype its property states is refused, with a message that names one datatype twice | take it as the native value, or refuse and say to use that |
| A date in the option `in` never matches, so every date is refused | compare by the instant |

Cases marked `reencoded` or `undecodable` show where core cannot read back exactly what it wrote. That matters only to a library that decodes.

## 34. Versions of the wire

`v` is `<major>.<minor>`. A minor version adds forms; a major one may change what a form means.

- **A writer** gives every envelope the version it is built for, `"1.13"`, whatever the query uses. A query that needs only what 1.12 had differs from what a 1.12 writer gave in `v` alone.
- **A reader** takes every envelope with its own major version, older and newer, and one without `v`. It refuses another major. It does not refuse a newer minor version for its number. What it writes again has its own version. (`catalogs.decode/version`, `/other-major`)
- **`requires` protects where an old reader would drop something in silence**: a name in it that a reader does not know is refused (`catalogs.decode/requires`).

**What core's reader does with what it does not know:**

| Not known | Core's reader |
| --- | --- |
| an `op`, a shape, a label, a `match`, a name in `requires`, a tag (`@…`) in the data of a write, a function of an extension | refuses |
| a mode, or a target or filter the mode does not use, on a write | refuses (section 13) |
| a member of the envelope or of a field's options | **drops it**. `{"op":"delete","mode":"all","filter":{…}}` deletes every instance |
| a function without a dot, `["NOPE",x]` | keeps it; the store refuses to run it |
| an operator (`{"name":{"~":"x"}}`) or a tag in a condition | **keeps it, and the store compares with a text that is not the value**: no row, or under a `not` every row |

The last three are for `requires`, for a writer that keeps to this contract, and for a check against `schema/dsl-json.schema.json`, which refuses all three. A reader of your own should refuse the bold ones, on a write above all.

So a reader takes everything a writer of an older minor version gives, and it means the same. The other way round, a reader of 1.12 given an envelope of 1.13:

| Form | A reader of 1.12 |
| --- | --- |
| `{"@ctx"}` among `subjects` | takes it for a context of its own; a data server refuses every context |
| `{"@ctx"}` among the nodes of `@remove` | a data server refuses it; a store that is called directly does not find the node |

A reader of 1.11 given an envelope of 1.12:

| Form | A reader of 1.11 |
| --- | --- |
| `{"@ctx","@path"}` of more than one property | refuses |
| `["some",{"@ctx","@path"},…]`, with `"none"` and `"every"` | refuses, or its store does |
| `{"@id","@path"}` | **reads the node and drops the path**: another value, also in the data of a write |

The last one has no name in `requires`: only a store that fills in contexts sends it, and only to a server of 1.12.

A reader of 1.10 given an envelope of 1.11:

| Form | A reader of 1.10 |
| --- | --- |
| `^.name`, `match(Shape)` | refuses: an unknown property |
| `sharedAs`, a function of an extension in a select | refuses: an unknown name in `requires` |
| a function of an extension in a count, an ask or a write | does not look at `requires` there; its store refuses to run the function |
| `"subjects":[]` with `nullSubject` | reads it as nobody; a select answers `null` and not `[]` |
| `{"@value","@type"}` in the data of a write | refuses |
| `{"@value","@type"}` in a condition or as an argument | **reads it and compares with a text that is not the value**: no row, or with `!=` every row |

Upgrade the servers that read before, or together with, the code that writes.

| Version | Added |
| --- | --- |
| 1.13 | `{"@ctx"}` in `subjects` and `@remove`, for a context whose value the server knows (15) |
| 1.12 | paths of any length and quantifiers on a query context, and `{"@id","@path"}` (15) |
| 1.11 | paths of the nodes around (3), `match` (3), `sharedAs` (8), literals with a datatype (4), functions of extensions (35) |
| 1.10 | the terms read has a kind of its own, `triples_terms` |

## 35. Query extensions

A package can add functions, aggregates and value types to the query language, `geo` for example. A library needs three things: a place to register an extension, the array form of its calls, and its name in `requires` and `supports`. The cases use the extension `span`, in [`extension.json`](extension.json): whole numbers from one to another, `"1..5"`. Register it in the tests of your library with these methods, on a property of its datatype:

| Method | JSON |
| --- | --- |
| `measure()` | `["span.measure",x]` |
| `widen(by)` | `["span.widen",x,by]` |
| `overlaps(other)` | `["span.overlaps",x,other]` |
| `equals(other)` | `["span.same",x,other]`: an extension may replace a method of core |
| `hull()` | `["span.hull",x]`, an aggregate; the only one a set has |

- **An extension** has a name, functions and aggregates with their IRIs, and datatypes. A function may have IRIs that a store gets after the arguments of the query (`trailing`, a unit); like the IRIs of the functions they never show on the wire.
- **A name** is a lower-case letter, then letters and digits, and not the name of a feature of core (section 27). A function starts with a letter of any case. No function and aggregate share a name, every IRI is absolute, and a datatype belongs to one extension. Registering a name again replaces the extension. (`extensions.register`)
- **A call** is an expression like any other: a field, a condition, an argument, a sort key, a value of an update. The result has the methods of its type, so `measure()` those of a number. (`extensions.calls`)
- **`requires`** names the extension wherever it is called: in a select, a count, an ask, an update, an upsert and a delete (section 7). A value of the datatype alone is a literal (section 4) and needs nothing (`/value-only`, `/create`).
- **A store** is sent such a query only when it lists the name in `supports` (section 27).
- **A reader** refuses a function whose extension it does not have, or that the extension does not have (`catalogs.decode/unknown-extension`).
- **A value type** makes a value of the text of a literal. When it cannot, the literal is read as one of an unknown datatype; one malformed value does not fail a read.

## 20. Registry

A library keeps every declared shape, in order of registration, the built-in ones first. `shapes-layer.json#registered` has the order the cases use; each sync case names its own fixtures.

- **All**, and **by IRI** (nothing when unknown). Registering an IRI again replaces the shape in its place. (`registry.lookup`)
- **Super-shapes**: nearest first, up to and including the root `Shape`. **Sub-shapes**: all levels, breadth first, siblings in order of registration. Core records no parent for a shape directly below the root, so the root has no sub-shapes. "Is a sub-shape of" is strict: never of itself. (`registry.inheritance`)
- **Target class**: the shape's own, otherwise the nearest ancestor's. A class declared without one gets its parent's in its metadata (`SubTopic`). (`registry.target-class`)
- **Shapes for a class**: the shapes with that target class, without those that have an ancestor among them, sorted by IRI.
- **Properties**: own, in declaration order; with ancestors, own first and then each ancestor's, where an overridden label shows up again; or each label once, the nearest wins (`labels` in the shape files). One by label: own first, then up. (`registry.properties`)
- **Packages**: the names with shapes, sorted, and the shapes of one, sorted by IRI. Package `@_linked/core` has the built-in shapes and nothing else. (`registry.packages`)

Sorting, here and below, is by UTF-16 code units, as JavaScript compares strings. It differs from sorting by UTF-8 bytes or code points only for characters above U+FFFF against U+E000–U+FFFF (`shape-hash.values/keys`).

**One IRI, two shapes.** The fixture `PathNode` of `shapes.json` has the IRI of core's built-in `PathNode`. In this layer the IRI means the built-in one, described in `shapes-layer.json`: run the two suites with separate registries, or register the fixture for its own cases only.

## 21. Shapes as data

A shape is stored as a create of the built-in shape `NodeShape`, with a `PropertyShape` nested for each property. This **create data** is what sections 22–24 start from. Its keys are the labels of the built-in shapes, whose paths (in `shapes-layer.json`) are the RDF predicates. (`shape-sync.data` has the envelopes, `shape-hash.shapes` the same data in canonical form)

`NodeShape`, keys in this order, each only when the metadata has it:

`targetClass`, `description`, `extends`, `dependent` (when true), `sharedTargetClass` (when true), `closed`, `ignoredProperties`, `name`, `targetSubjectsOf`, `deactivated`, `message`, `severity`, `andShapes`, `xoneShapes`, `notShape`, then always `properties` (own only, `[]` when none), then `generatedShapes` when there are any.

`PropertyShape`:

`__id` (`{shape IRI}.{label}`), `path`, `label`, `nodeKind`, `datatype`, `minCount`, `maxCount`, `name`, `description`, `order`, `group`, `displayRank`, `displayHidden`, `class`, `in`, `equalsConstraint`, `disjoint`, `lessThan`, `lessThanOrEquals`, `minInclusive`, `maxInclusive`, `minExclusive`, `maxExclusive`, `minLength`, `maxLength`, `pattern` (the source), `hasValue` (metadata key `hasValueConstraint`), `defaultValue`, `valueShape`, `contains` (when true), `flags`, `languageIn`, `uniqueLang`, `qualifiedMinCount`, `deactivated`, `message`, `severity`, `properties`.

- `0`, `false` and an empty `in` are written; so is an empty text in `defaultValue` and `hasValue` (`shape-hash.shapes/Blank`), which are left out only when absent. An empty text elsewhere (`description`, `name`, `group`, `flags`, …), and an empty `ignoredProperties`, `message`, `targetSubjectsOf`, `andShapes`, `xoneShapes` or `properties` of a property, is not.
- Not written: the shape's own name (`name` in `shapes.json` and `shapes-layer.json#shapes`, `label` in `#data`, where `name` is the key above), `sortBy`, `list`, `listMemberKind`.
- **`flags`** is the `flags` of the metadata, else what `patternFlags` has of `i`, `m` and `s`, in that order; nothing when it has none (`shape-hash.shapes/Translated`, `/Entry`).
- The metadata without a decorator option (`name`, `targetSubjectsOf`, `message`, `severity`, `andShapes`, …) occurs in shapes given as data: `shapes-layer.json#data`, in the form of `shapes.json`. They have Turtle and a hash; a sync takes registered shapes only.
- `andShapes`, `xoneShapes` and `languageIn` are `rdfList`s (section 13), with base `{shape IRI}.and`, `.xone` and `{property IRI}.languageIn`. `in` and `ignoredProperties` are list properties: plain lists in the data.
- **`path`**: an IRI, or a string as declared, is `{id}`: a prefixed name as a string is expanded with the prefix map of the app, wherever it stands in the path, and an unknown prefix is refused. So load the prefixes before you sync, build Turtle or hash. A step list or alternative of one is that one. Otherwise nodes without an id: a sequence is a chain of `PathList` cells `{shape, first, rest}` ending in `rdf:nil`; an alternative `{shape: PathNode, alternativePath: <such a chain>}`; the others `{shape: PathNode, inversePath | zeroOrMorePath | oneOrMorePath | zeroOrOnePath: <path>}`. A negated property set has no SHACL form: refused.
- The data is validated like any create (section 14).

**Generated single-owner constraints.** An owned node may have one owner. For each own property with `contains`, a `valueShape` and a path that is one IRI — lists included — the shape gets a generated shape in `generatedShapes`, in property order:

```
{__id: "{property IRI}.singleOwner", generated: true, targetObjectsOf: [{id: <predicate>}],
 properties: [{__id: "{property IRI}.singleOwner.owners", label: "owners",
               path: {shape: PathNode, inversePath: {id: <predicate>}},
               qualifiedValueShape: {shape: NodeShape, class: {id: <targetClass of the shape>}},
               qualifiedMaxCount: 1}]}
```

The predicate is written as `path` writes it, expanded. A shape whose metadata has no `targetClass` gets none (core warns).

## 22. Turtle

`shapesToTurtle(shapes, {prefixes, ownNamespace})` writes the create data of the shapes, **without** `generatedShapes`, as Turtle that is the same for the same shapes in any order. (`turtle.*`)

**Triples.** For each node of the data:

- the subject is its `__id`; a node without one is a blank node
- a subject with an IRI starts with `rdf:type` the target class of its shape: `sh:NodeShape`, `sh:PropertyShape`, or `rdf:List` for the cells of an `rdfList` or a list property. **A blank node has no type.**
- each key gives a triple with the path of that property; a set gives one per member
- a list property (`in`, `ignoredProperties`) becomes cells `{subject IRI}.{label}.{i}` from 0, each with `rdf:first` and `rdf:rest`, the last `rest` being `rdf:nil`; an empty list is `rdf:nil`
- `{id}` is an IRI; text is a plain literal (never typed, also for an `xsd:time`); a boolean `xsd:boolean`; a date `xsd:dateTime` with the text of section 1; a number is the text of section 1, typed with the `datatype` of the metamodel property when that is numeric, and otherwise `xsd:integer` when it is whole and `xsd:double` when not. The datatype of the property being described plays no part.

**Text.**

```
@prefix <name>: <<namespace>> .        one line each, sorted by name

<subject>
  a <type> ;
  <predicate> <object> ;
  <predicate> <object> .

<subject>
  …
```

- Prefixes: always `core`, `rdf`, `rdfs`, `sh`, `xsd` (`turtle.options/none`), and `prefixes`; `ownNamespace` is the empty prefix. All are written, used or not. Refused: one of the five names for another namespace, a name that does not match `^[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?$`, a namespace that is no absolute IRI.
- Without subjects there is only the header, with no empty line after it. Otherwise every block ends in a newline and an empty line comes before each.
- Subjects are the IRIs, sorted. Within one: `a` first, then by predicate IRI (in full, not as written), then by the text of the statement. Predicates and subjects are repeated, never grouped; equal triples are written once.
- An IRI is shortened with the longest namespace it starts with (of equal ones the first by name) whose rest is empty or matches `^[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?$`; if the rest does not match, the next one is tried. Otherwise `<iri>`, refused when it has white space or one of `< > " { } | ^ \` and the backtick.
- Literals: `"…"`, then `^^` and the datatype unless it is plain. Escaped are `\\`, `\"`, `\n`, `\r`, `\t`, `\b`, `\f`; the rest is written raw.
- A blank node is written where it is used: a list of blank cells as `( a b )`, any other as `[ <predicate> <object> ; … ]` with its statements sorted as above. The cells of `in` have IRIs and are subjects.

`singleOwnerShapesTurtle(shapes, options)` writes only what the other leaves out: for each generated shape the triple `{shape} core:generatedShape {generated}` and the generated shape itself. Nothing at all when there is none.

`packageShapesTurtle(package, options)` is `shapesToTurtle` of the package's shapes with their namespace `{base}shape/{slug}/` as `ownNamespace`, nothing when it has none. One shape that cannot be written refuses the whole package.

## 23. Hash

A sync writes a shape only when its hash changed. The hash is the lowercase hex SHA-256 of the UTF-8 bytes of

```
linked-shape-sync/6\n{"data":<create data>,"iri":"<shape IRI>"}
```

where `\n` is a newline, `6` the version of the algorithm, and the create data (**with** `generatedShapes`) is in canonical form (`shape-hash.values`):

| Value | Canonical |
| --- | --- |
| text | as in JSON (section 1) |
| number | `n:` and the number of section 1 |
| boolean | `b:true`, `b:false` |
| date | `d:` and the date of section 1, without quotes |
| `null`, and "undefined" in a list | `null` |
| object | `{"key":value,…}`, keys sorted, without keys that are "undefined" |
| reference | an object: `{"id":"…"}` |
| `shape` of a nested node | `"shape":c:"<shape IRI>"` |
| list that is a set | `[a,b,…]`, the canonical items sorted as text, repeats kept |
| list of a list property (`in`, `ignoredProperties`) | `(a,b,…)`, in order |

It is the data before it is encoded as DSL-JSON: `{"id"}` and not `{"@id"}`; `shape` on **every** node that is no `NodeShape` or `PropertyShape` of `properties` or `generatedShapes` (path nodes, list cells, the qualified value shape), also where the envelope leaves `__shape` out.

Two libraries with the same shapes must agree, or each rewrites what the other stored: `shape-hash.shapes` has the canonical text and the hash of every shape.

## 24. Sync

Writes registered shapes to a store as DSL-JSON. It does not work through a data server, which refuses both envelopes of a shape (section 28); section 32 does. The store is anything with three operations, each given one envelope:

| Operation | Receives | Answers |
| --- | --- | --- |
| select | a select | a list of rows `{"id", "shapeHash"?}`, or nothing |
| delete | a delete with ids | ignored |
| create | a create | ignored |

Any may fail; the sync passes the failure on and sends nothing more for that shape.

**Writing a shape** is two envelopes, one after the other: the delete `{"v","op":"delete","shape":<NodeShape>,"mode":"ids","ids":[<iri>],"keepIncoming":true}` and the create of the data of section 21, with `__id` (the IRI) as first key, the generated shapes, and `shapeHash` as last key. Neither `__id` of the shape nor `shapeHash` is in the text that is hashed; the IRI is, beside the data (section 23). The delete cascades over everything the shape owns, so a removed property needs nothing else; `keepIncoming` keeps the links of other shapes to it. (`shape-sync.data`)

**`null` counts as no rows** for the hash read and for the read of the orphan sweep.

**The hash read** is `{"v","shape":<NodeShape>,"fields":["shapeHash"],"subjects":[…],"graphs":[<default graph>]}` with the IRIs in order. It is not sent for no shapes. Rows without a hash, or about other shapes, count as nothing.

**One shape** (`shape-sync.one`): by class or IRI. Refused at once: an unknown IRI, a shape of `@_linked/core`, a collision (below). Then, unless forced, the hash read for this one; when the hash is equal it ends there; otherwise it is written.

**All shapes** (`shape-sync.all`) gives a list of tasks to run, one per shape, so an app can show progress or go on after a failure:

1. Take the registered shapes in order: the built-in ones, and those of any package but `@_linked/core`. A shape registered as data only, or without a package, is left out. (The fixtures `Person`, `Pet`, … claim core's package and are left out.)
2. Refuse when a shape has the IRI of a generated constraint of another one.
3. Unless forced, the hash read for all of them.
4. A task for each shape whose hash is not the stored one. Computing the hashes already refuses a shape whose data cannot be built (a path SHACL has no form for), so nothing is written then; forced, only its own task fails. The hash does not check the values, so each task **builds and checks the create before it sends the delete**: a shape with, say, a fractional `order` or an IRI with a space fails its task with the stored shape intact. The error names the shape.
5. With `orphanScope` other than `none` (the default): a second read, `{"v","shape":<NodeShape>,"graphs":[<default graph>]}`, and a task for each row, in the order of the answer, that is neither one of the shapes nor a generated constraint of one. It sends a delete **without** `keepIncoming`. With `ownedNamespaces` only for IRIs whose namespace (up to the last `/` or `#`) is that of a synced shape that is not built in. (`shape-sync.orphans`)

**The sweep deletes data, so say this in your documentation.** "Not registered" only means that this process did not load the shape. `all` is right only for the one writer of a store, with every shape loaded. `ownedNamespaces` protects other packages, not the rest of a package this process loaded in part. Neither may be a default.

With nothing but the built-in shapes registered, `all` deletes every other stored shape, and `ownedNamespaces` deletes none, as no namespace is owned (`shape-sync.orphans/owned-built-in-only`). A library should refuse `all` then. That is a safeguard for its users, not something core does, so no case shows the envelopes; `ownedNamespaces` is not refused.

A case lists `registered` (the fixtures after the built-in shapes), `plan` (the exchanges before there are tasks) and `tasks`; for one shape everything is in one task. Whether your library gives tasks, a stream or runs them itself is free. The envelopes and their order, when the tasks run one by one, are not.

## 25. Ontologies and prefixes

`ontologies.json` holds what a library ships as constants, generated from core: `vocabularies` (name, namespace, `suggestedPrefix`, and each term as `name`, the constant in core, and `iri`), `graphs` (the portable graph names of section 15) and `reserved` (below). `registered: true` marks the one vocabulary core registers as an ontology with a data file, `core`. Only that one states its prefix in core; for the others the usual one is given. The namespace and the last part of an IRI make the IRI of every term. (The IRI of the ontology itself can differ: that of OWL has no `#`.) Spell the constants as your language does; the IRIs are what counts.

**The name of a term that is no identifier** (`ontologies.names`), for generated constants, over code points:

1. A character that cannot stand in an identifier (Unicode `ID_Start` for the first, digits aside, `ID_Continue` for the others) becomes `_`.
2. A digit at the start gets a `_` before it.
3. A reserved word gets a `_` after it.
4. Two terms with one name are refused, never renamed.

`reserved` are the words of JavaScript. Use those of your own language: rule 3 is then the same, the names need not be.

**Registering** (`ontologies.register`): a package gives a list of ontologies, each with `name`, `namespace`, `terms`, and optionally `data` (files) and `suggestedPrefix`. All are checked before the first is registered:

- a name is `[a-z0-9]+([-_][a-z0-9]+)*`, to the very end of the text, and once in a call;
- a namespace is not empty;
- a suggested prefix is `[A-Za-z]([A-Za-z0-9_.-]*[A-Za-z0-9_-])?`;
- `data`, when given, holds at least one file.

The registry is keyed by package and name. The same key again replaces the ontology in its place. A suggested prefix is a suggestion: it is never loaded into the prefix map.

**The prefix map** (`prefixes.*`) belongs to the app. Loading a map replaces the one before; a wrong entry refuses it and the old one stays. A prefix is as above, or empty. A namespace is a text that is not empty.

- **Is it a full IRI?** Yes when it contains `://`, or when what stands before the first `:` is `http`, `https`, `urn`, `mailto`, `did`, `file` or `data`, in any case.
- **Expanding**: a full IRI stays. Else the first `:` ends the prefix, and an unknown prefix is refused with an error that names it. A text without `:` is refused as a prefix too. An unknown name never passes for an IRI.
- **Compacting** takes the first namespace, in the order of the map, that the IRI starts with, not the longest. Of two prefixes for one namespace the last is used, at the place of the first. The rest must be empty or `[A-Za-z0-9_:]([A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?`; otherwise there is no prefixed name, also when a longer namespace further on would fit (`prefixes.compact/overlap`).

## 26. Results

What a library makes of the JSON a store answers. The cases (`results.*`) hold the text of an answer and the value it stands for. The answers come from core: its SPARQL store on the data of `results-data.json`.

Values that JSON does not tell apart are written with their datatype, `{"@type": "xsd:decimal", "@value": "4.5"}`: `xsd:integer` for every whole-number datatype, `xsd:decimal`, `xsd:double`, `xsd:dateTime` (an instant, in UTC, as ISO text) and `xsd:date` (`YYYY-MM-DD`). Texts, booleans, `null`, lists and rows are plain. Compare by value, in the types your library uses: `4.50` and `4.5` are one decimal.

### Rows

- A select gives a list of rows, and `[]` without a match. With `.for` or `.one` it gives one row, or `null`.
- A row has the `id` of its node and the fields. The field that names the node itself is `id` too.
- **The key of a field** is its name, else the label of the last step of its path. A computed field without a name is `expr`, a `.size()` without one has the label of its property. A sub-select answers under its name too, so one relation can stand twice in a row (`results.labels/subselect*`). Of a name with a dot core keeps the part after the last one (`results.labels`). So does a filtered relation with a name and no fields (`/filtered`). Read the key core writes; a library that gives results under names of its own may still offer the one from the query.
- **A path** gives rows in rows: `bestFriend.name` is `{"bestFriend": {"id", "name"}}`, and through a multi-valued property a list of such rows. A sub-select has the same form. A field and a path over the same relation give one key, with the rows.
- **A relation** that is selected itself is `{"id"}`, or a list of them.
- **A computed field and a `.size()` of a sub-select** stand on their member, not on the root. One over a relation that is missing is `null`, a count 0; the row stays. (`results.nested/computed*`, `/size-filtered*`)
- **A property of the node around** stands in each row of the sub-select, under its name. **A set of `match`** stands under its name, as a relation would. (`results.nested/outer*`, `results.match`)
- **Paths with one name** (`sharedAs`): the rows without a value in common are gone, and a set holds only the values that are common (`results.shared-nodes`).
- **No value** is `null` for a single value and `[]` for a multi-valued one. A filtered text that does not match is `null`.
- An ordered list keeps its order and its repeats.
- **An aggregate leaves out the members of the group that lack the value**: one without a birthday does not make the first birthday of its group `null`. `min` and `max` are `null`, and `.size()` and `.countDistinct()` 0, only when no member has one. Those two count each value once in the group, also when two members have it; `Expr.count()` counts every member. Aggregates beside each other do not change one another. A missing aggregate fails a condition in `having` and passes its `.not()`, and sorted by it such a group comes last in both directions. A property of a query context in `having` is no part of the group: of several values one is enough, as in `where`, and the group is answered once; without one the condition fails. Its negation holds when none fits. (`results.grouped/missing-values`, `/two-paths`, `/having-missing*`, `/order-missing*`) An envelope may also hold `["sum",x]` and `["avg",x]`, which no method writes: over the values there are, each once for a member and the path to it, and `null` without any.
- Grouped rows have no `id`: the keys and the aggregates, by name. A node as key is `{"id"}`.
- **Order counts** for rows of a sorted select and for ordered lists. The order of all other rows and values, and that of the keys of a row, is not part of an answer.

### What JSON loses

| In the answer | It may have been | Restored by |
| --- | --- | --- |
| a number | integer, decimal or double | the `datatype` of the property |
| a whole number above 2^53 | another one: core reads numbers as doubles before it writes them | nothing. Exact up to 9007199254740991 |
| a decimal | one with more than about 17 digits | nothing |
| `null` for a number | no value, or NaN or infinity | nothing |
| `{"__dt": "…"}` | `xsd:date` or `xsd:dateTime` | the `datatype`: for a date take the day of the UTC instant |
| the offset of a dateTime | `+02:00` | nothing: the instant is right, the offset is gone |
| a text | a text with a language, a time (`xsd:time`), an IRI in a property that also takes texts | the `datatype` where there is one |
| `null` | no value, or a field a filter emptied | nothing |

**A literal of a datatype your library has no value for**: read it as the type of section 4, with the declared datatype of the property, and as a value of an extension when one has the datatype. How a data server writes it is open: today it gives `{"lexical":"…","datatype":"…"}`, by accident, and should give `{"@value":"…","@type":"…"}`. No case shows it. A datatype of XSD or RDF is as before.

A computed value has no property, so no declared datatype. Give it the type its function has (`YEAR` an integer, `CONTAINS` a boolean, `/` a decimal or double), or a plain number.

**Dates.** The JSON of the data server has `{"__dt": "<ISO text>"}` for a date, not a text. (`JSONWriter` and `JSONParser` of `@_linked/server-utils` write and read it.) Core's store knows no shapes, so there a day is a moment too; the `datatype` of the field makes it a day. A server that writes a date with a plain `JSON.stringify` gives the ISO text alone; read that as well (`results.lenient`).

### What a library does with a wrong answer

Core hands an answer on as it is. A typed library cannot, so two groups of cases state a rule of the libraries and not of core; they are marked `authored`:

- `results.lenient`: a date as text, a key nobody asked for (ignored), a key that is missing (no value).
- `results.misfits`: an answer that does not fit is an error that names the field in `misfit`, also in a nested row; `misfit` is empty when the whole answer is no list of rows, or `null` for a delete. A number beyond the largest double and a grouped row without its count do not fit either. Never convert, truncate or drop it silently. That holds for a blank node in a relation too: core's store answers it as a bare text, so a typed library refuses it as `results.misfits/text-for-node`.

### Count, ask, writes

- **A read of nobody** (`nullSubject`, or an empty `subjects`) gives `null`, or `[]` for a list and for groups (an empty `subjects` without `one`), a count `0`, an ask `false`, whatever its condition says. It need not be sent; a server that gets one answers the same. That is `nullSubject` alone: a query whose subject is a context without a value is about somebody not known yet, and a store that has to run it refuses it (unresolved context), as `null` or `0` would hide the mistake. (`results.scalars/nobody`, `/count-nobody*`, `/ask-nobody*`)
- A count is a whole number from 0, an ask a boolean; anything else is refused (section 27).
- **Create** answers the new row: its `id`, then the fields as they were given, nested nodes with their ids.
- **Update and upsert** answer `{"id"}` with the fields that were given, as they were given: the values of the caller and not a new read. A field that was cleared is `null`; a computed one is `null`, since the new value is not read. (In the store a computed value without a result, because a value it reads is missing, keeps the old value and what that value owns; it does not clear the property.) A replaced list answers the new list. A change with `add` or `remove` answers `{"added": […], "removed": […]}`, both always lists (`results.writes/update-add-remove`). (Core's README and types also name `updatedTo`; nothing writes it.) The same answer comes for a node that is not there. An update of every node or with a condition answers `{"id": ""}`.
- **Delete** answers `{"deleted": [{"id"}…], "count"}` with the ids that were asked for, whether or not they existed. A delete of every node or with a condition answers `{"deleted": [], "count": 0}`, whatever it deleted.

So a write answer is an echo: say in your documentation that only a read tells what is in the store.

## 27. Routing and transactions

A library has a registry of stores: a default one, and stores for certain shapes. A store takes each query through one operation per kind (`readQuery`, `createQuery`, `updateQuery`, `deleteQuery`, `graphQuery`), lists in `supports` what else it can do, and may hold transactions.

**The store of a query** is that of its shape (`routing.shapes`): the store the shape was given, else that of the nearest superclass that was given one, else the default. The last call for a shape counts. A shape can lose its store again; its subclasses keep theirs. The shapes of relations in the query do not matter: a query goes to one store. Without a store it is refused. A query sent to a named store goes there, whatever its shape. A read of nobody (section 7) is not sent and has its empty answer. An error of the store reaches the caller.

**All stores** are the default one first, then the others in the order their shapes were given, each once.

**Without a shape** (`routing.shapeless`):

- An ask goes to all stores one after the other, until one says yes. An error ends it: it is not a no.
- A delete goes to the only store there is. With several it is refused, unless it names one.
- Triples and terms go to all stores one after the other. Triples are joined, up to `limit`; terms are given once each, in the order of the question, and no store is asked once all are found. With a record class they go to the store of that class of graphs. (`routing.triples`)
- A whole-graph query goes to the store of the shape of its record class, else to the default one. A store without `graphQuery` refuses with `unsupported-query-kind`. (`routing.graphs`)

**Before anything is sent**, a query that needs what the store does not list in `supports` is refused, and for a query to several stores each must list it: `groupBy`, `min`, `max`, `shapelessDelete`, `triples`, `triplesPattern`, `triplesTerms`, `transactions`, `sharedNodes`, and the name of each extension it calls (`routing.features`). The store of section 28 lists `ask`, `groupBy`, `min` and `max`. `ask` is the exception: a store without it gets the select `{…,"limit":1}` of the same subject or condition, and a row in the answer is a yes; an ask without a shape has no such select and is refused (`routing.ask`).

**Answers are checked**: a count that is no whole number from 0, or an ask that is no boolean, is refused, never converted. A `0` for "could not be reached" would pass for data. (`routing.count`, `routing.ask`)

**Transactions** (`routing.transactions`):

1. Beginning sends nothing. The first query for a store begins one there and takes its id; that query and the following for the store carry it as `txId`. An answer without an id is an error.
2. Commit goes to the stores in the order they were reached, rollback to all. Without queries neither sends anything.
3. A query that fails rolls back every store and ends the transaction. (One that was not sent because a query context has no value does not.) So does one that is refused for what its store does not list, or for want of a store, **and one that is refused because it is not valid**, though it never reaches the store: a value that breaks a rule of the shape, a delete without an id. An application that catches that error and commits gets the refusal of the commit, and nothing is stored. Otherwise half of what it meant would be. (`routing.transactions/invalid-*`, `/unset-context`) A mistake found while a query is being built, before a transaction has it, cannot end one. A library that finds one there which core finds on sending (`when: "serialize"`) should let the transaction refuse it, if it knows the transaction by then. After that, queries and commit are refused with the first error in the message; a rollback does nothing.
4. Four things are refused and leave it open: a query with a `txId` of its own, triples or terms, a whole-graph query, and a transaction within the transaction.
5. When a commit fails, that store and the ones after it are rolled back, and the state says what is known:

   | The commit | State |
   | --- | --- |
   | refused, and nothing was kept | `rolledBack` |
   | no clear answer (section 28: none, one that breaks off, a gateway), and nothing was kept for certain | `unknown`: the store may have committed |
   | refused or no clear answer, after another store committed | `failed`; the error names both stores, and carries the flag of section 28 when the outcome is unknown |
   | refused or no clear answer, and a store without transactions kept a write | `failed`; the flag as above |

   The store without a clear answer is rolled back too, which proves nothing. After `unknown` a rollback does nothing; a query and a commit are refused, and the message says that the outcome is not known. (`routing.transactions/commit-*`, `/block-unknown`)
6. A store that cannot roll back is reported, not thrown.
7. A store without `transactions` runs the queries at once, without `txId`, and what it wrote stays. So when a transaction ends without a commit, by a rollback, a failed query, a failed commit or a function that throws, its state depends on the writes there:

   | Writes in stores without transactions | State |
   | --- | --- |
   | one was kept for certain, whatever else | `failed` |
   | one got no clear answer, none was kept for certain | `unknown` |
   | none, or all were refused | `rolledBack` |

   The stores with transactions are rolled back in every case, and the rollback itself succeeds. A library that reports writes to its caller reports an unclear one once, as unknown and without a result. (`routing.transactions/unsupported*`, `/mixed-*`)

   Warn once for each such store, and also when a transaction reaches a second store, for the stores together are not atomic.
8. Without a shape a query needs exactly one store. A read of nobody needs none and reaches none (`/nobody`).
9. A function to run in a transaction: commit when it returns, roll back when it throws. When it returns although a query failed, raise that; when it ended the transaction itself, do nothing.

The routes of shapes to graphs within a store (`{graph: …}` in core) are not covered: they act when a store writes its own query language.

## 28. The store of a data server

What the store `RemoteDataset` of `@_linked/server` sends, and makes of each answer (`store.*`).

**It is recorded from a build that has no release yet**: the open pull request `store.json` names (`"released": false`), with the commit and the hash of the file. The `RemoteDataset` of `@_linked/server` 4.0.2 and before is another one: it does not fill in query contexts, lists less in `supports` and gives no flag for an unknown outcome. This section can still change with that pull request; the server's side of it, the table at the end, is as released.

**The request.** `POST {url}/call/@_linked/server/<method>` with the body `{"args":[…]}` in UTF-8, `Content-Type: application/json` and `Accept: application/json`. With a token also `Authorization: Bearer <token>`.

| Method | `args` | Answer |
| --- | --- | --- |
| `ping` | none | an object; `supports` may list `transactions` |
| `readQuery` | a select, count or ask | section 26 |
| `createQuery`, `updateQuery`, `deleteQuery` | that write; an upsert goes to `updateQuery` | section 26 |
| `graphQuery` | the envelope of section 17 | `{"graph", "changed"}` |
| `beginTransaction` | none | an id, as text |
| `commit`, `rollback` | the id | `null` |

- **Url and token**: white space around both is dropped, and so are slashes at the end of the url. Without a url nothing is sent: that is an "unreachable" error with status 0. An empty token is none.
- **Nothing is sent twice**, also not when a connection that was used before closes without an answer (`store.answers/closed-reused`). Many HTTP clients do that on their own. 
- **A write whose outcome is unknown** may have been carried out. That goes for a create, update, upsert, delete, a query of a whole graph and a commit that ends with
  - no answer, or one that breaks off (status 0), once the request was made. Without a url nothing is sent, so nothing is unknown;
  - 408, 502, 504 or 524, whatever the body: a gateway gave up waiting;
  - any other 5xx but 501 whose body is not the server's own JSON, an object with a text `error`. A page or a `{"message"}` is from something before the server. With that JSON it is a refusal (`store.transactions/commit-page`, `/write-page`, `/write-unknown`);
  - a 2xx that is empty or no JSON.

  **A 501 is a refusal**, whatever its body: the method is not there, so nothing was done (the last step of `store.transactions/commit-page`, `/write-page` and `/graph-page`).
- **A caller must be able to tell such a write by code**: by a public flag on the error, or a type of its own, that a program can test; not by documentation or message alone. Never call such a write undone.
  - The cases state it for each write and commit that fails: `outcomeUnknown`, `true` or `false`. Every other failed write must not have the flag.
  - In a transaction these errors have it: that of a commit without a clear answer, and that of such a write in a store without transactions or outside the transaction, also when another error wraps them.
  - An error of a begin, a read or a write that got lost in a store **with** transactions does not: all of it was rolled back.
  - A function that runs in a transaction gives the flag with whatever error it ends, its own included, when the transaction may have kept something. (`routing.transactions/*unknown*`, `/unsupported-block-throws`)
- **A redirect is not followed**: the token belongs to this server and to no other. A 3xx is an ordinary error.
- **`supports`** is always `ask`, `groupBy`, `min` and `max`, also before `init`, and `transactions` once a `ping` listed them; nothing else is taken from that list.
  - So grouped selects, `min` and `max` are sent (`store.features`). The server checks them against the store it routes the query to, and refuses what that one lacks with 501 and the code `unsupported-query-feature` (`store.features/unsupported`).
  - Triples, terms, a delete without a shape, a select with `sharedAs` and a query of an extension are refused without a request, also when the store behind the server could answer them. For the last two that may change.
- **The graph names** `graphs.allOntologies` and `.allShapes` are sent as they are. (The store of `@_linked/server` may expand them itself.)
- **Query contexts are filled in when a query is sent** (`store.contexts`): the server refuses `{"@ctx"}` with 400, since a context of its own is not that of the caller. Only a **server context** (section 15) is sent as it is, and the server fills it in for the request. `subject`, `targetId` and the members of `subjects` and `ids` become the IRI as text, every other place `{"@id":"<iri>"}`. The value is that of the moment of sending, in the scope of the caller (the running request or task), also for a query made earlier.
  - Without a value nothing is sent. A read then gives what core gives for a context that is not ready: `null` for a select, grouped or not (an empty list is allowed for a list, section 15); for a count and an ask of that node itself, `0` and `false`, which the query answers in the caller before any store sees it (`store.contexts/unset-count`); the unresolved-context error for a count and an ask with it in the condition. A write fails with that error. It leaves a transaction open.
  - In `{remove}` and `.forAll` core refuses a context without a value when it serializes (section 15). Should your envelope still hold a `null` among `@remove` or `subjects`, treat it as such a context: sent on, the removal would do nothing and look done.
  - A path of a context becomes a path of the node: `{"@ctx":"user","@path":"name"}` is sent as `{"@id":"<iri>","@path":"name"}`, the path as it was. The server reads it with its query. **The build the cases are recorded from does not do so yet**: `store.contexts/path*` refuse it before sending, value or not. Keep that refusal until your store talks to a server of 1.12, for an older one drops the path in silence (section 34).
  - Only this store does so. `toJSON` and other stores keep the reference.
  - **What the server does with a server context**, once for a request and before it checks access: the value takes the place of the reference, in every place, as above. A name the server has no value rule for (no `provideServerContext`) is a 400, before anything runs. When nobody is signed in, a select, also of a list or grouped, answers `null`; a count, an ask and a write fail with the unresolved-context error. Read that `null` as "nobody", as you would for a context of your own. The recorded build does not know server contexts yet, so no case shows this.
- **`init`** sends `ping` and gives its object. A success is remembered, a failure is not, and two calls at once make one request. An answer of 200 that is no object counts as an empty one.

**The answer**, in this order:

| Answer | Outcome |
| --- | --- |
| none (no connection, cut off, also within the headers) | unreachable, status 0 |
| one that breaks off in its body, whatever its status | unreachable, status 0 (`store.answers/cut-off`) |
| 2xx with JSON, whatever its `Content-Type` | the value, with each `{"__dt"}` in it as a date (section 26); `null` is a value |
| 2xx, empty, 204 included | an error: only `null` is no match (`store.answers/empty`). After a write or a commit the outcome is unknown (above) |
| 2xx, no JSON | an error |
| `ping` with 2xx and no JSON, or empty | unreachable |
| 401 or 403 | unauthorized |
| `ping` with 404, 501, 502, 503 or 504, or another status without JSON | unreachable |
| any other status | an error |

These are three kinds of error: `RemoteDatasetError` and, below it, `…UnreachableError` and `…UnauthorizedError`. Each has the url, the status, and of a body `{"error": "…", "code": "…"}` the `code` and the `detail`: its `error`, the server's own words without the url. The message names the method, status, code, and `error`, else the text of the body, else the status text. HTTP/2 has no status text, so do not count on it. Never put the token in a message.

**Whole-graph queries**: a failure with the code `unsupported-query-kind`, `graph-not-registered`, `graph-not-routed`, `graph-name-read-only` or `graph-exists` is a refusal of the graph query with that code. So is 404 or 501 without any code, as `unsupported-query-kind`: a server, or a gateway before it, that does not know the method. (`store.graphs`)

**The user** (`store.user-token`): a server that queries for a signed-in user adds `x-linked-user-token` and `DPoP`, both from a hook of the app, asked anew for every request since a proof is good for one. Not outside a request of a user, not when `forwardUserToken` is `false`, not when either is missing. When the hook fails, the query goes without them, with one warning. In a library this is a function that adds headers.

**The server** (`lib/esm/backend.js`, `utils/queryPlane.js`, `utils/serverTransactions.js` of the same package). Failures are `{"error", "code"?}`:

| Status | For |
| --- | --- |
| 400 | an envelope that does not decode or belongs to another method; triples and terms; a context reference (`@ctx`) that is no server context of this server; a delete with `keepIncoming`; a graph query with a `txId`; `graph-name-read-only`, `graph-not-routed` |
| 401 | no or a wrong token |
| 403 | a query the access rules do not allow; a create or update that chooses the id of a new node, also a nested one (`store.answers/chosen-id`); `transaction-not-yours` |
| 409 | `transaction-unknown` (also an expired one), `graph-exists`, `graph-not-registered` |
| 500 | anything unexpected, without its message |
| 501 | `transactions-unsupported`, `unsupported-query-kind`, `unsupported-query-feature` |

A query that is refused ends the transaction it names.

What follows from it:

- **A create with a chosen id** (`create/with-id`) is answered with 403: the server assigns the ids of new nodes, since a chosen one could be that of a node that exists.
- **The shape sync of section 24 cannot write any shape through such a server**, not even a new one: its delete with `keepIncoming` is answered with 400, and its create with the shape's IRI would be with 403. Sync shapes as graphs there (section 32). Say so where a library offers the sync of section 24.
- **A delete without a shape** is refused before it is sent, since the store does not list `shapelessDelete`.

`server/` holds a server for tests that speaks this protocol.

## 29. The file that names the stores

`linked.backend.datasets.json`:

```json
{"datasets": {"main": {"store": "@_linked/server/shapes/quadstores/RemoteDataset", "config": {"url": "${DATA_URL}", "token": "${DATA_TOKEN:-}"}}}}
```

`parseDatasetsConfig` takes the JSON and the environment (`config.*`), and works in this order:

1. What is no object is refused.
2. At every depth, a key that starts with `_` is a comment and is dropped with all below it. In every other text, `${NAME}` becomes the variable and `${NAME:-default}` the default when the variable is not set or empty. `NAME` is `[A-Z0-9_]+`; the default is anything but `}`, and may be empty. What does not look like that stays. A value is not read again, and keys are not read. A variable that is not set or empty, without a default, is refused by name.
3. `datasets` must be an object, each entry an object with a text `store` that is not empty, and `config`, when given, an object; without it, it becomes `{}`. The first wrong entry is named.

Other sections and other keys stay. `config` belongs to the store: any JSON passes. (Core lets `"config": null` through; a library may refuse it.)

**Making the stores** has no cases, since it depends on the language. In core `store` is a module to import. In a library it is a name: it maps `@_linked/server/shapes/quadstores/RemoteDataset` to its own store of section 28, and offers a way to register others in code. An unknown name is refused with the entry and the name in the message, and an error of a store gets the name of its entry. Do not load code by the name in the file: whoever can write the file would run code. Warn about `graphs` in an entry, and about `ontologyGraph` or `shapeGraph` in a `config`: nothing reads them there.

**Where ontologies and shapes go** (`config.graph-targets`) is one setting of the process, from `LINKED_ONTOLOGY_GRAPH` and `LINKED_SHAPE_GRAPH`:

| Value | Meaning |
| --- | --- |
| not set, empty, `package` | a graph for each package |
| `default` | the default graph |
| an absolute IRI | one shared graph |

Refused are: another word, an IRI with a character that cannot stand in `<…>`, a portable graph name, a name that starts with `urn:x-arq:`, the name of a package's own graph (`…/pkg/<slug>/graph/ontology` or `/shapes`), and one shared graph for both.

## 30. Reading Turtle

**What needs it.** Only the ontology sync, and in it only two things: the body of an ontology graph, which is sent as N-Triples (section 31), and the class hierarchy a library may keep in memory (`subClassOf` in the cases). Everything else works on the text of the files: the hash is over their bytes, so an unchanged ontology needs no reader. Shapes never need one: a library writes that Turtle itself (section 22).

**What the data files use** is the feature `turtle.data`: `@prefix`, prefixed names and full IRIs, a name that is only a prefix (`ex:`), `a`, `;` and `,` (also a `;` too many), texts in `"…"` and `"""…"""` with escapes, `@language`, `^^` datatypes, numbers and booleans, comments, CR LF. Core's own file, `data/core.ttl`, uses less: no comments and no numbers. Nodes without a name (`[…]`, `(…)`, `_:x`; `turtle.blank-nodes`) are common in OWL. `turtle.other` is the rest of Turtle. With a complete parser of your platform, use that. A reader of your own must do `turtle.data` and `turtle.blank-nodes`, and refuse with an error what it does not know. Never skip it: a skipped triple is lost in the store.

The rules:

- Several files make one graph, in their order; a triple that is there twice counts once. Each file has its own prefixes and its own labels: `_:x` in two files is two nodes.
- The result is N-Triples, one triple on a line, in the order of the text. IRIs are written out, texts escape `\`, `"`, line ends and tabs as the cases show, the language is in small letters, and `xsd:string` is left out.
- Numbers keep their spelling: `-1.50` is `"-1.50"^^xsd:decimal`.
- Labels of nodes without a name are free, but may not clash between files. The cases number them in the order of the text; do the same before you compare.
- A file that is no Turtle is refused, and the whole package with it.

The bytes of this text are part of the envelopes of section 31. A library whose parser gives the triples in another order writes the same graph, but not the same bytes; compare as a set of lines then, and say so.

## 31. Syncing ontologies

Writes the data files of registered packages to a store as whole graphs, each only when its hash changed. The cases (`ontology-sync.*`) hold the registrations with their files, the state of the store, the options, and each envelope in order with its answer.

**The hash of a package** is the SHA-256, in lowercase hex, of `linked-ontology-sync/2\n` and the texts of its files, in the order of registration, joined with `\n`.

**A run**, with a graph for each package:

1. Read the files of all registered packages. One that cannot be read or parsed gives a warning; the package counts as `skipped` and its graph stays.
2. Send the select of all `OntologyGraph` records (`package`, `contentHash`, `packageHashes`) and that of `OntologySync` (`ontologyHash`). Data another mode left there is reported in one warning, never moved or deleted.
3. For each package with data, sorted by name (those of `packages`, when given): its graph is `{package IRI}/graph/ontology`. The same hash on the record means nothing to do, unless `force`.
4. Before the first write, try what the store infers from (below).
5. With a record, send `graph_replace` with the new `sources` and hash; without one, `graph_create` with `package` and `sources`. The content is `application/n-triples` (section 30). `sources` are the files without a leading `./` or `../`.
6. With `orphanScope: 'all'`, and no `packages`: drop the graphs whose record names a package that is not registered, sorted by IRI. Never a shared graph.

When a create answers `graph-exists`, send a replace; when that answers `graph-not-registered`, the graph holds data without a record: drop it as a `NamedGraph` and create it again. Any other failure ends the run. The answer is `written`, `skipped` and `pruned`, each sorted, and `target`. **The orphan sweep deletes data**; what section 24 says about it holds here too.

**One shared graph** holds every package. Its hash is that of `linked-ontology-shared/1\n` and a line `{package} {hash}` for each package, sorted by name and joined with `\n`; the lines are kept as `packageHashes`, `sources` are `{package}/{file}`. One change rebuilds all of it, in the order of the names. `packages` only limits what is reported. When one package cannot be read nothing is written, for a rebuild would drop its terms.

**The default graph** needs `replaceDefaultGraphTerms`, an operation of a SPARQL store that has no envelope. So a library that reaches its store with envelopes refuses this mode, as core does for such a store (`ontology-sync.default`). A store without graph queries is refused in the other two.

**What the store infers from** (`ontology-sync.probe`): the ontologies are of use only when the store finds instances of subclasses through these graphs. Core tries it once per store, before the first write, and again after a failure:

1. Read the `OntologyGraph` records with `modified`, and remove trials of `@_linked/inference-probe` older than five minutes.
2. Create two graphs under `{data root}/graph/import/` with names that contain a random token: the data in one, a subclass in the other.
3. Ask for the instance of that subclass. Only when it is not found, add another subclass in the default graph, with an update of the shape `ClassAxioms`, and ask for the instance of that one. Both asks read the graph with the instances.
4. Remove everything again, also after a failure. When the update itself was refused, there is nothing to take back from the default graph, so remove the two graphs. (Core leaves them behind.)

The outcome changes no write, only whether there is a warning. In the cases the token stands as `{token}`: put any lowercase letters and digits there, the same throughout one run. A library may leave the trial out as an option, but not by default.

## 32. Syncing shapes as graphs

The same for shapes (`shape-graphs.*`): the Turtle of section 22 instead of the envelopes of section 24. It works through a data server, which section 24 does not.

- **The graph of a package** is `{base}pkg/{slug}/graph/shapes`, its record a `ShapesGraph` with `package` and the source `data/shapes.ttl`. The content is the `text/turtle` of the package's shapes. The hash is that of `linked-shape-graph/1\n` and that text. Packages go sorted by name and the shapes of one by IRI, whatever the order of registration; both compare code units, as everywhere in these syncs, so `@…` and capitals come before small letters (`shape-graphs.package/order`).
- **The graph of the app** (`appShapes`, with a graph name and optionally a package) holds the shapes made for `contains` (section 21), which depend on everything that is registered. The built-in shapes have such properties as well, so the graph is never empty in practice. Without `appShapes` those shapes are not written.
- **Then the clean-up**: the hash read of section 24 for the shapes of these packages in the default graph, and for each row, sorted by IRI, a delete with `keepIncoming`. The graphs hold them now.
  A data server refuses that delete (400), so shapes an earlier sync left in the default graph have to be removed on the server itself.
- **`orphanScope: 'all'`** as in section 31; never the graph of the app.
- **One shared graph**: the texts of the packages, sorted by name, and the shapes made for `contains` last, joined with `\n`. The hash is that of `linked-shape-graph-shared/1\n` and the lines `{package} {hash}`, then an empty line and the hash of those last shapes. `packages` names all the graph is to hold: a package left out leaves the graph. There is no clean-up, only a warning.
- **The default graph** is the sync of section 24. It is also the way out when the store has no graph queries, or refuses the first with `unsupported-query-kind`; the answer then has `fallback`.
- A graph that exists without a record is an error here for the graph of a package; the shared graph is replaced as in section 31.

**Along the routing** (`routed-sync.*`): both syncs can run once for each store that should hold something.

| Graph | Goes to |
| --- | --- |
| the shapes of a package | the stores of its shapes, and that of `NodeShape` and `PropertyShape` |
| an ontology | the stores of its package's shapes, of each shape whose target class lies in one of its namespaces, and of the shapes that describe terms (target class `rdfs:Class`, `owl:Class`, `owl:Restriction`, `rdf:Property` and the three kinds of `owl:…Property`); without such shapes the default store |
| the shapes made for `contains` | the stores of the shapes that own through such a property, their subclasses included, and that of `NodeShape` |

The stores are run in the order of section 27, without a default store none is. One that fails is listed in `failed`, and the others go on. Then, with a graph for each package and unless `prune` is `false`, the records of every store are read again: the graph of a registered package that no longer goes to a store is dropped in the default store (`pruned`). In another store it stays and is reported (`leftovers`), since another app may use it there.

## 33. Shape catalogs

The registry holds one shape for an IRI. A host that serves several projects, or several versions of one, needs the same IRI with different properties side by side, so a query can work on a catalog instead (`catalogs.*`):

- **A catalog** is made once from shapes as data (section 21) and never changes. It holds those and core's built-in shapes. The built-in ones always come from the library: a given shape with such an IRI is ignored. Of two with one IRI the last counts.
- **It replaces the registry, whole.** A shape that is registered but not in the catalog is unknown in it; there is no falling back. Where both have an IRI, the catalog's properties count. Superclasses and the shapes of relations are looked up in the catalog too.
- **A query keeps the catalog it was made in**, whatever is active when it is changed, written or sent. Scopes can stand in scopes, the innermost counts, and one can name the registry. A scope ends with an error as well.
- **Nothing is registered within a catalog**; that is refused. The syncs read the registry and refuse to run in one.
- **The JSON names no catalog**, only IRIs. Who reads an envelope says which catalog to use, or the registry; else the active one is taken.
- **Routing** looks up the store in the catalog and calls it outside. A catalog holds data and no classes, so the store is found by IRI: the one the shape's IRI was given, registered or not, else that of the nearest shape it extends, a parent the catalog does not hold included, else the default (`catalogs.routing`).

How a catalog is chosen is up to the language: a scope, an argument, or a method of the catalog that starts a query. A scope must belong to the running thread **and** the running asynchronous task: a catalog that shows up in another request reads the wrong project's data. Core's scope is synchronous for that reason: what follows a wait is outside. Passing the catalog as a value is safest.
