# Cases

Generated from core by `npm run contract:update`; do not edit. 1460 cases. The JSON is indented here for reading; the exact bytes are the `wire` strings of `cases/`.

- [`shape.iri`](#shapeiri) The IRIs of shapes (3)
- [`shape.options`](#shapeoptions) Options of a shape (0)
- [`shape.cardinality`](#shapecardinality) Cardinality (0)
- [`shape.literal`](#shapeliteral) Literal properties and datatypes (0)
- [`shape.relation`](#shaperelation) Relations: value shape, class, both or neither (0)
- [`shape.node-kind`](#shapenode-kind) Node kinds (0)
- [`shape.owned`](#shapeowned) Owned values (0)
- [`shape.constraints`](#shapeconstraints) Value constraints (0)
- [`shape.display`](#shapedisplay) Names, order, groups and display hints (0)
- [`shape.lists`](#shapelists) List properties (4)
- [`shape.paths`](#shapepaths) Property paths (3)
- [`shape.inheritance`](#shapeinheritance) Inheritance: overrides may only narrow (15)
- [`shape.labels`](#shapelabels) Labels that are refused (2)
- [`shape.owned-refusals`](#shapeowned-refusals) Ownership needs a shape (1)
- [`select.fields`](#selectfields) Selecting paths (22)
- [`select.object`](#selectobject) Named fields (an object result) (7)
- [`select.subselect`](#selectsubselect) Sub-selects on a relation (25)
- [`select.class-relation`](#selectclass-relation) Relations that name a class instead of a shape (12)
- [`select.all`](#selectall) Selecting every property (9)
- [`select.inline-filter`](#selectinline-filter) Filters inside a selected path (`where` on a segment) (27)
- [`select.match`](#selectmatch) The nodes of a shape that no relation reaches (`match`) (11)
- [`select.shared-nodes`](#selectshared-nodes) Paths that must end at the same node (`as`, `matches`) (21)
- [`select.size`](#selectsize) Counting the values of a property (7)
- [`select.nested-paging`](#selectnested-paging) Sorting and paging inside a sub-select (14)
- [`select.cast`](#selectcast) Reading a relation as a sub-shape (`as`) (18)
- [`select.type`](#selecttype) The types of a node (`$type()`) (13)
- [`select.preload`](#selectpreload) Preloading what a component needs (8)
- [`select.target`](#selecttarget) Reading named nodes (37)
- [`select.paging`](#selectpaging) Limit and offset (8)
- [`select.sort`](#selectsort) Sorting (20)
- [`select.minus`](#selectminus) Leaving instances out (`minus`) (14)
- [`select.graphs`](#selectgraphs) Reading from named graphs (`from`) (9)
- [`select.builder`](#selectbuilder) Building a select from strings (14)
- [`select.combinations`](#selectcombinations) Features together (17)
- [`select.list-refusals`](#selectlist-refusals) What a list property cannot do (6)
- [`transactions`](#transactions) Queries that run in a store transaction (12)
- [`where.equals`](#whereequals) Equality (22)
- [`where.implicit-some`](#whereimplicit-some) A condition on a multi-valued path holds when some value meets it (7)
- [`where.compare`](#wherecompare) Comparison operators (21)
- [`where.one-of`](#whereone-of) Membership (15)
- [`where.logic`](#wherelogic) Combining conditions (44)
- [`where.quantifiers`](#wherequantifiers) Conditions on the members of a relation (40)
- [`where.quantifier-bare`](#wherequantifier-bare) Quantifiers without a condition, and filters before a later quantifier (11)
- [`where.outer`](#whereouter) Paths of the nodes around a member (`^`) (23)
- [`where.node-path`](#wherenode-path) Nodes compared with the end of a path (3)
- [`where.match`](#wherematch) Conditions on the nodes of a shape that no relation reaches (`match`) (12)
- [`where.quantifier-nesting`](#wherequantifier-nesting) Quantifiers inside quantifiers (13)
- [`where.quantifier-logic`](#wherequantifier-logic) Quantifiers combined with other conditions (20)
- [`where.cast`](#wherecast) Casts in conditions (14)
- [`where.existence`](#whereexistence) Having a value (7)
- [`where.terms`](#whereterms) Tests on the kind of term (7)
- [`where.size`](#wheresize) Conditions on the number of values (27)
- [`where.special-labels`](#wherespecial-labels) Labels that read like something else (3)
- [`context`](#context) Values that are known only when the query runs (47)
- [`expr.arithmetic`](#exprarithmetic) Arithmetic (18)
- [`expr.compare`](#exprcompare) Comparisons as values (11)
- [`expr.string`](#exprstring) Text (21)
- [`expr.date`](#exprdate) Dates (10)
- [`expr.null`](#exprnull) Missing values (6)
- [`expr.type`](#exprtype) Conversions and term functions (10)
- [`expr.hash`](#exprhash) Hashes (3)
- [`expr.functions`](#exprfunctions) Functions of `Expr` (18)
- [`expr.aggregates`](#expraggregates) Aggregates outside a grouping (10)
- [`expr.fields`](#exprfields) Computed fields (11)
- [`expr.where`](#exprwhere) Computed conditions (10)
- [`values.numbers`](#valuesnumbers) How numbers are written (12)
- [`values.strings`](#valuesstrings) How strings are written (10)
- [`values.dates`](#valuesdates) How dates are written (8)
- [`values.typed-literals`](#valuestyped-literals) Literals of any other datatype (12)
- [`values.booleans`](#valuesbooleans) Booleans (2)
- [`create`](#create) Creating nodes (24)
- [`create.nested`](#createnested) Creating nodes inside nodes (15)
- [`mutation.lists`](#mutationlists) List properties (14)
- [`update`](#update) Updating nodes (26)
- [`update.set-change`](#updateset-change) Adding to and removing from a multi-valued property (10)
- [`update.expression`](#updateexpression) Values computed from the stored ones (11)
- [`update.bulk`](#updatebulk) Updating many nodes (15)
- [`upsert`](#upsert) Create or update a node with a known id (8)
- [`delete`](#delete) Deleting nodes (21)
- [`delete.shapeless`](#deleteshapeless) Deleting nodes of unknown type (7)
- [`validation`](#validation) Data that does not fit its shape is refused when it is serialized (37)
- [`validation.patterns`](#validationpatterns) What a pattern matches: the rules of JavaScript (25)
- [`count`](#count) How many instances match (18)
- [`ask`](#ask) Whether something exists (16)
- [`group-by`](#group-by) Grouping and aggregates (45)
- [`group-by.refusals`](#group-byrefusals) What cannot be grouped (17)
- [`triples`](#triples) Reading triples without a shape (17)
- [`triples.terms`](#triplesterms) Which terms of a list occur (17)
- [`graph-queries`](#graph-queries) Changing named graphs and their records (30)
- [`fieldset`](#fieldset) Reusable selections (`FieldSet`) (16)
- [`fieldset.all`](#fieldsetall) Every property (6)
- [`fieldset.compose`](#fieldsetcompose) Composing selections (20)
- [`extensions.calls`](#extensionscalls) Functions and aggregates of a query extension (22)
- [`extensions.register`](#extensionsregister) What an extension may be called (7)
- [`fixtures.queries`](#fixturesqueries) The queries of core's own test suites (136)
- [`fixtures.counts`](#fixturescounts) The counts of core's own test suites (9)
- [`fixtures.asks`](#fixturesasks) The asks of core's own test suites (4)

## shape.iri

The IRIs of shapes.

Shown by `shapes.json`: `Article`, `Part`, `PressRelease`, `Article.title`, `Part.sku`.

#### `shape.iri/package`

A package of a scope.

```ts
Article.select()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article"
}
```

#### `shape.iri/own-root`

A package with a root of its own.

```ts
Part.select()
```

```json
{
  "v": "1.11",
  "shape": "https://acme.example.org/shape/acme-inventory/Part"
}
```

#### `shape.iri/explicit-name`

A shape named apart from its class.

```ts
PressReleaseShape.select()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/PressRelease"
}
```

## shape.options

Options of a shape.

Shown by `shapes.json`: `Topic`, `Section`, `Entry`, `Article`, `Part`.

## shape.cardinality

Cardinality.

Shown by `shapes.json`: `Entry.code`, `Article.title`, `Article.tags`, `PressRelease.contacts`.

## shape.literal

Literal properties and datatypes.

Shown by `shapes.json`: `Person.name`, `Person.birthDate`, `Person.isRealPerson`, `Metric.score`, `Metric.rating`, `Metric.views`, `Metric.count`, `Metric.joinedOn`, `Article.embargo`.

## shape.relation

Relations: value shape, class, both or neither.

Shown by `shapes.json`: `Person.bestFriend`, `Person.friends`, `Article.author`, `Article.topics`, `Article.license`.

## shape.node-kind

Node kinds.

Shown by `shapes.json`: `Article.sources`, `Article.location`, `Article.extra`, `Article.license`.

## shape.owned

Owned values.

Shown by `shapes.json`: `Article.sections`, `Section.subsections`, `Section`.

## shape.constraints

Value constraints.

Shown by `shapes.json`: `Entry.code`, `Article.status`, `Article.rating`, `Article.wordCount`, `Article.tags`, `Article.publishedOn`, `Article.license`, `Article.publisher`, `Route.aliases`.

## shape.display

Names, order, groups and display hints.

Shown by `shapes.json`: `Entry.code`, `Entry.createdAt`, `Entry.remarks`, `Article.sections`.

## shape.lists

List properties.

Shown by `shapes.json`: `Article.keywords`, `Article.contributors`, `Article.references`.

#### `shape.lists/with-shape`

A list takes no value shape.

```ts
class BadListShape extends Shape {
  @objectProperty({path: field('x1'), list: true, shape: Person})
  get items(): any {
    return null;
  }
}
linkedShape(BadListShape);
```

Refused (build): 

```text
The list property "items" cannot also declare `shape`: its value is one rdf:List it owns, and its members are literals or {id} references.
```

#### `shape.lists/with-datatype`

Nor a datatype.

```ts
class BadListDatatype extends Shape {
  @literalProperty({path: field('x2'), list: true, datatype: xsd.string})
  get items(): any {
    return null;
  }
}
linkedShape(BadListDatatype);
```

Refused (build): 

```text
The list property "items" cannot also declare `datatype`: its value is one rdf:List it owns, and its members are literals or {id} references.
```

#### `shape.lists/with-max-count`

Nor a maximum.

```ts
class BadListMaxCount extends Shape {
  @literalProperty({path: field('x3'), list: true, maxCount: 3})
  get items(): any {
    return null;
  }
}
linkedShape(BadListMaxCount);
```

Refused (build): 

```text
The list property "items" cannot also declare `maxCount`: its value is one rdf:List it owns, and its members are literals or {id} references.
```

#### `shape.lists/with-node-kind`

Nor a node kind.

```ts
class BadListNodeKind extends Shape {
  @linkedProperty({path: field('x4'), list: true, nodeKind: shacl.IRI})
  get items(): any {
    return null;
  }
}
linkedShape(BadListNodeKind);
```

Refused (build): 

```text
The list property "items" cannot also declare `nodeKind`: its value is one rdf:List it owns, and its members are literals or {id} references.
```

## shape.paths

Property paths.

Shown by `shapes.json`: `Route.iri`, `Route.prefixed`, `Route.sequence`, `Route.sequenceList`, `Route.alternative`, `Route.previous`, `Route.zeroOrMore`, `Route.oneOrMore`, `Route.zeroOrOne`, `Route.negated`, `Route.grouped`, `Route.bracketed`, `Route.structured`, `PathNode.friendName`.

#### `shape.paths/empty-step`

A step that is neither an IRI nor a prefixed name.

```ts
class BadPath extends Shape {
  @literalProperty({path: 'field:a/not an iri'})
  get bad(): any {
    return null;
  }
}
linkedShape(BadPath);
```

Refused (build): 

```text
Property path parse error at position 12: Unexpected character 'a' (input: "field:a/not an iri")
```

#### `shape.paths/no-iri`

A term that is no absolute IRI.

```ts
class RelativePath extends Shape {
  @literalProperty({path: {id: 'not an iri'}})
  get bad(): any {
    return null;
  }
}
linkedShape(RelativePath);
```

Refused (build): 

```text
Invalid property path step {"id":"not an iri"}: its IRI is empty or not safe to write. A step is a prefixed name (`ex:name`) or an absolute IRI (`{id: 'urn:x:name'}`, `<urn:x:name>` or `https://…`).
```

#### `shape.paths/unclosed`

An unclosed group.

```ts
class UnclosedPath extends Shape {
  @literalProperty({path: '(field:a/field:b'})
  get bad(): any {
    return null;
  }
}
linkedShape(UnclosedPath);
```

Refused (build): 

```text
Property path parse error at position 16: Expected ')' (input: "(field:a/field:b")
```

## shape.inheritance

Inheritance: overrides may only narrow.

Shown by `shapes.json`: `Employee`, `Employee.bestFriend`, `PressRelease`, `PressRelease.title`, `PressRelease.legacyId`, `Dog`.

#### `shape.inheritance/lower-min`

A lower minimum.

```ts
class LowerMin extends Section {
  @literalProperty({path: field('heading'), minCount: 0})
  get heading(): string {
    return '';
  }
}
linkedShape(LowerMin);
```

Refused (build): 

```text
Invalid override for LowerMin.heading: minCount cannot be lowered (1 -> 0).
```

#### `shape.inheritance/higher-max`

A higher maximum.

```ts
class HigherMax extends Person {
  @literalProperty({path: {id: 'https://example.org/props/name'}, maxCount: 2})
  get name(): string {
    return '';
  }
}
linkedShape(HigherMax);
```

Refused (build): 

```text
Invalid override for HigherMax.name: maxCount cannot be increased (1 -> 2).
```

#### `shape.inheritance/disallow-required`

Disallowing a property the parent requires.

```ts
class DisallowRequired extends Section {
  @disallowProperty
  get heading(): string {
    return '';
  }
}
linkedShape(DisallowRequired);
```

Refused (build): 

```text
Invalid override for DisallowRequired.heading: maxCount 0 is below the minCount 1 of Section, which requires the property. Make it optional in Section, or do not extend Section.
```

#### `shape.inheritance/disallow-required-above`

Disallowing a property a shape further up requires.

```ts
class PlainSection extends Section {}
linkedShape(PlainSection);
class DisallowRequiredAbove extends PlainSection {
  @disallowProperty
  get heading(): string {
    return '';
  }
}
linkedShape(DisallowRequiredAbove);
```

Refused (build): 

```text
Invalid override for DisallowRequiredAbove.heading: maxCount 0 is below the minCount 1 of Section, which requires the property. Make it optional in Section, or do not extend Section.
```

#### `shape.inheritance/max-below-min`

A maximum below the inherited minimum.

```ts
class MaxBelowMin extends Section {
  @literalProperty({path: field('heading'), maxCount: 0})
  get heading(): string {
    return '';
  }
}
linkedShape(MaxBelowMin);
```

Refused (build): 

```text
Invalid override for MaxBelowMin.heading: maxCount 0 is below the minCount 1 of Section, which requires the property. Make it optional in Section, or do not extend Section.
```

#### `shape.inheritance/min-above-max`

A minimum above the inherited maximum.

```ts
class MinAboveMax extends Section {
  @literalProperty({path: field('position'), minCount: 2})
  get position(): number {
    return null;
  }
}
linkedShape(MinAboveMax);
```

Refused (build): 

```text
Invalid override for MinAboveMax.position: minCount 2 is above the maxCount 1 of Section, which allows no more. Raise its maxCount in Section, or do not extend Section.
```

#### `shape.inheritance/require-disallowed`

Requiring a property a shape above disallows.

```ts
class WithoutPosition extends Section {
  @disallowProperty
  get position(): number {
    return null;
  }
}
linkedShape(WithoutPosition);
class RequireDisallowed extends WithoutPosition {
  @literalProperty({path: field('position'), minCount: 1})
  get position(): number {
    return null;
  }
}
linkedShape(RequireDisallowed);
```

Refused (build): 

```text
Invalid override for RequireDisallowed.position: minCount 1 is above the maxCount 0 of WithoutPosition, which disallows the property. Allow it in WithoutPosition, or do not extend WithoutPosition.
```

#### `shape.inheritance/other-datatype`

Another datatype.

```ts
class OtherDatatype extends Section {
  @literalProperty({path: field('position'), datatype: xsd.decimal})
  get position(): number {
    return null;
  }
}
linkedShape(OtherDatatype);
```

Refused (build): 

```text
Invalid override for OtherDatatype.position: datatype cannot change (http://www.w3.org/2001/XMLSchema#integer -> http://www.w3.org/2001/XMLSchema#decimal).
```

#### `shape.inheritance/other-path`

Another path.

```ts
class OtherPath extends Section {
  @literalProperty({path: field('otherHeading')})
  get heading(): string {
    return '';
  }
}
linkedShape(OtherPath);
```

Refused (build): 

```text
Invalid override for OtherPath.heading: path cannot change (https://example.org/field/heading -> https://example.org/field/otherHeading).
```

#### `shape.inheritance/other-shape`

A value shape that is no sub-shape.

```ts
class OtherShape extends Person {
  @objectProperty({path: {id: 'https://example.org/props/bestFriend'}, shape: Pet as any})
  get bestFriend(): any {
    return null;
  }
}
linkedShape(OtherShape);
```

Refused (build): 

```text
Invalid override for OtherShape.bestFriend: value shape https://linked.cm/shape/core/Pet is not https://linked.cm/shape/core/Person or a sub-shape of it.
```

#### `shape.inheritance/wider-kind`

A wider node kind.

```ts
class WiderKind extends Person {
  @linkedProperty({path: {id: 'https://example.org/props/name'}, nodeKind: shacl.IRIOrLiteral})
  get name(): string {
    return '';
  }
}
linkedShape(WiderKind);
```

Refused (build): 

```text
Invalid override for WiderKind.name: nodeKind cannot be widened (http://www.w3.org/ns/shacl#Literal -> http://www.w3.org/ns/shacl#IRIOrLiteral).
```

#### `shape.inheritance/not-owned`

Dropping ownership.

```ts
class NotOwned extends Section {
  @objectProperty({path: field('subsection'), shape: Section, contains: false})
  get subsections(): any {
    return null;
  }
}
linkedShape(NotOwned);
```

Refused (build): 

```text
Invalid override for NotOwned.subsections: contains cannot be dropped (the inherited property owns its values).
```

#### `shape.inheritance/list`

Turning a property into a list.

```ts
class NowAList extends Person {
  @literalProperty({path: {id: 'https://example.org/props/nickName'}, list: true})
  get nickNames(): string[] {
    return [];
  }
}
linkedShape(NowAList);
```

Refused (build): 

```text
Invalid override for NowAList.nickNames: a property that is not a list cannot become one (`list: true`).
```

#### `shape.inheritance/deactivate`

Deactivating an inherited property.

```ts
class Deactivates extends Person {
  @literalProperty({path: {id: 'https://example.org/props/hobby'}, deactivated: true})
  get hobby(): string {
    return '';
  }
}
linkedShape(Deactivates);
```

Refused (build): 

```text
Invalid override for Deactivates.hobby: an inherited active property cannot be deactivated (its constraints still apply to the sub-shape).
```

#### `shape.inheritance/same-path`

An inherited path under a new label.

```ts
class SamePath extends Person {
  @literalProperty({path: {id: 'https://example.org/props/hobby'}, maxCount: 1})
  get pastime(): string {
    return '';
  }
}
linkedShape(SamePath);
```

Refused (build): 

```text
Invalid override for SamePath.pastime: the path https://example.org/props/hobby is already declared as the inherited property 'hobby'; redeclare it under that label.
```

## shape.labels

Labels that are refused.

#### `shape.labels/dollar`

A label that starts with `$`.

```ts
class DollarLabel extends Shape {
  @literalProperty({path: field('x5')})
  get $price(): any {
    return null;
  }
}
linkedShape(DollarLabel);
```

Refused (build): 

```text
Property label '$price' is reserved: `$`-prefixed names are node metadata in queries (facts about the node, not shape fields). Rename the property; its RDF predicate can stay the same.
```

#### `shape.labels/and`

A label that is a combinator of the JSON (`and`, `or`, `not`).

```ts
class AndLabel extends Shape {
  @literalProperty({path: field('x6')})
  get and(): any {
    return null;
  }
}
linkedShape(AndLabel);
```

Refused (build): 

```text
Property label 'and' is reserved: `and`, `or` and `not` are the DSL-JSON condition combinators. Rename the property; its RDF predicate can stay the same.
```

## shape.owned-refusals

Ownership needs a shape.

#### `shape.owned-refusals/without-shape`

`contains` without a shape.

```ts
class OwnsNothing extends Shape {
  @objectProperty({path: field('x7'), contains: true})
  get parts(): any {
    return null;
  }
}
linkedShape(OwnsNothing);
```

Refused (build): 

```text
The contains property "parts" needs a `shape`: ownership follows the value shape to what it owns in turn. Declare the value's shape, or drop `contains` (a blank value is deleted through a blank-capable `nodeKind` without it).
```

## select.fields

Selecting paths.

#### `select.fields/none`

No selection at all: no `fields` key.

```ts
Person.select()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person"
}
```

#### `select.fields/literal`

One literal property.

```ts
Person.select((p) => p.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.fields/literal-array`

One property in a list is the same as one property.

```ts
Person.select((p) => [p.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.fields/literals`

Several properties, in the order they are written.

```ts
Person.select((p) => [p.hobby, p.name, p.birthDate, p.isRealPerson])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "hobby",
    "name",
    "birthDate",
    "isRealPerson"
  ]
}
```

#### `select.fields/literal-set`

A multi-valued literal.

```ts
Person.select((p) => p.nickNames)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "nickNames"
  ]
}
```

#### `select.fields/relation`

A single-valued relation.

```ts
Person.select((p) => p.bestFriend)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend"
  ]
}
```

#### `select.fields/relation-set`

A multi-valued relation.

```ts
Person.select((p) => p.friends)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends"
  ]
}
```

#### `select.fields/nested`

A path through a single-valued relation.

```ts
Person.select((p) => p.bestFriend.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.name"
  ]
}
```

#### `select.fields/nested-set`

A path through a multi-valued relation.

```ts
Person.select((p) => p.friends.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.name"
  ]
}
```

#### `select.fields/deep`

A path of four segments.

```ts
Person.select((p) => p.friends.bestFriend.bestFriend.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.bestFriend.bestFriend.name"
  ]
}
```

#### `select.fields/mixed`

Literals, relations and nested paths together.

```ts
Person.select((p) => [p.name, p.friends, p.bestFriend.name, p.friends.friends.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends",
    "bestFriend.name",
    "friends.friends.name"
  ]
}
```

#### `select.fields/same-relation`

Two paths through one relation stay two entries.

```ts
Person.select((p) => [p.bestFriend.name, p.bestFriend.hobby])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.name",
    "bestFriend.hobby"
  ]
}
```

#### `select.fields/duplicate`

A path selected twice is written twice.

```ts
Person.select((p) => [p.name, p.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "name"
  ]
}
```

#### `select.fields/subject`

The subject itself: the empty path.

```ts
Person.select((p) => [p, p.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "",
    "name"
  ]
}
```

Core cannot decode this itself: Property '' not found on shape 'Person' while resolving path ''

#### `select.fields/every-datatype`

Decimal, double, long, integer, date and a numeric set.

```ts
Metric.select((m) => [m.score, m.rating, m.views, m.count, m.joinedOn, m.scores])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "score",
    "rating",
    "views",
    "count",
    "joinedOn",
    "scores"
  ]
}
```

#### `select.fields/complex-paths`

A property with a complex path is still written by its label.

```ts
PathNode.select((n) => [n.friendName, n.contact, n.knownByName, n.reportNames, n.knowsChainNames, n.maybeKnownNames])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/PathNode",
  "fields": [
    "friendName",
    "contact",
    "knownByName",
    "reportNames",
    "knowsChainNames",
    "maybeKnownNames"
  ]
}
```

#### `select.fields/path-forms`

The same for every other path form.

```ts
Route.select((r) => [r.iri, r.prefixed, r.sequence, r.alternative, r.previous.iri, r.zeroOrMore, r.negated.previous, r.grouped, r.bracketed])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Route",
  "fields": [
    "iri",
    "prefixed",
    "sequence",
    "alternative",
    "previous.iri",
    "zeroOrMore",
    "negated.previous",
    "grouped",
    "bracketed"
  ]
}
```

#### `select.fields/list`

List properties are read as whole lists.

```ts
Article.select((a) => [a.keywords, a.contributors, a.references])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "keywords",
    "contributors",
    "references"
  ]
}
```

#### `select.fields/list-nested`

A list property at the end of a path.

```ts
Article.select((a) => a.related.keywords)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "related.keywords"
  ]
}
```

#### `select.fields/inherited`

Inherited and overridden properties are written by label.

```ts
PressReleaseShape.select((r) => [r.title, r.code, r.contacts, r.author.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/PressRelease",
  "fields": [
    "title",
    "code",
    "contacts",
    "author.name"
  ]
}
```

#### `select.fields/root-shape-properties`

`label` and `type` are inherited from the root shape.

```ts
SelectBuilder.from(Person).select(['label', 'type'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "label",
    "type"
  ]
}
```

#### `select.fields/empty-list`

An empty selection writes an empty list.

```ts
Person.select(() => [] as never[])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": []
}
```

Decoded and encoded again, core writes `{"v":"1.11","shape":"https://linked.cm/shape/core/Person"}`.

## select.object

Named fields (an object result).

#### `select.object/names`

The key becomes `customKey`.

```ts
Person.select((p) => ({title: p.name, pastime: p.hobby}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "title"
      }
    },
    {
      "hobby": {
        "customKey": "pastime"
      }
    }
  ]
}
```

#### `select.object/same-name`

The key is written even when it equals the label.

```ts
Person.select((p) => ({name: p.name}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ]
}
```

#### `select.object/nested`

On nested paths.

```ts
Person.select((p) => ({friendName: p.bestFriend.name, names: p.friends.name}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.name": {
        "customKey": "friendName"
      }
    },
    {
      "friends.name": {
        "customKey": "names"
      }
    }
  ]
}
```

#### `select.object/relation`

On a relation.

```ts
Person.select((p) => ({friend: p.bestFriend, all: p.friends}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": {
        "customKey": "friend"
      }
    },
    {
      "friends": {
        "customKey": "all"
      }
    }
  ]
}
```

#### `select.object/subject`

On the subject itself.

```ts
Person.select((p) => ({person: p, name: p.name}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "": {
        "customKey": "person"
      }
    },
    {
      "name": {
        "customKey": "name"
      }
    }
  ]
}
```

#### `select.object/key-order`

Fields keep the order they are written in.

```ts
Person.select((p) => ({z: p.name, a: p.hobby, m: p.birthDate}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "z"
      }
    },
    {
      "hobby": {
        "customKey": "a"
      }
    },
    {
      "birthDate": {
        "customKey": "m"
      }
    }
  ]
}
```

#### `select.object/unusual-keys`

Keys are free text.

```ts
Person.select((p) => ({'first name': p.name, 'größe': p.hobby, 'a.b': p.birthDate, '"q"': p.isRealPerson}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "first name"
      }
    },
    {
      "hobby": {
        "customKey": "größe"
      }
    },
    {
      "birthDate": {
        "customKey": "a.b"
      }
    },
    {
      "isRealPerson": {
        "customKey": "\"q\""
      }
    }
  ]
}
```

## select.subselect

Sub-selects on a relation.

#### `select.subselect/one`

One field.

```ts
Person.select((p) => p.friends.select((f) => f.name))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name"
      ]
    }
  ]
}
```

#### `select.subselect/list`

A list of fields.

```ts
Person.select((p) => p.friends.select((f) => [f.name, f.hobby]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby"
      ]
    }
  ]
}
```

#### `select.subselect/single-valued`

On a single-valued relation.

```ts
Person.select((p) => p.bestFriend.select((f) => [f.name, f.hobby]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby"
      ]
    }
  ]
}
```

#### `select.subselect/object`

Named fields.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, pastime: f.hobby})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "pastime"
          }
        }
      ]
    }
  ]
}
```

#### `select.subselect/named`

Under a name of its own.

```ts
Person.select((p) => ({circle: p.friends.select((f) => ({name: f.name}))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "circle",
        "fields": [
          {
            "name": {
              "customKey": "name"
            }
          }
        ]
      }
    }
  ]
}
```

#### `select.subselect/nested`

Three levels deep.

```ts
Person.select((p) =>
  p.friends.select((f) => f.bestFriend.select((b) => b.friends.select((x) => ({name: x.name, hobby: x.hobby})))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "bestFriend": [
            {
              "friends": [
                {
                  "name": {
                    "customKey": "name"
                  }
                },
                {
                  "hobby": {
                    "customKey": "hobby"
                  }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

#### `select.subselect/siblings`

Several sub-selects beside plain paths.

```ts
Person.select((p) => [p.name, p.friends.select((f) => ({name: f.name})), p.bestFriend.select((f) => [f.hobby])])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    },
    {
      "bestFriend": [
        "hobby"
      ]
    }
  ]
}
```

#### `select.subselect/nested-path-inside`

A nested path inside a sub-select.

```ts
Person.select((p) => p.friends.select((f) => [f.bestFriend.name, f.pets]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "bestFriend.name",
        "pets"
      ]
    }
  ]
}
```

#### `select.subselect/after-path`

On the last relation of a path.

```ts
Person.select((p) => p.bestFriend.friends.select((f) => [f.name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.friends": [
        "name"
      ]
    }
  ]
}
```

#### `select.subselect/empty`

Without fields it is the bare path.

```ts
Person.select((p) => p.friends.select(() => [] as never[]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends"
  ]
}
```

#### `select.subselect/absent-items`

Null and undefined items are left out.

```ts
Person.select((p) => p.friends.select((f) => [f.name, null, undefined, f.hobby]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby"
      ]
    }
  ]
}
```

#### `select.subselect/member-itself`

The member itself inside a sub-select.

```ts
Person.select((p) => p.friends.select((f) => ({friend: f, name: f.name})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "": {
            "customKey": "friend"
          }
        },
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    }
  ]
}
```

#### `select.subselect/across-packages`

A value shape named by package and name.

```ts
Article.select((a) => a.author.select((p) => [p.name, p.bestFriend.name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "author": [
        "name",
        "bestFriend.name"
      ]
    }
  ]
}
```

#### `select.subselect/subclass`

On a shape that narrows the relation.

```ts
Employee.select((e) => e.bestFriend.select((b) => ({name: b.name, dept: b.department})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Employee",
  "fields": [
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "department": {
            "customKey": "dept"
          }
        }
      ]
    }
  ]
}
```

#### `select.subselect/outer-path`

A property of the outer node as a field: a computed item.

```ts
Person.select((p) => p.friends.select((f) => [f.name, p.name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        {
          "value": {
            "@path": "^.name"
          }
        }
      ]
    }
  ]
}
```

#### `select.subselect/outer-computed`

Or in a computed field.

```ts
Person.select((p) => p.friends.select((f) => ({both: f.name.concat(p.name as any)})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "value": [
            "CONCAT",
            {
              "@path": "name"
            },
            {
              "@path": "^.name"
            }
          ],
          "customKey": "both"
        }
      ]
    }
  ]
}
```

#### `select.subselect/outer-named`

Under a name.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, of: p.name})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "value": {
            "@path": "^.name"
          },
          "customKey": "of"
        }
      ]
    }
  ]
}
```

#### `select.subselect/outer-through`

Through a relation to one node.

```ts
Person.select((p) => p.friends.select(() => ({mate: p.bestFriend.name})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "value": {
            "@path": "^.bestFriend.name"
          },
          "customKey": "mate"
        }
      ]
    }
  ]
}
```

#### `select.subselect/outer-two`

Two sub-selects out.

```ts
Person.select((p) => p.friends.select((f) => f.friends.select((g) => ({a: p.name, b: f.name, c: g.name}))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "friends": [
            {
              "value": {
                "@path": "^.^.name"
              },
              "customKey": "a"
            },
            {
              "value": {
                "@path": "^.name"
              },
              "customKey": "b"
            },
            {
              "name": {
                "customKey": "c"
              }
            }
          ]
        }
      ]
    }
  ]
}
```

#### `select.subselect/outer-relation`

A relation of the outer node: select it there.

```ts
Person.select((p) => p.friends.select((f) => [f.name, p.bestFriend]))
```

Refused (serialize): 

```text
A nested select cannot take 'bestFriend' of the select around it as a field. Select it there, next to the nested select; single-valued literals and expressions can be used here.
```

#### `select.subselect/outer-set`

Or several values.

```ts
Person.select((p) => p.friends.select((f) => [f.name, p.nickNames]))
```

Refused (serialize): 

```text
A nested select cannot take 'nickNames' of the select around it as a field. Select it there, next to the nested select; single-valued literals and expressions can be used here.
```

#### `select.subselect/outer-node`

Or the node itself.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, of: p})))
```

Refused (serialize): 

```text
A nested select cannot take a relation of the select around it as a field. Select it there, next to the nested select; single-valued literals and expressions can be used here.
```

#### `select.subselect/outer-size`

Or a number of values.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, n: p.friends.size()})))
```

Refused (serialize): 

```text
A nested select cannot take a relation of the select around it as a field. Select it there, next to the nested select; single-valued literals and expressions can be used here.
```

#### `select.subselect/twice`

One relation twice, under two names: two answers.

```ts
Person.select((p) => ({names: p.friends.select((f) => [f.name]), hobbies: p.friends.select((f) => [f.hobby])}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "names",
        "fields": [
          "name"
        ]
      }
    },
    {
      "friends": {
        "customKey": "hobbies",
        "fields": [
          "hobby"
        ]
      }
    }
  ]
}
```

#### `select.subselect/twice-filtered`

Each with a filter.

```ts
Person.select((p) => ({
  players: p.friends.where((f) => f.hobby.equals('Chess')).select((f) => [f.name]),
  others: p.friends.where((f) => f.hobby.equals('Jogging')).select((f) => [f.name]),
}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "players",
        "where": {
          "hobby": "Chess"
        },
        "whereIndex": 0,
        "fields": [
          "name"
        ]
      }
    },
    {
      "friends": {
        "customKey": "others",
        "where": {
          "hobby": "Jogging"
        },
        "whereIndex": 0,
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

## select.class-relation

Relations that name a class instead of a shape.

#### `select.class-relation/relation`

The relation itself.

```ts
Article.select((a) => [a.topics, a.mainTopic])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "topics",
    "mainTopic"
  ]
}
```

#### `select.class-relation/root-properties`

The members have the properties of the root shape.

```ts
Article.select((a) => [(a.topics as any).label, (a.mainTopic as any).label])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "topics.label",
    "mainTopic.label"
  ]
}
```

Core cannot decode this itself: Property 'topics' on shape 'Article' has no valueShape; cannot traverse further in path 'topics.label'

#### `select.class-relation/path`

Their own properties are read through a cast.

```ts
Article.select((a) => a.topics.as(Topic).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "topics.as(Topic).name"
  ]
}
```

#### `select.class-relation/path-single`

Also on a single-valued relation.

```ts
Article.select((a) => a.mainTopic.as(Topic).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "mainTopic.as(Topic).name"
  ]
}
```

#### `select.class-relation/subselect`

A sub-select writes the shape, since the property does not name it.

```ts
Article.select((a) => a.topics.as(Topic).select((t) => [t.name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "topics": {
        "shape": "https://linked.cm/shape/field-notes/Topic",
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.class-relation/subselect-root`

Without a cast the shape is the root shape.

```ts
Article.select((a) => a.topics.select((t) => [(t as any).label]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "topics": {
        "shape": "https://linked.cm/shape/core/Shape",
        "fields": [
          "label"
        ]
      }
    }
  ]
}
```

#### `select.class-relation/filter`

In an inline filter.

```ts
Article.select((a) => a.topics.as(Topic).where((t) => t.name.equals('Birds')).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "topics.as(Topic).name": {
        "where": {
          "as(Topic).name": "Birds"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.class-relation/quantifier`

In a quantifier.

```ts
Article.select((a) => a.title).where((a) => a.topics.as(Topic).some((t) => t.name.equals('Birds')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "topics.some": {
      "name": "Birds"
    }
  }
}
```

#### `select.class-relation/nested-quantifier`

Two levels of members.

```ts
Article.select((a) => a.title).where((a) => a.topics.as(Topic).some((t) => t.broader.every((b) => b.name.equals('Nature'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "topics.some": {
      "broader.every": {
        "name": "Nature"
      }
    }
  }
}
```

#### `select.class-relation/equals`

A member is this node.

```ts
Article.select((a) => a.title).where((a) => a.topics.equals(field('Topic1')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "topics.as(Shape).some": {
      "": {
        "@id": "https://example.org/field/Topic1"
      }
    }
  }
}
```

#### `select.class-relation/sort`

As a sort path.

```ts
Article.select((a) => a.title).orderBy((a) => a.topics.as(Topic).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "sortBy": [
    {
      "topics.as(Topic).name": "ASC"
    }
  ]
}
```

#### `select.class-relation/own-property`

Their own properties are not known without a cast.

```ts
Article.select((a) => a.topics.name)
```

Refused (serialize): 

```text
shape.name is accessed in a query, but it does not have a @linkedProperty decorator. Queries can only access decorated get/set methods (@objectProperty / @literalProperty).
```

## select.all

Selecting every property.

#### `select.all/shape`

`selectAll()` writes own, then inherited, then root properties, one per label.

```ts
Person.selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "bestFriend",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `select.all/subclass`

Overridden properties appear once, in the subclass position.

```ts
Employee.selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Employee",
  "fields": [
    "name",
    "bestFriend",
    "department",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `select.all/three-levels`

Over three levels of inheritance.

```ts
PressReleaseShape.selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/PressRelease",
  "fields": [
    "title",
    "contacts",
    "legacyId",
    "status",
    "rating",
    "wordCount",
    "tags",
    "published",
    "publishedOn",
    "updatedAt",
    "embargo",
    "author",
    "sections",
    "related",
    "topics",
    "mainTopic",
    "license",
    "publisher",
    "sources",
    "location",
    "extra",
    "keywords",
    "contributors",
    "references",
    "code",
    "createdAt",
    "remarks",
    "label",
    "type"
  ]
}
```

#### `select.all/builder`

On the builder.

```ts
SelectBuilder.from(Metric).selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "score",
    "rating",
    "views",
    "count",
    "joinedOn",
    "scores",
    "label",
    "type"
  ]
}
```

#### `select.all/relation`

On a single-valued relation.

```ts
Person.select((p) => p.bestFriend.selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    }
  ]
}
```

#### `select.all/relation-set`

On a multi-valued relation.

```ts
Person.select((p) => p.friends.selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    }
  ]
}
```

#### `select.all/cast`

On a cast.

```ts
Person.select((p) => p.pets.as(Dog).selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pets": {
        "shape": "https://linked.cm/shape/core/Dog",
        "fields": [
          "guardDogLevel",
          "bestFriend",
          "label",
          "type"
        ]
      }
    }
  ]
}
```

#### `select.all/filtered`

On a filtered relation.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0,
        "fields": [
          "name",
          "hobby",
          "nickNames",
          "birthDate",
          "isRealPerson",
          "bestFriend",
          "friends",
          "pets",
          "firstPet",
          "pluralTestProp",
          "label",
          "type"
        ]
      }
    }
  ]
}
```

#### `select.all/no-properties`

On a shape with only one property.

```ts
Part.selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://acme.example.org/shape/acme-inventory/Part",
  "fields": [
    "sku",
    "label",
    "type"
  ]
}
```

## select.inline-filter

Filters inside a selected path (`where` on a segment).

#### `select.inline-filter/relation`

Keep some members.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/then-path`

And read a property of those.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/second-segment`

`whereIndex` counts segments from 0.

```ts
Person.select((p) => p.bestFriend.friends.where((f) => f.name.equals('Moa')).hobby)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.friends.hobby": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 1
      }
    }
  ]
}
```

#### `select.inline-filter/first-of-three`

A filter on the first of three segments.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).bestFriend.hobby)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.bestFriend.hobby": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/subselect`

With a sub-select.

```ts
Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).select((f) => [f.name, f.hobby]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "hobby": "Chess"
        },
        "whereIndex": 0,
        "fields": [
          "name",
          "hobby"
        ]
      }
    }
  ]
}
```

#### `select.inline-filter/nested-subselects`

Filters at two levels of sub-selects.

```ts
Person.select((p) =>
  p.friends
    .where((f) => f.name.equals('Moa'))
    .select((f) => [f.name, f.friends.where((g) => g.name.equals('Jinx')).select((g) => ({hobby: g.hobby}))]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0,
        "fields": [
          "name",
          {
            "friends": {
              "where": {
                "name": "Jinx"
              },
              "whereIndex": 0,
              "fields": [
                {
                  "hobby": {
                    "customKey": "hobby"
                  }
                }
              ]
            }
          }
        ]
      }
    }
  ]
}
```

#### `select.inline-filter/named`

Under a name.

```ts
Person.select((p) => ({moas: p.friends.where((f) => f.name.equals('Moa'))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "moas",
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/and`

Several conditions.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa').and(f.hobby.equals('Jogging'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "name": "Moa",
          "hobby": "Jogging"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/expression`

A computed condition.

```ts
Person.select((p) => p.friends.where((f) => f.name.strlen().gt(3)).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": [
          ">",
          [
            "STRLEN",
            {
              "@path": "name"
            }
          ],
          3
        ],
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/quantifier`

A quantifier on the member.

```ts
Person.select((p) => p.friends.where((f) => f.friends.some((g) => g.name.equals('Moa'))).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "friends.some": {
            "name": "Moa"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/literal`

On a single-valued literal: the value itself has the empty path.

```ts
Person.select((p) => p.hobby.where((h) => h.equals('Jogging')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "where": {
          "": "Jogging"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/literal-nested`

On a literal at the end of a path.

```ts
Person.select((p) => p.bestFriend.hobby.where((h) => h.equals('Jogging')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.hobby": {
        "where": {
          "": "Jogging"
        },
        "whereIndex": 1
      }
    }
  ]
}
```

#### `select.inline-filter/member-itself`

Comparing the member itself.

```ts
Person.select((p) => p.friends.where((f) => f.equals(entity('p2'))).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "": {
            "@id": "linked://tmp/entities/p2"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/member-one-of`

The member is one of several.

```ts
Person.select((p) => p.friends.where((f) => f.oneOf([entity('p2'), entity('p3')])).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "": {
            "oneOf": [
              {
                "@id": "linked://tmp/entities/p2"
              },
              {
                "@id": "linked://tmp/entities/p3"
              }
            ]
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/count`

The size of a filtered relation counts what the filter keeps.

```ts
Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count",
        "where": {
          "hobby": "Chess"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/twice`

One filter per path.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).friends.where((f) => f.name.equals('Jinx')))
```

Refused (serialize): 

```text
You cannot call where() from within a where() clause. Consider using some() or every() instead
```

#### `select.inline-filter/not-a-condition`

The callback must return a condition.

```ts
Person.select((p) => p.friends.where((f) => f.name as never))
```

Refused (serialize): 

```text
Not a condition: `name` states no datatype. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `select.inline-filter/count-named`

A filtered count beside one of all members.

```ts
Person.select((p) => ({all: p.friends.size(), moas: p.friends.where((f) => f.name.equals('Moa')).size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count",
        "customKey": "all"
      }
    },
    {
      "friends": {
        "aggregation": "count",
        "customKey": "moas",
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/count-second-segment`

The size of a filtered relation further on.

```ts
Person.select((p) => p.bestFriend.friends.where((f) => f.name.equals('Moa')).size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.friends": {
        "aggregation": "count",
        "where": {
          "name": "Moa"
        },
        "whereIndex": 1
      }
    }
  ]
}
```

#### `select.inline-filter/count-first-segment`

A filter before the relation that is counted.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).friends.size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.friends": {
        "aggregation": "count",
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/count-subselect`

A filtered count in a sub-select.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, moas: f.friends.where((g) => g.name.equals('Moa')).size()})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "friends": {
            "aggregation": "count",
            "customKey": "moas",
            "where": {
              "name": "Moa"
            },
            "whereIndex": 0
          }
        }
      ]
    }
  ]
}
```

#### `select.inline-filter/boolean-property`

A boolean property among the conditions.

```ts
Person.select((p) => p.friends.where((f) => f.isRealPerson.and(f.name.equals('Moa'))).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": [
          "and",
          {
            "@path": "isRealPerson"
          },
          [
            "=",
            {
              "@path": "name"
            },
            "Moa"
          ]
        ],
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/outer-path`

A path of the outer node in the filter.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals(p.name)).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "name": {
            "@path": "^.name"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/outer-subselect`

Before a sub-select.

```ts
Person.select((p) => p.friends.where((f) => f.hobby.equals(p.hobby)).select((f) => [f.name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "hobby": {
            "@path": "^.hobby"
          }
        },
        "whereIndex": 0,
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.inline-filter/outer-nested`

In a sub-select: one node out and two.

```ts
Person.select((p) => p.friends.select((f) => [f.friends.where((g) => g.name.equals(p.name).or(g.name.equals(f.name))).name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "friends.name": {
            "where": {
              "or": [
                {
                  "name": {
                    "@path": "^.^.name"
                  }
                },
                {
                  "name": {
                    "@path": "^.name"
                  }
                }
              ]
            },
            "whereIndex": 0
          }
        }
      ]
    }
  ]
}
```

#### `select.inline-filter/outer-count`

The number of values that fit.

```ts
Person.select((p) => ({n: p.friends.where((f) => f.hobby.equals(p.hobby)).size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count",
        "customKey": "n",
        "where": {
          "hobby": {
            "@path": "^.hobby"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.inline-filter/computed`

A filter in a computed value.

```ts
Person.select((p) => ({len: p.hobby.where((h) => h.equals('Go')).strlen()}))
```

Refused (serialize): 

```text
The inline filter on "hobby" cannot be used in a condition or a computed value: it filters selected fields only. State the filter as a condition, such as `p.hobby.some((m) => …)` on a relation.
```

## select.match

The nodes of a shape that no relation reaches (`match`).

#### `select.match/subselect`

Their fields.

```ts
Person.select((p) => ({articles: Article.match((a) => a.author.equals(p)).select((a) => [a.title])}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article)": {
        "customKey": "articles",
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0,
        "fields": [
          "title"
        ]
      }
    }
  ]
}
```

#### `select.match/unnamed`

Without a name.

```ts
Person.select((p) => [p.name, Article.match((a) => a.author.equals(p)).select((a) => [a.title])])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "match(Article)": {
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0,
        "fields": [
          "title"
        ]
      }
    }
  ]
}
```

#### `select.match/property`

One property.

```ts
Person.select((p) => Article.match((a) => a.author.equals(p)).title)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article).title": {
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.match/nodes`

The nodes themselves.

```ts
Person.select((p) => ({articles: Article.match((a) => a.author.equals(p)) as any}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article)": {
        "customKey": "articles",
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.match/all`

Without a condition: every node.

```ts
Person.select(() => ({articles: Article.match().select((a) => [a.title])}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article)": {
        "customKey": "articles",
        "fields": [
          "title"
        ]
      }
    }
  ]
}
```

#### `select.match/size`

Their number.

```ts
Person.select((p) => ({n: Article.match((a) => a.author.equals(p)).size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article)": {
        "aggregation": "count",
        "customKey": "n",
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.match/size-all`

The number of all.

```ts
Person.select(() => ({n: Article.match().size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article)": {
        "aggregation": "count",
        "customKey": "n"
      }
    }
  ]
}
```

#### `select.match/paging`

Sorted and paged.

```ts
Person.select((p) => ({articles: Article.match((a) => a.author.equals(p)).select((a) => [a.title]).orderBy((a: any) => a.title).limit(2)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "match(Article)": {
        "customKey": "articles",
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0,
        "limit": 2,
        "orderBy": [
          {
            "title": "ASC"
          }
        ],
        "fields": [
          "title"
        ]
      }
    }
  ]
}
```

#### `select.match/nested`

In a sub-select.

```ts
Person.select((p) =>
  p.friends.select((f) => ({articles: Article.match((a) => a.author.equals(f).and(a.title.equals(p.name))).select((a) => [a.title])})),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "match(Article)": {
            "customKey": "articles",
            "where": {
              "author": {
                "@path": "^"
              },
              "title": {
                "@path": "^.^.name"
              }
            },
            "whereIndex": 0,
            "fields": [
              "title"
            ]
          }
        }
      ]
    }
  ]
}
```

#### `select.match/sort`

As a sort key.

```ts
Person.select((p) => p.name).orderBy((p) => Article.match((a) => a.author.equals(p)).title as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "match(Article).title": {
        "direction": "ASC",
        "where": {
          "author": {
            "@path": "^"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.match/outside`

Outside the callback of a query.

```ts
Article.match((a) => a.title.equals('Dikes'))
```

Refused (build): 

```text
Article.match() is a set inside another query's callback, as in `District.select((d) => ({shops: Shop.match((s) => s.location.within(d.boundary)).select((s) => s.name)}))`. On its own, use `.select()` and `.where()`.
```

## select.shared-nodes

Paths that must end at the same node (`as`, `matches`).

#### `select.shared-nodes/texts`

Two properties with one value.

```ts
Person.select((p) => [p.name, p.bestFriend.hobby.as('hobby'), p.hobby.as('hobby')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    "name",
    {
      "bestFriend.hobby": {
        "sharedAs": "hobby"
      }
    },
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `select.shared-nodes/matches`

`matches` names a path after another.

```ts
Person.select((p) => {
  const hobby = p.bestFriend.hobby.as('hobby');
  return [p.name, hobby, p.hobby.matches(hobby)];
})
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    "name",
    {
      "bestFriend.hobby": {
        "sharedAs": "hobby"
      }
    },
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `select.shared-nodes/through-set`

One of them of several nodes.

```ts
Person.select((p) => [p.name, p.friends.hobby.as('hobby'), p.hobby.as('hobby')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    "name",
    {
      "friends.hobby": {
        "sharedAs": "hobby"
      }
    },
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `select.shared-nodes/labels`

In a list of labels.

```ts
Person.select(['name', {path: 'bestFriend.hobby', as: 'hobby'}, {path: 'hobby', as: 'hobby'}] as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    "name",
    {
      "bestFriend.hobby": {
        "sharedAs": "hobby"
      }
    },
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `select.shared-nodes/named`

With names in the answer.

```ts
Person.select((p) => ({theirs: p.bestFriend.hobby.as('hobby'), own: p.hobby.as('hobby')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "bestFriend.hobby": {
        "customKey": "theirs",
        "sharedAs": "hobby"
      }
    },
    {
      "hobby": {
        "customKey": "own",
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `select.shared-nodes/relations`

Relations.

```ts
Person.select((p) => [p.friends.as('mate'), p.bestFriend.as('mate')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "friends": {
        "sharedAs": "mate"
      }
    },
    {
      "bestFriend": {
        "sharedAs": "mate"
      }
    }
  ]
}
```

#### `select.shared-nodes/subselect`

With fields of the node.

```ts
Person.select((p) => [p.friends.as('mate').select((f) => [f.name]), p.bestFriend.as('mate')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "friends": {
        "sharedAs": "mate",
        "fields": [
          "name"
        ]
      }
    },
    {
      "bestFriend": {
        "sharedAs": "mate"
      }
    }
  ]
}
```

#### `select.shared-nodes/filtered`

With a filter.

```ts
Person.select((p) => [p.friends.where((f) => f.name.equals('Moa')).as('mate'), p.bestFriend.as('mate')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "friends": {
        "sharedAs": "mate",
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    },
    {
      "bestFriend": {
        "sharedAs": "mate"
      }
    }
  ]
}
```

#### `select.shared-nodes/nested`

Across a sub-select.

```ts
Person.select((p) => [p.hobby.as('hobby'), p.friends.select((f) => [f.hobby.as('hobby')])])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    },
    {
      "friends": [
        {
          "hobby": {
            "sharedAs": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.shared-nodes/set`

A set of texts.

```ts
Person.select((p) => [p.nickNames.as('nick'), p.friends.name.as('nick')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "nickNames": {
        "sharedAs": "nick"
      }
    },
    {
      "friends.name": {
        "sharedAs": "nick"
      }
    }
  ]
}
```

#### `select.shared-nodes/set-matches`

`matches` by the name; on one text that is the regular expression.

```ts
Person.select((p) => [p.name.as('nick'), p.nickNames.matches('nick')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    {
      "name": {
        "sharedAs": "nick"
      }
    },
    {
      "nickNames": {
        "sharedAs": "nick"
      }
    }
  ]
}
```

#### `select.shared-nodes/one`

A name only one path has is written too.

```ts
Person.select((p) => [p.name, p.hobby.as('hobby')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes"
  ],
  "fields": [
    "name",
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `select.shared-nodes/with-min`

`requires` has the names in a fixed order.

```ts
Person.select((p) => ({a: p.hobby.as('hobby'), b: p.bestFriend.hobby.as('hobby'), first: p.friends.name.min()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "min",
    "sharedNodes"
  ],
  "fields": [
    {
      "hobby": {
        "customKey": "a",
        "sharedAs": "hobby"
      }
    },
    {
      "bestFriend.hobby": {
        "customKey": "b",
        "sharedAs": "hobby"
      }
    },
    {
      "value": [
        "min",
        {
          "@path": "friends.name"
        }
      ],
      "customKey": "first"
    }
  ]
}
```

#### `select.shared-nodes/grouped`

Beside a group.

```ts
Person.select((p) => ({hobby: p.hobby.as('hobby'), mates: p.bestFriend.hobby.as('hobby'), n: Expr.count()})).groupBy('hobby', 'mates')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "sharedNodes",
    "groupBy"
  ],
  "fields": [
    {
      "hobby": {
        "customKey": "hobby",
        "sharedAs": "hobby"
      }
    },
    {
      "bestFriend.hobby": {
        "customKey": "mates",
        "sharedAs": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "groupBy": [
    "hobby",
    "mates"
  ]
}
```

#### `select.shared-nodes/in-condition`

In a condition the name is not written.

```ts
Person.select((p) => p.name).where((p) => p.hobby.as('hobby').equals('Go'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "hobby": "Go"
  }
}
```

#### `select.shared-nodes/onwards`

A path that goes on from the named end.

```ts
Person.select((p) => [(p.friends.as('mate') as any).name, p.bestFriend.as('mate')])
```

Refused (serialize): 

```text
.as('mate') names the end of a path, and this field goes on from it. Select the named path itself, with .select() for its fields: `p.friends.as('x').select((f) => f.name)`.
```

#### `select.shared-nodes/subject`

The subject has no path to name.

```ts
Person.select((p) => [(p as any).as('me'), p.name])
```

Refused (serialize): 

```text
.as('me') names the end of a path; the subject of the query has none.
```

#### `select.shared-nodes/empty-name`

An empty name.

```ts
Person.select((p) => [p.hobby.as('')])
```

Refused (serialize): 

```text
.as('…') needs a name: the paths of a select named alike end at the same node.
```

#### `select.shared-nodes/matches-unnamed`

`matches` with a path that has no name.

```ts
Person.select((p) => [p.hobby, p.hobby.matches(p.bestFriend.hobby as any)])
```

Refused (serialize): 

```text
.matches(path) needs a named path: `const hobby = p.bestFriend.hobby.as('hobby')`, then `p.hobbies.matches(hobby)`.
```

#### `select.shared-nodes/count`

A count cannot hold them.

```ts
Person.select((p) => [p.hobby.as('hobby'), p.bestFriend.hobby.as('hobby')]).count()
```

Refused (send): 

```text
This select has paths that end at one node (.as('hobby')), which a count or an existence test cannot hold. Compare them in its `.where(…)` instead.
```

#### `select.shared-nodes/exists`

Nor can an ask.

```ts
Person.select((p) => [p.hobby.as('hobby'), p.bestFriend.hobby.as('hobby')]).exists()
```

Refused (send): 

```text
This select has paths that end at one node (.as('hobby')), which a count or an existence test cannot hold. Compare them in its `.where(…)` instead.
```

## select.size

Counting the values of a property.

#### `select.size/relation`

Of a relation.

```ts
Person.select((p) => p.friends.size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count"
      }
    }
  ]
}
```

#### `select.size/literal`

Of a multi-valued literal.

```ts
Person.select((p) => p.nickNames.size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "nickNames": {
        "aggregation": "count"
      }
    }
  ]
}
```

#### `select.size/nested`

At the end of a path.

```ts
Person.select((p) => p.friends.friends.size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.friends": {
        "aggregation": "count"
      }
    }
  ]
}
```

#### `select.size/named`

Under a name.

```ts
Person.select((p) => ({numFriends: p.friends.size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count",
        "customKey": "numFriends"
      }
    }
  ]
}
```

#### `select.size/subselect`

Inside a sub-select.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, numFriends: f.friends.size()})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "friends": {
            "aggregation": "count",
            "customKey": "numFriends"
          }
        }
      ]
    }
  ]
}
```

#### `select.size/two`

Two counts in one select.

```ts
Person.select((p) => ({friends: p.friends.size(), nicks: p.nickNames.size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count",
        "customKey": "friends"
      }
    },
    {
      "nickNames": {
        "aggregation": "count",
        "customKey": "nicks"
      }
    }
  ]
}
```

#### `select.size/label`

A label given with `.as()` does not reach the wire.

```ts
Person.select((p) => p.friends.size().as('howMany'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count"
      }
    }
  ]
}
```

## select.nested-paging

Sorting and paging inside a sub-select.

#### `select.nested-paging/limit`

Limit.

```ts
Person.select((p) => p.friends.select((f) => f.name).limit(3))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "limit": 3,
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/limit-offset`

Limit and offset.

```ts
Person.select((p) => p.friends.select((f) => [f.name]).limit(3).offset(6))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "limit": 3,
        "offset": 6,
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/order-label`

Order by a label, ascending unless stated.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy('name'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "orderBy": [
          {
            "name": "ASC"
          }
        ],
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/order-direction`

Descending.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy('hobby', 'DESC'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "orderBy": [
          {
            "hobby": "DESC"
          }
        ],
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/order-list`

Several labels, one direction.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy(['hobby', 'name'], 'DESC'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "orderBy": [
          {
            "hobby": "DESC"
          },
          {
            "name": "DESC"
          }
        ],
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/order-callback`

By a callback.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => f.birthDate, 'DESC'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "orderBy": [
          {
            "birthDate": "DESC"
          }
        ],
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/order-callback-list`

By a callback with several keys.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => [f.hobby, f.name]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "orderBy": [
          {
            "hobby": "ASC"
          },
          {
            "name": "ASC"
          }
        ],
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/everything`

Filter, sort, page, name and fields: the full key order of an entry.

```ts
Person.select((p) => ({
  top: p.friends
    .where((f) => f.hobby.equals('Chess'))
    .select((f) => ({name: f.name, friends: f.friends.size()}))
    .orderBy('name', 'DESC')
    .limit(5)
    .offset(10),
}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "top",
        "where": {
          "hobby": "Chess"
        },
        "whereIndex": 0,
        "limit": 5,
        "offset": 10,
        "orderBy": [
          {
            "name": "DESC"
          }
        ],
        "fields": [
          {
            "name": {
              "customKey": "name"
            }
          },
          {
            "friends": {
              "aggregation": "count",
              "customKey": "friends"
            }
          }
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/two-levels`

At two levels.

```ts
Person.select((p) =>
  p.friends.select((f) => [f.name, f.friends.select((g) => g.name).orderBy('name').limit(2)]).limit(4),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "limit": 4,
        "fields": [
          "name",
          {
            "friends": {
              "limit": 2,
              "orderBy": [
                {
                  "name": "ASC"
                }
              ],
              "fields": [
                "name"
              ]
            }
          }
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/zero`

A limit of 0 is written.

```ts
Person.select((p) => p.friends.select((f) => f.name).limit(0))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "limit": 0,
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `select.nested-paging/order-path`

Sorting by a path of several steps.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => f.bestFriend.name))
```

Refused (serialize): 

```text
orderBy: a nested select sorts by the member's own properties, and "bestFriend.name" is a path of another node. Use one property of the callback's own argument.
```

#### `select.nested-paging/order-filtered`

Sorting by a filtered path.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy((f) => f.friends.where((g) => g.name.equals('Moa')) as never))
```

Refused (serialize): 

```text
The inline filter on "friends" cannot be used in the orderBy of a nested select: it filters selected fields only. State the filter as a condition, such as `p.friends.some((m) => …)` on a relation.
```

#### `select.nested-paging/order-outer`

Sorting by a property of the outer node.

```ts
Person.select((p) => p.friends.select((f) => f.name).orderBy(() => p.name))
```

Refused (serialize): 

```text
orderBy: a nested select sorts by the member's own properties, not by one of the select around it
```

#### `select.nested-paging/limit-negative`

A limit below 0.

```ts
Person.select((p) => p.friends.select((f) => f.name).limit(-1))
```

Refused (serialize): 

```text
limit must be an integer of 0 or more; got -1.
```

## select.cast

Reading a relation as a sub-shape (`as`).

#### `select.cast/set`

On a multi-valued relation: `as(…)` is a segment of the path.

```ts
Person.select((p) => p.pets.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "pets.as(Dog).guardDogLevel"
  ]
}
```

#### `select.cast/single`

On a single-valued relation.

```ts
Person.select((p) => p.firstPet.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "firstPet.as(Dog).guardDogLevel"
  ]
}
```

#### `select.cast/inherited-property`

A property the declared shape has too needs no cast segment.

```ts
Person.select((p) => p.pets.as(Dog).bestFriend)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "pets.bestFriend"
  ]
}
```

#### `select.cast/same-shape`

A cast to the shape the relation has.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.as(Person).name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.name": "Moa"
  }
}
```

#### `select.cast/behind-set`

On a relation of a relation, both with several values.

```ts
Article.select((a) => a.title).where((a) => a.related.topics.as(Topic).some((t: any) => t.name.equals('Birds')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "related.topics.some": {
      "name": "Birds"
    }
  }
}
```

#### `select.cast/alone`

A cast without a property is only the relation.

```ts
Person.select((p) => p.pets.as(Dog))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "pets"
  ]
}
```

#### `select.cast/nested`

In the middle of a path.

```ts
Person.select((p) => p.bestFriend.firstPet.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.firstPet.as(Dog).guardDogLevel"
  ]
}
```

#### `select.cast/to-employee`

The segment names the shape that declares the property.

```ts
Person.select((p) => p.friends.as(Employee).department)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.as(Employee).department"
  ]
}
```

#### `select.cast/declaring-shape`

Cast two levels down, read a property of the level between: the segment names that level.

```ts
Notice.select((n) => n.entries.as(PressReleaseShape).status)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "entries.as(Article).status"
  ]
}
```

#### `select.cast/deeper-shape`

Cast to a sub-shape, read a property it declares.

```ts
Article.select((a) => a.related.as(PressReleaseShape).contacts)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "related.as(PressRelease).contacts"
  ]
}
```

#### `select.cast/unrelated-base`

Cast to a shape the declared one does not extend.

```ts
Article.select((a) => a.license.as(Topic).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "license.as(Topic).name"
  ]
}
```

#### `select.cast/subselect`

With a sub-select: the shape is written in the entry.

```ts
Person.select((p) => p.pets.as(Dog).select((d) => [d.guardDogLevel, d.bestFriend]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pets": {
        "shape": "https://linked.cm/shape/core/Dog",
        "fields": [
          "guardDogLevel",
          "bestFriend"
        ]
      }
    }
  ]
}
```

#### `select.cast/subselect-empty`

An empty sub-select is the bare relation: the cast is gone.

```ts
Person.select((p) => p.pets.as(Dog).select(() => []))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "pets"
  ]
}
```

#### `select.cast/subselect-empty-limit`

Also beside a limit.

```ts
Person.select((p) => p.pets.as(Dog).select(() => []).limit(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pets": {
        "limit": 2
      }
    }
  ]
}
```

#### `select.cast/subselect-named`

Named.

```ts
Person.select((p) => ({dogs: p.pets.as(Dog).select((d) => ({level: d.guardDogLevel}))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pets": {
        "shape": "https://linked.cm/shape/core/Dog",
        "customKey": "dogs",
        "fields": [
          {
            "guardDogLevel": {
              "customKey": "level"
            }
          }
        ]
      }
    }
  ]
}
```

#### `select.cast/filter`

With an inline filter.

```ts
Person.select((p) => p.pets.as(Dog).where((d) => d.guardDogLevel.gt(2)).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pets.as(Dog).guardDogLevel": {
        "where": {
          "as(Dog).guardDogLevel": {
            ">": 2
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.cast/filter-then-subselect`

With a filter and a sub-select.

```ts
Person.select((p) => p.pets.as(Dog).where((d) => d.guardDogLevel.gt(2)).select((d) => [d.guardDogLevel]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pets": {
        "shape": "https://linked.cm/shape/core/Dog",
        "where": {
          "as(Dog).guardDogLevel": {
            ">": 2
          }
        },
        "whereIndex": 0,
        "fields": [
          "guardDogLevel"
        ]
      }
    }
  ]
}
```

#### `select.cast/two-casts`

Two casts in one path.

```ts
Person.select((p) => p.bestFriend.as(Employee).firstPet.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.firstPet.as(Dog).guardDogLevel"
  ]
}
```

## select.type

The types of a node (`$type()`).

#### `select.type/subject`

Of the subject.

```ts
Person.select((p) => [p.name, p.$type()])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "$type"
  ]
}
```

#### `select.type/named`

Under a name.

```ts
Person.select((p) => ({kind: p.$type()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "$type": {
        "customKey": "kind"
      }
    }
  ]
}
```

#### `select.type/nested`

Of a relation.

```ts
Person.select((p) => [p.bestFriend.$type(), p.friends.$type()])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.$type",
    "friends.$type"
  ]
}
```

#### `select.type/subselect`

Inside a sub-select.

```ts
Person.select((p) => p.friends.select((f) => [f.name, f.$type()]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "$type"
      ]
    }
  ]
}
```

#### `select.type/label`

By name in a list of labels.

```ts
SelectBuilder.from(Person).select(['name', '$type'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "$type"
  ]
}
```

#### `select.type/where`

The type is ….

```ts
Person.select((p) => p.name).where((p) => p.$type().equals(field('Topic')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "$type.some": {
      "": {
        "@id": "https://example.org/field/Topic"
      }
    }
  }
}
```

#### `select.type/where-both`

The types include both.

```ts
Person.select((p) => p.name).where((p) => p.$type().equals(field('A')).and(p.$type().equals(field('B'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "$type.some": {
          "": {
            "@id": "https://example.org/field/A"
          }
        }
      },
      {
        "$type.some": {
          "": {
            "@id": "https://example.org/field/B"
          }
        }
      }
    ]
  }
}
```

#### `select.type/where-not`

No type is ….

```ts
Person.select((p) => p.name).where((p) => p.$type().equals(field('Topic')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "$type.none": {
      "": {
        "@id": "https://example.org/field/Topic"
      }
    }
  }
}
```

#### `select.type/where-some`

With a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.$type().some((t) => t.oneOf([field('A'), field('B')])))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "$type.some": {
      "": {
        "oneOf": [
          {
            "@id": "https://example.org/field/A"
          },
          {
            "@id": "https://example.org/field/B"
          }
        ]
      }
    }
  }
}
```

#### `select.type/where-none`

With `none`.

```ts
Person.select((p) => p.name).where((p) => p.$type().none((t) => t.equals(field('Topic'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "$type.none": {
      "": {
        "@id": "https://example.org/field/Topic"
      }
    }
  }
}
```

#### `select.type/where-nested`

Of a member, from outside.

```ts
Person.select((p) => p.name).where((p) => p.friends.$type().equals(field('Topic')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.$type.some": {
      "": {
        "@id": "https://example.org/field/Topic"
      }
    }
  }
}
```

#### `select.type/where-in-quantifier`

Of a member, inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.$type().equals(field('Topic')).and(f.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "$type.some": {
            "": {
              "@id": "https://example.org/field/Topic"
            }
          }
        },
        {
          "name": "Moa"
        }
      ]
    }
  }
}
```

#### `select.type/sort`

As a sort key.

```ts
Person.select((p) => p.name).orderBy((p) => p.bestFriend.$type())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "bestFriend.$type": "ASC"
    }
  ]
}
```

## select.preload

Preloading what a component needs.

#### `select.preload/field`

`preloadFor` as a selected field.

```ts
Person.select((p) => [p.hobby, p.bestFriend.preloadFor(PersonCard)])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "hobby",
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.preload/field-min`

`min` in a component: the envelope does not say that it needs it.

```ts
const component = {query: Person.select((p) => ({first: p.nickNames.min()}))};
return Person.select((p) => p.bestFriend.preloadFor(component));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        {
          "value": [
            "min",
            {
              "@path": "nickNames"
            }
          ],
          "customKey": "first"
        }
      ]
    }
  ]
}
```

Decoded and encoded again, core writes `{"v":"1.11","shape":"https://linked.cm/shape/core/Person","op":"select","requires":["min"],"fields":[{"bestFriend":[{"value":["min",{"@path":"nickNames"}],"customKey":"first"}]}]}`.

#### `select.preload/field-set`

On a multi-valued relation.

```ts
Person.select((p) => p.friends.preloadFor(PersonCard))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.preload/fieldset-component`

A component that declares a FieldSet.

```ts
const card = {query: FieldSet.for(Person, ['name']), fields: FieldSet.for(Person, ['name', 'hobby'])};
return Person.select((p) => p.bestFriend.preloadFor(card));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby"
      ]
    }
  ]
}
```

#### `select.preload/builder`

`.preload(relation, component)` is written after the selected fields.

```ts
SelectBuilder.from(Person).select((p) => [p.name]).preload('bestFriend', PersonCard)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.preload/builder-two`

Several preloads, in call order.

```ts
SelectBuilder.from(Person).preload('friends', PersonCard).preload('bestFriend', PersonCard).select(['name'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    },
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.preload/builder-alone`

Without a selection.

```ts
SelectBuilder.from(Person).preload('bestFriend', PersonCard)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.preload/filtered`

On a filtered relation.

```ts
Person.select((p) => p.friends.where((f) => f.hobby.equals('Chess')).preloadFor(PersonCard))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "hobby": "Chess"
        },
        "whereIndex": 0,
        "fields": [
          {
            "name": {
              "customKey": "name"
            }
          },
          {
            "hobby": {
              "customKey": "hobby"
            }
          }
        ]
      }
    }
  ]
}
```

## select.target

Reading named nodes.

#### `select.target/reference`

`.for({id})` reads one node.

```ts
Person.select((p) => p.name).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p1",
  "one": true
}
```

#### `select.target/string`

`.for(iri)`.

```ts
Person.select((p) => p.name).for('https://data.example.org/p1')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "https://data.example.org/p1",
  "one": true
}
```

#### `select.target/prefixed`

A prefixed name in a string is expanded.

```ts
Person.select((p) => p.name).for('ex:p1')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "https://data.example.org/p1",
  "one": true
}
```

#### `select.target/scheme`

A known scheme is no prefix.

```ts
Person.select((p) => p.name).for('urn:person:p1')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "urn:person:p1",
  "one": true
}
```

#### `select.target/reference-not-expanded`

An `{id}` is taken as it is.

```ts
Person.select((p) => p.name).for({id: 'ex:p1'})
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "ex:p1",
  "one": true
}
```

Decoded and encoded again, core writes `{"v":"1.11","shape":"https://linked.cm/shape/core/Person","fields":["name"],"subject":"https://data.example.org/p1","one":true}`.

#### `select.target/null`

`.for(null)` answers nothing, and says so.

```ts
Person.select((p) => p.name).for(null)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "one": true,
  "nullSubject": true
}
```

#### `select.target/several`

`.forAll(ids)`.

```ts
Person.select((p) => p.name).forAll([entity('p1'), entity('p2')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `select.target/several-strings`

Strings and references mixed.

```ts
Person.select((p) => p.name).forAll(['ex:p1', entity('p2')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "https://data.example.org/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `select.target/several-none`

An empty list is nobody.

```ts
Person.select((p) => p.name).forAll([])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [],
  "nullSubject": true
}
```

#### `select.target/all-after-one`

`.forAll()` undoes `.for()`.

```ts
Person.select((p) => p.name).for(entity('p1')).forAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.target/one-after-several`

`.for()` replaces `.forAll()`.

```ts
Person.select((p) => p.name).forAll([entity('p1')]).for(entity('p2'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p2",
  "one": true
}
```

#### `select.target/after-null`

`.for(id)` takes back `.for(null)`.

```ts
Person.select((p) => p.name).for(null).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p1",
  "one": true
}
```

#### `select.target/null-after-one`

`.for(null)` replaces `.for(id)`.

```ts
Person.select((p) => p.name).for(entity('p1')).for(null)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "one": true,
  "nullSubject": true
}
```

#### `select.target/null-after-several`

And `.forAll()`.

```ts
Person.select((p) => p.name).forAll([entity('p1')]).for(null)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "one": true,
  "nullSubject": true
}
```

#### `select.target/several-after-null`

So does `.forAll(ids)`.

```ts
Person.select((p) => p.name).for(null).forAll([entity('p1')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "linked://tmp/entities/p1"
  ]
}
```

#### `select.target/all-after-null`

And `.forAll()`.

```ts
Person.select((p) => p.name).for(null).forAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.target/one-after-one`

The last `.for()` wins.

```ts
Person.select((p) => p.name).for(entity('p1')).for(entity('p2'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p2",
  "one": true
}
```

#### `select.target/several-after-one`

`.forAll(ids)` replaces `.for()`.

```ts
Person.select((p) => p.name).for(entity('p1')).forAll([entity('p2')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "linked://tmp/entities/p2"
  ]
}
```

#### `select.target/several-after-several`

And an earlier `.forAll(ids)`.

```ts
Person.select((p) => p.name).forAll([entity('p1')]).forAll([entity('p2')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "linked://tmp/entities/p2"
  ]
}
```

#### `select.target/all-after-several`

`.forAll()` undoes it.

```ts
Person.select((p) => p.name).forAll([entity('p1')]).forAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.target/none-after-one`

An empty list replaces `.for()`.

```ts
Person.select((p) => p.name).for(entity('p1')).forAll([])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [],
  "nullSubject": true
}
```

#### `select.target/one-after-none`

And `.for()` an empty list.

```ts
Person.select((p) => p.name).forAll([]).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p1",
  "one": true
}
```

#### `select.target/all-after-none`

As does `.forAll()`.

```ts
Person.select((p) => p.name).forAll([]).forAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.target/null-after-none`

And `.for(null)`.

```ts
Person.select((p) => p.name).forAll([]).for(null)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "one": true,
  "nullSubject": true
}
```

#### `select.target/none-first`

`.one()` of an empty list.

```ts
Person.select((p) => p.name).forAll([]).one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "subjects": [],
  "one": true,
  "nullSubject": true
}
```

#### `select.target/several-repeated`

Repeated ids are kept.

```ts
Person.select((p) => p.name).forAll([entity('p1'), entity('p1')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p1"
  ]
}
```

#### `select.target/several-after-first`

`.forAll` after `.one()` keeps the limit.

```ts
Person.select((p) => p.name).one().forAll([entity('p1'), entity('p2')])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `select.target/several-first`

`.one()` after `.forAll`.

```ts
Person.select((p) => p.name).forAll([entity('p1'), entity('p2')]).one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ],
  "one": true
}
```

#### `select.target/for-after-limit`

`.for()` keeps a limit.

```ts
Person.select((p) => p.name).limit(5).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 5,
  "subject": "linked://tmp/entities/p1",
  "one": true
}
```

#### `select.target/one`

`.one()` is the first match.

```ts
Person.select((p) => p.name).one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "one": true
}
```

#### `select.target/one-filtered`

`.one()` with a condition on the subject.

```ts
Person.select((p) => p.name).where((p) => p.equals(entity('p1'))).one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "one": true,
  "where": {
    "": {
      "@id": "linked://tmp/entities/p1"
    }
  }
}
```

#### `select.target/one-sorted`

`.one()` of a sorted select.

```ts
Person.select((p) => p.name).orderBy((p) => p.name, 'DESC').one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "one": true,
  "sortBy": [
    {
      "name": "DESC"
    }
  ]
}
```

#### `select.target/one-after-limit`

`.one()` replaces the limit.

```ts
Person.select((p) => p.name).limit(5).one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "one": true
}
```

#### `select.target/limit-after-one`

`.limit()` after `.one()` replaces its limit.

```ts
Person.select((p) => p.name).one().limit(5)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 5,
  "one": true
}
```

Decoded and encoded again, core writes `{"v":"1.11","shape":"https://linked.cm/shape/core/Person","fields":["name"],"limit":1,"one":true}`.

#### `select.target/all-after-first`

`.forAll()` after `.one()` keeps its limit, also without ids.

```ts
Person.select((p) => p.name).limit(5).one().forAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1
}
```

#### `select.target/unknown-prefix`

A prefix nobody loaded.

```ts
Person.select((p) => p.name).for('nope:p1')
```

Refused (build): 

```text
Unknown prefix "nope" in "nope:p1": the prefix map in use has no "nope". Add it to the app's prefix map (linked.app.json "prefixes"), pass the map that has it, or write the full IRI.
```

#### `select.target/no-iri`

A string that is no IRI.

```ts
Person.select((p) => p.name).for('p1')
```

Refused (build): 

```text
Unknown prefix "p1" in "p1": the prefix map in use has no "p1". Add it to the app's prefix map (linked.app.json "prefixes"), pass the map that has it, or write the full IRI.
```

## select.paging

Limit and offset.

#### `select.paging/limit`

Limit.

```ts
Person.select((p) => p.name).limit(10)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 10
}
```

#### `select.paging/offset`

Offset alone.

```ts
Person.select((p) => p.name).offset(20)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "offset": 20
}
```

#### `select.paging/both`

The key order does not follow the call order.

```ts
Person.select((p) => p.name).offset(20).limit(10)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 10,
  "offset": 20
}
```

#### `select.paging/zero`

Zeros are written.

```ts
Person.select((p) => p.name).limit(0).offset(0)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 0,
  "offset": 0
}
```

#### `select.paging/last-wins`

The last call wins.

```ts
Person.select((p) => p.name).limit(10).limit(3)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 3
}
```

#### `select.paging/limit-negative`

A limit below 0.

```ts
Person.select((p) => p.name).limit(-1)
```

Refused (build): 

```text
limit must be an integer of 0 or more; got -1.
```

#### `select.paging/limit-fraction`

A limit that is no whole number.

```ts
Person.select((p) => p.name).limit(1.5)
```

Refused (build): 

```text
limit must be an integer of 0 or more; got 1.5.
```

#### `select.paging/offset-negative`

An offset below 0.

```ts
Person.select((p) => p.name).offset(-1)
```

Refused (build): 

```text
offset must be an integer of 0 or more; got -1.
```

## select.sort

Sorting.

#### `select.sort/ascending`

Ascending unless stated.

```ts
Person.select((p) => p.name).orderBy((p) => p.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "ASC"
    }
  ]
}
```

#### `select.sort/descending`

Descending.

```ts
Person.select((p) => p.name).orderBy((p) => p.name, 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "DESC"
    }
  ]
}
```

#### `select.sort/several`

Several keys share one direction.

```ts
Person.select((p) => p.name).orderBy((p) => [p.hobby, p.name], 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "hobby": "DESC"
    },
    {
      "name": "DESC"
    }
  ]
}
```

#### `select.sort/nested`

By a nested path.

```ts
Person.select((p) => p.name).orderBy((p) => p.bestFriend.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "bestFriend.name": "ASC"
    }
  ]
}
```

#### `select.sort/relation`

By a relation.

```ts
Person.select((p) => p.name).orderBy((p) => p.bestFriend)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "bestFriend": "ASC"
    }
  ]
}
```

#### `select.sort/subject`

By the subject: the empty path.

```ts
Person.select((p) => p.name).orderBy((p) => p)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "": "ASC"
    }
  ]
}
```

#### `select.sort/subject-last`

The subject as the last key.

```ts
Person.select((p) => p.name).orderBy((p) => [p.name, p])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "ASC"
    },
    {
      "": "ASC"
    }
  ]
}
```

#### `select.sort/old-name`

Under its old name.

```ts
Person.select((p) => p.name).sortBy((p) => p.name, 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "DESC"
    }
  ]
}
```

#### `select.sort/expression`

By a computed value.

```ts
Person.select((p) => p.name).orderBy((p) => p.hobby.strlen(), 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "hobby"
        }
      ],
      "direction": "DESC"
    }
  ]
}
```

#### `select.sort/expression-and-path`

Paths and computed values mixed.

```ts
Person.select((p) => p.name).orderBy((p) => [p.hobby.lcase(), p.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "value": [
        "LCASE",
        {
          "@path": "hobby"
        }
      ],
      "direction": "ASC"
    },
    {
      "name": "ASC"
    }
  ]
}
```

#### `select.sort/filtered`

By a filtered path.

```ts
Person.select((p) => p.name).orderBy((p) => p.friends.where((f) => f.name.equals('Anna')).hobby)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "friends.hobby": {
        "direction": "ASC",
        "where": {
          "name": "Anna"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.sort/filtered-second`

Filtered on the second segment.

```ts
Person.select((p) => p.name).orderBy((p) => p.bestFriend.friends.where((f) => f.name.equals('Anna')).hobby, 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "bestFriend.friends.hobby": {
        "direction": "DESC",
        "where": {
          "name": "Anna"
        },
        "whereIndex": 1
      }
    }
  ]
}
```

#### `select.sort/filtered-and`

Filtered by two conditions.

```ts
Person.select((p) => p.name).orderBy((p) => p.friends.where((f) => f.name.equals('Anna').and(f.hobby.equals('Chess'))).birthDate)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "friends.birthDate": {
        "direction": "ASC",
        "where": {
          "name": "Anna",
          "hobby": "Chess"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.sort/filtered-cast`

Filtered on a cast.

```ts
Person.select((p) => p.name).orderBy((p) => p.pets.as(Dog).where((d) => d.guardDogLevel.gt(1)).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "pets.as(Dog).guardDogLevel": {
        "direction": "ASC",
        "where": {
          "as(Dog).guardDogLevel": {
            ">": 1
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.sort/filtered-class-relation`

Filtered on a relation with only a `class`: the condition starts from the shape for that class.

```ts
Article.select((a) => a.title).orderBy((a) => a.topics.as(Topic).where((t) => t.name.equals('Birds')).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "sortBy": [
    {
      "topics.as(Topic).name": {
        "direction": "ASC",
        "where": {
          "name": "Birds"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `select.sort/cast`

By a cast path.

```ts
Person.select((p) => p.name).orderBy((p) => p.firstPet.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "firstPet.as(Dog).guardDogLevel": "ASC"
    }
  ]
}
```

#### `select.sort/replaced`

A second `orderBy` replaces the first.

```ts
Person.select((p) => p.name).orderBy((p) => p.hobby).orderBy((p) => p.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "ASC"
    }
  ]
}
```

#### `select.sort/aggregate`

A count is no sort key.

```ts
Person.select((p) => p.name).orderBy((p) => p.friends.size() as never)
```

Refused (serialize): 

```text
orderBy() on a select sorts by property paths and expressions; it cannot sort by an aggregate (`.size()`, `.max()`, `Expr.count()`, …), which it would read as the path itself. Group the select and sort the groups: `Shape.select((s) => ({node: s, n: s.items.size()})).groupBy('node').orderBy('n', 'DESC')`.
```

#### `select.sort/string`

Nor is a string.

```ts
Person.select((p) => p.name).orderBy(() => 'name' as never)
```

Refused (serialize): 

```text
orderBy(): the callback must return a property path, an expression (`p.name.strlen()`) or an array of them; it returned string.
```

#### `select.sort/nothing`

Nor is nothing.

```ts
Person.select((p) => p.name).orderBy(() => undefined as never)
```

Refused (serialize): 

```text
orderBy(): the callback must return a property path, an expression (`p.name.strlen()`) or an array of them; it returned undefined.
```

## select.minus

Leaving instances out (`minus`).

#### `select.minus/shape`

The instances of another shape.

```ts
Person.select((p) => p.name).minus(Employee)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    }
  ]
}
```

#### `select.minus/condition`

Those that meet a condition.

```ts
Person.select((p) => p.name).minus((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "hobby": "Chess"
      }
    }
  ]
}
```

#### `select.minus/condition-and`

Two conditions.

```ts
Person.select((p) => p.name).minus((p) => p.hobby.equals('Chess').and(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "hobby": "Chess",
        "name": "Moa"
      }
    }
  ]
}
```

#### `select.minus/condition-quantifier`

A quantifier.

```ts
Person.select((p) => p.name).minus((p) => p.friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "friends.some": {
          "name": "Moa"
        }
      }
    }
  ]
}
```

#### `select.minus/condition-term`

A term test of the subject.

```ts
Person.select((p) => p.name).minus((p) => p.isBlank())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": [
        "isBlank",
        {
          "@path": ""
        }
      ]
    }
  ]
}
```

#### `select.minus/property`

Those that have a property: written as property-shape IRIs.

```ts
Person.select((p) => p.name).minus((p) => p.hobby)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ]
      ]
    }
  ]
}
```

#### `select.minus/properties`

Those that have all of these.

```ts
Person.select((p) => p.name).minus((p) => [p.hobby, p.nickNames])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ],
        [
          "https://linked.cm/shape/core/Person.nickNames"
        ]
      ]
    }
  ]
}
```

#### `select.minus/nested`

Those that have a nested value.

```ts
Person.select((p) => p.name).minus((p) => [p.bestFriend.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.bestFriend",
          "https://linked.cm/shape/core/Person.name"
        ]
      ]
    }
  ]
}
```

#### `select.minus/nested-mixed`

Flat and nested together.

```ts
Person.select((p) => p.name).minus((p) => [p.hobby, p.bestFriend.friends.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ],
        [
          "https://linked.cm/shape/core/Person.bestFriend",
          "https://linked.cm/shape/core/Person.friends",
          "https://linked.cm/shape/core/Person.name"
        ]
      ]
    }
  ]
}
```

#### `select.minus/relation`

Those that have a relation.

```ts
Person.select((p) => p.name).minus((p) => p.friends)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.friends"
        ]
      ]
    }
  ]
}
```

#### `select.minus/inherited`

An inherited property keeps the IRI of the shape that declares it.

```ts
Employee.select((e) => e.name).minus((e) => [e.name, e.hobby])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Employee",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Employee.name"
        ],
        [
          "https://linked.cm/shape/core/Person.hobby"
        ]
      ]
    }
  ]
}
```

#### `select.minus/several`

Several calls add up.

```ts
Person.select((p) => p.name).minus(Employee).minus((p) => p.hobby.equals('Chess')).minus((p) => p.friends)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    },
    {
      "where": {
        "hobby": "Chess"
      }
    },
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.friends"
        ]
      ]
    }
  ]
}
```

#### `select.minus/filtered-path`

A path with a filter.

```ts
Person.select((p) => p.name).minus((p) => p.friends.where((f) => f.hobby.equals('Go')))
```

Refused (serialize): 

```text
The inline filter on "friends" cannot be used in minus(): it filters selected fields only. State the filter as a condition, such as `p.friends.some((m) => …)` on a relation.
```

#### `select.minus/size`

By the number of values.

```ts
Person.select((p) => p.name).minus((p) => p.friends.size().gt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": [
        ">",
        [
          "count",
          {
            "@path": "friends"
          }
        ],
        1
      ]
    }
  ]
}
```

## select.graphs

Reading from named graphs (`from`).

#### `select.graphs/one`

One graph.

```ts
Person.select((p) => p.name).from('https://data.example.org/graph/a')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "graphs": [
    "https://data.example.org/graph/a"
  ]
}
```

#### `select.graphs/several`

Several, without repeats, in the order given.

```ts
Person.select((p) => p.name).from(['https://data.example.org/graph/b', 'https://data.example.org/graph/a', 'https://data.example.org/graph/b'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "graphs": [
    "https://data.example.org/graph/b",
    "https://data.example.org/graph/a"
  ]
}
```

#### `select.graphs/portable`

The portable graph names.

```ts
Person.select((p) => p.name).from([graphs.default, graphs.union, graphs.allOntologies, graphs.allShapes, graphs.registry])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "graphs": [
    "https://linked.cm/pkg/core/graph/default",
    "https://linked.cm/pkg/core/graph/union",
    "https://linked.cm/pkg/core/graph/all-ontologies",
    "https://linked.cm/pkg/core/graph/all-shapes",
    "https://linked.cm/pkg/core/graph/registry"
  ]
}
```

#### `select.graphs/urn`

Any absolute IRI.

```ts
Person.select((p) => p.name).from('urn:graph:a')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `select.graphs/last`

`graphs` is the last key of a select.

```ts
Person.select((p) => p.name).from('urn:graph:a').where((p) => p.name.equals('Moa')).orderBy((p) => p.name).limit(1)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "where": {
    "name": "Moa"
  },
  "sortBy": [
    {
      "name": "ASC"
    }
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `select.graphs/replaced`

A second call replaces the first.

```ts
Person.select((p) => p.name).from('urn:graph:a').from('urn:graph:b')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "graphs": [
    "urn:graph:b"
  ]
}
```

#### `select.graphs/empty`

An empty list.

```ts
Person.select((p) => p.name).from([])
```

Refused (build): 

```text
.from() takes a graph name or a non-empty list of graph names; got [].
```

#### `select.graphs/relative`

A name that is no absolute IRI.

```ts
Person.select((p) => p.name).from('graph/a')
```

Refused (build): 

```text
.from(): a graph name must be an absolute IRI; got "graph/a".
```

#### `select.graphs/spaces`

An IRI with a space.

```ts
Person.select((p) => p.name).from('https://data.example.org/graph a')
```

Refused (build): 

```text
.from(): a graph name must be an absolute IRI; got "https://data.example.org/graph a".
```

## select.builder

Building a select from strings.

#### `select.builder/labels`

Fields by label.

```ts
SelectBuilder.from(Person).select(['name', 'friends'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends"
  ]
}
```

#### `select.builder/shape-iri`

The shape by IRI.

```ts
SelectBuilder.from<typeof Person.prototype>('https://linked.cm/shape/core/Person').select(['name'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `select.builder/iri-callback`

Callbacks work on it too.

```ts
SelectBuilder.from<Person>('https://linked.cm/shape/core/Person').select((p) => p.name).where((p) => p.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": "Moa"
  }
}
```

#### `select.builder/fieldset`

The fields of a FieldSet.

```ts
SelectBuilder.from(Person).select(FieldSet.for(Person, ['name', 'friends.name']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends.name"
  ]
}
```

#### `select.builder/replaced`

A second `select` replaces the first.

```ts
Person.select((p) => p.name).select((p) => p.hobby)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "hobby"
  ]
}
```

#### `select.builder/where-replaced`

A second `where` adds its condition.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": "Moa",
    "hobby": "Chess"
  }
}
```

#### `select.builder/everything`

The key order of a full select, whatever the call order.

```ts
Person.select((p) => p.name)
  .from('urn:graph:a')
  .minus(Employee)
  .orderBy((p) => p.name)
  .where((p) => p.hobby.equals('Chess'))
  .forAll([entity('p1'), entity('p2')])
  .offset(5)
  .limit(10)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 10,
  "offset": 5,
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ],
  "where": {
    "hobby": "Chess"
  },
  "sortBy": [
    {
      "name": "ASC"
    }
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    }
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `select.builder/unknown-shape`

A shape IRI nobody registered.

```ts
SelectBuilder.from('https://example.org/shape/Unknown').select(['name']).toJSON()
```

Refused (build): 

```text
Cannot resolve shape for 'https://example.org/shape/Unknown'
```

#### `select.builder/unknown-label`

A label the shape does not have.

```ts
SelectBuilder.from(Person).select(['nope'])
```

Refused (serialize): 

```text
Person.nope is accessed in a query, but it does not have a @linkedProperty decorator. Queries can only access decorated get/set methods (@objectProperty / @literalProperty).
```

#### `select.builder/unknown-property`

A property the shape does not have, in a callback.

```ts
Person.select((p) => (p as any).nope)
```

Refused (serialize): 

```text
Person.nope is accessed in a query, but it does not have a @linkedProperty decorator. Queries can only access decorated get/set methods (@objectProperty / @literalProperty).
```

#### `select.builder/unknown-nested`

The same on a nested path.

```ts
Person.select((p) => (p.bestFriend as any).nope)
```

Refused (serialize): 

```text
Person.nope is accessed in a query, but it does not have a @linkedProperty decorator. Queries can only access decorated get/set methods (@objectProperty / @literalProperty).
```

#### `select.builder/where-three`

Conditions add up from the left, as with `.and()`.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Chess')).where((p) => p.birthDate.isDefined())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa",
        "hobby": "Chess"
      },
      [
        "BOUND",
        {
          "@path": "birthDate"
        }
      ]
    ]
  }
}
```

#### `select.builder/where-or`

An `or` stays together.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Chess').or(p.hobby.equals('Go')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa"
      },
      {
        "or": [
          {
            "hobby": "Chess"
          },
          {
            "hobby": "Go"
          }
        ]
      }
    ]
  }
}
```

#### `select.builder/where-quantifier`

A quantifier in a later `where` is written first.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Semmy')).where((p) => p.friends.some((f) => f.name.equals('Jinx')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy"
      }
    ]
  }
}
```

## select.combinations

Features together.

#### `select.combinations/subselect-three`

Three fields of a relation.

```ts
Person.select((p) => p.friends.select((f) => [f.name, f.hobby, f.birthDate]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby",
        "birthDate"
      ]
    }
  ]
}
```

#### `select.combinations/subselect-single-three`

Three fields of a single-valued relation.

```ts
Person.select((p) => p.bestFriend.select((bf) => [bf.name, bf.hobby, bf.isRealPerson]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby",
        "isRealPerson"
      ]
    }
  ]
}
```

#### `select.combinations/path-and-subselect`

A path next to a sub-select.

```ts
Person.select((p) => [p.name, p.friends.select((f) => ({name: f.name, hobby: f.hobby}))])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.combinations/two-subselects`

Two sub-selects.

```ts
Person.select((p) => [p.friends.select((f) => ({name: f.name})), p.bestFriend.select((bf) => ({hobby: bf.hobby}))])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    },
    {
      "bestFriend": [
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `select.combinations/subselect-one`

A sub-select of one filtered node.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, hobby: f.hobby})))
  .where((p) => p.equals(entity('p1')))
  .one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ],
  "limit": 1,
  "one": true,
  "where": {
    "": {
      "@id": "linked://tmp/entities/p1"
    }
  }
}
```

#### `select.combinations/minus-chain`

Excluding a shape and a condition.

```ts
Person.select((p) => p.name).minus(Employee).minus((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    },
    {
      "where": {
        "hobby": "Chess"
      }
    }
  ]
}
```

#### `select.combinations/minus-mixed`

Excluding a path and a nested path.

```ts
Person.select((p) => p.name).minus((p) => [p.hobby, p.bestFriend.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ],
        [
          "https://linked.cm/shape/core/Person.bestFriend",
          "https://linked.cm/shape/core/Person.name"
        ]
      ]
    }
  ]
}
```

#### `select.combinations/computed-named`

A named computed field.

```ts
Person.select((p) => ({nameLen: p.name.strlen()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "nameLen"
    }
  ]
}
```

#### `select.combinations/computed-nested`

An unnamed computed field on a nested path.

```ts
Person.select((p) => p.bestFriend.name.ucase())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "bestFriend.name"
        }
      ]
    }
  ]
}
```

#### `select.combinations/computed-in-list`

A computed field in a list.

```ts
Person.select((p) => [p.name, p.name.strlen()])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ]
    }
  ]
}
```

#### `select.combinations/named-where-computed`

Named fields with a computed condition.

```ts
Person.select((p) => ({name: p.name})).where((p) => p.name.strlen().gt(5))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    5
  ]
}
```

#### `select.combinations/named-where-arithmetic`

Arithmetic in the condition.

```ts
Person.select((p) => ({name: p.name})).where((p) => p.name.strlen().plus(10).lt(100))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": [
    "<",
    [
      "+",
      [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      10
    ],
    100
  ]
}
```

#### `select.combinations/named-where-range`

A computed range.

```ts
Person.select((p) => ({name: p.name})).where((p) => p.name.strlen().gt(5).and(p.name.strlen().lt(20)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": {
    "and": [
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        5
      ],
      [
        "<",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        20
      ]
    ]
  }
}
```

#### `select.combinations/named-where-mixed`

A path condition and a computed one.

```ts
Person.select((p) => ({name: p.name})).where((p) => p.name.equals('Bob').and(p.name.strlen().gt(3)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": {
    "and": [
      {
        "name": "Bob"
      },
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        3
      ]
    ]
  }
}
```

#### `select.combinations/named-where-nested`

A computed condition on a nested path.

```ts
Person.select((p) => ({name: p.name})).where((p) => p.bestFriend.name.strlen().gt(3))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "bestFriend.name"
      }
    ],
    3
  ]
}
```

#### `select.combinations/computed-field-and-where`

A computed field and a computed condition.

```ts
Person.select((p) => ({name: p.name, nameLen: p.name.strlen()})).where((p) => p.name.strlen().gt(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    },
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "nameLen"
    }
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    2
  ]
}
```

#### `select.combinations/report`

Fields, sub-selects, conditions, sorting and paging in one query.

```ts
Article.select((a) => ({
  title: a.title,
  words: a.wordCount,
  long: a.wordCount.gt(1000),
  author: a.author.select((p) => ({name: p.name, friends: p.friends.size()})),
  sections: a.sections
    .where((s) => s.position.gt(0))
    .select((s) => [s.heading, s.subsections.select((sub) => [sub.heading])])
    .orderBy('position')
    .limit(20),
  topics: a.topics.as(Topic).select((t) => [t.name]),
  keywords: a.keywords,
  best: a.rating.max(),
}))
  .where((a) => a.status.oneOf(['draft', 'published']).and(a.author.name.equals('Moa')).and(a.title.contains('delta')))
  .minus((a) => a.published.equals(false))
  .orderBy((a) => [a.publishedOn, a.title.lcase()], 'DESC')
  .limit(10)
  .offset(20)
  .from(['urn:graph:a', 'urn:graph:b'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "op": "select",
  "requires": [
    "max"
  ],
  "fields": [
    {
      "title": {
        "customKey": "title"
      }
    },
    {
      "wordCount": {
        "customKey": "words"
      }
    },
    {
      "value": [
        ">",
        {
          "@path": "wordCount"
        },
        1000
      ],
      "customKey": "long"
    },
    {
      "author": {
        "customKey": "author",
        "fields": [
          {
            "name": {
              "customKey": "name"
            }
          },
          {
            "friends": {
              "aggregation": "count",
              "customKey": "friends"
            }
          }
        ]
      }
    },
    {
      "sections": {
        "customKey": "sections",
        "where": {
          "position": {
            ">": 0
          }
        },
        "whereIndex": 0,
        "limit": 20,
        "orderBy": [
          {
            "position": "ASC"
          }
        ],
        "fields": [
          "heading",
          {
            "subsections": [
              "heading"
            ]
          }
        ]
      }
    },
    {
      "topics": {
        "shape": "https://linked.cm/shape/field-notes/Topic",
        "customKey": "topics",
        "fields": [
          "name"
        ]
      }
    },
    {
      "keywords": {
        "customKey": "keywords"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "rating"
        }
      ],
      "customKey": "best"
    }
  ],
  "limit": 10,
  "offset": 20,
  "where": {
    "and": [
      {
        "status": {
          "oneOf": [
            "draft",
            "published"
          ]
        },
        "author.name": "Moa"
      },
      [
        "CONTAINS",
        {
          "@path": "title"
        },
        "delta"
      ]
    ]
  },
  "sortBy": [
    {
      "publishedOn": "DESC"
    },
    {
      "value": [
        "LCASE",
        {
          "@path": "title"
        }
      ],
      "direction": "DESC"
    }
  ],
  "minusEntries": [
    {
      "where": {
        "published": false
      }
    }
  ],
  "graphs": [
    "urn:graph:a",
    "urn:graph:b"
  ]
}
```

## select.list-refusals

What a list property cannot do.

#### `select.list-refusals/equals`

Compare it.

```ts
Article.select((a) => a.title).where((a) => (a.keywords as any).equals('x'))
```

Refused (serialize): 

```text
The list property "keywords" is read as a whole (its members, in order): a query cannot use .equals() on it. Select the list, and work with its members in the result.
```

#### `select.list-refusals/one-of`

Test its membership.

```ts
Article.select((a) => a.title).where((a) => (a.keywords as any).oneOf(['x']))
```

Refused (serialize): 

```text
The list property "keywords" is read as a whole (its members, in order): a query cannot use .oneOf() on it. Select the list, and work with its members in the result.
```

#### `select.list-refusals/count-distinct`

Count it.

```ts
Article.select((a) => (a.contributors as any).countDistinct())
```

Refused (serialize): 

```text
The list property "contributors" is read as a whole (its members, in order): a query cannot use .countDistinct() on it. Select the list, and work with its members in the result.
```

#### `select.list-refusals/select`

Sub-select it.

```ts
Article.select((a) => (a.contributors as any).select((c: any) => c.id))
```

Refused (serialize): 

```text
The list property "contributors" is read as a whole (its members, in order): a query cannot use .select() on it. Select the list, and work with its members in the result.
```

#### `select.list-refusals/where`

Filter it.

```ts
Article.select((a) => (a.contributors as any).where((c: any) => c.isIri()))
```

Refused (serialize): 

```text
The list property "contributors" is read as a whole (its members, in order): a query cannot use .where() on it. Select the list, and work with its members in the result.
```

#### `select.list-refusals/as`

Cast it.

```ts
Article.select((a) => (a.contributors as any).as(Person))
```

Refused (serialize): 

```text
The list property "contributors" is read as a whole (its members, in order): a query cannot use .as() on it. Select the list, and work with its members in the result.
```

## transactions

Queries that run in a store transaction.

#### `transactions/select`

`txId` is the last key.

```ts
inTransaction(Person.select((p) => p.name).from('urn:graph:a'), 't-1')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "graphs": [
    "urn:graph:a"
  ],
  "txId": "t-1"
}
```

#### `transactions/create`

A create.

```ts
inTransaction(Person.create({name: 'Moa'}), 't-1')
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa"
  },
  "txId": "t-1"
}
```

#### `transactions/update`

An update.

```ts
inTransaction(Person.update({name: 'Moa'}).for(entity('p1')), 't-1')
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": "Moa"
  },
  "targetId": "linked://tmp/entities/p1",
  "txId": "t-1"
}
```

#### `transactions/delete`

A delete.

```ts
inTransaction(Person.delete(entity('p1')), 't-1')
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/p1"
  ],
  "txId": "t-1"
}
```

#### `transactions/count`

A count.

```ts
inTransaction(Person.select().toCount(), 't-1')
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "txId": "t-1"
}
```

#### `transactions/count-after`

A count made of it stays in it.

```ts
inTransaction(Person.select((p) => p.name), 't-1').toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "txId": "t-1"
}
```

#### `transactions/exists-after`

And so does an ask.

```ts
inTransaction(Person.select((p) => p.name), 't-1').exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "txId": "t-1"
}
```

#### `transactions/same-again`

The same id again changes nothing.

```ts
inTransaction(inTransaction(Person.select((p) => p.name), 't-1'), 't-1')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "txId": "t-1"
}
```

#### `transactions/other-id`

A second, different id.

```ts
inTransaction(inTransaction(Person.select((p) => p.name), 't-1'), 't-2')
```

Refused (build): 

```text
This query already runs in transaction "t-1"; it cannot be sent in "t-2" as well.
```

#### `transactions/empty-id`

An empty id.

```ts
inTransaction(Person.select((p) => p.name), '')
```

Refused (build): 

```text
A transaction id must be a non-empty string.
```

#### `transactions/step-after`

A step after it stays in the transaction.

```ts
inTransaction(Person.select((p) => p.name), 't-1').limit(3)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 3,
  "txId": "t-1"
}
```

#### `transactions/target-after`

Also on an update.

```ts
inTransaction(Person.update({name: 'Moa'}), 't-1').for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": "Moa"
  },
  "targetId": "linked://tmp/entities/p1",
  "txId": "t-1"
}
```

## where.equals

Equality.

#### `where.equals/literal-by-node-kind`

A property that says only `sh:Literal`: text.

```ts
Notice.select((n) => n.digits).where((n) => (n.subtitle as any).equals('x'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "digits"
  ],
  "where": {
    "subtitle": "x"
  }
}
```

#### `where.equals/literal-by-node-kind-number`

Or a number.

```ts
Notice.select((n) => n.digits).where((n) => (n.subtitle as any).equals(3))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "digits"
  ],
  "where": {
    "subtitle": 3
  }
}
```

#### `where.equals/literal-by-node-kind-set`

Several of them: no quantifier.

```ts
Notice.select((n) => n.digits).where((n) => (n.remarks as any).equals('x'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "digits"
  ],
  "where": {
    "remarks": "x"
  }
}
```

#### `where.equals/date-with-time`

An xsd:date property: the time of day stays.

```ts
Metric.select((m) => m.count).where((m) => m.joinedOn.equals(new Date('2024-12-31T14:30:00Z')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "joinedOn": {
      "@date": "2024-12-31T14:30:00.000Z"
    }
  }
}
```

#### `where.equals/string`

A string.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Semmy'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": "Semmy"
  }
}
```

#### `where.equals/integer`

An integer.

```ts
Metric.select((m) => m.count).where((m) => m.count.equals(42))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": 42
  }
}
```

#### `where.equals/decimal`

A decimal.

```ts
Metric.select((m) => m.score).where((m) => m.score.equals(1.5))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "score"
  ],
  "where": {
    "score": 1.5
  }
}
```

#### `where.equals/boolean`

A boolean.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.equals(true))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "isRealPerson": true
  }
}
```

#### `where.equals/boolean-false`

False.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.equals(false))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "isRealPerson": false
  }
}
```

#### `where.equals/date-time`

A date and time.

```ts
Person.select((p) => p.name).where((p) => p.birthDate.equals(new Date('1990-05-17T08:30:15.250Z')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "birthDate": {
      "@date": "1990-05-17T08:30:15.250Z"
    }
  }
}
```

#### `where.equals/date`

An xsd:date property still writes the full timestamp.

```ts
Metric.select((m) => m.count).where((m) => m.joinedOn.equals(new Date('2020-06-15')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "joinedOn": {
      "@date": "2020-06-15T00:00:00.000Z"
    }
  }
}
```

#### `where.equals/node`

A node.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.equals(entity('p3')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "@id": "linked://tmp/entities/p3"
    }
  }
}
```

#### `where.equals/subject`

The subject: the empty path.

```ts
Person.select((p) => p.name).where((p) => p.equals(entity('p1')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "": {
      "@id": "linked://tmp/entities/p1"
    }
  }
}
```

#### `where.equals/nested`

A nested path.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.name": "Moa"
  }
}
```

#### `where.equals/nested-node`

A node at the end of a path.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.bestFriend.equals(entity('p3')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.bestFriend": {
      "@id": "linked://tmp/entities/p3"
    }
  }
}
```

#### `where.equals/empty-string`

An empty string.

```ts
Person.select((p) => p.name).where((p) => p.name.equals(''))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": ""
  }
}
```

#### `where.equals/path`

Another property.

```ts
Person.select((p) => p.name).where((p) => p.name.equals(p.hobby))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "@path": "hobby"
    }
  }
}
```

#### `where.equals/path-nested`

A property of another node.

```ts
Person.select((p) => p.name).where((p) => p.name.equals(p.bestFriend.name))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "@path": "bestFriend.name"
    }
  }
}
```

#### `where.equals/eq`

`eq` is the same as `equals`.

```ts
Metric.select((m) => m.count).where((m) => m.count.eq(42))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": 42
  }
}
```

#### `where.equals/complex-path`

On a property with a complex path.

```ts
PathNode.select((n) => n.friendName).where((n) => n.friendName.equals('Bea'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/PathNode",
  "fields": [
    "friendName"
  ],
  "where": {
    "friendName": "Bea"
  }
}
```

#### `where.equals/cast`

Through a cast.

```ts
Person.select((p) => p.name).where((p) => p.firstPet.as(Dog).guardDogLevel.equals(3))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "firstPet.as(Dog).guardDogLevel": 3
  }
}
```

#### `where.equals/node-invalid`

A relation compared with something that is no node.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.equals('p3' as never))
```

Refused (serialize): 

```text
Invalid value for .equals(). "p3"
```

## where.implicit-some

A condition on a multi-valued path holds when some value meets it.

#### `where.implicit-some/literal-set`

A multi-valued literal.

```ts
Person.select((p) => p.name).where((p) => p.nickNames.equals('Sem'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "nickNames": "Sem"
  }
}
```

#### `where.implicit-some/untyped-relation`

A relation that names neither a shape nor a class.

```ts
Article.select((a) => a.title).where((a) => (a.sources as any).equals(field('Archive')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "sources.as(Shape).some": {
      "": {
        "@id": "https://example.org/field/Archive"
      }
    }
  }
}
```

#### `where.implicit-some/through-relation`

A property of some member: an ordinary path.

```ts
Person.select((p) => p.name).where((p) => p.friends.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.name": "Moa"
  }
}
```

#### `where.implicit-some/through-two`

Through two relations.

```ts
Person.select((p) => p.name).where((p) => p.friends.friends.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.friends.name": "Moa"
  }
}
```

#### `where.implicit-some/relation-set`

`equals` on a multi-valued relation is a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.equals(entity('p2')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "@id": "linked://tmp/entities/p2"
      }
    }
  }
}
```

#### `where.implicit-some/relation-set-not`

And its negation.

```ts
Person.select((p) => p.name).where((p) => p.friends.equals(entity('p2')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "": {
        "@id": "linked://tmp/entities/p2"
      }
    }
  }
}
```

#### `where.implicit-some/nested-relation-set`

At the end of a path.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.friends.equals(entity('p2')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.friends.some": {
      "": {
        "@id": "linked://tmp/entities/p2"
      }
    }
  }
}
```

## where.compare

Comparison operators.

#### `where.compare/neq`

`neq`.

```ts
Metric.select((m) => m.count).where((m) => m.count.neq(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "!=": 1
    }
  }
}
```

#### `where.compare/not-equals`

`notEquals`.

```ts
Metric.select((m) => m.count).where((m) => m.count.notEquals(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "!=": 1
    }
  }
}
```

#### `where.compare/neq-string`

Not equal to a string.

```ts
Person.select((p) => p.name).where((p) => p.name.neq('Alice'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "!=": "Alice"
    }
  }
}
```

#### `where.compare/neq-boolean`

Not equal to a boolean.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.neq(true))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "isRealPerson": {
      "!=": true
    }
  }
}
```

#### `where.compare/gt`

`gt`.

```ts
Metric.select((m) => m.count).where((m) => m.count.gt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">": 1
    }
  }
}
```

#### `where.compare/greater-than`

`greaterThan`.

```ts
Metric.select((m) => m.count).where((m) => m.count.greaterThan(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">": 1
    }
  }
}
```

#### `where.compare/gte`

`gte`.

```ts
Metric.select((m) => m.count).where((m) => m.count.gte(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">=": 1
    }
  }
}
```

#### `where.compare/greater-than-or-equal`

`greaterThanOrEqual`.

```ts
Metric.select((m) => m.count).where((m) => m.count.greaterThanOrEqual(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">=": 1
    }
  }
}
```

#### `where.compare/lt`

`lt`.

```ts
Metric.select((m) => m.count).where((m) => m.count.lt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "<": 1
    }
  }
}
```

#### `where.compare/less-than`

`lessThan`.

```ts
Metric.select((m) => m.count).where((m) => m.count.lessThan(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "<": 1
    }
  }
}
```

#### `where.compare/lte`

`lte`.

```ts
Metric.select((m) => m.count).where((m) => m.count.lte(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "<=": 1
    }
  }
}
```

#### `where.compare/less-than-or-equal`

`lessThanOrEqual`.

```ts
Metric.select((m) => m.count).where((m) => m.count.lessThanOrEqual(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "<=": 1
    }
  }
}
```

#### `where.compare/date`

A date.

```ts
Person.select((p) => p.name).where((p) => p.birthDate.gt(new Date('2000-01-01')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "birthDate": {
      ">": {
        "@date": "2000-01-01T00:00:00.000Z"
      }
    }
  }
}
```

#### `where.compare/string`

Strings compare too.

```ts
Person.select((p) => p.name).where((p) => p.name.lt('M'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "<": "M"
    }
  }
}
```

#### `where.compare/string-gt`

`gt`.

```ts
Person.select((p) => p.name).where((p) => p.name.gt('M'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      ">": "M"
    }
  }
}
```

#### `where.compare/string-gte`

`gte`.

```ts
Person.select((p) => p.name).where((p) => p.name.gte('M'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      ">=": "M"
    }
  }
}
```

#### `where.compare/string-lte`

`lte`.

```ts
Person.select((p) => p.name).where((p) => p.name.lte('M'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "<=": "M"
    }
  }
}
```

#### `where.compare/date-gte`

`gte` with a date.

```ts
Person.select((p) => p.name).where((p) => p.birthDate.gte(new Date('2000-01-01')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "birthDate": {
      ">=": {
        "@date": "2000-01-01T00:00:00.000Z"
      }
    }
  }
}
```

#### `where.compare/path`

Against another property.

```ts
Metric.select((m) => m.count).where((m) => m.score.gt(m.rating as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "score": {
      ">": {
        "@path": "rating"
      }
    }
  }
}
```

#### `where.compare/nested`

On a nested path.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.birthDate.lte(new Date('2000-01-01')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.birthDate": {
      "<=": {
        "@date": "2000-01-01T00:00:00.000Z"
      }
    }
  }
}
```

#### `where.compare/range`

Two bounds on one property do not merge into one key.

```ts
Metric.select((m) => m.count).where((m) => m.count.gte(1).and(m.count.lt(10)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "and": [
      {
        "count": {
          ">=": 1
        }
      },
      {
        "count": {
          "<": 10
        }
      }
    ]
  }
}
```

## where.one-of

Membership.

#### `where.one-of/strings`

One of several strings.

```ts
Person.select((p) => p.name).where((p) => p.hobby.oneOf(['Chess', 'Go']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "hobby": {
      "oneOf": [
        "Chess",
        "Go"
      ]
    }
  }
}
```

#### `where.one-of/not-strings`

None of several strings.

```ts
Person.select((p) => p.name).where((p) => p.hobby.notOneOf(['Golf']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "hobby": {
      "notOneOf": [
        "Golf"
      ]
    }
  }
}
```

#### `where.one-of/numbers`

Numbers.

```ts
Metric.select((m) => m.count).where((m) => m.count.oneOf([1, 2, 3.5]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "oneOf": [
        1,
        2,
        3.5
      ]
    }
  }
}
```

#### `where.one-of/dates`

Dates.

```ts
Person.select((p) => p.name).where((p) => p.birthDate.oneOf([new Date('2000-01-01'), new Date('2001-01-01')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "birthDate": {
      "oneOf": [
        {
          "@date": "2000-01-01T00:00:00.000Z"
        },
        {
          "@date": "2001-01-01T00:00:00.000Z"
        }
      ]
    }
  }
}
```

#### `where.one-of/nodes`

Nodes.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.oneOf([entity('p1'), entity('p2')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "oneOf": [
        {
          "@id": "linked://tmp/entities/p1"
        },
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  }
}
```

#### `where.one-of/not-nodes`

None of these nodes.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.notOneOf([entity('p1')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "notOneOf": [
        {
          "@id": "linked://tmp/entities/p1"
        }
      ]
    }
  }
}
```

#### `where.one-of/subject`

The subject is one of.

```ts
Person.select((p) => p.name).where((p) => p.oneOf([entity('p1'), entity('p2')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "": {
      "oneOf": [
        {
          "@id": "linked://tmp/entities/p1"
        },
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  }
}
```

#### `where.one-of/subject-not`

The subject is none of.

```ts
Person.select((p) => p.name).where((p) => p.notOneOf([entity('p1')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "": {
      "notOneOf": [
        {
          "@id": "linked://tmp/entities/p1"
        }
      ]
    }
  }
}
```

#### `where.one-of/computed-members`

Computed members of the list.

```ts
Person.select((p) => p.name).where((p) => p.name.oneOf([p.hobby.str(), 'Moa']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "oneOf": [
        [
          "STR",
          {
            "@path": "hobby"
          }
        ],
        "Moa"
      ]
    }
  }
}
```

#### `where.one-of/nodes-and-literals`

A property that takes both: nodes and literals mixed.

```ts
Notice.select((n) => n.digits).where((n) => (n.about as any).oneOf(['x', field('About')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "digits"
  ],
  "where": {
    "about": {
      "oneOf": [
        "x",
        {
          "@id": "https://example.org/field/About"
        }
      ]
    }
  }
}
```

#### `where.one-of/node-paths`

Paths to nodes as members, the subject itself too.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.oneOf([p.firstPet, p] as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "oneOf": [
        {
          "@path": "firstPet"
        },
        {
          "@path": ""
        }
      ]
    }
  }
}
```

#### `where.one-of/empty`

An empty list.

```ts
Person.select((p) => p.name).where((p) => p.hobby.oneOf([]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "hobby": {
      "oneOf": []
    }
  }
}
```

#### `where.one-of/computed`

A computed value.

```ts
Person.select((p) => p.name).where((p) => p.name.lcase().oneOf(['moa', 'jinx']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "in",
    [
      "LCASE",
      {
        "@path": "name"
      }
    ],
    "moa",
    "jinx"
  ]
}
```

#### `where.one-of/computed-not`

A computed value is not one of.

```ts
Person.select((p) => p.name).where((p) => p.name.lcase().notOneOf(['moa']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "not-in",
    [
      "LCASE",
      {
        "@path": "name"
      }
    ],
    "moa"
  ]
}
```

#### `where.one-of/negated`

`.not()` of a membership.

```ts
Person.select((p) => p.name).where((p) => p.hobby.oneOf(['Chess']).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "hobby": {
        "oneOf": [
          "Chess"
        ]
      }
    }
  }
}
```

## where.logic

Combining conditions.

#### `where.logic/and`

Different properties merge into one object.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Jogging')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": "Moa",
    "hobby": "Jogging"
  }
}
```

#### `where.logic/and-operators`

Operators merge too.

```ts
Metric.select((m) => m.count).where((m) => m.count.gt(1).and(m.rating.lte(4.5)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">": 1
    },
    "rating": {
      "<=": 4.5
    }
  }
}
```

#### `where.logic/and-same-key`

The same property twice does not merge.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.name.neq('Jinx')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa"
      },
      {
        "name": {
          "!=": "Jinx"
        }
      }
    ]
  }
}
```

#### `where.logic/and-three`

Three conditions chained: only the inner pair merges.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go')).and(p.isRealPerson.equals(true)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa",
        "hobby": "Go"
      },
      {
        "isRealPerson": true
      }
    ]
  }
}
```

#### `where.logic/and-four`

Four conditions chained.

```ts
Person.select((p) => p.name).where((p) =>
  p.name.equals('Moa').and(p.hobby.equals('Go')).and(p.isRealPerson.equals(true)).and(p.bestFriend.equals(entity('p1'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "and": [
          {
            "name": "Moa",
            "hobby": "Go"
          },
          {
            "isRealPerson": true
          }
        ]
      },
      {
        "bestFriend": {
          "@id": "linked://tmp/entities/p1"
        }
      }
    ]
  }
}
```

#### `where.logic/and-right-nested`

Nested on the right.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go').and(p.isRealPerson.equals(true))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa"
      },
      {
        "hobby": "Go",
        "isRealPerson": true
      }
    ]
  }
}
```

#### `where.logic/and-pairs`

Two merged pairs.

```ts
Person.select((p) => p.name).where((p) =>
  p.name.equals('Moa').and(p.hobby.equals('Go')).and(p.bestFriend.name.equals('Jinx').and(p.isRealPerson.equals(true))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa",
        "hobby": "Go"
      },
      {
        "bestFriend.name": "Jinx",
        "isRealPerson": true
      }
    ]
  }
}
```

#### `where.logic/or`

`or` is always a list.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.hobby.equals('Jogging')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "name": "Moa"
      },
      {
        "hobby": "Jogging"
      }
    ]
  }
}
```

#### `where.logic/or-three`

Three alternatives chained.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.name.equals('Jinx')).or(p.name.equals('Quinn')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "or": [
          {
            "name": "Moa"
          },
          {
            "name": "Jinx"
          }
        ]
      },
      {
        "name": "Quinn"
      }
    ]
  }
}
```

#### `where.logic/or-then-and`

And after or.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Jinx').or(p.hobby.equals('Go')).and(p.isRealPerson.equals(true)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "or": [
          {
            "name": "Jinx"
          },
          {
            "hobby": "Go"
          }
        ]
      },
      {
        "isRealPerson": true
      }
    ]
  }
}
```

#### `where.logic/or-of-ands`

Or of merged pairs.

```ts
Person.select((p) => p.name).where((p) =>
  p.name.equals('Jinx').and(p.hobby.equals('Go')).or(p.name.equals('Moa').and(p.hobby.equals('Chess'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "name": "Jinx",
        "hobby": "Go"
      },
      {
        "name": "Moa",
        "hobby": "Chess"
      }
    ]
  }
}
```

#### `where.logic/not`

`.not()` wraps.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "name": "Moa"
    }
  }
}
```

#### `where.logic/not-function`

`Expr.not(…)` is the same.

```ts
Person.select((p) => p.name).where((p) => Expr.not(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "name": "Moa"
    }
  }
}
```

#### `where.logic/not-and`

Not of a merged pair.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "name": "Moa",
      "hobby": "Go"
    }
  }
}
```

#### `where.logic/not-or`

Not of an or.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.hobby.equals('Go')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "or": [
        {
          "name": "Moa"
        },
        {
          "hobby": "Go"
        }
      ]
    }
  }
}
```

#### `where.logic/not-inside-and`

A `not` does not merge.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go').not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa"
      },
      {
        "not": {
          "hobby": "Go"
        }
      }
    ]
  }
}
```

#### `where.logic/or-inside-and`

Nor does an `or`.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.hobby.equals('Go').or(p.hobby.equals('Chess'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa"
      },
      {
        "or": [
          {
            "hobby": "Go"
          },
          {
            "hobby": "Chess"
          }
        ]
      }
    ]
  }
}
```

#### `where.logic/several-not`

Negated, on a path with several values.

```ts
Person.select((p) => p.name).where((p) => p.friends.name.equals('Moa').not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "friends.name": "Moa"
    }
  }
}
```

#### `where.logic/several-some-neq`

Another question: one value is another.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.neq('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "name": {
        "!=": "Moa"
      }
    }
  }
}
```

#### `where.logic/several-literals-not`

Negated, on a property with several values.

```ts
Person.select((p) => p.name).where((p) => p.nickNames.equals('S').not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "nickNames": "S"
    }
  }
}
```

#### `where.logic/several-double-not`

Negated twice.

```ts
Person.select((p) => p.name).where((p) => p.nickNames.equals('S').not().not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "not": {
        "nickNames": "S"
      }
    }
  }
}
```

#### `where.logic/several-not-or`

An `or` of one and several values, negated.

```ts
Person.select((p) => p.name).where((p) => p.nickNames.equals('S').or(p.name.equals('Moa')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "or": [
        {
          "nickNames": "S"
        },
        {
          "name": "Moa"
        }
      ]
    }
  }
}
```

#### `where.logic/several-not-field`

With a field of the same path.

```ts
Person.select((p) => p.nickNames).where((p) => p.nickNames.equals('X').not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "nickNames"
  ],
  "where": {
    "not": {
      "nickNames": "X"
    }
  }
}
```

#### `where.logic/double-not`

A double negation is kept.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').not().not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "not": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.logic/boolean-property`

A boolean property as a condition: the array form.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.and(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "and",
    {
      "@path": "isRealPerson"
    },
    [
      "=",
      {
        "@path": "name"
      },
      "Moa"
    ]
  ]
}
```

#### `where.logic/boolean-property-not`

Negated.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "not",
    {
      "@path": "isRealPerson"
    }
  ]
}
```

#### `where.logic/boolean-property-or`

As an alternative.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.or(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "or",
    {
      "@path": "isRealPerson"
    },
    [
      "=",
      {
        "@path": "name"
      },
      "Moa"
    ]
  ]
}
```

#### `where.logic/boolean-property-nested`

Only the `and`, `or` or `not` that holds it takes the array form.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.and(p.name.equals('Semmy')).or(p.hobby.equals('Chess').and(p.name.equals('Jinx'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      [
        "and",
        {
          "@path": "isRealPerson"
        },
        [
          "=",
          {
            "@path": "name"
          },
          "Semmy"
        ]
      ],
      {
        "hobby": "Chess",
        "name": "Jinx"
      }
    ]
  }
}
```

#### `where.logic/boolean-property-not-and`

Its `not` beside another condition.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.isRealPerson.not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Moa"
      },
      [
        "not",
        {
          "@path": "isRealPerson"
        }
      ]
    ]
  }
}
```

#### `where.logic/boolean-property-alone`

Alone: an `and` of one.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "and",
    {
      "@path": "isRealPerson"
    }
  ]
}
```

#### `where.logic/boolean-property-last`

As the second part of an `and`.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').and(p.isRealPerson))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "and",
    [
      "=",
      {
        "@path": "name"
      },
      "Moa"
    ],
    {
      "@path": "isRealPerson"
    }
  ]
}
```

#### `where.logic/boolean-property-last-or`

And of an `or`.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Moa').or(p.isRealPerson))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "or",
    [
      "=",
      {
        "@path": "name"
      },
      "Moa"
    ],
    {
      "@path": "isRealPerson"
    }
  ]
}
```

#### `where.logic/boolean-property-both`

Two of them.

```ts
Article.select((a) => a.title).where((a) => a.published.and(a.published.not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": [
    "and",
    {
      "@path": "published"
    },
    [
      "not",
      {
        "@path": "published"
      }
    ]
  ]
}
```

#### `where.logic/boolean-property-path`

Through a relation.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.isRealPerson)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "and",
    {
      "@path": "bestFriend.isRealPerson"
    }
  ]
}
```

#### `where.logic/boolean-property-outer`

Of the node around.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa').and(p.isRealPerson)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      "and",
      [
        "=",
        {
          "@path": "name"
        },
        "Moa"
      ],
      {
        "@path": "^.isRealPerson"
      }
    ]
  }
}
```

#### `where.logic/untyped-property`

A literal property that states no datatype may hold a boolean, so it is taken as a part.

```ts
Article.select((a) => a.title).where((a) => a.title.equals('Dikes').and(a.legacyId))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": [
    "and",
    [
      "=",
      {
        "@path": "title"
      },
      "Dikes"
    ],
    {
      "@path": "legacyId"
    }
  ]
}
```

#### `where.logic/untyped-property-not`

And negated.

```ts
Article.select((a) => a.title).where((a) => (a.legacyId as any).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": [
    "not",
    {
      "@path": "legacyId"
    }
  ]
}
```

#### `where.logic/untyped-property-alone`

But not alone.

```ts
Article.select((a) => a.title).where((a) => a.legacyId as any)
```

Refused (serialize): 

```text
Not a condition: `legacyId` states no datatype. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.logic/other-datatype`

One that states another datatype is no condition.

```ts
Article.select((a) => a.title).where((a) => a.publishedOn as any)
```

Refused (serialize): 

```text
Not a condition: `publishedOn` has the datatype <http://www.w3.org/2001/XMLSchema#date>. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.logic/other-datatype-last`

Nor a part of one.

```ts
Article.select((a) => a.title).where((a) => a.published.and(a.publishedOn as any))
```

Refused (serialize): 

```text
Not a condition: `publishedOn` has the datatype <http://www.w3.org/2001/XMLSchema#date>. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.logic/other-datatype-not`

Nor negated.

```ts
Article.select((a) => a.title).where((a) => (a.publishedOn as any).not())
```

Refused (serialize): 

```text
Not a condition: `publishedOn` has the datatype <http://www.w3.org/2001/XMLSchema#date>. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.logic/relation`

Nor is a relation.

```ts
Person.select((p) => p.name).where((p) => p.friends as any)
```

Refused (serialize): 

```text
Not a condition: `friends` is a relation. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.logic/relation-last`

Also as a part.

```ts
Person.select((p) => p.name).where((p) => p.isRealPerson.and(p.bestFriend as any))
```

Refused (serialize): 

```text
Not a condition: `bestFriend` is a relation. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.logic/node`

Nor a node.

```ts
Person.select((p) => p.name).where((p) => p as any)
```

Refused (serialize): 

```text
Not a condition: a node is none. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

## where.quantifiers

Conditions on the members of a relation.

#### `where.quantifiers/some`

Some member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "name": "Moa"
    }
  }
}
```

#### `where.quantifiers/every`

Every member.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": {
      "name": "Moa"
    }
  }
}
```

#### `where.quantifiers/none`

No member.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.hobby.equals('Chess')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "hobby": "Chess"
    }
  }
}
```

#### `where.quantifiers/some-and`

Two conditions on one member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa').and(f.hobby.equals('Go'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "name": "Moa",
      "hobby": "Go"
    }
  }
}
```

#### `where.quantifiers/every-or`

An alternative for every member.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.name.equals('Moa').or(f.name.equals('Jinx'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": {
      "or": [
        {
          "name": "Moa"
        },
        {
          "name": "Jinx"
        }
      ]
    }
  }
}
```

#### `where.quantifiers/nested-path`

On a relation of a relation.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.friends.some": {
      "name": "Moa"
    }
  }
}
```

#### `where.quantifiers/set-of-set`

On a path through two multi-valued relations.

```ts
Person.select((p) => p.name).where((p) => p.friends.friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.friends.some": {
      "name": "Moa"
    }
  }
}
```

#### `where.quantifiers/member-path`

A nested path of the member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.bestFriend.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "bestFriend.name": "Moa"
    }
  }
}
```

#### `where.quantifiers/member-itself`

The member itself.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(entity('p2'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "@id": "linked://tmp/entities/p2"
      }
    }
  }
}
```

#### `where.quantifiers/member-one-of`

The member is one of.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.oneOf([entity('p2'), entity('p3')])))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "oneOf": [
          {
            "@id": "linked://tmp/entities/p2"
          },
          {
            "@id": "linked://tmp/entities/p3"
          }
        ]
      }
    }
  }
}
```

#### `where.quantifiers/member-defined`

The member has a value.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.isDefined()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": [
      "BOUND",
      {
        "@path": "hobby"
      }
    ]
  }
}
```

#### `where.quantifiers/comparison`

A comparison.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.birthDate.lt(new Date('2000-01-01'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "birthDate": {
        "<": {
          "@date": "2000-01-01T00:00:00.000Z"
        }
      }
    }
  }
}
```

#### `where.quantifiers/untyped-relation`

On a relation that names neither a shape nor a class: the members are read as the root shape, and the key says so.

```ts
Article.select((a) => a.title).where((a) => (a.sources as any).some((s: any) => s.label.equals('Archive')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "sources.as(Shape).some": {
      "label": "Archive"
    }
  }
}
```

#### `where.quantifiers/untyped-relation-none`

The same with another quantifier.

```ts
Article.select((a) => a.title).where((a) => (a.sources as any).none((s: any) => s.label.equals('Archive')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "sources.as(Shape).none": {
      "label": "Archive"
    }
  }
}
```

#### `where.quantifiers/outer-path`

Compared with a path of the outer node: `^.`.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals(p.bestFriend.name)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "name": {
        "@path": "^.bestFriend.name"
      }
    }
  }
}
```

#### `where.quantifiers/two-of-the-member`

Two conditions, one between two properties of the member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Moa').and(f.name.equals(f.hobby))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "name": "Moa"
        },
        {
          "name": {
            "@path": "hobby"
          }
        }
      ]
    }
  }
}
```

#### `where.quantifiers/some-not`

`.not()` of `some` is `none`.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.hobby.equals('Chess')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "hobby": "Chess"
    }
  }
}
```

#### `where.quantifiers/none-not`

`.not()` of `none` is `some`.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.hobby.equals('Chess')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "hobby": "Chess"
    }
  }
}
```

#### `where.quantifiers/every-not`

`.not()` of `every` is `some` of the negated condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.equals('Chess')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "not": {
        "hobby": "Chess"
      }
    }
  }
}
```

#### `where.quantifiers/some-of-not`

`some` of a negated condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.hobby.equals('Chess').not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "not": {
        "hobby": "Chess"
      }
    }
  }
}
```

#### `where.quantifiers/none-of-not`

`none` of a negated condition is written as `every`.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.hobby.equals('Chess').not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": {
      "hobby": "Chess"
    }
  }
}
```

#### `where.quantifiers/every-of-not`

`every` of a negated condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.equals('Chess').not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": {
      "not": {
        "hobby": "Chess"
      }
    }
  }
}
```

#### `where.quantifiers/in-expression`

A computed condition on the member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.strlen().gt(3)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      ">",
      [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      3
    ]
  }
}
```

#### `where.quantifiers/not-a-condition`

The callback must return a condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name as never))
```

Refused (serialize): 

```text
Not a condition: `name` states no datatype. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.quantifiers/boolean-property`

A boolean property of the member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.isRealPerson.and(f.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      "and",
      {
        "@path": "isRealPerson"
      },
      [
        "=",
        {
          "@path": "name"
        },
        "Moa"
      ]
    ]
  }
}
```

#### `where.quantifiers/boolean-property-alone`

And nothing else.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.isRealPerson))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      "and",
      {
        "@path": "isRealPerson"
      }
    ]
  }
}
```

#### `where.quantifiers/boolean-property-every-one`

`every` of it.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.isRealPerson))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": [
      "and",
      {
        "@path": "isRealPerson"
      }
    ]
  }
}
```

#### `where.quantifiers/relation-alone`

A relation of the member is no condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends as any))
```

Refused (serialize): 

```text
Not a condition: `friends` is a relation. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.quantifiers/boolean-property-every`

One that stands alone: an `and` of one.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.isRealPerson.not()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": [
      "and",
      {
        "@path": "isRealPerson"
      }
    ]
  }
}
```

#### `where.quantifiers/filtered-some`

`some` of a filtered relation: the filter and the condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "hobby": "Chess",
      "name": "Moa"
    }
  }
}
```

#### `where.quantifiers/filtered-none`

`none` likewise.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).none((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "hobby": "Chess",
      "name": "Moa"
    }
  }
}
```

#### `where.quantifiers/filtered-every`

`every`: no member that passes the filter and fails the condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).every((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "hobby": "Chess"
        },
        {
          "not": {
            "name": "Moa"
          }
        }
      ]
    }
  }
}
```

#### `where.quantifiers/filtered-every-not`

And its `not`.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).every((f) => f.name.equals('Moa')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "hobby": "Chess"
        },
        {
          "not": {
            "name": "Moa"
          }
        }
      ]
    }
  }
}
```

#### `where.quantifiers/filtered-equals`

A filter before `equals`.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).equals(entity('p2')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "hobby": "Chess",
      "": {
        "@id": "linked://tmp/entities/p2"
      }
    }
  }
}
```

#### `where.quantifiers/filtered-nested`

A quantifier on the member comes before the filter.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.where((f) => f.hobby.equals('Chess')).every((f) => f.friends.some((g) => g.name.equals('Moa'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "friends.none": {
            "name": "Moa"
          }
        },
        {
          "hobby": "Chess"
        }
      ]
    }
  }
}
```

#### `where.quantifiers/filtered-cast`

After a cast.

```ts
Person.select((p) => p.name).where((p) =>
  p.pets.as(Dog).where((d) => d.guardDogLevel.gt(1)).some((d) => d.bestFriend.isDefined()),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "pets.as(Dog).some": {
      "and": [
        {
          "guardDogLevel": {
            ">": 1
          }
        },
        [
          "BOUND",
          {
            "@path": "bestFriend"
          }
        ]
      ]
    }
  }
}
```

#### `where.quantifiers/filtered-path`

A filter before a property.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).name.equals('Moa'))
```

Refused (serialize): 

```text
The inline filter on "friends" cannot be used in a condition or a computed value: it filters selected fields only. State the filter as a condition, such as `p.friends.some((m) => …)` on a relation.
```

#### `where.quantifiers/filtered-earlier`

A filter on an earlier relation: a quantifier on that relation.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "friends.some": {
            "name": "Moa"
          }
        },
        {
          "hobby": "Chess"
        }
      ]
    }
  }
}
```

#### `where.quantifiers/outer-prebuilt`

A condition made before, used two quantifiers further in.

```ts
Person.select((p) => p.name).where((p) => {
  const moa = p.name.equals('Moa');
  return p.friends.some((f) => f.friends.some((g) => g.hobby.equals('Chess').and(moa)));
})
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "friends.some": {
        "hobby": "Chess",
        "^.^.name": "Moa"
      }
    }
  }
}
```

#### `where.quantifiers/outer-alone`

A condition on the outer node only.

```ts
Person.select((p) => p.name).where((p) => p.friends.every(() => p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": {
      "^.name": "Moa"
    }
  }
}
```

## where.quantifier-bare

Quantifiers without a condition, and filters before a later quantifier.

#### `where.quantifier-bare/some`

Some member at all.

```ts
Person.select((p) => p.name).where((p) => p.friends.some())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      "BOUND",
      {
        "@path": ""
      }
    ]
  }
}
```

#### `where.quantifier-bare/none`

No member at all.

```ts
Person.select((p) => p.name).where((p) => p.friends.none())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": [
      "BOUND",
      {
        "@path": ""
      }
    ]
  }
}
```

#### `where.quantifier-bare/filtered-some`

A member that passes the filter.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).some())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "hobby": "Chess"
        },
        [
          "BOUND",
          {
            "@path": ""
          }
        ]
      ]
    }
  }
}
```

#### `where.quantifier-bare/filtered-none`

No member that passes it.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).none())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "hobby": "Chess"
        },
        [
          "BOUND",
          {
            "@path": ""
          }
        ]
      ]
    }
  }
}
```

#### `where.quantifier-bare/nested`

Inside another quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.pets.none()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "pets.none": [
        "BOUND",
        {
          "@path": ""
        }
      ]
    }
  }
}
```

#### `where.quantifier-bare/earlier-none`

`none` after a filter on an earlier relation.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.none((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "friends.some": {
            "name": "Moa"
          }
        },
        {
          "hobby": "Chess"
        }
      ]
    }
  }
}
```

#### `where.quantifier-bare/earlier-every`

`every` after one.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.every((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "friends.some": {
            "not": {
              "name": "Moa"
            }
          }
        },
        {
          "hobby": "Chess"
        }
      ]
    }
  }
}
```

#### `where.quantifier-bare/earlier-equals`

`equals` after one.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.equals(entity('p2')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "friends.some": {
            "": {
              "@id": "linked://tmp/entities/p2"
            }
          }
        },
        {
          "hobby": "Chess"
        }
      ]
    }
  }
}
```

#### `where.quantifier-bare/earlier-far`

With a relation between the filter and the quantifier.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.where((f) => f.hobby.equals('Chess')).bestFriend.friends.some((f) => f.name.equals('Moa')),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "bestFriend.friends.some": {
            "name": "Moa"
          }
        },
        {
          "hobby": "Chess"
        }
      ]
    }
  }
}
```

#### `where.quantifier-bare/earlier-outer`

The condition stands one node further in than it is written, which its outer paths count.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.where((f) => f.hobby.neq(p.hobby)).friends.some((g) => g.name.neq(p.name)),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "friends.some": {
            "name": {
              "!=": {
                "@path": "^.^.name"
              }
            }
          }
        },
        {
          "hobby": {
            "!=": {
              "@path": "^.hobby"
            }
          }
        }
      ]
    }
  }
}
```

#### `where.quantifier-bare/earlier-size`

A count after a filter.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals('Chess')).friends.size().gt(1))
```

Refused (serialize): 

```text
The inline filter on "friends" cannot be used in a condition or a computed value: it filters selected fields only. State the filter as a condition, such as `p.friends.some((m) => …)` on a relation.
```

## where.outer

Paths of the nodes around a member (`^`).

#### `where.outer/node`

The outer node itself.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.bestFriend.equals(p)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "bestFriend": {
        "@path": "^"
      }
    }
  }
}
```

#### `where.outer/node-is-member`

The member is the outer node.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(p)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "@path": "^"
      }
    }
  }
}
```

#### `where.outer/node-on-the-left`

The outer node on the left.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => p.equals(f)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "^": {
        "@path": ""
      }
    }
  }
}
```

#### `where.outer/left`

An outer property on the left.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => p.name.equals(f.name)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "^.name": {
        "@path": "name"
      }
    }
  }
}
```

#### `where.outer/one-of`

Members of a list.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.oneOf([p, p.bestFriend])))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "oneOf": [
          {
            "@path": "^"
          },
          {
            "@path": "^.bestFriend"
          }
        ]
      }
    }
  }
}
```

#### `where.outer/not-equals`

With an operator.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.neq(p.name)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "name": {
        "!=": {
          "@path": "^.name"
        }
      }
    }
  }
}
```

#### `where.outer/operators`

Two on one member.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.birthDate.lt(p.birthDate).and(f.name.neq(p.name))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "birthDate": {
        "<": {
          "@path": "^.birthDate"
        }
      },
      "name": {
        "!=": {
          "@path": "^.name"
        }
      }
    }
  }
}
```

#### `where.outer/quantifier`

A quantifier on a relation of the outer node; inside it that node is still one out.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => p.friends.some((g) => g.name.equals(f.hobby))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "^.friends.some": {
        "name": {
          "@path": "^.hobby"
        }
      }
    }
  }
}
```

#### `where.outer/two-out`

Two nodes out.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.name.equals(p.name).and(g.hobby.equals(f.hobby)))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "friends.some": {
        "name": {
          "@path": "^.^.name"
        },
        "hobby": {
          "@path": "^.hobby"
        }
      }
    }
  }
}
```

#### `where.outer/size`

A number of values of the outer node.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.size().gt(p.friends.size())))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      ">",
      [
        "count",
        {
          "@path": "friends"
        }
      ],
      [
        "count",
        {
          "@path": "^.friends"
        }
      ]
    ]
  }
}
```

#### `where.outer/size-left`

On the left.

```ts
Person.select((p) => p.name).where((p) => p.friends.some(() => p.friends.size().gt(1)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      ">",
      [
        "count",
        {
          "@path": "^.friends"
        }
      ],
      1
    ]
  }
}
```

#### `where.outer/computed`

In a computed value.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.strlen().gt(p.name.strlen())))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      ">",
      [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      [
        "STRLEN",
        {
          "@path": "^.name"
        }
      ]
    ]
  }
}
```

#### `where.outer/cast`

With a cast.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.strlen().gt(p.pets.as(Dog).guardDogLevel)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      ">",
      [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      {
        "@path": "^.pets.as(Dog).guardDogLevel"
      }
    ]
  }
}
```

#### `where.outer/boolean`

A boolean property of the outer node beside a condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => p.isRealPerson.and(f.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      "and",
      {
        "@path": "^.isRealPerson"
      },
      [
        "=",
        {
          "@path": "name"
        },
        "Moa"
      ]
    ]
  }
}
```

#### `where.outer/every`

In `every`.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.hobby.equals(p.hobby)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.every": {
      "hobby": {
        "@path": "^.hobby"
      }
    }
  }
}
```

#### `where.outer/filtered`

In the filter and in the quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.hobby.equals(p.hobby)).some((f) => f.name.neq(p.name)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "hobby": {
        "@path": "^.hobby"
      },
      "name": {
        "!=": {
          "@path": "^.name"
        }
      }
    }
  }
}
```

#### `where.outer/implicit-some`

A set compared with a node of the same node: the set is a quantifier, so the path is one out.

```ts
Person.select((p) => p.name).where((p) => p.friends.equals(p.bestFriend))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "@path": "^.bestFriend"
      }
    }
  }
}
```

#### `where.outer/minus`

In `minus`.

```ts
Person.select((p) => p.name).minus((p) => p.friends.some((f) => f.name.equals(p.name)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "friends.some": {
          "name": {
            "@path": "^.name"
          }
        }
      }
    }
  ]
}
```

#### `where.outer/sort-filter`

In the filter of a sort key.

```ts
Person.select((p) => p.name).orderBy((p) => p.friends.where((f) => f.hobby.equals(p.hobby)).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "friends.name": {
        "direction": "ASC",
        "where": {
          "hobby": {
            "@path": "^.hobby"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `where.outer/count`

In a count.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals(p.name))).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "friends.some": {
      "name": {
        "@path": "^.name"
      }
    }
  }
}
```

#### `where.outer/update`

In the filter of an update.

```ts
Person.update({hobby: 'Go'}).where((p) => p.friends.some((f) => f.name.equals(p.name)))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Go"
  },
  "where": {
    "friends.some": {
      "name": {
        "@path": "^.name"
      }
    }
  }
}
```

#### `where.outer/delete`

In that of a delete.

```ts
Person.deleteWhere((p) => p.friends.some((f) => f.name.equals(p.name)))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "friends.some": {
      "name": {
        "@path": "^.name"
      }
    }
  }
}
```

#### `where.outer/other-query`

A path of another query.

```ts
let other: any;
Person.select((p) => p.name).where((p) => {
  other = p;
  return p.name.equals('Moa');
}).toJSON();
return Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals(other.name)));
```

Refused (serialize): 

```text
A path of another query is used in this one: its callback has already returned. Use the parameters of this query and of the callbacks around it.
```

## where.node-path

Nodes compared with the end of a path.

#### `where.node-path/path`

Another relation.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.equals(p.firstPet as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "@path": "firstPet"
    }
  }
}
```

#### `where.node-path/subject`

The subject on the right.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.equals(p))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "@path": ""
    }
  }
}
```

#### `where.node-path/subject-left`

On the left.

```ts
Person.select((p) => p.name).where((p) => p.equals(p.bestFriend))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "": {
      "@path": "bestFriend"
    }
  }
}
```

## where.match

Conditions on the nodes of a shape that no relation reaches (`match`).

#### `where.match/some`

Some node that fits.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).some())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).some": {
      "and": [
        {
          "author": {
            "@path": "^"
          }
        },
        [
          "BOUND",
          {
            "@path": ""
          }
        ]
      ]
    }
  }
}
```

#### `where.match/some-condition`

And meets a condition.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).some((a) => a.title.equals('Dikes')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).some": {
      "author": {
        "@path": "^"
      },
      "title": "Dikes"
    }
  }
}
```

#### `where.match/none`

No node that fits.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).none())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).none": {
      "and": [
        {
          "author": {
            "@path": "^"
          }
        },
        [
          "BOUND",
          {
            "@path": ""
          }
        ]
      ]
    }
  }
}
```

#### `where.match/every`

Every one that fits.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).every((a) => a.title.equals('Dikes')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).none": {
      "and": [
        {
          "author": {
            "@path": "^"
          }
        },
        {
          "not": {
            "title": "Dikes"
          }
        }
      ]
    }
  }
}
```

#### `where.match/every-node`

Without a condition: all nodes of the shape.

```ts
Person.select((p) => p.name).where((p) => Article.match().some((a) => a.title.equals(p.name)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).some": {
      "title": {
        "@path": "^.name"
      }
    }
  }
}
```

#### `where.match/size`

Their number.

```ts
Person.select((p) => p.name).where(() => Article.match().size().gt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "match(Article)"
      }
    ],
    1
  ]
}
```

#### `where.match/filtered-size`

The number of those that fit.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).size().gt(1))
```

Refused (serialize): 

```text
The inline filter on "match(Article)" cannot be used in a condition or a computed value: it filters selected fields only. State the filter as a condition, such as `p.match(Article).some((m) => …)` on a relation.
```

#### `where.match/then-relation`

A quantifier on a relation of theirs.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).author.friends.some((f: any) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).some": {
      "and": [
        {
          "author.friends.some": {
            "name": "Moa"
          }
        },
        {
          "author": {
            "@path": "^"
          }
        }
      ]
    }
  }
}
```

#### `where.match/cast-relation`

On one that is cast.

```ts
Person.select((p) => p.name).where((p) => Article.match((a) => a.author.equals(p)).topics.as(Topic).some((t: any) => t.name.equals('Birds')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "match(Article).some": {
      "and": [
        {
          "topics.some": {
            "name": "Birds"
          }
        },
        {
          "author": {
            "@path": "^"
          }
        }
      ]
    }
  }
}
```

#### `where.match/nested`

Inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => Article.match((a) => a.author.equals(f).and(a.title.equals(p.name))).some()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "match(Article).some": {
        "and": [
          {
            "author": {
              "@path": "^"
            },
            "title": {
              "@path": "^.^.name"
            }
          },
          [
            "BOUND",
            {
              "@path": ""
            }
          ]
        ]
      }
    }
  }
}
```

#### `where.match/minus`

In `minus`.

```ts
Person.select((p) => p.name).minus((p) => Article.match((a) => a.author.equals(p)).some())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "match(Article).some": {
          "and": [
            {
              "author": {
                "@path": "^"
              }
            },
            [
              "BOUND",
              {
                "@path": ""
              }
            ]
          ]
        }
      }
    }
  ]
}
```

#### `where.match/delete`

In the filter of a delete.

```ts
Person.deleteWhere((p) => Article.match((a) => a.author.equals(p)).none())
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "match(Article).none": {
      "and": [
        {
          "author": {
            "@path": "^"
          }
        },
        [
          "BOUND",
          {
            "@path": ""
          }
        ]
      ]
    }
  }
}
```

## where.quantifier-nesting

Quantifiers inside quantifiers.

#### `where.quantifier-nesting/some-some`

Some, some.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "friends.some": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/some-none`

Some, none.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.none((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "friends.none": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/some-every`

Some, every.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.every((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "friends.every": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/every-some`

Every, some.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.some((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "friends.none": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/every-none`

Every, none.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.none((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "friends.some": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/every-every`

Every, every.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.every((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "friends.some": {
        "not": {
          "name": "Moa"
        }
      }
    }
  }
}
```

#### `where.quantifier-nesting/none-some`

None, some.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.some((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "friends.some": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/none-none`

None, none.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.none((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "friends.none": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/none-every`

None, every.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.every((g) => g.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "friends.every": {
        "name": "Moa"
      }
    }
  }
}
```

#### `where.quantifier-nesting/three`

Three levels.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.pets.some((x) => x.isIri()))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "friends.some": {
        "pets.some": [
          "isIRI",
          {
            "@path": ""
          }
        ]
      }
    }
  }
}
```

#### `where.quantifier-nesting/chain-inside`

A chain inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.some((g) => g.name.equals('Moa')).and(f.name.equals('Jinx'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "and": [
        {
          "friends.some": {
            "name": "Moa"
          }
        },
        {
          "name": "Jinx"
        }
      ]
    }
  }
}
```

#### `where.quantifier-nesting/chain-inside-every`

A chain inside `every`.

```ts
Person.select((p) => p.name).where((p) => p.friends.every((f) => f.friends.some((g) => g.name.equals('Moa')).or(f.name.equals('Jinx'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "friends.none": {
            "name": "Moa"
          }
        },
        {
          "not": {
            "name": "Jinx"
          }
        }
      ]
    }
  }
}
```

#### `where.quantifier-nesting/chain-inside-none`

A chain inside `none`.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.friends.some((g) => g.name.equals('Moa')).and(f.name.equals('Jinx'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "and": [
        {
          "friends.some": {
            "name": "Moa"
          }
        },
        {
          "name": "Jinx"
        }
      ]
    }
  }
}
```

## where.quantifier-logic

Quantifiers combined with other conditions.

#### `where.quantifier-logic/and-condition`

A quantifier, and a plain condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy"
      }
    ]
  }
}
```

#### `where.quantifier-logic/and-boolean-property`

A quantifier, and a boolean property.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.isRealPerson))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      [
        "and",
        {
          "@path": "isRealPerson"
        }
      ]
    ]
  }
}
```

#### `where.quantifier-logic/and-relation`

And a relation, which is no condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.bestFriend as any))
```

Refused (serialize): 

```text
Not a condition: `bestFriend` is a relation. A condition is a comparison (`.equals(…)`, `.isDefined()`), a quantifier (`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.
```

#### `where.quantifier-logic/or-condition`

A quantifier, or a plain condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).or(p.name.equals('Semmy')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy"
      }
    ]
  }
}
```

#### `where.quantifier-logic/and-quantifier`

Two quantifiers.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.pets.none((x) => x.isBlank())))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "pets.none": [
          "isBlank",
          {
            "@path": ""
          }
        ]
      }
    ]
  }
}
```

#### `where.quantifier-logic/and-same-relation`

Two quantifiers on one relation do not merge.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.name.equals('Jinx')).and(p.friends.some((f) => f.name.equals('Moa'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "friends.some": {
          "name": "Moa"
        }
      }
    ]
  }
}
```

#### `where.quantifier-logic/or-quantifier`

Either of two quantifiers.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).or(p.friends.every((f) => f.name.equals('Moa'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "friends.every": {
          "name": "Moa"
        }
      }
    ]
  }
}
```

#### `where.quantifier-logic/chain-and`

A chain of three nests to the left.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).and(p.hobby.equals('Go')),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "and": [
          {
            "friends.some": {
              "name": "Jinx"
            }
          },
          {
            "name": "Semmy"
          }
        ]
      },
      {
        "hobby": "Go"
      }
    ]
  }
}
```

#### `where.quantifier-logic/chain-mixed`

And, then or, then and.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends
    .some((f) => f.name.equals('Jinx'))
    .and(p.name.equals('Semmy'))
    .or(p.hobby.equals('Go'))
    .and(p.pets.some((x) => x.isIri())),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "or": [
          {
            "and": [
              {
                "friends.some": {
                  "name": "Jinx"
                }
              },
              {
                "name": "Semmy"
              }
            ]
          },
          {
            "hobby": "Go"
          }
        ]
      },
      {
        "pets.some": [
          "isIRI",
          {
            "@path": ""
          }
        ]
      }
    ]
  }
}
```

#### `where.quantifier-logic/and-pair`

And a merged pair.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy').and(p.hobby.equals('Go'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy",
        "hobby": "Go"
      }
    ]
  }
}
```

#### `where.quantifier-logic/and-chain`

And another chain.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.name.equals('Jinx')).and(p.pets.some((x) => x.isIri()).or(p.name.equals('Semmy'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "or": [
          {
            "pets.some": [
              "isIRI",
              {
                "@path": ""
              }
            ]
          },
          {
            "name": "Semmy"
          }
        ]
      }
    ]
  }
}
```

#### `where.quantifier-logic/and-computed`

And a computed condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.strlen().gt(3)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        3
      ]
    ]
  }
}
```

#### `where.quantifier-logic/not-and`

The negation of a chain turns every part around.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "friends.none": {
          "name": "Jinx"
        }
      },
      {
        "not": {
          "name": "Semmy"
        }
      }
    ]
  }
}
```

#### `where.quantifier-logic/not-or`

The negation of an `or` chain.

```ts
Person.select((p) => p.name).where((p) => p.friends.none((f) => f.name.equals('Jinx')).or(p.name.equals('Semmy')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "not": {
          "name": "Semmy"
        }
      }
    ]
  }
}
```

#### `where.quantifier-logic/not-chain-quantifiers`

The negation of a chain of quantifiers.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.name.equals('Jinx')).and(p.pets.every((x) => x.isIri())).not(),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "friends.none": {
          "name": "Jinx"
        }
      },
      {
        "pets.some": {
          "not": [
            "isIRI",
            {
              "@path": ""
            }
          ]
        }
      }
    ]
  }
}
```

#### `where.quantifier-logic/not-unwraps`

A negated condition in the chain loses its `not`.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy').not()).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "friends.none": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy"
      }
    ]
  }
}
```

#### `where.quantifier-logic/not-chain-three`

The negation of three.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).or(p.hobby.equals('Go')).not(),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "or": [
          {
            "friends.none": {
              "name": "Jinx"
            }
          },
          {
            "not": {
              "name": "Semmy"
            }
          }
        ]
      },
      {
        "not": {
          "hobby": "Go"
        }
      }
    ]
  }
}
```

#### `where.quantifier-logic/not-twice`

Negated twice.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.name.equals('Jinx')).and(p.name.equals('Semmy')).not().not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy"
      }
    ]
  }
}
```

#### `where.quantifier-logic/condition-first`

A plain condition cannot be followed by a quantifier: put the quantifier first.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Semmy').and(p.friends.some((f) => f.name.equals('Jinx')) as never))
```

Refused (serialize): 

```text
Invalid expression input: [object Object]
```

Core's builder refuses this order. A library takes it as well and writes the quantifier first, as for `quantifier.and(condition)`; see "Where a case is silent" in the README.

#### `where.quantifier-logic/condition-first-or`

The same for `or`.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Semmy').or(p.friends.some((f) => f.name.equals('Jinx')) as never))
```

Refused (serialize): 

```text
Invalid expression input: [object Object]
```

Core's builder refuses this order. A library takes it as well and writes the quantifier first, as for `quantifier.and(condition)`; see "Where a case is silent" in the README.

## where.cast

Casts in conditions.

#### `where.cast/declaring-shape`

The segment names the shape that declares the property, not the one cast to.

```ts
Notice.select((n) => n.digits).where((n) => n.entries.as(PressReleaseShape).status.equals('draft'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "digits"
  ],
  "where": {
    "entries.as(Article).status": "draft"
  }
}
```

#### `where.cast/quantifier-target`

A quantifier names the shape cast to.

```ts
Notice.select((n) => n.digits).where((n) => n.entries.as(PressReleaseShape).some((e) => e.status.equals('draft')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    "digits"
  ],
  "where": {
    "entries.as(PressRelease).some": {
      "status": "draft"
    }
  }
}
```

#### `where.cast/path`

A cast path: `as(…)` is part of the key.

```ts
Person.select((p) => p.name).where((p) => p.pets.as(Dog).guardDogLevel.equals(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "pets.as(Dog).guardDogLevel": 2
  }
}
```

#### `where.cast/quantifier`

A quantifier on a cast relation.

```ts
Person.select((p) => p.name).where((p) => p.pets.as(Dog).some((d) => d.guardDogLevel.gt(2)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "pets.as(Dog).some": {
      "guardDogLevel": {
        ">": 2
      }
    }
  }
}
```

#### `where.cast/quantifier-every`

`every` on a cast relation.

```ts
Person.select((p) => p.name).where((p) => p.pets.as(Dog).every((d) => d.guardDogLevel.equals(2)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "pets.as(Dog).every": {
      "guardDogLevel": 2
    }
  }
}
```

#### `where.cast/quantifier-none`

`none` on a cast relation.

```ts
Person.select((p) => p.name).where((p) => p.pets.as(Dog).none((d) => d.guardDogLevel.equals(2)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "pets.as(Dog).none": {
      "guardDogLevel": 2
    }
  }
}
```

#### `where.cast/same-shape`

A cast to the declared shape is not written.

```ts
Person.select((p) => p.name).where((p) => p.pets.as(Pet).some((x) => x.isIri()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "pets.some": [
      "isIRI",
      {
        "@path": ""
      }
    ]
  }
}
```

#### `where.cast/nested-quantifier`

A cast inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.pets.as(Dog).some((d) => d.guardDogLevel.gt(2))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "pets.as(Dog).some": {
        "guardDogLevel": {
          ">": 2
        }
      }
    }
  }
}
```

#### `where.cast/inside-quantifier`

A cast path inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.firstPet.as(Dog).guardDogLevel.gt(2)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "firstPet.as(Dog).guardDogLevel": {
        ">": 2
      }
    }
  }
}
```

#### `where.cast/employee`

In an inline filter.

```ts
Person.select((p) => p.friends.as(Employee).where((e) => e.department.equals('Sales')).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.as(Employee).name": {
        "where": {
          "as(Employee).department": "Sales"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `where.cast/merged`

Merged with another condition.

```ts
Person.select((p) => p.name).where((p) => p.firstPet.as(Dog).guardDogLevel.gt(2).and(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "firstPet.as(Dog).guardDogLevel": {
      ">": 2
    },
    "name": "Moa"
  }
}
```

#### `where.cast/two-segments`

Casts at two segments.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.as(Employee).firstPet.as(Dog).guardDogLevel.gt(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend.firstPet.as(Dog).guardDogLevel": {
      ">": 2
    }
  }
}
```

#### `where.cast/unshaped-relation`

Casting a relation that declares no shape.

```ts
Article.select((a) => a.title).where((a) => a.license.as(Topic).name.equals('CC0'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "license.as(Topic).name": "CC0"
  }
}
```

#### `where.cast/computed`

A cast path in a computed condition.

```ts
Person.select((p) => p.name).where((p) => p.firstPet.as(Dog).guardDogLevel.plus(1).gt(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "+",
      {
        "@path": "firstPet.as(Dog).guardDogLevel"
      },
      1
    ],
    2
  ]
}
```

## where.existence

Having a value.

#### `where.existence/defined`

A literal has a value.

```ts
Person.select((p) => p.name).where((p) => p.hobby.isDefined())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "BOUND",
    {
      "@path": "hobby"
    }
  ]
}
```

#### `where.existence/not-defined`

A literal has none.

```ts
Person.select((p) => p.name).where((p) => p.hobby.isNotDefined())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": [
      "BOUND",
      {
        "@path": "hobby"
      }
    ]
  }
}
```

#### `where.existence/relation`

A relation has a value.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.isDefined())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "BOUND",
    {
      "@path": "bestFriend"
    }
  ]
}
```

#### `where.existence/relation-not`

A relation has none.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.isNotDefined())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": [
      "BOUND",
      {
        "@path": "bestFriend"
      }
    ]
  }
}
```

#### `where.existence/nested`

On a nested path.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.hobby.isDefined())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "BOUND",
    {
      "@path": "bestFriend.hobby"
    }
  ]
}
```

#### `where.existence/and`

S-expressions never merge.

```ts
Person.select((p) => p.name).where((p) => p.hobby.isDefined().and(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      [
        "BOUND",
        {
          "@path": "hobby"
        }
      ],
      {
        "name": "Moa"
      }
    ]
  }
}
```

#### `where.existence/or`

In an `or`.

```ts
Person.select((p) => p.name).where((p) => p.hobby.isNotDefined().or(p.hobby.equals('Chess')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      {
        "not": [
          "BOUND",
          {
            "@path": "hobby"
          }
        ]
      },
      {
        "hobby": "Chess"
      }
    ]
  }
}
```

## where.terms

Tests on the kind of term.

#### `where.terms/subject-iri`

The subject is an IRI.

```ts
Person.select((p) => p.name).where((p) => p.isIri())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "isIRI",
    {
      "@path": ""
    }
  ]
}
```

#### `where.terms/subject-blank`

The subject is a blank node.

```ts
Person.select((p) => p.name).where((p) => p.isBlank())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "isBlank",
    {
      "@path": ""
    }
  ]
}
```

#### `where.terms/relation-iri`

A relation holds an IRI.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.isIri())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "isIRI",
    {
      "@path": "bestFriend"
    }
  ]
}
```

#### `where.terms/relation-blank`

A relation holds a blank node.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.isBlank())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "isBlank",
    {
      "@path": "bestFriend"
    }
  ]
}
```

#### `where.terms/not`

Negated.

```ts
Person.select((p) => p.name).where((p) => p.isIri().not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": [
      "isIRI",
      {
        "@path": ""
      }
    ]
  }
}
```

#### `where.terms/string-of-node`

The IRI as a string.

```ts
Person.select((p) => p.name).where((p) => p.str().startsWith('https://'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "STRSTARTS",
    [
      "STR",
      {
        "@path": ""
      }
    ],
    "https://"
  ]
}
```

#### `where.terms/string-of-relation`

The IRI of a relation as a string.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.str().contains('p2'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "CONTAINS",
    [
      "STR",
      {
        "@path": "bestFriend"
      }
    ],
    "p2"
  ]
}
```

## where.size

Conditions on the number of values.

#### `where.size/equals`

Exactly.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().equals(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/eq`

`eq`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().eq(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/neq`

`neq`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().neq(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "!=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/not-equals`

`notEquals`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().notEquals(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "!=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/gt`

`gt`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().gt(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/greater-than`

`greaterThan`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().greaterThan(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/gte`

`gte`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().gte(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/greater-than-or-equal`

`greaterThanOrEqual`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().greaterThanOrEqual(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/lt`

`lt`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().lt(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "<",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/less-than`

`lessThan`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().lessThan(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "<",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/lte`

`lte`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().lte(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "<=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/less-than-or-equal`

`lessThanOrEqual`.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().lessThanOrEqual(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "<=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `where.size/literal`

Of a multi-valued literal.

```ts
Person.select((p) => p.name).where((p) => p.nickNames.size().gt(0))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "nickNames"
      }
    ],
    0
  ]
}
```

#### `where.size/nested`

Of a nested relation.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.friends.size().gt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "bestFriend.friends"
      }
    ],
    1
  ]
}
```

#### `where.size/in-quantifier`

Inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.friends.size().gt(1)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": [
      ">",
      [
        "count",
        {
          "@path": "friends"
        }
      ],
      1
    ]
  }
}
```

#### `where.size/and`

With another condition.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().gt(1).and(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      [
        ">",
        [
          "count",
          {
            "@path": "friends"
          }
        ],
        1
      ],
      {
        "name": "Moa"
      }
    ]
  }
}
```

#### `where.size/second`

As the second condition.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Semmy').and(p.friends.size().gt(1)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Semmy"
      },
      [
        ">",
        [
          "count",
          {
            "@path": "friends"
          }
        ],
        1
      ]
    ]
  }
}
```

#### `where.size/not`

Negated.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().gt(1).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": [
      ">",
      [
        "count",
        {
          "@path": "friends"
        }
      ],
      1
    ]
  }
}
```

#### `where.size/one-of`

One of several numbers.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().oneOf([1, 2]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "in",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    1,
    2
  ]
}
```

#### `where.size/not-one-of`

None of them.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().notOneOf([1, 2]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "not-in",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    1,
    2
  ]
}
```

#### `where.size/one-of-member`

As one of the values of a list.

```ts
Metric.select((m) => m.count).where((m) => m.count.oneOf([m.scores.size() as any, 7]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      "oneOf": [
        [
          "count",
          {
            "@path": "scores"
          }
        ],
        7
      ]
    }
  }
}
```

#### `where.size/two-sizes`

Compared with another count.

```ts
Person.select((p) => p.name).where((p) => p.friends.size().gt(p.nickNames.size()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    [
      "count",
      {
        "@path": "nickNames"
      }
    ]
  ]
}
```

#### `where.size/against-property`

Compared with a property.

```ts
Metric.select((m) => m.count).where((m) => m.scores.size().gt(m.count))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "scores"
      }
    ],
    {
      "@path": "count"
    }
  ]
}
```

#### `where.size/argument`

As the right side of a property.

```ts
Metric.select((m) => m.count).where((m) => m.count.gt(m.scores.size() as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">": [
        "count",
        {
          "@path": "scores"
        }
      ]
    }
  }
}
```

#### `where.size/argument-equals`

Also for equality.

```ts
Metric.select((m) => m.count).where((m) => m.count.equals(m.scores.size()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": [
      "count",
      {
        "@path": "scores"
      }
    ]
  }
}
```

#### `where.size/in-filter`

In an inline filter.

```ts
Person.select((p) => p.friends.where((f) => f.friends.size().gt(1)).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": [
          ">",
          [
            "count",
            {
              "@path": "friends"
            }
          ],
          1
        ],
        "whereIndex": 0
      }
    }
  ]
}
```

#### `where.size/filtered`

Of a filtered relation.

```ts
Person.select((p) => p.name).where((p) => p.friends.where((f) => f.name.equals('Moa')).size().gt(1))
```

Refused (serialize): 

```text
The inline filter on "friends" cannot be used in a condition or a computed value: it filters selected fields only. State the filter as a condition, such as `p.friends.some((m) => …)` on a relation.
```

## where.special-labels

Labels that read like something else.

#### `where.special-labels/type`

A filter on the inherited `label` property.

```ts
Person.select((p) => p.name).where((p) => (p as any).label.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "label": "Moa"
  }
}
```

#### `where.special-labels/type-property`

A filter on the inherited `type` property.

```ts
Person.select((p) => p.name).where((p) => (p as any).type.equals(field('Topic')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "type.some": {
      "": {
        "@id": "https://example.org/field/Topic"
      }
    }
  }
}
```

#### `where.special-labels/count-property`

A property named `count`.

```ts
Metric.select((m) => m.count).where((m) => m.count.gt(1).and(m.score.gt(1)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "count": {
      ">": 1
    },
    "score": {
      ">": 1
    }
  }
}
```

## context

Values that are known only when the query runs.

#### `context/subject`

As the subject.

```ts
Person.select((p) => p.name).for(getQueryContext('user'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": {
    "@ctx": "user"
  },
  "one": true
}
```

#### `context/subject-set`

A context that is already set is resolved for the subject.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.select((p) => p.name).for(getQueryContext('user'));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p3",
  "one": true
}
```

#### `context/subject-after-null`

Without a value it takes back `.for(null)`.

```ts
Person.select((p) => p.name).for(null).for(getQueryContext('user'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": {
    "@ctx": "user"
  },
  "one": true
}
```

#### `context/subject-set-after-null`

And so it does with a value.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.select((p) => p.name).for(null).for(getQueryContext('user'));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p3",
  "one": true
}
```

#### `context/subject-then-changed`

The subject is resolved at the call: a later value does not count.

```ts
setQueryContext('user', entity('p3'), Person);
const query = Person.select((p) => p.name).for(getQueryContext('user'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p3",
  "one": true
}
```

#### `context/subject-then-set`

A reference at the call stays one, also when the context gets a value later.

```ts
const query = Person.select((p) => p.name).for(getQueryContext('user'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": {
    "@ctx": "user"
  },
  "one": true
}
```

#### `context/subjects-then-changed`

`.forAll` resolves at the call too.

```ts
setQueryContext('user', entity('p3'), Person);
const query = Person.select((p) => p.name).forAll([getQueryContext('user'), entity('p1')]);
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subjects": [
    "linked://tmp/entities/p3",
    "linked://tmp/entities/p1"
  ]
}
```

#### `context/update-target-then-changed`

The target of an update likewise.

```ts
setQueryContext('user', entity('p3'), Person);
const query = Person.update({hobby: 'Chess'}).for(getQueryContext('user'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p3"
}
```

#### `context/update-target-then-set`

And when it is set only later.

```ts
const query = Person.update({hobby: 'Chess'}).for(getQueryContext('user'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": {
    "@ctx": "user"
  }
}
```

#### `context/upsert-target-then-changed`

The target of an upsert likewise.

```ts
setQueryContext('user', entity('p3'), Person);
const query = Person.upsert({hobby: 'Chess'}).for(getQueryContext('user'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p3"
}
```

#### `context/remove-then-changed`

A removed value is resolved when the query is serialized: the later value counts.

```ts
setQueryContext('user', entity('p3'), Person);
const query = Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@remove": [
        "linked://tmp/entities/p4"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/remove-then-set`

So it may get its value after the call.

```ts
const query = Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
setQueryContext('user', entity('p4'), Person);
return query;
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@remove": [
        "linked://tmp/entities/p4"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/add-set`

An added value stays a reference.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.update({friends: {add: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@ctx": "user"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/where`

Compared with a relation.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.equals(getQueryContext('user')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "@ctx": "user"
    }
  }
}
```

#### `context/where-set`

A context that is set is still written as a reference in a condition.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.select((p) => p.name).where((p) => p.bestFriend.equals(getQueryContext('user')));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "@ctx": "user"
    }
  }
}
```

#### `context/where-subject`

Compared with the subject.

```ts
Person.select((p) => p.name).where((p) => p.equals(getQueryContext('user')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "": {
      "@ctx": "user"
    }
  }
}
```

#### `context/where-set-relation`

Compared with a multi-valued relation.

```ts
Person.select((p) => p.name).where((p) => p.friends.equals(getQueryContext('user')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "@ctx": "user"
      }
    }
  }
}
```

#### `context/where-some`

Inside a quantifier.

```ts
Person.select((p) => p.name).where((p) => p.friends.some((f) => f.equals(getQueryContext('user'))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "": {
        "@ctx": "user"
      }
    }
  }
}
```

#### `context/one-of`

In a list of nodes.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.oneOf([getQueryContext('user') as any, entity('p2')]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "oneOf": [
        {
          "@ctx": "user"
        },
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  }
}
```

#### `context/path`

A property of the context.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).where((p) => p.name.equals(user.name));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "@ctx": "user",
      "@path": "name"
    }
  }
}
```

#### `context/path-nested`

Only one property of a context, not a longer path.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).where((p) => p.name.equals(user.bestFriend.name));
```

Refused (serialize): 

```text
`getQueryContext('user').bestFriend.name` is a path of 2 steps, and a query can read a query context's own properties only. Set a context of its own for the node in between.
```

#### `context/path-other-shape`

A property of the context, whose shape is not the one that is read: a cast says so.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Article.select((a) => a.title).where((a) => a.author.name.equals(user.name));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "author.name": {
      "@ctx": "user",
      "@path": "as(Person).name"
    }
  }
}
```

#### `context/minus`

In `minus`.

```ts
Person.select((p) => p.name).minus((p) => p.equals(getQueryContext('user')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "": {
          "@ctx": "user"
        }
      }
    }
  ]
}
```

#### `context/inline-filter`

In an inline filter.

```ts
Person.select((p) => p.friends.where((f) => f.bestFriend.equals(getQueryContext('user'))).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "bestFriend": {
            "@ctx": "user"
          }
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `context/update-target`

As the target of an update.

```ts
Person.update({hobby: 'Chess'}).for(getQueryContext('user'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": {
    "@ctx": "user"
  }
}
```

#### `context/update-target-set`

A context that is set gives its id.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.update({hobby: 'Chess'}).for(getQueryContext('user'));
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p3"
}
```

#### `context/update-value-set`

As a value it stays a reference.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.update({bestFriend: getQueryContext<Person>('user') as any}).for(entity('p1'));
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "@ctx": "user"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/update-computed`

A value computed from a property of the context.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.update(() => ({name: user.name.ucase()})).for(entity('p1'));
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": [
      "UCASE",
      {
        "@ctx": "user",
        "@path": "name"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/delete-set`

And among the ids of a delete.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.delete(getQueryContext('user') as any);
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    {
      "@ctx": "user"
    }
  ]
}
```

#### `context/upsert-target`

As the target of an upsert.

```ts
Person.upsert({hobby: 'Chess'}).for(getQueryContext('user'))
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": {
    "@ctx": "user"
  }
}
```

#### `context/update-value`

As a value.

```ts
Person.update({bestFriend: getQueryContext<Person>('user') as any}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "@ctx": "user"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/create-value`

As a value in a list.

```ts
Person.create({friends: [entity('p2'), getQueryContext<Person>('user') as any]})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "friends": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        },
        {
          "@ctx": "user"
        }
      ]
    }
  }
}
```

#### `context/add`

As an added value.

```ts
Person.update({friends: {add: [getQueryContext<Person>('user') as any]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@ctx": "user"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/remove-set`

As a removed value, when the context is set.

```ts
setQueryContext('user', entity('p3'), Person);
return Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'));
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@remove": [
        "linked://tmp/entities/p3"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `context/delete`

As the node to delete.

```ts
Person.delete(getQueryContext('user') as any)
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    {
      "@ctx": "user"
    }
  ]
}
```

#### `context/path-override`

A property the shape of the context declares again names that shape.

```ts
setQueryContext('user', entity('p3'), Employee);
const user = getQueryContext<Employee>('user');
return Person.select((p) => p.name).where((p) => p.name.equals(user.name));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "@ctx": "user",
      "@path": "as(Employee).name"
    }
  }
}
```

#### `context/path-argument`

As the argument of a function.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Article.select((a) => a.title).where((a) => a.title.contains(user.name as any));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": [
    "CONTAINS",
    {
      "@path": "title"
    },
    {
      "@ctx": "user",
      "@path": "as(Person).name"
    }
  ]
}
```

#### `context/path-field`

A property of the context as a field: a computed one.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => ({mine: p.name, theirs: user.name}));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "mine"
      }
    },
    {
      "value": {
        "@ctx": "user",
        "@path": "name"
      },
      "customKey": "theirs"
    }
  ]
}
```

#### `context/path-field-other-shape`

The same on another shape.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Article.select((a) => ({title: a.title, theirs: user.name}));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "title": {
        "customKey": "title"
      }
    },
    {
      "value": {
        "@ctx": "user",
        "@path": "as(Person).name"
      },
      "customKey": "theirs"
    }
  ]
}
```

#### `context/path-size`

The number of values of a property of the context.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).where((p) => p.friends.size().gt(user.friends.size() as any));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    [
      "count",
      {
        "@ctx": "user",
        "@path": "friends"
      }
    ]
  ]
}
```

#### `context/path-size-first`

Compared with a number.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).where(() => user.friends.size().gt(1));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "count",
      {
        "@ctx": "user",
        "@path": "friends"
      }
    ],
    1
  ]
}
```

#### `context/path-size-other-shape`

On another shape: with the cast.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Article.select((a) => a.title).where((a) => a.wordCount.gt(user.friends.size() as any));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title"
  ],
  "where": {
    "wordCount": {
      ">": [
        "count",
        {
          "@ctx": "user",
          "@path": "as(Person).friends"
        }
      ]
    }
  }
}
```

#### `context/sort`

A property of the context is no sort key.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).orderBy(() => user.name);
```

Refused (serialize): 

```text
`getQueryContext('user').name` starts at a query context, and this place holds a path of the queried node only. Use it as a value in a condition, or select it as a field of its own.
```

#### `context/sort-computed`

A computed key may use it.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).orderBy((p) => p.name.equals(user.name));
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "value": [
        "=",
        {
          "@path": "name"
        },
        {
          "@ctx": "user",
          "@path": "name"
        }
      ],
      "direction": "ASC"
    }
  ]
}
```

#### `context/quantifier`

A condition on a relation of the context.

```ts
setQueryContext('user', entity('p3'), Person);
const user = getQueryContext<Person>('user');
return Person.select((p) => p.name).where(() => user.friends.some((f) => f.name.equals('Moa')));
```

Refused (serialize): 

```text
`getQueryContext('user').friends` starts at a query context, and this place holds a path of the queried node only. Use it as a value in a condition, or select it as a field of its own.
```

#### `context/subjects-unset`

Without a value in `.forAll`.

```ts
Person.select((p) => p.name).forAll([getQueryContext('user'), entity('p1')])
```

Refused (serialize): 

```text
Query context "user" is not set and could not be resolved at lowering time.
```

#### `context/remove-unset`

Without a value in `{remove}`.

```ts
Person.update({friends: {remove: [getQueryContext<Person>('user') as any]}}).for(entity('p1'))
```

Refused (serialize): 

```text
Query context "user" is not set and could not be resolved at lowering time.
```

## expr.arithmetic

Arithmetic.

#### `expr.arithmetic/plus`

`plus`.

```ts
Metric.select((m) => ({x: m.count.plus(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "+",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/minus`

`minus`.

```ts
Metric.select((m) => ({x: m.count.minus(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "-",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/times`

`times`.

```ts
Metric.select((m) => ({x: m.count.times(2.5)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "*",
        {
          "@path": "count"
        },
        2.5
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/divide`

`divide`.

```ts
Metric.select((m) => ({x: m.count.divide(4)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "/",
        {
          "@path": "count"
        },
        4
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/abs`

`abs`.

```ts
Metric.select((m) => ({x: m.score.abs()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "ABS",
        {
          "@path": "score"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/round`

`round`.

```ts
Metric.select((m) => ({x: m.score.round()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "ROUND",
        {
          "@path": "score"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/ceil`

`ceil`.

```ts
Metric.select((m) => ({x: m.score.ceil()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "CEIL",
        {
          "@path": "score"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/floor`

`floor`.

```ts
Metric.select((m) => ({x: m.score.floor()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "FLOOR",
        {
          "@path": "score"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/power`

`power(n)` is written as repeated multiplication.

```ts
Metric.select((m) => ({x: m.count.power(3)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "*",
        [
          "*",
          {
            "@path": "count"
          },
          {
            "@path": "count"
          }
        ],
        {
          "@path": "count"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/power-one`

`power(1)` is the value itself.

```ts
Metric.select((m) => ({x: m.count.power(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": {
        "@path": "count"
      },
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/power-of-computed`

The operand is repeated whole.

```ts
Metric.select((m) => ({x: m.count.plus(1).power(2)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "*",
        [
          "+",
          {
            "@path": "count"
          },
          1
        ],
        [
          "+",
          {
            "@path": "count"
          },
          1
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/chain`

Chains nest to the left, without precedence.

```ts
Metric.select((m) => ({x: m.count.plus(10).times(2).minus(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "-",
        [
          "*",
          [
            "+",
            {
              "@path": "count"
            },
            10
          ],
          2
        ],
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/other-property`

Two properties.

```ts
Metric.select((m) => ({x: m.score.times(m.rating as any)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "*",
        {
          "@path": "score"
        },
        {
          "@path": "rating"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/nested-argument`

A computed argument.

```ts
Metric.select((m) => ({x: m.score.times(m.rating.plus(1))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "*",
        {
          "@path": "score"
        },
        [
          "+",
          {
            "@path": "rating"
          },
          1
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/nested-path`

On a nested path.

```ts
Article.select((a) => ({x: a.wordCount.plus(a.author.name.strlen())}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "value": [
        "+",
        {
          "@path": "wordCount"
        },
        [
          "STRLEN",
          {
            "@path": "author.name"
          }
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.arithmetic/power-zero`

An exponent below 1.

```ts
Metric.select((m) => ({x: m.count.power(0)}))
```

Refused (serialize): 

```text
power() exponent must be a positive integer, got 0
```

#### `expr.arithmetic/power-fraction`

A fraction.

```ts
Metric.select((m) => ({x: m.count.power(1.5)}))
```

Refused (serialize): 

```text
power() exponent must be a positive integer, got 1.5
```

#### `expr.arithmetic/power-large`

An exponent above 20.

```ts
Metric.select((m) => ({x: m.count.power(21)}))
```

Refused (serialize): 

```text
power() exponent must be ≤ 20 to avoid query bloat, got 21
```

## expr.compare

Comparisons as values.

#### `expr.compare/equals`

A condition as a field.

```ts
Person.select((p) => ({isMoa: p.name.equals('Moa')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "=",
        {
          "@path": "name"
        },
        "Moa"
      ],
      "customKey": "isMoa"
    }
  ]
}
```

#### `expr.compare/node-equals`

A node comparison as a field.

```ts
Person.select((p) => ({isBest: p.bestFriend.equals(entity('p3'))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "=",
        {
          "@path": "bestFriend"
        },
        {
          "@id": "linked://tmp/entities/p3"
        }
      ],
      "customKey": "isBest"
    }
  ]
}
```

#### `expr.compare/neq`

`neq`.

```ts
Metric.select((m) => ({x: m.count.neq(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "!=",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/gt`

`gt`.

```ts
Metric.select((m) => ({x: m.count.gt(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        ">",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/gte`

`gte`.

```ts
Metric.select((m) => ({x: m.count.gte(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        ">=",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/lt`

`lt`.

```ts
Metric.select((m) => ({x: m.count.lt(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "<",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/lte`

`lte`.

```ts
Metric.select((m) => ({x: m.count.lte(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "<=",
        {
          "@path": "count"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/one-of`

`oneOf`.

```ts
Person.select((p) => ({x: p.hobby.oneOf(['Chess', 'Go'])}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "in",
        {
          "@path": "hobby"
        },
        "Chess",
        "Go"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/not-one-of`

`notOneOf`.

```ts
Person.select((p) => ({x: p.hobby.notOneOf(['Chess'])}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "not-in",
        {
          "@path": "hobby"
        },
        "Chess"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/and-or-not`

Logic is written as S-expressions in a field.

```ts
Person.select((p) => ({x: p.name.equals('Moa').and(p.hobby.equals('Go').or(p.isRealPerson.equals(true))).not()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "not",
        [
          "and",
          [
            "=",
            {
              "@path": "name"
            },
            "Moa"
          ],
          [
            "or",
            [
              "=",
              {
                "@path": "hobby"
              },
              "Go"
            ],
            [
              "=",
              {
                "@path": "isRealPerson"
              },
              true
            ]
          ]
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.compare/boolean-logic`

On a boolean property.

```ts
Person.select((p) => ({x: p.isRealPerson.and(p.name.equals('Moa')), y: p.isRealPerson.not()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "and",
        {
          "@path": "isRealPerson"
        },
        [
          "=",
          {
            "@path": "name"
          },
          "Moa"
        ]
      ],
      "customKey": "x"
    },
    {
      "value": [
        "not",
        {
          "@path": "isRealPerson"
        }
      ],
      "customKey": "y"
    }
  ]
}
```

## expr.string

Text.

#### `expr.string/concat`

`concat`.

```ts
Person.select((p) => ({x: p.name.concat(' says hello')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "CONCAT",
        {
          "@path": "name"
        },
        " says hello"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/concat-many`

Several parts.

```ts
Person.select((p) => ({x: p.name.concat(' (', p.hobby as any, ')')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "CONCAT",
        {
          "@path": "name"
        },
        " (",
        {
          "@path": "hobby"
        },
        ")"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/contains`

`contains`.

```ts
Person.select((p) => p.name).where((p) => p.name.contains('em'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "CONTAINS",
    {
      "@path": "name"
    },
    "em"
  ]
}
```

#### `expr.string/starts-with`

`startsWith`.

```ts
Person.select((p) => p.name).where((p) => p.name.startsWith('S'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "STRSTARTS",
    {
      "@path": "name"
    },
    "S"
  ]
}
```

#### `expr.string/ends-with`

`endsWith`.

```ts
Person.select((p) => p.name).where((p) => p.name.endsWith('y'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "STRENDS",
    {
      "@path": "name"
    },
    "y"
  ]
}
```

#### `expr.string/contains-path`

The needle is another property.

```ts
Person.select((p) => p.name).where((p) => p.name.contains(p.hobby as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "CONTAINS",
    {
      "@path": "name"
    },
    {
      "@path": "hobby"
    }
  ]
}
```

#### `expr.string/substr`

`substr(start)`.

```ts
Person.select((p) => ({x: p.name.substr(2)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "SUBSTR",
        {
          "@path": "name"
        },
        2
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/substr-length`

`substr(start, length)`.

```ts
Person.select((p) => ({x: p.name.substr(2, 3)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "SUBSTR",
        {
          "@path": "name"
        },
        2,
        3
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/before`

`before`.

```ts
Person.select((p) => ({x: p.name.before(' ')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRBEFORE",
        {
          "@path": "name"
        },
        " "
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/after`

`after`.

```ts
Person.select((p) => ({x: p.name.after(' ')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRAFTER",
        {
          "@path": "name"
        },
        " "
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/replace`

`replace`.

```ts
Person.select((p) => ({x: p.name.replace('a', 'b')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "REPLACE",
        {
          "@path": "name"
        },
        "a",
        "b"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/replace-flags`

`replace` with flags.

```ts
Person.select((p) => ({x: p.name.replace('^A', 'b', 'i')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "REPLACE",
        {
          "@path": "name"
        },
        "^A",
        "b",
        "i"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/replace-empty-flags`

Empty flags are left out.

```ts
Person.select((p) => ({x: p.name.replace('a', 'b', '')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "REPLACE",
        {
          "@path": "name"
        },
        "a",
        "b"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/matches`

`matches`.

```ts
Person.select((p) => p.name).where((p) => p.name.matches('^S.*y$'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "REGEX",
    {
      "@path": "name"
    },
    "^S.*y$"
  ]
}
```

#### `expr.string/matches-flags`

`matches` with flags.

```ts
Person.select((p) => p.name).where((p) => p.name.matches('^s', 'ims'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "REGEX",
    {
      "@path": "name"
    },
    "^s",
    "ims"
  ]
}
```

#### `expr.string/ucase`

`ucase`.

```ts
Person.select((p) => ({x: p.name.ucase()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/lcase`

`lcase`.

```ts
Person.select((p) => ({x: p.name.lcase()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "LCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/strlen`

`strlen`.

```ts
Person.select((p) => ({x: p.name.strlen()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/encode-for-uri`

`encodeForUri`.

```ts
Person.select((p) => ({x: p.name.encodeForUri()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "ENCODE_FOR_URI",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.string/bad-flag`

A flag other than i, m or s.

```ts
Person.select((p) => p.name).where((p) => p.name.matches('a', 'g'))
```

Refused (serialize): 

```text
Unsupported regex flag "g". Only "i", "m", "s" are supported.
```

#### `expr.string/bad-replace-flag`

The same for `replace`.

```ts
Person.select((p) => ({x: p.name.replace('a', 'b', 'x')}))
```

Refused (serialize): 

```text
Unsupported regex flag "x". Only "i", "m", "s" are supported.
```

## expr.date

Dates.

#### `expr.date/year`

`year`.

```ts
Person.select((p) => ({x: p.birthDate.year()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "YEAR",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/month`

`month`.

```ts
Person.select((p) => ({x: p.birthDate.month()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "MONTH",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/day`

`day`.

```ts
Person.select((p) => ({x: p.birthDate.day()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "DAY",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/hours`

`hours`.

```ts
Person.select((p) => ({x: p.birthDate.hours()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "HOURS",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/minutes`

`minutes`.

```ts
Person.select((p) => ({x: p.birthDate.minutes()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "MINUTES",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/seconds`

`seconds`.

```ts
Person.select((p) => ({x: p.birthDate.seconds()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "SECONDS",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/timezone`

`timezone`.

```ts
Person.select((p) => ({x: p.birthDate.timezone()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "TIMEZONE",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/tz`

`tz`.

```ts
Person.select((p) => ({x: p.birthDate.tz()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "TZ",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/date-property`

On an xsd:date property.

```ts
Metric.select((m) => ({x: m.joinedOn.year()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "YEAR",
        {
          "@path": "joinedOn"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.date/where`

In a condition.

```ts
Person.select((p) => p.name).where((p) => p.birthDate.year().gte(2000))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">=",
    [
      "YEAR",
      {
        "@path": "birthDate"
      }
    ],
    2000
  ]
}
```

## expr.null

Missing values.

#### `expr.null/defined`

`isDefined`.

```ts
Person.select((p) => ({x: p.hobby.isDefined()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "BOUND",
        {
          "@path": "hobby"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.null/not-defined`

`isNotDefined`.

```ts
Person.select((p) => ({x: p.hobby.isNotDefined()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "not",
        [
          "BOUND",
          {
            "@path": "hobby"
          }
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.null/relation-defined`

Of a relation.

```ts
Person.select((p) => ({x: p.bestFriend.isDefined(), y: p.bestFriend.isNotDefined()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "BOUND",
        {
          "@path": "bestFriend"
        }
      ],
      "customKey": "x"
    },
    {
      "value": [
        "not",
        [
          "BOUND",
          {
            "@path": "bestFriend"
          }
        ]
      ],
      "customKey": "y"
    }
  ]
}
```

#### `expr.null/default`

`defaultTo`.

```ts
Person.select((p) => ({x: p.hobby.defaultTo('none')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "COALESCE",
        {
          "@path": "hobby"
        },
        "none"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.null/default-path`

The default is another property.

```ts
Person.select((p) => ({x: p.hobby.defaultTo(p.name as any)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "COALESCE",
        {
          "@path": "hobby"
        },
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.null/default-where`

In a condition.

```ts
Person.select((p) => p.name).where((p) => p.hobby.defaultTo('none').equals('none'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "COALESCE",
      {
        "@path": "hobby"
      },
      "none"
    ],
    "none"
  ]
}
```

## expr.type

Conversions and term functions.

#### `expr.type/str`

`str`.

```ts
Metric.select((m) => ({x: m.count.str()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "STR",
        {
          "@path": "count"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.type/str-node`

`str` of the subject and of a relation.

```ts
Person.select((p) => ({x: p.str(), y: p.bestFriend.str()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STR",
        {
          "@path": ""
        }
      ],
      "customKey": "x"
    },
    {
      "value": [
        "STR",
        {
          "@path": "bestFriend"
        }
      ],
      "customKey": "y"
    }
  ]
}
```

#### `expr.type/iri`

`iri`.

```ts
Person.select((p) => ({x: p.name.iri()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "IRI",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.type/is-iri`

`isIri`.

```ts
Person.select((p) => ({x: p.name.isIri(), y: p.isIri(), z: p.bestFriend.isIri()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "isIRI",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    },
    {
      "value": [
        "isIRI",
        {
          "@path": ""
        }
      ],
      "customKey": "y"
    },
    {
      "value": [
        "isIRI",
        {
          "@path": "bestFriend"
        }
      ],
      "customKey": "z"
    }
  ]
}
```

#### `expr.type/is-blank`

`isBlank`.

```ts
Person.select((p) => ({x: p.name.isBlank(), y: p.isBlank(), z: p.bestFriend.isBlank()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "isBlank",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    },
    {
      "value": [
        "isBlank",
        {
          "@path": ""
        }
      ],
      "customKey": "y"
    },
    {
      "value": [
        "isBlank",
        {
          "@path": "bestFriend"
        }
      ],
      "customKey": "z"
    }
  ]
}
```

#### `expr.type/is-literal`

`isLiteral`.

```ts
Person.select((p) => ({x: p.name.isLiteral()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "isLiteral",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.type/is-numeric`

`isNumeric`.

```ts
Metric.select((m) => ({x: m.count.isNumeric()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "isNumeric",
        {
          "@path": "count"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.type/lang`

`lang`.

```ts
Person.select((p) => ({x: p.name.lang()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "LANG",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.type/datatype`

`datatype`.

```ts
Metric.select((m) => ({x: m.count.datatype()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "DATATYPE",
        {
          "@path": "count"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.type/lang-where`

A language in a condition.

```ts
Person.select((p) => p.name).where((p) => p.name.lang().equals('en'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "LANG",
      {
        "@path": "name"
      }
    ],
    "en"
  ]
}
```

## expr.hash

Hashes.

#### `expr.hash/md5`

`md5`.

```ts
Person.select((p) => ({x: p.name.md5()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "MD5",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.hash/sha256`

`sha256`.

```ts
Person.select((p) => ({x: p.name.sha256()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "SHA256",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.hash/sha512`

`sha512`.

```ts
Person.select((p) => ({x: p.name.sha512()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "SHA512",
        {
          "@path": "name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

## expr.functions

Functions of `Expr`.

#### `expr.functions/now`

`Expr.now()`.

```ts
Person.select((p) => ({name: p.name, at: Expr.now()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    },
    {
      "value": [
        "NOW"
      ],
      "customKey": "at"
    }
  ]
}
```

#### `expr.functions/now-where`

The current time in a condition.

```ts
Person.select((p) => p.name).where((p) => p.birthDate.lt(Expr.now()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "birthDate": {
      "<": [
        "NOW"
      ]
    }
  }
}
```

#### `expr.functions/concat`

`Expr.concat(…)`.

```ts
Person.select((p) => ({x: Expr.concat(p.name.str(), ' & ', p.bestFriend.name.ucase())}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "CONCAT",
        [
          "STR",
          {
            "@path": "name"
          }
        ],
        " & ",
        [
          "UCASE",
          {
            "@path": "bestFriend.name"
          }
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/first-defined`

`Expr.firstDefined(…)`.

```ts
Person.select((p) => ({x: Expr.firstDefined(p.hobby.str(), p.name.str(), 'Unknown')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "COALESCE",
        [
          "STR",
          {
            "@path": "hobby"
          }
        ],
        [
          "STR",
          {
            "@path": "name"
          }
        ],
        "Unknown"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/if-then`

`Expr.ifThen(…)`.

```ts
Person.select((p) => ({x: Expr.ifThen(p.name.equals('Moa'), 'yes', 'no')}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "IF",
        [
          "=",
          {
            "@path": "name"
          },
          "Moa"
        ],
        "yes",
        "no"
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/if-then-nested`

Nested, with computed branches.

```ts
Metric.select((m) => ({x: Expr.ifThen(m.count.gt(10), m.count.minus(10), Expr.ifThen(m.count.gt(5), 1, 0))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    {
      "value": [
        "IF",
        [
          ">",
          {
            "@path": "count"
          },
          10
        ],
        [
          "-",
          {
            "@path": "count"
          },
          10
        ],
        [
          "IF",
          [
            ">",
            {
              "@path": "count"
            },
            5
          ],
          1,
          0
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/if-then-where`

In a condition.

```ts
Person.select((p) => p.name).where((p) => Expr.ifThen(p.name.equals('Quinn'), 'quinn', p.hobby.str()).equals('quinn'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "IF",
      [
        "=",
        {
          "@path": "name"
        },
        "Quinn"
      ],
      "quinn",
      [
        "STR",
        {
          "@path": "hobby"
        }
      ]
    ],
    "quinn"
  ]
}
```

#### `expr.functions/not`

`Expr.not(…)`.

```ts
Person.select((p) => ({x: Expr.not(p.name.equals('Moa'))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "not",
        [
          "=",
          {
            "@path": "name"
          },
          "Moa"
        ]
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/count`

`Expr.count()` outside a grouping counts the subject.

```ts
Person.select(() => ({n: Expr.count()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ]
}
```

#### `expr.functions/concat-properties`

Properties as they are.

```ts
Person.select((p) => ({x: Expr.concat(p.name, ' ', p.hobby)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "CONCAT",
        {
          "@path": "name"
        },
        " ",
        {
          "@path": "hobby"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/first-defined-size`

A count.

```ts
Person.select((p) => ({x: Expr.firstDefined(p.friends.size(), 0)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "COALESCE",
        [
          "count",
          {
            "@path": "friends"
          }
        ],
        0
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/if-then-property`

A boolean property as the condition of `ifThen`.

```ts
Person.select((p) => ({x: Expr.ifThen(p.isRealPerson, p.name, p.hobby)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "IF",
        {
          "@path": "isRealPerson"
        },
        {
          "@path": "name"
        },
        {
          "@path": "hobby"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/not-property`

Or of `not`.

```ts
Person.select((p) => p.name).where((p) => Expr.not(p.isRealPerson))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "not",
    {
      "@path": "isRealPerson"
    }
  ]
}
```

#### `expr.functions/computed-argument`

A property as the argument of a computed value.

```ts
Person.select((p) => ({x: p.name.ucase().concat(p.hobby)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "CONCAT",
        [
          "UCASE",
          {
            "@path": "name"
          }
        ],
        {
          "@path": "hobby"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/computed-argument-size`

A count.

```ts
Person.select((p) => p.name).where((p) => p.name.strlen().gt(p.friends.size()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    [
      "count",
      {
        "@path": "friends"
      }
    ]
  ]
}
```

#### `expr.functions/relation-argument`

A relation as an argument is its path.

```ts
Person.select((p) => ({x: Expr.firstDefined(p.bestFriend as any, p.firstPet as any)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "COALESCE",
        {
          "@path": "bestFriend"
        },
        {
          "@path": "firstPet"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.functions/concat-one`

`concat` needs two arguments.

```ts
Person.select((p) => ({x: Expr.concat(p.name.str())}))
```

Refused (serialize): 

```text
Expr.concat() requires at least 2 arguments
```

#### `expr.functions/first-defined-one`

So does `firstDefined`.

```ts
Person.select((p) => ({x: Expr.firstDefined(p.name.str())}))
```

Refused (serialize): 

```text
Expr.firstDefined() requires at least 2 arguments
```

## expr.aggregates

Aggregates outside a grouping.

#### `expr.aggregates/count-distinct`

`countDistinct` on a single-valued path.

```ts
Person.select((p) => ({x: p.hobby.countDistinct()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "count",
        {
          "@path": "hobby"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.aggregates/count-distinct-relation`

On a relation.

```ts
Person.select((p) => ({x: p.bestFriend.countDistinct()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "count",
        {
          "@path": "bestFriend"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.aggregates/min`

`min` needs a feature, so the envelope names it.

```ts
Person.select((p) => ({first: p.nickNames.min()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "min"
  ],
  "fields": [
    {
      "value": [
        "min",
        {
          "@path": "nickNames"
        }
      ],
      "customKey": "first"
    }
  ]
}
```

#### `expr.aggregates/max`

`max`.

```ts
Metric.select((m) => ({best: m.scores.max()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "op": "select",
  "requires": [
    "max"
  ],
  "fields": [
    {
      "value": [
        "max",
        {
          "@path": "scores"
        }
      ],
      "customKey": "best"
    }
  ]
}
```

#### `expr.aggregates/min-max`

Both.

```ts
Metric.select((m) => ({low: m.scores.min(), high: m.scores.max()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "op": "select",
  "requires": [
    "min",
    "max"
  ],
  "fields": [
    {
      "value": [
        "min",
        {
          "@path": "scores"
        }
      ],
      "customKey": "low"
    },
    {
      "value": [
        "max",
        {
          "@path": "scores"
        }
      ],
      "customKey": "high"
    }
  ]
}
```

#### `expr.aggregates/min-single`

On a single-valued path.

```ts
Metric.select((m) => ({x: m.score.min()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "op": "select",
  "requires": [
    "min"
  ],
  "fields": [
    {
      "value": [
        "min",
        {
          "@path": "score"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.aggregates/subselect`

In a sub-select.

```ts
Person.select((p) => p.friends.select((f) => ({first: f.nickNames.min()})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "min"
  ],
  "fields": [
    {
      "friends": [
        {
          "value": [
            "min",
            {
              "@path": "nickNames"
            }
          ],
          "customKey": "first"
        }
      ]
    }
  ]
}
```

#### `expr.aggregates/where`

In a condition.

```ts
Metric.select((m) => m.count).where((m) => m.scores.max().gt(10))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "op": "select",
  "requires": [
    "max"
  ],
  "fields": [
    "count"
  ],
  "where": [
    ">",
    [
      "max",
      {
        "@path": "scores"
      }
    ],
    10
  ]
}
```

#### `expr.aggregates/arithmetic`

Arithmetic on an aggregate.

```ts
Metric.select((m) => ({spread: m.scores.max().minus(m.scores.min()).round()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "op": "select",
  "requires": [
    "min",
    "max"
  ],
  "fields": [
    {
      "value": [
        "ROUND",
        [
          "-",
          [
            "max",
            {
              "@path": "scores"
            }
          ],
          [
            "min",
            {
              "@path": "scores"
            }
          ]
        ]
      ],
      "customKey": "spread"
    }
  ]
}
```

#### `expr.aggregates/arithmetic-all`

Every operation an aggregate offers.

```ts
Metric.select((m) => ({
  a: m.scores.max().plus(1),
  b: m.scores.max().times(2),
  c: m.scores.max().divide(2),
  d: m.scores.max().abs(),
  e: m.scores.max().ceil(),
  f: m.scores.max().floor(),
}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "op": "select",
  "requires": [
    "max"
  ],
  "fields": [
    {
      "value": [
        "+",
        [
          "max",
          {
            "@path": "scores"
          }
        ],
        1
      ],
      "customKey": "a"
    },
    {
      "value": [
        "*",
        [
          "max",
          {
            "@path": "scores"
          }
        ],
        2
      ],
      "customKey": "b"
    },
    {
      "value": [
        "/",
        [
          "max",
          {
            "@path": "scores"
          }
        ],
        2
      ],
      "customKey": "c"
    },
    {
      "value": [
        "ABS",
        [
          "max",
          {
            "@path": "scores"
          }
        ]
      ],
      "customKey": "d"
    },
    {
      "value": [
        "CEIL",
        [
          "max",
          {
            "@path": "scores"
          }
        ]
      ],
      "customKey": "e"
    },
    {
      "value": [
        "FLOOR",
        [
          "max",
          {
            "@path": "scores"
          }
        ]
      ],
      "customKey": "f"
    }
  ]
}
```

## expr.fields

Computed fields.

#### `expr.fields/unnamed`

Without a name.

```ts
Person.select((p) => p.name.strlen())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ]
    }
  ]
}
```

#### `expr.fields/unnamed-list`

In a list with paths.

```ts
Person.select((p) => [p.name, p.name.strlen(), p.hobby.ucase()])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ]
    },
    {
      "value": [
        "UCASE",
        {
          "@path": "hobby"
        }
      ]
    }
  ]
}
```

#### `expr.fields/named`

Beside plain fields.

```ts
Person.select((p) => ({name: p.name, len: p.name.strlen()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    },
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "len"
    }
  ]
}
```

#### `expr.fields/nested-path`

On a nested path.

```ts
Person.select((p) => ({x: p.bestFriend.name.ucase()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "bestFriend.name"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.fields/subselect`

In a sub-select.

```ts
Person.select((p) => p.friends.select((f) => ({name: f.name, len: f.name.strlen()})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "value": [
            "STRLEN",
            {
              "@path": "name"
            }
          ],
          "customKey": "len"
        }
      ]
    }
  ]
}
```

#### `expr.fields/subselect-list`

Unnamed in a sub-select.

```ts
Person.select((p) => p.friends.select((f) => [f.name, f.name.strlen()]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        {
          "value": [
            "STRLEN",
            {
              "@path": "name"
            }
          ]
        }
      ]
    }
  ]
}
```

#### `expr.fields/subselect-deep`

Two levels down.

```ts
Person.select((p) => p.friends.select((f) => f.bestFriend.select((b) => ({x: b.name.concat('!')}))))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "bestFriend": [
            {
              "value": [
                "CONCAT",
                {
                  "@path": "name"
                },
                "!"
              ],
              "customKey": "x"
            }
          ]
        }
      ]
    }
  ]
}
```

#### `expr.fields/cast`

Through a cast.

```ts
Person.select((p) => ({x: p.firstPet.as(Dog).guardDogLevel.plus(1)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "+",
        {
          "@path": "firstPet.as(Dog).guardDogLevel"
        },
        1
      ],
      "customKey": "x"
    }
  ]
}
```

#### `expr.fields/sort-cast`

The same for a computed sort key.

```ts
Person.select((p) => p.name).orderBy((p) => p.firstPet.as(Dog).guardDogLevel.plus(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "value": [
        "+",
        {
          "@path": "firstPet.as(Dog).guardDogLevel"
        },
        1
      ],
      "direction": "ASC"
    }
  ]
}
```

#### `expr.fields/update-cast`

In the new value of an update.

```ts
Person.update((p) => ({hobby: (p.firstPet as any).as(Dog).guardDogLevel.str()})).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": [
      "STR",
      {
        "@path": "firstPet.as(Dog).guardDogLevel"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `expr.fields/size-argument`

A count as the argument.

```ts
Article.select((a) => ({total: a.wordCount.plus(a.sections.size() as any)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "value": [
        "+",
        {
          "@path": "wordCount"
        },
        [
          "count",
          {
            "@path": "sections"
          }
        ]
      ],
      "customKey": "total"
    }
  ]
}
```

## expr.where

Computed conditions.

#### `expr.where/length`

A computed left side falls back to an S-expression.

```ts
Person.select((p) => p.name).where((p) => p.name.strlen().gt(5))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    5
  ]
}
```

#### `expr.where/equals`

Also for equality.

```ts
Person.select((p) => p.name).where((p) => p.name.lcase().equals('moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "LCASE",
      {
        "@path": "name"
      }
    ],
    "moa"
  ]
}
```

#### `expr.where/right-side`

A computed right side keeps the key.

```ts
Person.select((p) => p.name).where((p) => p.name.equals(p.hobby.ucase()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": [
      "UCASE",
      {
        "@path": "hobby"
      }
    ]
  }
}
```

#### `expr.where/and-two`

Two computed conditions.

```ts
Person.select((p) => p.name).where((p) => p.name.strlen().gt(5).and(p.name.strlen().lt(20)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        5
      ],
      [
        "<",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        20
      ]
    ]
  }
}
```

#### `expr.where/and-mixed`

One plain, one computed.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('Bob').and(p.name.strlen().gt(3)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "name": "Bob"
      },
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        3
      ]
    ]
  }
}
```

#### `expr.where/or-mixed`

The same with `or`.

```ts
Person.select((p) => p.name).where((p) => p.name.strlen().gt(3).or(p.name.equals('Bob')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "or": [
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        3
      ],
      {
        "name": "Bob"
      }
    ]
  }
}
```

#### `expr.where/chain`

A chain of functions.

```ts
Person.select((p) => p.name).where((p) => p.name.substr(1, 1).ucase().equals('S'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "=",
    [
      "UCASE",
      [
        "SUBSTR",
        {
          "@path": "name"
        },
        1,
        1
      ]
    ],
    "S"
  ]
}
```

#### `expr.where/nested`

On a nested path.

```ts
Person.select((p) => p.name).where((p) => p.bestFriend.name.strlen().gt(3))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "bestFriend.name"
      }
    ],
    3
  ]
}
```

#### `expr.where/not`

Negated.

```ts
Person.select((p) => p.name).where((p) => p.name.contains('x').not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": [
      "CONTAINS",
      {
        "@path": "name"
      },
      "x"
    ]
  }
}
```

#### `expr.where/compare-computed`

Both sides computed.

```ts
Person.select((p) => p.name).where((p) => p.name.strlen().gt(p.hobby.strlen()))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    [
      "STRLEN",
      {
        "@path": "hobby"
      }
    ]
  ]
}
```

## values.numbers

How numbers are written.

#### `values.numbers/integer`

A whole number has no decimal point.

```ts
Metric.create({count: 1, score: 1.0})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "count": 1,
    "score": 1
  }
}
```

#### `values.numbers/negative`

Negative.

```ts
Metric.create({count: -17, score: -0.25})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "count": -17,
    "score": -0.25
  }
}
```

#### `values.numbers/decimal`

The shortest digits that give the same double.

```ts
Metric.create({score: 0.1, rating: 3.141592653589793})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "score": 0.1,
    "rating": 3.141592653589793
  }
}
```

#### `values.numbers/sum`

No rounding for display.

```ts
Metric.create({score: 0.1 + 0.2})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "score": 0.30000000000000004
  }
}
```

#### `values.numbers/large`

Below 1e21 in full.

```ts
Metric.create({rating: 100000000000000000000, score: 123456789012345680000})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "rating": 100000000000000000000,
    "score": 123456789012345680000
  }
}
```

#### `values.numbers/exponent`

From 1e21 with an exponent.

```ts
Metric.create({rating: 1e21, score: 1.5e300})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "rating": 1e+21,
    "score": 1.5e+300
  }
}
```

#### `values.numbers/small`

From 1e-6 in full.

```ts
Metric.create({rating: 0.000001, score: 0.00000123})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "rating": 0.000001,
    "score": 0.00000123
  }
}
```

#### `values.numbers/small-exponent`

Below 1e-6 with an exponent.

```ts
Metric.create({rating: 1e-7, score: 1.5e-10})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "rating": 1e-7,
    "score": 1.5e-10
  }
}
```

#### `values.numbers/negative-zero`

Minus zero is `0`.

```ts
Metric.create({score: -0})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "score": 0
  }
}
```

#### `values.numbers/max-safe`

The largest safe integer.

```ts
Metric.create({views: 9007199254740991})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "views": 9007199254740991
  }
}
```

#### `values.numbers/where`

The same in a condition.

```ts
Metric.select((m) => m.count).where((m) => m.rating.gt(1e21).and(m.score.lt(1e-7)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Metric",
  "fields": [
    "count"
  ],
  "where": {
    "rating": {
      ">": 1e+21
    },
    "score": {
      "<": 1e-7
    }
  }
}
```

#### `values.numbers/double-extremes`

The largest and the smallest double.

```ts
Metric.create({rating: 1.7976931348623157e308, score: 5e-324})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "rating": 1.7976931348623157e+308,
    "score": 5e-324
  }
}
```

## values.strings

How strings are written.

#### `values.strings/quotes`

Quotes and backslashes are escaped.

```ts
Person.create({name: 'Say "hi" \\ bye'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Say \"hi\" \\ bye"
  }
}
```

#### `values.strings/control`

Control characters: short forms where JSON has one, else lower-case \u escapes.

```ts
Person.create({name: 'a\nb\tc\rd\be\ff\u0000g\u001fh\u007fi'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "a\nb\tc\rd\be\ff\u0000g\u001fhi"
  }
}
```

#### `values.strings/unicode`

Other characters are written as they are.

```ts
Person.create({name: 'Zoë Größe 日本語 ñ', hobby: '🎻🧗🏽'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Zoë Größe 日本語 ñ",
    "hobby": "🎻🧗🏽"
  }
}
```

#### `values.strings/line-separators`

Also U+2028 and U+2029.

```ts
Person.create({name: 'a\u2028b\u2029c'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "a b c"
  }
}
```

#### `values.strings/slash-html`

Slashes, angle brackets and ampersands are not escaped.

```ts
Person.create({name: '</script> & <b>\'x\'</b>'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "</script> & <b>'x'</b>"
  }
}
```

#### `values.strings/lone-surrogate`

Half of a surrogate pair is escaped.

```ts
Person.create({name: 'a\ud83dz'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "a\ud83dz"
  }
}
```

A language whose strings cannot hold a lone surrogate cannot express this one.

#### `values.strings/empty`

An empty string.

```ts
Person.create({name: ''})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": ""
  }
}
```

#### `values.strings/where`

The same in a condition.

```ts
Person.select((p) => p.name).where((p) => p.name.equals('"Zoë"\n'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": "\"Zoë\"\n"
  }
}
```

#### `values.strings/looks-like-iri`

A string that looks like an IRI stays a string.

```ts
Person.create({name: 'https://example.org/x'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "https://example.org/x"
  }
}
```

#### `values.strings/looks-like-tag`

Nor is a string read as a tag.

```ts
Person.create({name: '@id'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "@id"
  }
}
```

## values.dates

How dates are written.

#### `values.dates/midnight`

Always UTC, always with milliseconds.

```ts
Person.create({birthDate: new Date('2020-01-01')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "birthDate": {
      "@date": "2020-01-01T00:00:00.000Z"
    }
  }
}
```

#### `values.dates/milliseconds`

With milliseconds.

```ts
Person.create({birthDate: new Date('2020-02-29T23:59:59.007Z')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "birthDate": {
      "@date": "2020-02-29T23:59:59.007Z"
    }
  }
}
```

#### `values.dates/offset`

An offset is converted.

```ts
Person.create({birthDate: new Date('2020-01-01T00:30:00+02:00')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "birthDate": {
      "@date": "2019-12-31T22:30:00.000Z"
    }
  }
}
```

#### `values.dates/before-epoch`

Before 1970.

```ts
Person.create({birthDate: new Date('1899-12-31T12:00:00Z')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "birthDate": {
      "@date": "1899-12-31T12:00:00.000Z"
    }
  }
}
```

#### `values.dates/early-year`

Years have four digits.

```ts
Person.create({birthDate: new Date('0099-03-01T00:00:00Z')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "birthDate": {
      "@date": "0099-03-01T00:00:00.000Z"
    }
  }
}
```

#### `values.dates/date-only-datatype`

An xsd:date property writes the same form.

```ts
Metric.create({joinedOn: new Date('2024-12-31')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "joinedOn": {
      "@date": "2024-12-31T00:00:00.000Z"
    }
  }
}
```

#### `values.dates/date-only-with-time`

Also when it holds a time of day: nothing is cut off.

```ts
Metric.create({joinedOn: new Date('2024-12-31T14:30:00Z')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Metric",
  "data": {
    "joinedOn": {
      "@date": "2024-12-31T14:30:00.000Z"
    }
  }
}
```

A property of JavaScript, whose `Date` is an instant. The store keeps the day in UTC, so a local midnight (`new Date(2024, 11, 31)`) east of Greenwich is stored as the day before.

#### `values.dates/time`

An xsd:time value is a string.

```ts
Article.update({embargo: '14:30:00.250Z'}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "embargo": "14:30:00.250Z"
  },
  "targetId": "linked://tmp/entities/a1"
}
```

## values.typed-literals

Literals of any other datatype.

#### `values.typed-literals/equals`

Compared.

```ts
Topic.select((t) => t.name).where((t) => t.name.equals(new TypedLiteral('A-1', CODE) as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Topic",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "@value": "A-1",
      "@type": "https://example.org/field/code"
    }
  }
}
```

#### `values.typed-literals/not-equals`

With an operator.

```ts
Topic.select((t) => t.name).where((t) => t.name.neq(new TypedLiteral('A-1', CODE) as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Topic",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "!=": {
        "@value": "A-1",
        "@type": "https://example.org/field/code"
      }
    }
  }
}
```

#### `values.typed-literals/one-of`

In a list.

```ts
Topic.select((t) => t.name).where((t) => t.name.oneOf([new TypedLiteral('A-1', CODE), 'x'] as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Topic",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "oneOf": [
        {
          "@value": "A-1",
          "@type": "https://example.org/field/code"
        },
        "x"
      ]
    }
  }
}
```

#### `values.typed-literals/argument`

As an argument.

```ts
Topic.select((t) => ({x: t.name.defaultTo(new TypedLiteral('A-1', CODE) as any)}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Topic",
  "fields": [
    {
      "value": [
        "COALESCE",
        {
          "@path": "name"
        },
        {
          "@value": "A-1",
          "@type": "https://example.org/field/code"
        }
      ],
      "customKey": "x"
    }
  ]
}
```

#### `values.typed-literals/empty`

Without text.

```ts
Booking.select((b) => b.name).where((b) => b.code.equals(new TypedLiteral('', CODE)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "fields": [
    "name"
  ],
  "where": {
    "code": {
      "@value": "",
      "@type": "https://example.org/field/code"
    }
  }
}
```

#### `values.typed-literals/create`

Written.

```ts
Booking.create({name: 'Hall', code: new TypedLiteral('A-1', CODE)} as any)
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "data": {
    "name": "Hall",
    "code": {
      "@value": "A-1",
      "@type": "https://example.org/field/code"
    }
  }
}
```

#### `values.typed-literals/create-with-id`

With an id.

```ts
Booking.create({id: entity('b2').id, code: new TypedLiteral('A-1', CODE)} as any)
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "data": {
    "__id": "linked://tmp/entities/b2",
    "code": {
      "@value": "A-1",
      "@type": "https://example.org/field/code"
    }
  }
}
```

#### `values.typed-literals/fields`

Read.

```ts
Booking.select((b) => [b.name, b.code])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "fields": [
    "name",
    "code"
  ]
}
```

#### `values.typed-literals/update`

In an update.

```ts
Booking.update({code: new TypedLiteral('A-1', CODE)} as any).for(entity('b1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "mode": "for",
  "data": {
    "code": {
      "@value": "A-1",
      "@type": "https://example.org/field/code"
    }
  },
  "targetId": "linked://tmp/entities/b1"
}
```

#### `values.typed-literals/list`

In a list property.

```ts
Article.update({keywords: [new TypedLiteral('A-1', CODE), 'b']} as any).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "keywords": {
      "@list": [
        {
          "@value": "A-1",
          "@type": "https://example.org/field/code"
        },
        "b"
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `values.typed-literals/no-datatype`

A literal without a datatype.

```ts
Booking.select((b) => b.name).where((b) => b.code.equals(new TypedLiteral('A-1', '')))
```

Refused (serialize): 

```text
A typed literal needs its datatype as an IRI string.
```

#### `values.typed-literals/other-datatype`

A value of another datatype than the property states.

```ts
Article.update({title: new TypedLiteral('A-1', CODE)} as any).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'title' expects xsd:string (a string), but was given a https://example.org/field/code literal.
```

## values.booleans

Booleans.

#### `values.booleans/true`

True.

```ts
Person.create({isRealPerson: true})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "isRealPerson": true
  }
}
```

#### `values.booleans/false`

False is a value, not an absent one.

```ts
Person.create({isRealPerson: false})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "isRealPerson": false
  }
}
```

## create

Creating nodes.

#### `create/literals`

Literals, in the order they are written.

```ts
Person.create({name: 'Test Create', hobby: 'Chess'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Test Create",
    "hobby": "Chess"
  }
}
```

#### `create/order`

The payload order is kept, not the shape order.

```ts
Person.create({hobby: 'Chess', name: 'Test Create'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "hobby": "Chess",
    "name": "Test Create"
  }
}
```

#### `create/every-kind`

Every kind of literal.

```ts
Person.create({name: 'Moa', birthDate: new Date('1990-05-17T00:00:00Z'), isRealPerson: true, nickNames: ['Mo', 'M']})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "birthDate": {
      "@date": "1990-05-17T00:00:00.000Z"
    },
    "isRealPerson": true,
    "nickNames": {
      "@list": [
        "Mo",
        "M"
      ]
    }
  }
}
```

#### `create/reference`

A reference to an existing node.

```ts
Person.create({name: 'Moa', bestFriend: entity('p2')})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "@id": "linked://tmp/entities/p2"
    }
  }
}
```

#### `create/references`

A list of references.

```ts
Person.create({friends: [entity('p2'), entity('p3')]})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "friends": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        },
        {
          "@id": "linked://tmp/entities/p3"
        }
      ]
    }
  }
}
```

#### `create/single-in-list`

One value for a multi-valued property is written as given.

```ts
CreateBuilder.from(Person).set({nickNames: 'Mo' as never})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "nickNames": "Mo"
  }
}
```

#### `create/empty-list`

An empty list.

```ts
Person.create({name: 'Moa', friends: []})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "friends": {
      "@list": []
    }
  }
}
```

#### `create/nothing`

No properties.

```ts
Person.create({})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {}
}
```

#### `create/id`

An id chosen by the caller: `__id` comes first.

```ts
Person.create({name: 'Moa', id: 'https://data.example.org/moa'} as any)
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "__id": "https://data.example.org/moa",
    "name": "Moa"
  }
}
```

#### `create/id-reserved-key`

The same with the reserved key.

```ts
Person.create({name: 'Moa', __id: 'https://data.example.org/moa'} as any)
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "__id": "https://data.example.org/moa",
    "name": "Moa"
  }
}
```

#### `create/with-id`

The same with `.withId`.

```ts
CreateBuilder.from(Person).set({name: 'Moa'}).withId('https://data.example.org/moa')
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "__id": "https://data.example.org/moa",
    "name": "Moa"
  }
}
```

#### `create/prefixed-ids`

Ids in data are written as given: a prefix is not expanded.

```ts
Person.create({id: 'ex:moa', name: 'Moa', bestFriend: {id: 'ex:jinx'}, friends: [{id: 'ex:quinn', name: 'Quinn'}]})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "__id": "ex:moa",
    "name": "Moa",
    "bestFriend": {
      "@id": "ex:jinx"
    },
    "friends": {
      "@list": [
        {
          "__id": "ex:quinn",
          "name": "Quinn"
        }
      ]
    }
  }
}
```

#### `create/with-prefixed-id`

So is the id of `.withId`.

```ts
CreateBuilder.from(Person).set({name: 'Moa'}).withId('ex:moa')
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "__id": "ex:moa",
    "name": "Moa"
  }
}
```

#### `create/undefined`

An undefined value is an unset marker.

```ts
Person.create({name: 'Moa', hobby: undefined})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "hobby": {
      "@unset": true
    }
  }
}
```

#### `create/null`

So is null.

```ts
Person.create({name: 'Moa', hobby: null})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "hobby": {
      "@unset": true
    }
  }
}
```

#### `create/expression`

A computed value.

```ts
Person.create({name: 'Moa', birthDate: Expr.now() as any})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "birthDate": [
      "NOW"
    ]
  }
}
```

#### `create/inherited`

Inherited properties.

```ts
Employee.create({name: 'Moa', department: 'Sales'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Employee",
  "data": {
    "name": "Moa",
    "department": "Sales"
  }
}
```

#### `create/constrained`

A shape with many constraints.

```ts
Article.create({
  code: 'NL-12',
  title: 'Birds of the delta',
  status: 'draft',
  rating: 4.5,
  wordCount: 1200,
  tags: ['birds', 'delta'],
  published: false,
  publishedOn: new Date('2024-03-01'),
  topics: [field('Topic1')] as any,
  license: field('CC0') as any,
  sources: ['field notes', entity('s1')],
})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "data": {
    "code": "NL-12",
    "title": "Birds of the delta",
    "status": "draft",
    "rating": 4.5,
    "wordCount": 1200,
    "tags": {
      "@list": [
        "birds",
        "delta"
      ]
    },
    "published": false,
    "publishedOn": {
      "@date": "2024-03-01T00:00:00.000Z"
    },
    "topics": {
      "@list": [
        {
          "@id": "https://example.org/field/Topic1"
        }
      ]
    },
    "license": {
      "@id": "https://example.org/field/CC0"
    },
    "sources": {
      "@list": [
        "field notes",
        {
          "@id": "linked://tmp/entities/s1"
        }
      ]
    }
  }
}
```

#### `create/builder-iri`

The shape by IRI.

```ts
CreateBuilder.from<Person>('https://linked.cm/shape/core/Person').set({name: 'Moa'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa"
  }
}
```

#### `create/last-set-wins`

A second `set` replaces the first.

```ts
CreateBuilder.from(Person).set({name: 'Moa'}).set({hobby: 'Go'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "hobby": "Go"
  }
}
```

#### `create/no-data`

Without data.

```ts
CreateBuilder.from(Person)
```

Refused (serialize): 

```text
CreateBuilder requires .set(data) before .toJSON().
```

#### `create/unknown-property`

An unknown property.

```ts
Person.create({nope: 1} as any)
```

Refused (serialize): 

```text
Invalid property key: nope. The shape Person does not have a registered property with this name. Make sure the get/set method exists, and that it uses a @objectProperty or @literalProperty decorator.
```

#### `create/into`

A write into one graph has no JSON form.

```ts
Person.create({name: 'Moa'}).into('urn:graph:a')
```

Refused (serialize): 

```text
CreateBuilder.toJSON(): this mutation names its graph with .into(<urn:graph:a>), which DSL-JSON never carries (the receiving store picks the graph from its routing). Run it on a server-side store, or leave out .into().
```

#### `create/into-empty`

An empty graph name.

```ts
Person.create({name: 'Moa'}).into('')
```

Refused (build): 

```text
.into() takes a graph IRI.
```

## create.nested

Creating nodes inside nodes.

#### `create.nested/object`

A nested description.

```ts
Person.create({name: 'Moa', bestFriend: {name: 'Jinx'}})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "name": "Jinx"
    }
  }
}
```

#### `create.nested/list`

References and descriptions in one list.

```ts
Person.create({friends: [entity('p2'), {name: 'New Friend'}]})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "friends": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        },
        {
          "name": "New Friend"
        }
      ]
    }
  }
}
```

#### `create.nested/deep`

Three levels.

```ts
Person.create({name: 'A', bestFriend: {name: 'B', bestFriend: {name: 'C', friends: [{name: 'D'}]}}})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "A",
    "bestFriend": {
      "name": "B",
      "bestFriend": {
        "name": "C",
        "friends": {
          "@list": [
            {
              "name": "D"
            }
          ]
        }
      }
    }
  }
}
```

#### `create.nested/id`

A nested node with a chosen id.

```ts
Person.create({name: 'Moa', bestFriend: {id: 'https://data.example.org/jinx', name: 'Jinx'}})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "__id": "https://data.example.org/jinx",
      "name": "Jinx"
    }
  }
}
```

#### `create.nested/id-reserved-key`

The same with the reserved key.

```ts
Person.create({name: 'Moa', bestFriend: {__id: 'https://data.example.org/jinx', name: 'Jinx'} as any})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "__id": "https://data.example.org/jinx",
      "name": "Jinx"
    }
  }
}
```

#### `create.nested/id-only`

Only an id: a reference.

```ts
Person.create({name: 'Moa', bestFriend: {id: 'https://data.example.org/jinx'}})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "@id": "https://data.example.org/jinx"
    }
  }
}
```

#### `create.nested/subclass`

A nested node of a sub-shape: `shape` names it, `__shape` writes it.

```ts
Person.create({name: 'Moa', pets: [{shape: Dog, guardDogLevel: 3} as any]})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "pets": {
      "@list": [
        {
          "__shape": "https://linked.cm/shape/core/Dog",
          "guardDogLevel": 3
        }
      ]
    }
  }
}
```

#### `create.nested/subclass-with-id`

`__id`, then `__shape`, then the properties.

```ts
Person.create({name: 'Moa', firstPet: {guardDogLevel: 3, shape: Dog, id: 'https://data.example.org/rex'} as any})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "firstPet": {
      "__id": "https://data.example.org/rex",
      "__shape": "https://linked.cm/shape/core/Dog",
      "guardDogLevel": 3
    }
  }
}
```

#### `create.nested/same-shape`

Naming the declared shape writes nothing.

```ts
Person.create({name: 'Moa', bestFriend: {shape: Person, name: 'Jinx'} as any})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "name": "Jinx"
    }
  }
}
```

#### `create.nested/shape-for-unshaped`

A relation that declares no shape needs one.

```ts
Article.update({mainTopic: {shape: Topic, name: 'Birds'} as any}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "mainTopic": {
      "__shape": "https://linked.cm/shape/field-notes/Topic",
      "name": "Birds"
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `create.nested/owned`

Owned structure.

```ts
Article.update({sections: [{heading: 'One', position: 1, subsections: [{heading: 'One.a', position: 1}]}]}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "sections": {
      "@list": [
        {
          "heading": "One",
          "position": 1,
          "subsections": {
            "@list": [
              {
                "heading": "One.a",
                "position": 1
              }
            ]
          }
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `create.nested/unshaped`

A description for a relation without a shape.

```ts
Article.update({mainTopic: {name: 'Birds'} as any}).for(entity('a1'))
```

Refused (serialize): 

```text
Cannot validate the value of 'mainTopic' of 'https://linked.cm/shape/field-notes/Article': the property declares no shape for its values. Add a 'shape' to its @objectProperty decorator, or give the value a 'shape' key.
```

#### `create.nested/foreign-shape`

A shape that is not a sub-shape of the declared one.

```ts
Person.create({name: 'Moa', firstPet: {shape: Metric, count: 1} as any})
```

Refused (serialize): 

```text
Invalid property key: count. The shape Pet does not have a registered property with this name. Make sure the get/set method exists, and that it uses a @objectProperty or @literalProperty decorator.
```

#### `create.nested/unknown-nested`

An unknown property of a nested node.

```ts
Person.create({bestFriend: {nope: 1} as any})
```

Refused (serialize): 

```text
Invalid property key: nope. The shape Person does not have a registered property with this name. Make sure the get/set method exists, and that it uses a @objectProperty or @literalProperty decorator.
```

#### `create.nested/nested-list`

A list inside a list.

```ts
Person.create({friends: [[entity('p2')]] as any})
```

Refused (serialize): 

```text
Nested arrays are not allowed as values of keys
```

## mutation.lists

List properties.

#### `mutation.lists/literals`

An ordered list of literals.

```ts
Article.update({keywords: ['b', 'a', 'b']}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "keywords": {
      "@list": [
        "b",
        "a",
        "b"
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/nodes`

An ordered list of nodes.

```ts
Article.update({contributors: [entity('p2'), entity('p1')]}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "contributors": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        },
        {
          "@id": "linked://tmp/entities/p1"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/mixed`

Literals and nodes.

```ts
Article.update({references: ['Atlas', entity('p1')]}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "references": {
      "@list": [
        "Atlas",
        {
          "@id": "linked://tmp/entities/p1"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/numbers`

Numbers and booleans keep their type.

```ts
Article.update({references: [1, 2.5, true] as any}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "references": {
      "@list": [
        1,
        2.5,
        true
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/empty`

An empty list.

```ts
Article.update({keywords: []}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "keywords": {
      "@list": []
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/unset`

No list.

```ts
Article.update({keywords: undefined}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "keywords": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/chain`

`rdfList` spells out the cells of a list.

```ts
Article.update({extra: rdfList(['a', entity('p1')])}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "extra": {
      "__shape": "https://linked.cm/shape/core/List",
      "first": "a",
      "rest": {
        "first": {
          "@id": "linked://tmp/entities/p1"
        },
        "rest": {
          "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
        }
      }
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/chain-base`

With ids of their own.

```ts
Article.update({extra: rdfList(['a', 'b'], {base: 'https://data.example.org/list'})}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "extra": {
      "__id": "https://data.example.org/list.0",
      "__shape": "https://linked.cm/shape/core/List",
      "first": "a",
      "rest": {
        "__id": "https://data.example.org/list.1",
        "first": "b",
        "rest": {
          "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
        }
      }
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/chain-empty`

The empty list is rdf:nil.

```ts
Article.update({extra: rdfList([])}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "extra": {
      "@id": "http://www.w3.org/1999/02/22-rdf-syntax-ns#nil"
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `mutation.lists/not-a-list`

One value where a list belongs.

```ts
Article.update({keywords: 'a' as any}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'keywords' is a list: give it the array of its members, in order.
```

#### `mutation.lists/add`

A list is replaced, never added to.

```ts
Article.update({keywords: {add: ['a']} as any}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'keywords' is a list: give it the array of its members, in order.
```

#### `mutation.lists/node-in-literals`

A node in a list of literals.

```ts
Article.update({keywords: [entity('p1')] as any}).for(entity('a1'))
```

Refused (serialize): 

```text
A member of the list 'keywords' must be a literal, got {"id":"linked://tmp/entities/p1"}.
```

#### `mutation.lists/literal-in-nodes`

A literal in a list of nodes.

```ts
Article.update({contributors: ['p1'] as any}).for(entity('a1'))
```

Refused (serialize): 

```text
A member of the list 'contributors' must be an {id} reference, got "p1".
```

#### `mutation.lists/date-member`

Dates too.

```ts
Article.update({references: [new Date('2020-01-01')] as any}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "references": {
      "@list": [
        {
          "@date": "2020-01-01T00:00:00.000Z"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

## update

Updating nodes.

#### `update/one`

One node.

```ts
Person.update({hobby: 'Chess'}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/string-id`

The node as a string.

```ts
Person.update({hobby: 'Chess'}).for('https://data.example.org/p1')
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "https://data.example.org/p1"
}
```

#### `update/prefixed-id`

A prefixed name is expanded.

```ts
Person.update({hobby: 'Chess'}).for('ex:p1')
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "https://data.example.org/p1"
}
```

#### `update/blank-id`

A blank node label stays as it is.

```ts
Person.update({hobby: 'Chess'}).for('_:b1')
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "_:b1"
}
```

#### `update/plain-id`

An id without a colon too.

```ts
Person.update({hobby: 'Chess'}).for('p1')
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "p1"
}
```

#### `update/several`

Several properties.

```ts
Person.update({hobby: 'Chess', name: 'Moa', isRealPerson: false}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess",
    "name": "Moa",
    "isRealPerson": false
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/unset-undefined`

Undefined removes the values.

```ts
Person.update({hobby: undefined}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/unset-null`

So does null.

```ts
Person.update({hobby: null}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/unset-set`

Also of a multi-valued property.

```ts
Person.update({friends: undefined}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/replace-set`

A list replaces all values.

```ts
Person.update({friends: [entity('p2')]}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/replace-empty`

An empty list too.

```ts
Person.update({friends: []}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@list": []
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/replace-literals`

A list of literals.

```ts
Person.update({nickNames: ['Mo', 'M']}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "nickNames": {
      "@list": [
        "Mo",
        "M"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/nested`

A nested description.

```ts
Person.update({bestFriend: {name: 'Bestie'}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "name": "Bestie"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/nested-id`

With a chosen id.

```ts
Person.update({bestFriend: {id: 'https://data.example.org/bestie', name: 'Bestie'}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "__id": "https://data.example.org/bestie",
      "name": "Bestie"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/reference`

A reference.

```ts
Person.update({bestFriend: entity('p2')}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "@id": "linked://tmp/entities/p2"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/date`

A date.

```ts
Person.update({birthDate: new Date('2020-01-01')}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "birthDate": {
      "@date": "2020-01-01T00:00:00.000Z"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/nothing`

An empty change.

```ts
Person.update({}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {},
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/partial`

Required properties may be absent: an update is checked as a part.

```ts
Article.update({status: 'published'}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "status": "published"
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `update/builder`

On the builder, target first.

```ts
UpdateBuilder.from(Person).for(entity('p1')).set({hobby: 'Chess'})
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update/last-target-wins`

The last target wins.

```ts
Person.update({hobby: 'Chess'}).for(entity('p1')).for(entity('p2'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p2"
}
```

#### `update/no-target`

Without a target.

```ts
Person.update({hobby: 'Chess'})
```

Refused (serialize): 

```text
UpdateBuilder requires .for(id), .forAll(), or .where() before .toJSON().
```

#### `update/no-data`

Without data.

```ts
UpdateBuilder.from(Person).for(entity('p1'))
```

Refused (serialize): 

```text
UpdateBuilder requires .set(data) before .toJSON().
```

#### `update/top-level-id`

An id in the payload.

```ts
Person.update({id: 'https://data.example.org/p1', hobby: 'Chess'} as any).for(entity('p1'))
```

Refused (serialize): 

```text
You cannot use id in the top level of an update object
```

#### `update/prefixed-references`

A target or value given as `{id}` is not expanded.

```ts
Person.update({bestFriend: {id: 'ex:p2'}, friends: {add: [{id: 'ex:p3'}], remove: [{id: 'ex:p4'}]}}).for({id: 'ex:p1'})
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "@id": "ex:p2"
    },
    "friends": {
      "@add": [
        {
          "@id": "ex:p3"
        }
      ],
      "@remove": [
        "ex:p4"
      ]
    }
  },
  "targetId": "ex:p1"
}
```

#### `update/unknown-prefix`

An unknown prefix.

```ts
Person.update({hobby: 'Chess'}).for('nope:p1')
```

Refused (build): 

```text
Unknown prefix "nope" in "nope:p1": the prefix map in use has no "nope". Add it to the app's prefix map (linked.app.json "prefixes"), pass the map that has it, or write the full IRI.
```

#### `update/into`

A write into one graph has no JSON form.

```ts
Person.update({hobby: 'Chess'}).for(entity('p1')).into('urn:graph:a')
```

Refused (serialize): 

```text
UpdateBuilder.toJSON(): this mutation names its graph with .into(<urn:graph:a>), which DSL-JSON never carries (the receiving store picks the graph from its routing). Run it on a server-side store, or leave out .into().
```

## update.set-change

Adding to and removing from a multi-valued property.

#### `update.set-change/add`

Add.

```ts
Person.update({friends: {add: [entity('p2')]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/remove`

Remove.

```ts
Person.update({friends: {remove: [entity('p2')]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@remove": [
        "linked://tmp/entities/p2"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/both`

Both: `@add` comes first.

```ts
Person.update({friends: {remove: [entity('p3')], add: [entity('p2')]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ],
      "@remove": [
        "linked://tmp/entities/p3"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/single-add`

One value is written as a list.

```ts
Person.update({friends: {add: entity('p2')}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/single-remove`

Also when removed.

```ts
Person.update({friends: {remove: entity('p2')}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@remove": [
        "linked://tmp/entities/p2"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/add-nested`

Add a new node.

```ts
Person.update({friends: {add: [{name: 'New'}, entity('p2')]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "name": "New"
        },
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/add-subclass`

Add a node of a sub-shape.

```ts
Person.update({pets: {add: [{shape: Dog, guardDogLevel: 1} as any]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "pets": {
      "@add": [
        {
          "__shape": "https://linked.cm/shape/core/Dog",
          "guardDogLevel": 1
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.set-change/add-literals`

Add literals: only the values of a relation with a value shape can be added to.

```ts
Person.update({nickNames: {add: ['Mo']} as any}).for(entity('p1'))
```

Refused (serialize): 

```text
Cannot update properties with plain objects if the shape of the values is not known. Make sure get/set Person.nickNames defines the 'shape' key in its @objectProperty decorator.
```

#### `update.set-change/remove-literals`

Remove literals.

```ts
Person.update({nickNames: {remove: ['Mo']} as any}).for(entity('p1'))
```

Refused (serialize): 

```text
Cannot update properties with plain objects if the shape of the values is not known. Make sure get/set Person.nickNames defines the 'shape' key in its @objectProperty decorator.
```

#### `update.set-change/other-key`

Another key beside `add`.

```ts
Person.update({friends: {add: [entity('p2')], other: 1} as any}).for(entity('p1'))
```

Refused (serialize): 

```text
Invalid property key: add. The shape Person does not have a registered property with this name. Make sure the get/set method exists, and that it uses a @objectProperty or @literalProperty decorator.
Invalid property key: other. The shape Person does not have a registered property with this name. Make sure the get/set method exists, and that it uses a @objectProperty or @literalProperty decorator.
```

## update.expression

Values computed from the stored ones.

#### `update.expression/callback`

A callback reads the current values.

```ts
Dog.update((d) => ({guardDogLevel: d.guardDogLevel.plus(1)})).for(entity('d1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Dog",
  "mode": "for",
  "data": {
    "guardDogLevel": [
      "+",
      {
        "@path": "guardDogLevel"
      },
      1
    ]
  },
  "targetId": "linked://tmp/entities/d1"
}
```

#### `update.expression/mixed`

Constants and computed values.

```ts
Person.update((p) => ({name: 'Bob', hobby: p.hobby.ucase()})).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": "Bob",
    "hobby": [
      "UCASE",
      {
        "@path": "hobby"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.expression/nested-path`

A property of a related node.

```ts
Person.update((p) => ({hobby: p.bestFriend.name.ucase()})).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": [
      "UCASE",
      {
        "@path": "bestFriend.name"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.expression/two-fields`

Two fields through one relation.

```ts
Person.update((p) => ({name: p.bestFriend.name.ucase(), hobby: p.bestFriend.hobby.lcase()})).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": [
      "UCASE",
      {
        "@path": "bestFriend.name"
      }
    ],
    "hobby": [
      "LCASE",
      {
        "@path": "bestFriend.hobby"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.expression/now`

`Expr.now()` needs no callback.

```ts
Person.update({birthDate: Expr.now() as any}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "birthDate": [
      "NOW"
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `update.expression/if-then`

A conditional.

```ts
Metric.update((m) => ({count: Expr.ifThen(m.count.gt(10), 10, m.count.plus(1))})).for(entity('m1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Metric",
  "mode": "for",
  "data": {
    "count": [
      "IF",
      [
        ">",
        {
          "@path": "count"
        },
        10
      ],
      10,
      [
        "+",
        {
          "@path": "count"
        },
        1
      ]
    ]
  },
  "targetId": "linked://tmp/entities/m1"
}
```

#### `update.expression/for-all`

On every instance.

```ts
Metric.update((m) => ({count: m.count.plus(1)})).forAll()
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Metric",
  "mode": "forAll",
  "data": {
    "count": [
      "+",
      {
        "@path": "count"
      },
      1
    ]
  }
}
```

#### `update.expression/where`

On those that match.

```ts
Metric.update((m) => ({count: m.count.plus(1)})).where((m) => m.count.lt(10))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Metric",
  "mode": "where",
  "data": {
    "count": [
      "+",
      {
        "@path": "count"
      },
      1
    ]
  },
  "where": {
    "count": {
      "<": 10
    }
  }
}
```

#### `update.expression/dates`

A date function.

```ts
Metric.update((m) => ({count: m.joinedOn.year()})).for(entity('m1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Metric",
  "mode": "for",
  "data": {
    "count": [
      "YEAR",
      {
        "@path": "joinedOn"
      }
    ]
  },
  "targetId": "linked://tmp/entities/m1"
}
```

#### `update.expression/aggregate`

An aggregate is written here; core refuses it when it runs the update.

```ts
Metric.update({count: Expr.count() as any}).for(entity('m1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Metric",
  "mode": "for",
  "data": {
    "count": [
      "count",
      {
        "@path": ""
      }
    ]
  },
  "targetId": "linked://tmp/entities/m1"
}
```

#### `update.expression/size`

A count as the argument: written too, and refused likewise when it runs.

```ts
Metric.update((m) => ({count: m.count.plus((m.scores as any).size())})).for(entity('m1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Metric",
  "mode": "for",
  "data": {
    "count": [
      "+",
      {
        "@path": "count"
      },
      [
        "count",
        {
          "@path": "scores"
        }
      ]
    ]
  },
  "targetId": "linked://tmp/entities/m1"
}
```

## update.bulk

Updating many nodes.

#### `update.bulk/all`

Every instance.

```ts
Person.update({hobby: 'Chess'}).forAll()
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "forAll",
  "data": {
    "hobby": "Chess"
  }
}
```

#### `update.bulk/all-list`

`forAll` takes no list: it would write every instance.

```ts
(Person.update({hobby: 'Chess'}) as any).forAll([entity('p1')])
```

Refused (build): 

```text
forAll() takes no argument: it reaches every instance. To update some, use .for(id) for each, or .where((p) => p.equals({id: a}).or(p.equals({id: b}))).
```

#### `update.bulk/all-empty-list`

Nor an empty one, which is nobody on a read.

```ts
(Person.update({hobby: 'Chess'}) as any).forAll([])
```

Refused (build): 

```text
forAll() takes no argument: it reaches every instance. To update some, use .for(id) for each, or .where((p) => p.equals({id: a}).or(p.equals({id: b}))).
```

#### `update.bulk/where`

Those that match.

```ts
Person.update({hobby: 'Archived'}).where((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Archived"
  },
  "where": {
    "hobby": "Chess"
  }
}
```

#### `update.bulk/where-and`

Two conditions.

```ts
Person.update({hobby: 'Archived'}).where((p) => p.hobby.equals('Chess').and(p.isRealPerson.equals(false)))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Archived"
  },
  "where": {
    "hobby": "Chess",
    "isRealPerson": false
  }
}
```

#### `update.bulk/where-quantifier`

A quantifier.

```ts
Person.update({hobby: 'Social'}).where((p) => p.friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Social"
  },
  "where": {
    "friends.some": {
      "name": "Moa"
    }
  }
}
```

#### `update.bulk/where-computed`

A computed condition.

```ts
Person.update({hobby: 'Archived'}).where((p) => p.name.strlen().gt(3))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Archived"
  },
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    3
  ]
}
```

#### `update.bulk/one-after-one`

The last `for` wins.

```ts
Person.update({hobby: 'Chess'}).for(entity('p1')).for(entity('p2'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p2"
}
```

#### `update.bulk/all-after-one`

`forAll` replaces `for`.

```ts
Person.update({hobby: 'Chess'}).for(entity('p1')).forAll()
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "forAll",
  "data": {
    "hobby": "Chess"
  }
}
```

A library whose steps do not replace each other writes the query that results; see "Where a case is silent" in the README.

#### `update.bulk/one-after-where`

A target after a filter.

```ts
Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')).for(entity('p1'))
```

Refused (build): 

```text
.for(id) cannot follow .where() on this update: a target and a filter do not combine on a write. To change a node only if a condition holds, name it in the condition: `.where((p) => p.equals({id}).and(…))`.
```

#### `update.bulk/where-after-one`

A filter after a target.

```ts
Person.update({hobby: 'Chess'}).for(entity('p1')).where((p) => p.name.equals('Moa'))
```

Refused (build): 

```text
.where() cannot follow .for(id) on this update: a target and a filter do not combine on a write. To change a node only if a condition holds, name it in the condition: `.where((p) => p.equals({id}).and(…))`.
```

#### `update.bulk/all-after-where`

`forAll` after a filter.

```ts
Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')).forAll()
```

Refused (build): 

```text
.forAll() cannot follow .where() on this update: a target and a filter do not combine on a write. To change a node only if a condition holds, name it in the condition: `.where((p) => p.equals({id}).and(…))`.
```

#### `update.bulk/where-after-all`

A filter after `forAll` is that filter.

```ts
Person.update({hobby: 'Chess'}).forAll().where((p) => p.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Chess"
  },
  "where": {
    "name": "Moa"
  }
}
```

#### `update.bulk/where-twice`

A second `where` adds its condition.

```ts
Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Go'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Chess"
  },
  "where": {
    "name": "Moa",
    "hobby": "Go"
  }
}
```

#### `update.bulk/where-node`

One node, only when a condition holds.

```ts
Person.update({hobby: 'Chess'}).where((p) => p.equals(entity('p1')).and(p.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Chess"
  },
  "where": {
    "": {
      "@id": "linked://tmp/entities/p1"
    },
    "name": "Moa"
  }
}
```

## upsert

Create or update a node with a known id.

#### `upsert/one`

The same envelope as an update, with `op: "upsert"`.

```ts
Person.upsert({name: 'Moa'}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": "Moa"
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `upsert/nested`

With nested nodes.

```ts
Person.upsert({name: 'Moa', bestFriend: {name: 'Jinx'}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": "Moa",
    "bestFriend": {
      "name": "Jinx"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `upsert/set-change`

With a set change.

```ts
Person.upsert({friends: {add: [entity('p2')]}}).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `upsert/builder`

On the builder.

```ts
UpdateBuilder.upsertFrom(Person).set({name: 'Moa'}).for('ex:p1')
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": "Moa"
  },
  "targetId": "https://data.example.org/p1"
}
```

#### `upsert/no-target`

Without a target.

```ts
Person.upsert({name: 'Moa'})
```

Refused (serialize): 

```text
UpdateBuilder requires .for(id), .forAll(), or .where() before .toJSON().
```

#### `upsert/for-all`

On every instance.

```ts
Person.upsert({name: 'Moa'}).forAll()
```

Refused (build): 

```text
upsert does not support .forAll() — an upsert targets one known id, so use .for(id). (.forAll() selects existing nodes, which is what update does.)
```

#### `upsert/where`

On those that match.

```ts
Person.upsert({name: 'Moa'}).where((p) => p.name.equals('Moa'))
```

Refused (build): 

```text
upsert does not support .where() — an upsert targets one known id, so use .for(id). (.where() selects existing nodes, which is what update does.)
```

#### `upsert/top-level-id`

An id in the payload.

```ts
Person.upsert({id: 'https://data.example.org/p1', name: 'Moa'} as any).for(entity('p1'))
```

Refused (serialize): 

```text
You cannot use id in the top level of an update object
```

## delete

Deleting nodes.

#### `delete/one`

One node: `ids` is a list.

```ts
Person.delete(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/p1"
  ]
}
```

#### `delete/several`

Several nodes.

```ts
Person.delete([entity('p1'), entity('p2')])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `delete/strings`

Ids as strings, prefixes expanded.

```ts
Person.delete(['ex:p1', 'https://data.example.org/p2'])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "https://data.example.org/p1",
    "https://data.example.org/p2"
  ]
}
```

#### `delete/string`

One string.

```ts
Person.delete('ex:p1')
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "https://data.example.org/p1"
  ]
}
```

#### `delete/prefixed-reference`

An `{id}` is taken as it is.

```ts
Person.delete({id: 'ex:p1'})
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "ex:p1"
  ]
}
```

#### `delete/duplicate`

Repeats are kept.

```ts
Person.delete([entity('p1'), entity('p1')])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p1"
  ]
}
```

#### `delete/all`

Every instance.

```ts
Person.deleteAll()
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "all"
}
```

#### `delete/all-builder`

The same on the builder.

```ts
DeleteBuilder.from(Person).all()
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "all"
}
```

#### `delete/all-list`

`deleteAll` takes no list: it would delete every instance.

```ts
(Person as any).deleteAll([entity('p1')])
```

Refused (build): 

```text
deleteAll() takes no argument: it reaches every instance. To delete some, use .delete(ids).
```

#### `delete/all-builder-list`

Nor does the builder.

```ts
(DeleteBuilder.from(Person) as any).all([])
```

Refused (build): 

```text
all() takes no argument: it reaches every instance. To delete some, use .delete(ids).
```

#### `delete/where`

Those that match.

```ts
Person.deleteWhere((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "hobby": "Chess"
  }
}
```

#### `delete/where-builder`

The same on the builder.

```ts
DeleteBuilder.from(Person).where((p) => p.name.strlen().gt(3))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    3
  ]
}
```

#### `delete/where-quantifier`

With a quantifier.

```ts
Person.deleteWhere((p) => p.friends.none((f) => f.name.isDefined()))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "friends.none": [
      "BOUND",
      {
        "@path": "name"
      }
    ]
  }
}
```

#### `delete/builder-ids`

Ids on the builder.

```ts
DeleteBuilder.from(Person, [entity('p1')])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/p1"
  ]
}
```

#### `delete/none`

An empty list.

```ts
Person.delete([])
```

Refused (serialize): 

```text
DeleteBuilder requires at least one ID, .all(), or .where() before .toJSON().
```

#### `delete/no-mode`

Neither ids, all nor where.

```ts
DeleteBuilder.from(Person)
```

Refused (serialize): 

```text
DeleteBuilder requires at least one ID, .all(), or .where() before .toJSON().
```

#### `delete/into`

A delete from one graph has no JSON form.

```ts
Person.delete(entity('p1')).into('urn:graph:a')
```

Refused (serialize): 

```text
DeleteBuilder.toJSON(): this mutation names its graph with .into(<urn:graph:a>), which DSL-JSON never carries (the receiving store picks the graph from its routing). Run it on a server-side store, or leave out .into().
```

#### `delete/where-twice`

A second `where` adds its condition.

```ts
DeleteBuilder.from(Person).where((p) => p.name.equals('Moa')).where((p) => p.hobby.equals('Go'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "name": "Moa",
    "hobby": "Go"
  }
}
```

#### `delete/where-after-all`

A filter after `all` is that filter.

```ts
DeleteBuilder.from(Person).all().where((p) => p.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "name": "Moa"
  }
}
```

#### `delete/where-after-ids`

A filter after ids.

```ts
DeleteBuilder.from(Person, [entity('p1')]).where((p) => p.name.equals('Moa'))
```

Refused (build): 

```text
.where() cannot follow ids on this delete: a target and a filter do not combine on a write. To change a node only if a condition holds, name it in the condition: `.where((p) => p.equals({id}).and(…))`.
```

#### `delete/all-after-where`

`all` after a filter.

```ts
DeleteBuilder.from(Person).where((p) => p.name.equals('Moa')).all()
```

Refused (build): 

```text
.all() cannot follow .where() on this delete: a target and a filter do not combine on a write. To change a node only if a condition holds, name it in the condition: `.where((p) => p.equals({id}).and(…))`.
```

## delete.shapeless

Deleting nodes of unknown type.

#### `delete.shapeless/one`

On the root shape: no `shape`.

```ts
Shape.delete(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "mode": "shapeless",
  "ids": [
    "linked://tmp/entities/p1"
  ]
}
```

#### `delete.shapeless/several`

Several nodes.

```ts
Shape.delete([entity('p1'), entity('p2')])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "mode": "shapeless",
  "ids": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `delete.shapeless/builder`

On the builder.

```ts
DeleteBuilder.forNodes(['ex:p1'])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "mode": "shapeless",
  "ids": [
    "https://data.example.org/p1"
  ]
}
```

#### `delete.shapeless/none`

An empty list.

```ts
Shape.delete([])
```

Refused (build): 

```text
Shape.delete(ids) needs at least one id.
```

#### `delete.shapeless/where`

A condition has nothing to read.

```ts
Shape.delete(entity('p1')).where((p) => p.isIri())
```

Refused (build): 

```text
.where() is not available on a shapeless delete (Shape.delete(ids)): it deletes by ids only.
```

#### `delete.shapeless/all`

Everything.

```ts
Shape.delete(entity('p1')).all()
```

Refused (build): 

```text
.all() is not available on a shapeless delete (Shape.delete(ids)): it deletes by ids only.
```

#### `delete.shapeless/into`

One graph.

```ts
Shape.delete(entity('p1')).into('urn:graph:a')
```

Refused (build): 

```text
.into() is not available on a shapeless delete (Shape.delete(ids)): it deletes by ids only.
```

## validation

Data that does not fit its shape is refused when it is serialized.

#### `validation/missing-required`

A create without a required property.

```ts
Section.create({position: 1})
```

Refused (serialize): 

```text
Property 'heading' requires at least 1 value(s), but none were provided.
```

#### `validation/nested-required`

A nested node of a create may not.

```ts
Article.create({code: 'NL-1', title: 'x', sections: [{position: 1}]})
```

Refused (serialize): 

```text
Property 'heading' requires at least 1 value(s), but none were provided.
```

#### `validation/deep`

At any depth: here the twelfth level.

```ts
let person: any = {isRealPerson: 'true'};
for (let level = 0; level < 11; level++) person = {bestFriend: person};
return Person.create(person);
```

Refused (serialize): 

```text
Property 'isRealPerson' expects xsd:boolean (a boolean), but was given a string.
```

#### `validation/null-required`

Clearing a required property with null.

```ts
Section.update({heading: null}).for(entity('s1'))
```

Refused (serialize): 

```text
Property 'heading' requires at least 1 value(s) and cannot be cleared.
```

#### `validation/nested-required-update`

A nested node of an update may lack a required property.

```ts
Article.update({sections: [{position: 1}]}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "sections": {
      "@list": [
        {
          "position": 1
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `validation/too-many`

Two values where one is allowed.

```ts
Person.create({name: ['a', 'b'] as any})
```

Refused (serialize): 

```text
Property 'name' allows at most 1 value(s), but 2 were provided.
```

#### `validation/disallowed`

A property the sub-shape disallows.

```ts
PressReleaseShape.update({legacyId: 'x'}).for(entity('r1'))
```

Refused (serialize): 

```text
Property 'legacyId' allows at most 0 value(s), but 1 were provided.
```

#### `validation/disallowed-computed`

Nor a computed value.

```ts
PressReleaseShape.update(() => ({legacyId: Expr.now()})).for(entity('r1'))
```

Refused (serialize): 

```text
Property 'legacyId' allows at most 0 value(s), but 1 were provided.
```

#### `validation/disallowed-context`

Nor a query context.

```ts
PressReleaseShape.update({legacyId: getQueryContext('user') as any}).for(entity('r1'))
```

Refused (serialize): 

```text
Property 'legacyId' allows at most 0 value(s), but 1 were provided.
```

#### `validation/literal-for-relation`

A literal where a node belongs.

```ts
Person.create({bestFriend: 'Moa' as any})
```

Refused (serialize): 

```text
Property 'bestFriend' is a relation (object) property but was given a literal (string). Provide a {id} reference or a nested object.
```

#### `validation/node-for-literal`

A node where a literal belongs.

```ts
Person.create({name: entity('p1') as any})
```

Refused (serialize): 

```text
Property 'name' is a literal property but was given a node/object value.
```

#### `validation/string-for-integer`

A string for an integer.

```ts
Metric.create({count: '1' as any})
```

Refused (serialize): 

```text
Property 'count' expects xsd:integer (a whole number), but was given a string.
```

#### `validation/fraction-for-integer`

A fraction for an integer.

```ts
Metric.create({count: 1.5})
```

Refused (serialize): 

```text
Property 'count' expects xsd:integer (a whole number), but was given a decimal number.
```

#### `validation/fraction-for-long`

A fraction for a long.

```ts
Metric.create({views: 1.5})
```

Refused (serialize): 

```text
Property 'views' expects xsd:long (a whole number), but was given a decimal number.
```

#### `validation/string-for-date`

A string for a date.

```ts
Person.create({birthDate: '2020-01-01' as any})
```

Refused (serialize): 

```text
Property 'birthDate' expects xsd:dateTime (a Date), but was given a string.
```

#### `validation/string-for-boolean`

A string for a boolean.

```ts
Person.create({isRealPerson: 'true' as any})
```

Refused (serialize): 

```text
Property 'isRealPerson' expects xsd:boolean (a boolean), but was given a string.
```

#### `validation/number-for-string`

A number for an xsd:string.

```ts
Article.update({title: 1 as any}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'title' expects xsd:string (a string), but was given a whole number.
```

#### `validation/nan`

NaN.

```ts
Metric.create({score: NaN})
```

Refused (serialize): 

```text
Property 'score' expects xsd:decimal (a number), but was given a decimal number.
```

#### `validation/infinity`

Infinity.

```ts
Metric.create({rating: Infinity})
```

Refused (serialize): 

```text
Property 'rating' expects xsd:double (a number), but was given a decimal number.
```

#### `validation/bad-time`

A time out of range.

```ts
Article.update({embargo: '25:00:00'}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'embargo' expects xsd:time (a time string like "14:30:00", "14:30:00.250" or "14:30:00Z"), but was given a string.
```

#### `validation/min-inclusive`

Below the minimum.

```ts
Article.update({rating: -1}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'rating' must be at least 0, but was given -1.
```

#### `validation/max-inclusive`

Above the maximum.

```ts
Article.update({rating: 5.1}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'rating' must be at most 5, but was given 5.1.
```

#### `validation/min-exclusive`

At an exclusive minimum.

```ts
Article.update({wordCount: 0}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'wordCount' must be greater than 0, but was given 0.
```

#### `validation/max-exclusive`

At an exclusive maximum.

```ts
Article.update({wordCount: 1000000}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'wordCount' must be less than 1000000, but was given 1000000.
```

#### `validation/min-length`

Too short.

```ts
Article.update({title: ''}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'title' must be at least 1 character(s), but was given 0.
```

#### `validation/max-length`

Too long.

```ts
PressReleaseShape.update({title: 'x'.repeat(81)}).for(entity('r1'))
```

Refused (serialize): 

```text
Property 'title' must be at most 80 character(s), but was given 81.
```

#### `validation/pattern`

No match for the pattern.

```ts
Entry.update({code: 'NL12'}).for(entity('e1'))
```

Refused (serialize): 

```text
Property 'code' must match /^[a-z]{2}-\d+$/i, but was given "NL12".
```

#### `validation/in`

Not one of the allowed values.

```ts
Article.update({status: 'lost'}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'status' must be one of ["draft", "published", "archived"].
```

#### `validation/in-node`

Not one of the allowed nodes.

```ts
Article.update({license: field('GPL') as any}).for(entity('a1'))
```

Refused (serialize): 

```text
Property 'license' must be one of [https://example.org/field/CC0, https://example.org/field/CC-BY].
```

#### `validation/added-value`

An added value is checked too.

```ts
Person.update({nickNames: {add: [entity('p1')]} as any}).for(entity('p1'))
```

Refused (serialize): 

```text
Property 'nickNames' is a literal property but was given a node/object value.
```

#### `validation/bounds`

Values at their inclusive bounds.

```ts
Article.update({rating: 5, wordCount: 1}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "rating": 5,
    "wordCount": 1
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `validation/pattern-flags`

The flags of a pattern count.

```ts
Entry.update({code: 'nl-12'}).for(entity('e1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Entry",
  "mode": "for",
  "data": {
    "code": "nl-12"
  },
  "targetId": "linked://tmp/entities/e1"
}
```

#### `validation/deactivated`

A deactivated property is not checked.

```ts
Article.update({remarks: [entity('p1')] as any}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "remarks": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p1"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `validation/undefined-required`

Undefined for a required property is accepted: only null is a violation.

```ts
Section.update({heading: undefined}).for(entity('s1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Section",
  "mode": "for",
  "data": {
    "heading": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/s1"
}
```

#### `validation/undefined-required-create`

Also in a create.

```ts
Section.create({heading: undefined, position: 1})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Section",
  "data": {
    "heading": {
      "@unset": true
    },
    "position": 1
  }
}
```

#### `validation/mixed-kind`

A property that takes nodes and literals.

```ts
Article.update({sources: ['x', entity('p1')]}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "sources": {
      "@list": [
        "x",
        {
          "@id": "linked://tmp/entities/p1"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

#### `validation/equals-not-checked`

Comparisons between properties are not checked here.

```ts
Article.update({publishedOn: new Date('2024-01-02'), updatedAt: new Date('2024-01-01')}).for(entity('a1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "mode": "for",
  "data": {
    "publishedOn": {
      "@date": "2024-01-02T00:00:00.000Z"
    },
    "updatedAt": {
      "@date": "2024-01-01T00:00:00.000Z"
    }
  },
  "targetId": "linked://tmp/entities/a1"
}
```

## validation.patterns

What a pattern matches: the rules of JavaScript.

#### `validation.patterns/blank-no-break`

`\s` matches a no-break space.

```ts
Notice.create({blank: '\u00a0'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "blank": " "
  }
}
```

#### `validation.patterns/blank-byte-order-mark`

And U+FEFF.

```ts
Notice.create({blank: '\ufeff'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "blank": "﻿"
  }
}
```

#### `validation.patterns/blank-line-separator`

And U+2028.

```ts
Notice.create({blank: '\u2028'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "blank": " "
  }
}
```

#### `validation.patterns/blank-next-line`

But not U+0085.

```ts
Notice.create({blank: '\u0085'})
```

Refused (serialize): 

```text
Property 'blank' must match /^\s$/, but was given "".
```

#### `validation.patterns/blank-separator`

Nor the ASCII separators.

```ts
Notice.create({blank: '\u001c'})
```

Refused (serialize): 

```text
Property 'blank' must match /^\s$/, but was given "".
```

#### `validation.patterns/digits`

`\d` is an ASCII digit.

```ts
Notice.create({digits: '\u0663'})
```

Refused (serialize): 

```text
Property 'digits' must match /^\d+$/, but was given "٣".
```

#### `validation.patterns/digits-line-end`

`$` is the very end, not before a last line end.

```ts
Notice.create({digits: '12\n'})
```

Refused (serialize): 

```text
Property 'digits' must match /^\d+$/, but was given "12
".
```

#### `validation.patterns/word`

`\w` is ASCII too.

```ts
Notice.create({word: '\u00e9'})
```

Refused (serialize): 

```text
Property 'word' must match /^\w+$/, but was given "é".
```

#### `validation.patterns/unit`

`.` is one UTF-16 unit: an emoji has two.

```ts
Notice.create({unit: '🎻'})
```

Refused (serialize): 

```text
Property 'unit' must match /^.$/, but was given "🎻".
```

#### `validation.patterns/unit-next-line`

`.` matches U+0085.

```ts
Notice.create({unit: '\u0085'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "unit": ""
  }
}
```

#### `validation.patterns/unit-line-separator`

But not U+2028.

```ts
Notice.create({unit: '\u2028'})
```

Refused (serialize): 

```text
Property 'unit' must match /^.$/, but was given " ".
```

#### `validation.patterns/unit-return`

Nor a carriage return.

```ts
Notice.create({unit: '\r'})
```

Refused (serialize): 

```text
Property 'unit' must match /^.$/, but was given "".
```

#### `validation.patterns/point`

With the flag `u` it is one code point.

```ts
Notice.create({point: '🎻'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "point": "🎻"
  }
}
```

#### `validation.patterns/dashed`

`[\d-x]` holds digits, `-` and `x`.

```ts
Notice.create({dashed: '1-x'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "dashed": "1-x"
  }
}
```

#### `validation.patterns/dashed-other`

And nothing between.

```ts
Notice.create({dashed: 'a'})
```

Refused (serialize): 

```text
Property 'dashed' must match /^[\d-x]+$/, but was given "a".
```

#### `validation.patterns/letter`

The flag `i`.

```ts
Notice.create({letter: 'S'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "letter": "S"
  }
}
```

#### `validation.patterns/letter-kelvin`

Does not fold the Kelvin sign to `k`.

```ts
Notice.create({letter: '\u212a'})
```

Refused (serialize): 

```text
Property 'letter' must match /^[ks]$/i, but was given "K".
```

#### `validation.patterns/letter-long-s`

Nor the long s to `s`.

```ts
Notice.create({letter: '\u017f'})
```

Refused (serialize): 

```text
Property 'letter' must match /^[ks]$/i, but was given "ſ".
```

#### `validation.patterns/folded-long-s`

With `i` and `u` together `\w` matches the long s.

```ts
Notice.create({folded: '\u017f'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "folded": "ſ"
  }
}
```

#### `validation.patterns/folded-kelvin`

And the Kelvin sign.

```ts
Notice.create({folded: '\u212a'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "folded": "K"
  }
}
```

#### `validation.patterns/folded-other`

But no other letter.

```ts
Notice.create({folded: '\u00e9'})
```

Refused (serialize): 

```text
Property 'folded' must match /^\w$/iu, but was given "é".
```

#### `validation.patterns/edge-long-s`

So there is no `\b` between the long s and a letter.

```ts
Notice.create({edge: '\u017fx'})
```

Refused (serialize): 

```text
Property 'edge' must match /\bx/iu, but was given "ſx".
```

#### `validation.patterns/edge-other`

But there is after another letter.

```ts
Notice.create({edge: '\u00e9x'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "edge": "éx"
  }
}
```

#### `validation.patterns/line`

The flag `m`: `^` and `$` at every line end.

```ts
Notice.create({line: 'no\u2028ok'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "data": {
    "line": "no ok"
  }
}
```

#### `validation.patterns/line-other`

Not elsewhere.

```ts
Notice.create({line: 'nok'})
```

Refused (serialize): 

```text
Property 'line' must match /^ok$/m, but was given "nok".
```

## count

How many instances match.

#### `count/shape`

`Person.count()`.

```ts
Person.count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person"
}
```

#### `count/where`

Of a filtered select.

```ts
Person.select().where((p) => p.name.equals('Semmy')).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `count/to-count`

`.toCount()` is the same query, not sent.

```ts
Person.select().where((p) => p.name.equals('Semmy')).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `count/projection-dropped`

Fields, sorting and paging are dropped.

```ts
Person.select((p) => [p.name, p.friends.name]).orderBy((p) => p.name).where((p) => p.name.equals('Semmy')).limit(10).offset(20).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `count/one-subject`

Of one node.

```ts
Person.select().for(entity('p1')).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```

#### `count/subjects`

Of several nodes.

```ts
Person.select().forAll([entity('p1'), entity('p2')]).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `count/minus`

With exclusions.

```ts
Person.select().minus(Employee).minus((p) => p.hobby).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    },
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ]
      ]
    }
  ]
}
```

#### `count/context`

Of a node known at run time.

```ts
Person.select().for(getQueryContext('user')).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": {
    "@ctx": "user"
  }
}
```

#### `count/context-where`

A context in the condition.

```ts
Person.select().where((p) => p.bestFriend.equals(getQueryContext('user'))).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "bestFriend": {
      "@ctx": "user"
    }
  }
}
```

#### `count/nobody`

Of `.for(null)`.

```ts
Person.select().for(null).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "nullSubject": true
}
```

#### `count/nobody-where`

Of `.for(null)` with a condition.

```ts
Person.select().where((p) => p.name.equals('Semmy')).for(null).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  },
  "nullSubject": true
}
```

#### `count/nobody-list`

Of an empty list.

```ts
Person.select().forAll([]).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subjects": [],
  "nullSubject": true
}
```

#### `count/one`

`.one()` is dropped too.

```ts
Person.select().one().toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person"
}
```

#### `count/graphs`

From named graphs.

```ts
Person.select().from('urn:graph:a').count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `count/graphs-on-count`

`from` on the count itself.

```ts
Person.select().toCount().from(['urn:graph:a', graphs.default])
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "graphs": [
    "urn:graph:a",
    "https://linked.cm/pkg/core/graph/default"
  ]
}
```

#### `count/everything`

The key order of a full count.

```ts
Person.select().from('urn:graph:a').minus(Employee).where((p) => p.name.equals('Moa')).forAll([entity('p1')]).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subjects": [
    "linked://tmp/entities/p1"
  ],
  "where": {
    "name": "Moa"
  },
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    }
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `count/aggregate-where`

A condition with `max` does not name its feature here.

```ts
Metric.select().where((m) => m.scores.max().gt(10)).toCount()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Metric",
  "where": [
    ">",
    [
      "max",
      {
        "@path": "scores"
      }
    ],
    10
  ]
}
```

#### `count/root-shape`

On the root shape.

```ts
Shape.count()
```

Refused (send): 

```text
Shape.count() has no meaning on the base class: there is no shape to constrain by, so it would count every node in the store, under any type or none. Call it on a shape subclass (`Person.count()`), or compose a filter on the builder (`Person.select().where(…).count()`).
```

## ask

Whether something exists.

#### `ask/by-id`

`Person.exists(id)`.

```ts
Person.exists(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```

#### `ask/nobody`

Whether nobody exists: what `.for(null).exists()` would send.

```ts
AskBuilder.of({shapeClass: Person, nullSubject: true})
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "nullSubject": true
}
```

#### `ask/nobody-shapeless`

The same without a shape.

```ts
AskBuilder.forNode(null)
```

```json
{
  "v": "1.11",
  "op": "ask",
  "nullSubject": true
}
```

#### `ask/nobody-list`

Whether any of an empty list exists.

```ts
AskBuilder.of({shapeClass: Person, subjects: []})
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subjects": [],
  "nullSubject": true
}
```

#### `ask/by-string`

The id as a string.

```ts
Person.exists('ex:p1')
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "https://data.example.org/p1"
}
```

#### `ask/context-where`

A context in the condition.

```ts
Person.select().where((p) => p.bestFriend.equals(getQueryContext('user'))).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "bestFriend": {
      "@ctx": "user"
    }
  }
}
```

#### `ask/where`

Whether anything matches.

```ts
Person.select().where((p) => p.name.equals('Semmy')).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `ask/projection-dropped`

Fields, sorting and paging are dropped.

```ts
Person.select((p) => p.friends.name).orderBy((p) => p.name).for(entity('p1')).offset(10).limit(50).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```

#### `ask/subjects`

Any of several nodes.

```ts
Person.select().forAll([entity('p1'), entity('p2')]).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `ask/minus`

With exclusions.

```ts
Person.select().minus(Employee).minus((p) => p.name.equals('Moa')).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    },
    {
      "where": {
        "name": "Moa"
      }
    }
  ]
}
```

#### `ask/graphs`

In named graphs.

```ts
Person.select().from('urn:graph:a').where((p) => p.name.equals('Moa')).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Moa"
  },
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `ask/quantifier`

With a quantifier.

```ts
Person.select().where((p) => p.friends.some((f) => f.name.equals('Moa'))).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "friends.some": {
      "name": "Moa"
    }
  }
}
```

#### `ask/shapeless`

Under any type: no `shape`.

```ts
Shape.exists(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "ask",
  "subject": "linked://tmp/entities/p1"
}
```

#### `ask/shapeless-builder`

The same on the builder.

```ts
AskBuilder.forNode(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "ask",
  "subject": "linked://tmp/entities/p1"
}
```

#### `ask/shapeless-graphs`

In named graphs.

```ts
AskBuilder.forNode(entity('p1')).from(['urn:graph:a', 'urn:graph:b'])
```

```json
{
  "v": "1.11",
  "op": "ask",
  "subject": "linked://tmp/entities/p1",
  "graphs": [
    "urn:graph:a",
    "urn:graph:b"
  ]
}
```

#### `ask/no-graphs`

An empty list of graphs.

```ts
AskBuilder.forNode(entity('p1')).from([])
```

Refused (build): 

```text
.from() takes a graph name or a non-empty list of graph names; got [].
```

## group-by

Grouping and aggregates.

#### `group-by/count`

Members per value.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/context`

A context in the condition.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).where((p) => p.bestFriend.equals(getQueryContext('user'))).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "where": {
    "bestFriend": {
      "@ctx": "user"
    }
  },
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/two-keys`

Two keys, in the order they are named.

```ts
Person.select((p) => ({hobby: p.hobby, real: p.isRealPerson, n: Expr.count()})).groupBy('real', 'hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "isRealPerson": {
        "customKey": "real"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "real",
    "hobby"
  ]
}
```

#### `group-by/key-only`

A key without an aggregate.

```ts
Person.select((p) => ({hobby: p.hobby})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/relation-key`

A relation as the key.

```ts
Person.select((p) => ({friend: p.bestFriend, n: Expr.count()})).groupBy('friend')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": {
        "customKey": "friend"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "friend"
  ]
}
```

#### `group-by/nested-key`

A nested path as the key.

```ts
Person.select((p) => ({hobby: p.bestFriend.hobby, n: Expr.count()})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/set-key`

A multi-valued path as the key.

```ts
Person.select((p) => ({nick: p.nickNames, n: Expr.count()})).groupBy('nick')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "nickNames": {
        "customKey": "nick"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "nick"
  ]
}
```

#### `group-by/subject-key`

The subject as the key.

```ts
Person.select((p) => ({person: p, n: p.friends.size()})).groupBy('person')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "": {
        "customKey": "person"
      }
    },
    {
      "friends": {
        "aggregation": "count",
        "customKey": "n"
      }
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "person"
  ]
}
```

#### `group-by/type-key`

The type as the key.

```ts
Person.select((p) => ({kind: p.$type(), n: Expr.count()})).groupBy('kind')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "$type": {
        "customKey": "kind"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "kind"
  ]
}
```

#### `group-by/cast-key`

A cast path as the key.

```ts
Person.select((p) => ({level: p.firstPet.as(Dog).guardDogLevel, n: Expr.count()})).groupBy('level')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "firstPet.as(Dog).guardDogLevel": {
        "customKey": "level"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "level"
  ]
}
```

#### `group-by/count-distinct`

`countDistinct`.

```ts
Person.select((p) => ({hobby: p.hobby, names: p.name.countDistinct()})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": "name"
        }
      ],
      "customKey": "names"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/size`

`size` as an aggregate.

```ts
Person.select((p) => ({hobby: p.hobby, friends: p.friends.size()})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "friends": {
        "aggregation": "count",
        "customKey": "friends"
      }
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/min-max`

`min` and `max` add their features.

```ts
Person.select((p) => ({hobby: p.hobby, first: p.birthDate.min(), last: p.birthDate.max()})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "min",
    "max"
  ],
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "min",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "first"
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/missing-values`

Aggregates over a property some members lack.

```ts
Person.select((p) => ({
  real: p.isRealPerson, n: Expr.count(), first: p.birthDate.min(), last: p.birthDate.max(), hobbies: p.hobby.countDistinct(), nicks: p.nickNames.size(),
})).groupBy('real')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "min",
    "max"
  ],
  "fields": [
    {
      "isRealPerson": {
        "customKey": "real"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    },
    {
      "value": [
        "min",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "first"
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    },
    {
      "value": [
        "count",
        {
          "@path": "hobby"
        }
      ],
      "customKey": "hobbies"
    },
    {
      "nickNames": {
        "aggregation": "count",
        "customKey": "nicks"
      }
    }
  ],
  "groupBy": [
    "real"
  ]
}
```

#### `group-by/two-paths`

Aggregates over several paths, beside each other.

```ts
Person.select((p) => ({kind: p.$type(), n: Expr.count(), friends: p.friends.size(), nicks: p.nickNames.size(), hobbies: p.hobby.countDistinct(), last: p.birthDate.max()})).groupBy('kind')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "$type": {
        "customKey": "kind"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    },
    {
      "friends": {
        "aggregation": "count",
        "customKey": "friends"
      }
    },
    {
      "nickNames": {
        "aggregation": "count",
        "customKey": "nicks"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": "hobby"
        }
      ],
      "customKey": "hobbies"
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "kind"
  ]
}
```

#### `group-by/having-missing`

`having` on an aggregate some groups have no value for.

```ts
Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').having('last', (l) => l.gt(new Date('1980-01-01')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "isRealPerson": {
        "customKey": "real"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "real"
  ],
  "having": [
    ">",
    [
      "max",
      {
        "@path": "birthDate"
      }
    ],
    {
      "@date": "1980-01-01T00:00:00.000Z"
    }
  ]
}
```

#### `group-by/having-missing-not`

Negated.

```ts
Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').having('last', (l) => l.gt(new Date('1987-01-01')).not())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "isRealPerson": {
        "customKey": "real"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "real"
  ],
  "having": {
    "not": [
      ">",
      [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      {
        "@date": "1987-01-01T00:00:00.000Z"
      }
    ]
  }
}
```

#### `group-by/order-missing`

Sorting by an aggregate some groups have no value for.

```ts
Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').orderBy('last')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "isRealPerson": {
        "customKey": "real"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "real"
  ],
  "groupOrderBy": [
    {
      "field": "last",
      "direction": "ASC"
    }
  ]
}
```

#### `group-by/order-missing-descending`

The other way round.

```ts
Person.select((p) => ({real: p.isRealPerson, last: p.birthDate.max()})).groupBy('real').orderBy('last', 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "isRealPerson": {
        "customKey": "real"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "real"
  ],
  "groupOrderBy": [
    {
      "field": "last",
      "direction": "DESC"
    }
  ]
}
```

#### `group-by/max`

`max` alone.

```ts
Person.select((p) => ({hobby: p.hobby, last: p.birthDate.max()})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/arithmetic`

Arithmetic on an aggregate.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count().plus(1).times(2)})).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "*",
        [
          "+",
          [
            "count",
            {
              "@path": ""
            }
          ],
          1
        ],
        2
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/having`

`having` on a count.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('n', (n) => n.gt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": [
    ">",
    [
      "count",
      {
        "@path": ""
      }
    ],
    1
  ]
}
```

#### `group-by/having-key`

`having` on a key.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('hobby', (h) => h.neq('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": {
    "hobby": {
      "!=": "Chess"
    }
  }
}
```

#### `group-by/having-size`

`having` on a size.

```ts
Person.select((p) => ({hobby: p.hobby, f: p.friends.size()})).groupBy('hobby').having('f', (f) => f.gte(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "friends": {
        "aggregation": "count",
        "customKey": "f"
      }
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": [
    ">=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `group-by/having-two`

Several calls must all hold.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()}))
  .groupBy('hobby')
  .having('n', (n) => n.gt(1))
  .having('hobby', (h) => h.equals('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": {
    "and": [
      [
        ">",
        [
          "count",
          {
            "@path": ""
          }
        ],
        1
      ],
      {
        "hobby": "Chess"
      }
    ]
  }
}
```

#### `group-by/having-relation`

A relation as the key: its plain path.

```ts
Person.select((p) => ({friend: p.bestFriend, n: Expr.count()})).groupBy('friend').having('friend', (f) => f.equals(entity('p2') as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": {
        "customKey": "friend"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "friend"
  ],
  "having": {
    "bestFriend": {
      "@id": "linked://tmp/entities/p2"
    }
  }
}
```

#### `group-by/having-set`

A multi-valued relation too: each group has one value, so no quantifier.

```ts
Person.select((p) => ({friend: p.friends, n: Expr.count()})).groupBy('friend').having('friend', (f) => f.equals(entity('p2') as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "friend"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "friend"
  ],
  "having": {
    "friends": {
      "@id": "linked://tmp/entities/p2"
    }
  }
}
```

#### `group-by/having-literals`

A multi-valued literal.

```ts
Person.select((p) => ({nick: p.nickNames, n: Expr.count()})).groupBy('nick').having('nick', (n) => n.neq('Sem'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "nickNames": {
        "customKey": "nick"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "nick"
  ],
  "having": {
    "nickNames": {
      "!=": "Sem"
    }
  }
}
```

#### `group-by/having-type`

The type.

```ts
Person.select((p) => ({kind: p.$type(), n: Expr.count()})).groupBy('kind').having('kind', (k) => k.equals(field('Person') as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "$type": {
        "customKey": "kind"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "kind"
  ],
  "having": {
    "$type": {
      "@id": "https://example.org/field/Person"
    }
  }
}
```

#### `group-by/having-class-relation`

A relation with only a `class`: no cast.

```ts
Article.select((a) => ({topic: a.topics, n: Expr.count()})).groupBy('topic').having('topic', (t) => t.equals(field('Birds') as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    {
      "topics": {
        "customKey": "topic"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "topic"
  ],
  "having": {
    "topics": {
      "@id": "https://example.org/field/Birds"
    }
  }
}
```

#### `group-by/having-subject`

The subject.

```ts
Person.select((p) => ({person: p, n: p.friends.size()})).groupBy('person').having('person', (p) => p.equals(entity('p1') as any))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "": {
        "customKey": "person"
      }
    },
    {
      "friends": {
        "aggregation": "count",
        "customKey": "n"
      }
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "person"
  ],
  "having": {
    "": {
      "@id": "linked://tmp/entities/p1"
    }
  }
}
```

#### `group-by/having-cast`

A cast path.

```ts
Person.select((p) => ({level: p.firstPet.as(Dog).guardDogLevel, n: Expr.count()})).groupBy('level').having('level', (l) => l.gt(1))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "firstPet.as(Dog).guardDogLevel": {
        "customKey": "level"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "level"
  ],
  "having": {
    "firstPet.as(Dog).guardDogLevel": {
      ">": 1
    }
  }
}
```

#### `group-by/having-literal-or-node`

A property that takes nodes and literals, compared with a literal.

```ts
Notice.select((n) => ({about: n.about, n: Expr.count()})).groupBy('about').having('about', (a) => a.equals('x'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Notice",
  "fields": [
    {
      "about": {
        "customKey": "about"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "about"
  ],
  "having": {
    "about": "x"
  }
}
```

#### `group-by/having-or`

Combined conditions.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('n', (n) => n.gt(10).or(n.equals(1)))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": {
    "or": [
      [
        ">",
        [
          "count",
          {
            "@path": ""
          }
        ],
        10
      ],
      [
        "=",
        [
          "count",
          {
            "@path": ""
          }
        ],
        1
      ]
    ]
  }
}
```

#### `group-by/having-names`

The long names.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()}))
  .groupBy('hobby')
  .having('n', (n) =>
    n.greaterThan(1).and(n.greaterThanOrEqual(2)).and(n.lessThan(9)).and(n.lessThanOrEqual(8)).and(n.notEquals(5)).and(n.eq(6)).and(n.lt(7)).and(n.lte(7)),
  )
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": {
    "and": [
      {
        "and": [
          {
            "and": [
              {
                "and": [
                  {
                    "and": [
                      {
                        "and": [
                          {
                            "and": [
                              [
                                ">",
                                [
                                  "count",
                                  {
                                    "@path": ""
                                  }
                                ],
                                1
                              ],
                              [
                                ">=",
                                [
                                  "count",
                                  {
                                    "@path": ""
                                  }
                                ],
                                2
                              ]
                            ]
                          },
                          [
                            "<",
                            [
                              "count",
                              {
                                "@path": ""
                              }
                            ],
                            9
                          ]
                        ]
                      },
                      [
                        "<=",
                        [
                          "count",
                          {
                            "@path": ""
                          }
                        ],
                        8
                      ]
                    ]
                  },
                  [
                    "!=",
                    [
                      "count",
                      {
                        "@path": ""
                      }
                    ],
                    5
                  ]
                ]
              },
              [
                "=",
                [
                  "count",
                  {
                    "@path": ""
                  }
                ],
                6
              ]
            ]
          },
          [
            "<",
            [
              "count",
              {
                "@path": ""
              }
            ],
            7
          ]
        ]
      },
      [
        "<=",
        [
          "count",
          {
            "@path": ""
          }
        ],
        7
      ]
    ]
  }
}
```

#### `group-by/having-date`

A date.

```ts
Person.select((p) => ({friend: p.bestFriend, last: p.birthDate.max()})).groupBy('friend').having('last', (l) => l.gt(new Date('2000-01-01')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "bestFriend": {
        "customKey": "friend"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "groupBy": [
    "friend"
  ],
  "having": [
    ">",
    [
      "max",
      {
        "@path": "birthDate"
      }
    ],
    {
      "@date": "2000-01-01T00:00:00.000Z"
    }
  ]
}
```

#### `group-by/order`

Sorting the groups.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy('n', 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "groupOrderBy": [
    {
      "field": "n",
      "direction": "DESC"
    }
  ]
}
```

#### `group-by/order-list`

By several fields.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy(['n', 'hobby'])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "groupOrderBy": [
    {
      "field": "n",
      "direction": "ASC"
    },
    {
      "field": "hobby",
      "direction": "ASC"
    }
  ]
}
```

#### `group-by/paging`

Limit and offset stay in their place.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').limit(10).offset(20)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "limit": 10,
  "offset": 20,
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/where`

Filtering the members first.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).where((p) => p.name.isDefined()).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "where": [
    "BOUND",
    {
      "@path": "name"
    }
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/graphs`

From named graphs.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').from('urn:graph:a')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "graphs": [
    "urn:graph:a"
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/subjects`

Over some instances.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).forAll([entity('p1'), entity('p2')]).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/nobody`

Over an empty list.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).forAll([]).groupBy('hobby')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "subjects": [],
  "nullSubject": true,
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ]
}
```

#### `group-by/everything`

The key order of a full grouped select.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()}))
  .where((p) => p.name.isDefined())
  .minus(Employee)
  .from('urn:graph:a')
  .groupBy('hobby')
  .having('n', (n) => n.gt(1))
  .orderBy('n', 'DESC')
  .limit(10)
  .offset(5)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "limit": 10,
  "offset": 5,
  "where": [
    "BOUND",
    {
      "@path": "name"
    }
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    }
  ],
  "graphs": [
    "urn:graph:a"
  ],
  "op": "select",
  "requires": [
    "groupBy"
  ],
  "groupBy": [
    "hobby"
  ],
  "having": [
    ">",
    [
      "count",
      {
        "@path": ""
      }
    ],
    1
  ],
  "groupOrderBy": [
    {
      "field": "n",
      "direction": "DESC"
    }
  ]
}
```

#### `group-by/everything-max`

With `max`, `op` and `requires` move to the front.

```ts
Person.select((p) => ({hobby: p.hobby, last: p.birthDate.max()}))
  .where((p) => p.name.isDefined())
  .groupBy('hobby')
  .having('last', (l) => l.lt(new Date('2020-01-01')))
  .orderBy('last')
  .limit(10)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "op": "select",
  "requires": [
    "groupBy",
    "max"
  ],
  "fields": [
    {
      "hobby": {
        "customKey": "hobby"
      }
    },
    {
      "value": [
        "max",
        {
          "@path": "birthDate"
        }
      ],
      "customKey": "last"
    }
  ],
  "limit": 10,
  "where": [
    "BOUND",
    {
      "@path": "name"
    }
  ],
  "groupBy": [
    "hobby"
  ],
  "having": [
    "<",
    [
      "max",
      {
        "@path": "birthDate"
      }
    ],
    {
      "@date": "2020-01-01T00:00:00.000Z"
    }
  ],
  "groupOrderBy": [
    {
      "field": "last",
      "direction": "ASC"
    }
  ]
}
```

## group-by.refusals

What cannot be grouped.

#### `group-by.refusals/no-keys`

No keys.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy()
```

Refused (build): 

```text
groupBy needs at least one key field.
```

#### `group-by.refusals/unknown-key`

A key that is no field.

```ts
(Person.select((p) => ({hobby: p.hobby, n: Expr.count()})) as any).groupBy('nope')
```

Refused (build): 

```text
groupBy: "nope" is not a field of the select.
```

#### `group-by.refusals/list-form`

A select without named fields.

```ts
(Person.select((p) => [p.hobby]) as any).groupBy('hobby')
```

Refused (build): 

```text
groupBy needs the object form of select, so that every field has a name: `select((s) => ({type: s.type, n: Expr.count()}))`.
```

#### `group-by.refusals/field-not-key`

A field that is neither key nor aggregate.

```ts
(Person.select((p) => ({hobby: p.hobby, name: p.name, n: Expr.count()})) as any).groupBy('hobby').toJSON()
```

Refused (build): 

```text
groupBy: the field "name" is neither a group key nor an aggregate. Every field of a grouped select is one or the other: add it to the keys, or aggregate it (`.max()`, …).
```

#### `group-by.refusals/aggregate-key`

An aggregate as a key.

```ts
(Person.select((p) => ({hobby: p.hobby, n: Expr.count()})) as any).groupBy('hobby', 'n')
```

Refused (build): 

```text
groupBy: the field "n" is an aggregate and cannot be a group key.
```

#### `group-by.refusals/computed-key`

A computed key.

```ts
(Person.select((p) => ({len: p.name.strlen(), n: Expr.count()})) as any).groupBy('len')
```

Refused (build): 

```text
groupBy: the field "len" is a computed expression; group keys are paths.
```

#### `group-by.refusals/subselect-field`

A sub-select.

```ts
(Person.select((p) => ({hobby: p.hobby, f: p.friends.select((f) => ({name: f.name}))})) as any).groupBy('hobby')
```

Refused (build): 

```text
groupBy: the field "f" is a nested select; a grouped row holds keys and aggregates only.
```

#### `group-by.refusals/filtered-field`

A filtered path.

```ts
(Person.select((p) => ({x: p.friends.where((f) => f.name.equals('Moa')).name, n: Expr.count()})) as any).groupBy('x')
```

Refused (build): 

```text
groupBy: the field "x" filters its path inline (`.where`); filter the members with .where() before .groupBy().
```

#### `group-by.refusals/mixed-aggregate`

An aggregate mixed with a value of a member.

```ts
(Metric.select((m) => ({c: m.count, x: m.score.max().plus(m.rating.abs() as any)})) as any).groupBy('c')
```

Refused (build): 

```text
groupBy: the field "x" combines an aggregate with a member's own value; a group has one value per field. Aggregate every path it reads (`n: Expr.count().plus(1)` is fine).
```

#### `group-by.refusals/after-for`

One node.

```ts
(Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).for(entity('p1')) as any).groupBy('hobby')
```

Refused (build): 

```text
groupBy groups many rows: it cannot follow .for(id) or .one().
```

#### `group-by.refusals/after-one`

The first match.

```ts
(Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).one() as any).groupBy('hobby')
```

Refused (build): 

```text
groupBy groups many rows: it cannot follow .for(id) or .one().
```

#### `group-by.refusals/after-order`

Sorted members.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).orderBy((p) => p.name).groupBy('hobby')
```

Refused (build): 

```text
groupBy: this select already sorts its members (orderBy before groupBy), which a grouped query cannot do. Sort the groups after grouping: `.groupBy('type').orderBy('n', 'DESC')`.
```

#### `group-by.refusals/after-preload`

Preloads.

```ts
(SelectBuilder.from(Person).select((p) => ({hobby: p.hobby, n: Expr.count()})).preload('bestFriend', PersonCard) as any).groupBy('hobby')
```

Refused (build): 

```text
groupBy: a select with preloads cannot be grouped; a grouped row holds keys and aggregates only.
```

#### `group-by.refusals/aggregate-where`

An aggregate in `where`.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).where((p) => p.friends.size().gt(1)).groupBy('hobby')
```

Refused (build): 

```text
groupBy: the where clause holds an aggregate (`.size()`, `.max()`, …). In a grouped select where filters the members before grouping; filter the groups with having: `.having('n', (n) => n.gt(1))`.
```

#### `group-by.refusals/order-unknown`

Sorting by an unknown field.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').orderBy('nope' as never)
```

Refused (build): 

```text
orderBy: "nope" is not a field of the select.
```

#### `group-by.refusals/having-unknown`

`having` on an unknown field.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('nope' as never, (n: any) => n.gt(1))
```

Refused (build): 

```text
having: "nope" is not a field of the select.
```

#### `group-by.refusals/having-not-a-condition`

`having` without a condition.

```ts
Person.select((p) => ({hobby: p.hobby, n: Expr.count()})).groupBy('hobby').having('n', () => true as never)
```

Refused (build): 

```text
having() takes a field and a condition on it: `having('n', (n) => n.gt(1))`.
```

## triples

Reading triples without a shape.

#### `triples/node`

The triples of a subject.

```ts
TriplesBuilder.forNode(entity('p1')).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "subject": "linked://tmp/entities/p1"
}
```

#### `triples/to-node`

The triples that point at a node.

```ts
TriplesBuilder.toNode(entity('p1')).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "object": "linked://tmp/entities/p1"
}
```

#### `triples/predicate`

The triples of a predicate.

```ts
TriplesBuilder.withPredicate(field('tag')).from('urn:graph:a').toTriplesQuery()
```

```json
{
  "kind": "triples",
  "predicate": "https://example.org/field/tag",
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples/node-predicate`

Narrowed by a predicate.

```ts
TriplesBuilder.forNode(entity('p1')).withPredicate(field('tag')).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "subject": "linked://tmp/entities/p1",
  "predicate": "https://example.org/field/tag"
}
```

#### `triples/to-node-predicate`

Object and predicate.

```ts
TriplesBuilder.toNode(entity('p1')).withPredicate(field('tag')).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "predicate": "https://example.org/field/tag",
  "object": "linked://tmp/entities/p1"
}
```

#### `triples/graphs`

In some graphs, without repeats.

```ts
TriplesBuilder.forNode(entity('p1')).from(['urn:graph:b', 'urn:graph:a', 'urn:graph:b']).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "subject": "linked://tmp/entities/p1",
  "graphs": [
    "urn:graph:b",
    "urn:graph:a"
  ]
}
```

#### `triples/everything`

The key order.

```ts
TriplesBuilder.forNode(entity('p1')).limit(10).from('urn:graph:a').withPredicate(field('tag')).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "subject": "linked://tmp/entities/p1",
  "predicate": "https://example.org/field/tag",
  "graphs": [
    "urn:graph:a"
  ],
  "limit": 10
}
```

#### `triples/graph`

Every triple of one graph.

```ts
DraftGraph.readContent('urn:graph:draft').toTriplesQuery()
```

```json
{
  "kind": "triples",
  "graphs": [
    "urn:graph:draft"
  ],
  "recordClass": "https://linked.cm/ont/core/DraftGraph"
}
```

#### `triples/graph-limit`

At most so many.

```ts
NamedGraph.readContent('urn:graph:draft').limit(1001).toTriplesQuery()
```

```json
{
  "kind": "triples",
  "graphs": [
    "urn:graph:draft"
  ],
  "limit": 1001,
  "recordClass": "http://www.w3.org/ns/sparql-service-description#NamedGraph"
}
```

#### `triples/exec`

`exec` sends the same.

```ts
TriplesBuilder.forNode(entity('p1')).exec()
```

```json
{
  "kind": "triples",
  "subject": "linked://tmp/entities/p1"
}
```

#### `triples/exists`

`exists` reads one triple.

```ts
TriplesBuilder.forNode(entity('p1')).limit(10).exists()
```

```json
{
  "kind": "triples",
  "subject": "linked://tmp/entities/p1",
  "limit": 1
}
```

#### `triples/relative`

An id that is no absolute IRI.

```ts
TriplesBuilder.forNode({id: 'p1'})
```

Refused (build): 

```text
Invalid triples query: subject must be an absolute IRI; got "p1".
```

#### `triples/limit-zero`

A limit of 0.

```ts
TriplesBuilder.forNode(entity('p1')).limit(0)
```

Refused (build): 

```text
Invalid triples query: limit must be a positive integer; got 0.
```

#### `triples/limit-fraction`

A fraction.

```ts
TriplesBuilder.forNode(entity('p1')).limit(1.5)
```

Refused (build): 

```text
Invalid triples query: limit must be a positive integer; got 1.5.
```

#### `triples/predicate-alone`

A predicate without graphs.

```ts
TriplesBuilder.withPredicate(field('tag')).exec()
```

Refused (send): 

```text
Invalid triples query: a predicate read needs graphs (.from(graphs)): it names the graphs it reads.
```

#### `triples/graph-from`

A graph read already names its graph.

```ts
DraftGraph.readContent('urn:graph:draft').from('urn:graph:a')
```

Refused (build): 

```text
A graph read names its graph (readContent(graph)); .from() is for a node or predicate read.
```

#### `triples/empty-graphs`

An empty list of graphs.

```ts
TriplesBuilder.forNode(entity('p1')).from([])
```

Refused (build): 

```text
.from() takes a graph name or a non-empty list of graph names; got [].
```

## triples.terms

Which terms of a list occur.

#### `triples.terms/objects`

As objects.

```ts
TriplesBuilder.toNode([field('A'), field('B')]).from('urn:graph:a').toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "objects": [
    "https://example.org/field/A",
    "https://example.org/field/B"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/objects-predicate`

As objects of a predicate.

```ts
TriplesBuilder.toNode([field('A'), field('B')]).withPredicate(field('topic')).from('urn:graph:a').toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "predicate": "https://example.org/field/topic",
  "objects": [
    "https://example.org/field/A",
    "https://example.org/field/B"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/predicates`

As predicates.

```ts
TriplesBuilder.withPredicate([field('a'), field('b')]).from('urn:graph:a').toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "predicates": [
    "https://example.org/field/a",
    "https://example.org/field/b"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/predicates-node`

As predicates of a subject.

```ts
TriplesBuilder.forNode(entity('p1')).withPredicate([field('a'), field('b')]).toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "subject": "linked://tmp/entities/p1",
  "predicates": [
    "https://example.org/field/a",
    "https://example.org/field/b"
  ]
}
```

#### `triples.terms/limit-dropped`

A limit is dropped.

```ts
TriplesBuilder.toNode([field('A')]).from('urn:graph:a').limit(5).toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "objects": [
    "https://example.org/field/A"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/repeats`

Repeated terms.

```ts
TriplesBuilder.toNode([field('A'), field('A')]).from('urn:graph:a').toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "objects": [
    "https://example.org/field/A"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/objects-alone`

A list of objects needs no graphs.

```ts
TriplesBuilder.toNode([field('A'), field('B')]).toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "objects": [
    "https://example.org/field/A",
    "https://example.org/field/B"
  ]
}
```

#### `triples.terms/objects-predicate-alone`

Nor with a predicate.

```ts
TriplesBuilder.toNode([field('A')]).withPredicate(field('topic')).toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "predicate": "https://example.org/field/topic",
  "objects": [
    "https://example.org/field/A"
  ]
}
```

#### `triples.terms/objects-none`

An empty list is written.

```ts
TriplesBuilder.toNode([]).from('urn:graph:a').toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "objects": [],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/predicates-none`

Also of predicates.

```ts
TriplesBuilder.withPredicate([]).from('urn:graph:a').toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "predicates": [],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/predicates-to-node`

As predicates that point at a node.

```ts
TriplesBuilder.toNode(entity('p1')).withPredicate([field('a'), field('b')]).toTriplesTermsQuery()
```

```json
{
  "kind": "triples_terms",
  "object": "linked://tmp/entities/p1",
  "predicates": [
    "https://example.org/field/a",
    "https://example.org/field/b"
  ]
}
```

#### `triples.terms/predicates-alone`

A list of predicates without a node and without graphs.

```ts
TriplesBuilder.withPredicate([field('a')]).toTriplesTermsQuery()
```

Refused (build): 

```text
Invalid triples query: a predicate read needs graphs (.from(graphs)): it names the graphs it reads.
```

#### `triples.terms/which-exist`

`whichExist` sends it.

```ts
TriplesBuilder.toNode([field('A')]).from('urn:graph:a').whichExist()
```

```json
{
  "kind": "triples_terms",
  "objects": [
    "https://example.org/field/A"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/exists`

`exists` sends it too.

```ts
TriplesBuilder.toNode([field('A')]).from('urn:graph:a').exists()
```

```json
{
  "kind": "triples_terms",
  "objects": [
    "https://example.org/field/A"
  ],
  "graphs": [
    "urn:graph:a"
  ]
}
```

#### `triples.terms/two-lists`

Two lists.

```ts
TriplesBuilder.toNode([field('A')]).withPredicate([field('b')])
```

Refused (build): 

```text
Invalid triples query: objects and predicates are both lists; a terms read lists the terms of one position.
```

#### `triples.terms/exec`

A terms read has no triples.

```ts
TriplesBuilder.toNode([field('A')]).from('urn:graph:a').exec()
```

Refused (send): 

```text
A terms read (toNode([…]) or withPredicate([…])) answers which of its terms occur, not triples: send it with whichExist(). To read triples, name one term.
```

#### `triples.terms/one-term`

`whichExist` without a list.

```ts
TriplesBuilder.toNode(field('A')).from('urn:graph:a').whichExist()
```

Refused (send): 

```text
whichExist() answers which terms of a list occur; build the read with a list: toNode([{id}, …]) or withPredicate([{id}, …]). For one term, use exists().
```

## graph-queries

Changing named graphs and their records.

#### `graph-queries/create`

Create with record fields.

```ts
OntologyGraph.create({id: 'urn:graph:o', package: '@example/x', version: '1.0.0'}).toGraphQuery()
```

```json
{
  "kind": "graph_create",
  "graph": "urn:graph:o",
  "recordClass": "https://linked.cm/ont/core/OntologyGraph",
  "record": {
    "package": "@example/x",
    "version": "1.0.0"
  }
}
```

#### `graph-queries/create-bare`

Create without fields.

```ts
NamedGraph.create({id: 'urn:graph:a'}).toGraphQuery()
```

```json
{
  "kind": "graph_create",
  "graph": "urn:graph:a",
  "recordClass": "http://www.w3.org/ns/sparql-service-description#NamedGraph",
  "record": {}
}
```

#### `graph-queries/create-all-fields`

Every record field, in the order given.

```ts
OntologyGraph.create({
  id: 'urn:graph:o',
  package: '@example/x',
  sources: ['https://example.org/a.ttl'],
  attributedTo: entity('p1'),
  feedsHierarchy: true,
  packageHashes: ['h1', 'h2'],
}).toGraphQuery()
```

```json
{
  "kind": "graph_create",
  "graph": "urn:graph:o",
  "recordClass": "https://linked.cm/ont/core/OntologyGraph",
  "record": {
    "package": "@example/x",
    "sources": [
      "https://example.org/a.ttl"
    ],
    "attributedTo": {
      "id": "linked://tmp/entities/p1"
    },
    "feedsHierarchy": true,
    "packageHashes": [
      "h1",
      "h2"
    ]
  }
}
```

#### `graph-queries/create-content`

With content.

```ts
DraftGraph.create({id: 'urn:graph:d'}).withContent(turtle('<urn:a> <urn:b> "c" .')).toGraphQuery()
```

```json
{
  "kind": "graph_create",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "record": {},
  "content": {
    "mediaType": "text/turtle",
    "text": "<urn:a> <urn:b> \"c\" ."
  }
}
```

#### `graph-queries/create-content-hash`

With content and its hash.

```ts
ShapesGraph.create({id: 'urn:graph:s', package: '@example/x'})
  .withContent({mediaType: 'application/n-triples', text: '<urn:a> <urn:b> "c" .\n'}, {contentHash: 'abc'})
  .toGraphQuery()
```

```json
{
  "kind": "graph_create",
  "graph": "urn:graph:s",
  "recordClass": "https://linked.cm/ont/core/ShapesGraph",
  "record": {
    "package": "@example/x"
  },
  "content": {
    "mediaType": "application/n-triples",
    "text": "<urn:a> <urn:b> \"c\" .\n"
  },
  "contentHash": "abc"
}
```

#### `graph-queries/update`

Change record fields.

```ts
OntologyGraph.update('urn:graph:o').set({version: '1.1.0'}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:o",
  "recordClass": "https://linked.cm/ont/core/OntologyGraph",
  "record": {
    "version": "1.1.0"
  }
}
```

#### `graph-queries/update-replace`

And replace the content.

```ts
OntologyGraph.update('urn:graph:o').set({version: '1.1.0'}).replaceContent(turtle('')).toGraphQuery()
```

```json
{
  "kind": "graph_replace",
  "graph": "urn:graph:o",
  "recordClass": "https://linked.cm/ont/core/OntologyGraph",
  "record": {
    "version": "1.1.0"
  },
  "content": {
    "mediaType": "text/turtle",
    "text": ""
  }
}
```

#### `graph-queries/update-patch`

And patch the content.

```ts
OntologyGraph.update('urn:graph:o')
  .set({version: '1.1.0'})
  .patchContent({insert: turtle('<urn:a> <urn:b> 1 .'), delete: turtle('<urn:a> <urn:b> 2 .')}, {contentHash: 'h'})
  .toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:o",
  "recordClass": "https://linked.cm/ont/core/OntologyGraph",
  "record": {
    "version": "1.1.0"
  },
  "patch": {
    "insert": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 1 ."
    },
    "delete": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 2 ."
    }
  },
  "contentHash": "h"
}
```

#### `graph-queries/update-unset`

Null clears a field.

```ts
ComponentsGraph.update('urn:graph:c').set({attributedTo: null}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:c",
  "recordClass": "https://linked.cm/ont/core/ComponentsGraph",
  "record": {
    "attributedTo": null
  }
}
```

#### `graph-queries/replace`

Replace the content.

```ts
DraftGraph.replaceContent('urn:graph:d', turtle('<urn:a> <urn:b> 1 .')).toGraphQuery()
```

```json
{
  "kind": "graph_replace",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "content": {
    "mediaType": "text/turtle",
    "text": "<urn:a> <urn:b> 1 ."
  }
}
```

#### `graph-queries/replace-text-first`

Content has the key order of the caller.

```ts
DraftGraph.replaceContent('urn:graph:d', {text: '<urn:a> <urn:b> 1 .', mediaType: 'text/turtle'}).toGraphQuery()
```

```json
{
  "kind": "graph_replace",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "content": {
    "text": "<urn:a> <urn:b> 1 .",
    "mediaType": "text/turtle"
  }
}
```

Decoded and encoded again, core writes `{"kind":"graph_replace","graph":"urn:graph:d","recordClass":"https://linked.cm/ont/core/DraftGraph","content":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 1 ."}}`.

#### `graph-queries/replace-text-first-sent`

Also when sent.

```ts
DraftGraph.replaceContent('urn:graph:d', {text: '<urn:a> <urn:b> 1 .', mediaType: 'text/turtle'}).exec()
```

```json
{
  "kind": "graph_replace",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "content": {
    "text": "<urn:a> <urn:b> 1 .",
    "mediaType": "text/turtle"
  }
}
```

Decoded and encoded again, core writes `{"kind":"graph_replace","graph":"urn:graph:d","recordClass":"https://linked.cm/ont/core/DraftGraph","content":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 1 ."}}`.

#### `graph-queries/replace-hash`

With its hash.

```ts
DraftGraph.replaceContent('urn:graph:d', turtle('<urn:a> <urn:b> 1 .'), {contentHash: 'h'}).toGraphQuery()
```

```json
{
  "kind": "graph_replace",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "content": {
    "mediaType": "text/turtle",
    "text": "<urn:a> <urn:b> 1 ."
  },
  "contentHash": "h"
}
```

#### `graph-queries/patch-both`

A patch in the order of the caller.

```ts
DraftGraph.patchContent('urn:graph:d', {insert: turtle('<urn:a> <urn:b> 1 .'), delete: turtle('<urn:a> <urn:b> 2 .')}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "patch": {
    "insert": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 1 ."
    },
    "delete": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 2 ."
    }
  }
}
```

#### `graph-queries/patch-delete-first`

The other order.

```ts
DraftGraph.patchContent('urn:graph:d', {delete: turtle('<urn:a> <urn:b> 2 .'), insert: turtle('<urn:a> <urn:b> 1 .')}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "patch": {
    "delete": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 2 ."
    },
    "insert": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 1 ."
    }
  }
}
```

Decoded and encoded again, core writes `{"kind":"graph_patch","graph":"urn:graph:d","recordClass":"https://linked.cm/ont/core/DraftGraph","patch":{"insert":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 1 ."},"delete":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 2 ."}}}`.

#### `graph-queries/patch-delete-first-sent`

What is sent has the same order.

```ts
DraftGraph.patchContent('urn:graph:d', {delete: turtle('<urn:a> <urn:b> 2 .'), insert: turtle('<urn:a> <urn:b> 1 .')}).exec()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "patch": {
    "delete": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 2 ."
    },
    "insert": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 1 ."
    }
  }
}
```

Decoded and encoded again, core writes `{"kind":"graph_patch","graph":"urn:graph:d","recordClass":"https://linked.cm/ont/core/DraftGraph","patch":{"insert":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 1 ."},"delete":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 2 ."}}}`.

#### `graph-queries/patch-text-first`

And so has the content in it.

```ts
DraftGraph.patchContent('urn:graph:d', {insert: {text: '<urn:a> <urn:b> 1 .', mediaType: 'text/turtle'}}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "patch": {
    "insert": {
      "text": "<urn:a> <urn:b> 1 .",
      "mediaType": "text/turtle"
    }
  }
}
```

Decoded and encoded again, core writes `{"kind":"graph_patch","graph":"urn:graph:d","recordClass":"https://linked.cm/ont/core/DraftGraph","patch":{"insert":{"mediaType":"text/turtle","text":"<urn:a> <urn:b> 1 ."}}}`.

#### `graph-queries/patch-delete`

Only a delete.

```ts
DraftGraph.patchContent('urn:graph:d', {delete: turtle('<urn:a> <urn:b> 2 .')}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "patch": {
    "delete": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 2 ."
    }
  }
}
```

#### `graph-queries/patch`

Patch the content.

```ts
DraftGraph.patchContent('urn:graph:d', {insert: turtle('<urn:a> <urn:b> 1 .')}).toGraphQuery()
```

```json
{
  "kind": "graph_patch",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph",
  "patch": {
    "insert": {
      "mediaType": "text/turtle",
      "text": "<urn:a> <urn:b> 1 ."
    }
  }
}
```

#### `graph-queries/drop`

Delete the graph.

```ts
DraftGraph.delete('urn:graph:d').toGraphQuery()
```

```json
{
  "kind": "graph_drop",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph"
}
```

#### `graph-queries/own-name`

The graph of a package.

```ts
OntologyGraph.create({id: OntologyGraph.iriFor('@example/Field_Notes'), package: '@example/Field_Notes'}).toGraphQuery()
```

```json
{
  "kind": "graph_create",
  "graph": "https://linked.cm/pkg/field-notes/graph/ontology",
  "recordClass": "https://linked.cm/ont/core/OntologyGraph",
  "record": {
    "package": "@example/Field_Notes"
  }
}
```

#### `graph-queries/shapes-name`

The shapes graph of a package.

```ts
ShapesGraph.delete(ShapesGraph.iriFor('acme.inventory')).toGraphQuery()
```

```json
{
  "kind": "graph_drop",
  "graph": "https://acme.example.org/pkg/acme-inventory/graph/shapes",
  "recordClass": "https://linked.cm/ont/core/ShapesGraph"
}
```

#### `graph-queries/records`

Records are read with an ordinary select.

```ts
NamedGraph.select((g) => [g.name, g.contentHash, g.modified])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/NamedGraph",
  "fields": [
    "name",
    "contentHash",
    "modified"
  ]
}
```

#### `graph-queries/exec`

`exec` sends the same.

```ts
DraftGraph.delete('urn:graph:d').exec()
```

```json
{
  "kind": "graph_drop",
  "graph": "urn:graph:d",
  "recordClass": "https://linked.cm/ont/core/DraftGraph"
}
```

#### `graph-queries/relative`

A name that is no absolute IRI.

```ts
DraftGraph.delete('d').exec()
```

Refused (send): 

```text
A graph name must be an absolute IRI; got "d".
```

#### `graph-queries/portable`

A portable graph name.

```ts
DraftGraph.delete(graphs.default).exec()
```

Refused (send): 

```text
<https://linked.cm/pkg/core/graph/default> is a portable graph name; it can be read, never written.
```

#### `graph-queries/registry`

The registry itself.

```ts
NamedGraph.update(graphs.registry).set({}).exec()
```

Refused (send): 

```text
The graph registry <https://linked.cm/pkg/core/graph/registry> is written only as part of a graph query on another graph.
```

#### `graph-queries/upsert`

Upsert.

```ts
(DraftGraph as any).upsert({})
```

Refused (build): 

```text
A graph record changes through graph queries: use create(), update() or delete().
```

#### `graph-queries/delete-all`

Delete all.

```ts
(DraftGraph as any).deleteAll()
```

Refused (build): 

```text
A graph record changes through graph queries: use delete(iri) per graph.
```

#### `graph-queries/delete-where`

Delete by condition.

```ts
(DraftGraph as any).deleteWhere(() => null)
```

Refused (build): 

```text
A graph record changes through graph queries: use delete(iri) per graph.
```

## fieldset

Reusable selections (`FieldSet`).

#### `fieldset/labels`

By label: `{shape, fields}`.

```ts
FieldSet.for(Person, ['name', 'friends'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends"
  ]
}
```

#### `fieldset/callback`

By callback.

```ts
FieldSet.for(Person, (p) => [p.name, p.friends.name])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends.name"
  ]
}
```

#### `fieldset/shape-iri`

By shape IRI.

```ts
FieldSet.for('https://linked.cm/shape/core/Person', ['name'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `fieldset/dotted`

A dotted path.

```ts
FieldSet.for(Person, ['name', 'friends.name', 'bestFriend.friends.hobby'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends.name",
    "bestFriend.friends.hobby"
  ]
}
```

#### `fieldset/nested-object`

An object of nested labels is written as dotted paths.

```ts
FieldSet.for(Person, [{friends: ['name', 'hobby']}])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.name",
    "friends.hobby"
  ]
}
```

#### `fieldset/nested-fieldset`

A FieldSet under a relation.

```ts
FieldSet.for(Person, [{bestFriend: FieldSet.for(Person, ['name', 'hobby'])}])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.name",
    "bestFriend.hobby"
  ]
}
```

#### `fieldset/fieldset-in-list`

A FieldSet in the list.

```ts
FieldSet.for(Person, [FieldSet.for(Person, ['name']) as any, 'hobby'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby"
  ]
}
```

#### `fieldset/path-object`

A path taken from another FieldSet.

```ts
FieldSet.for(Person, [FieldSet.for(Person, ['bestFriend.name']).paths()[0], 'hobby'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.name",
    "hobby"
  ]
}
```

#### `fieldset/type`

The node types.

```ts
FieldSet.for(Person, ['name', '$type', 'bestFriend.$type'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "$type",
    "bestFriend.$type"
  ]
}
```

#### `fieldset/subselect`

A sub-select in the callback.

```ts
FieldSet.for(Person, (p) => ({friends: p.friends.select((f: any) => [f.name])}))
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "customKey": "friends",
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `fieldset/computed`

A computed field in the callback.

```ts
FieldSet.for(Person, (p) => ({len: p.name.strlen()}))
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "len"
    }
  ]
}
```

#### `fieldset/cast`

A cast in the callback.

```ts
FieldSet.for(Person, (p) => [p.pets.as(Dog).guardDogLevel])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "pets.as(Dog).guardDogLevel"
  ]
}
```

#### `fieldset/unknown-label`

An unknown label.

```ts
FieldSet.for(Person, ['nope'])
```

Refused (build): 

```text
Property 'nope' not found on shape 'Person' while resolving path 'nope'
```

#### `fieldset/unknown-nested`

An unknown label further on.

```ts
FieldSet.for(Person, ['friends.nope'])
```

Refused (build): 

```text
Property 'nope' not found on shape 'Person' while resolving path 'friends.nope'
```

#### `fieldset/through-literal`

A path through a literal.

```ts
FieldSet.for(Person, ['name.length'])
```

Refused (build): 

```text
Property 'name' on shape 'Person' has no valueShape; cannot traverse further in path 'name.length'
```

#### `fieldset/unknown-shape`

An unknown shape.

```ts
FieldSet.for('https://example.org/shape/Unknown', ['name'])
```

Refused (build): 

```text
Cannot resolve shape for 'https://example.org/shape/Unknown'
```

## fieldset.all

Every property.

#### `fieldset.all/all`

Of a shape.

```ts
FieldSet.all(Person)
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "bestFriend",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `fieldset.all/subclass`

Of a sub-shape.

```ts
FieldSet.all(Employee)
```

```json
{
  "shape": "https://linked.cm/shape/core/Employee",
  "fields": [
    "name",
    "bestFriend",
    "department",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `fieldset.all/depth-one`

Depth 1 is the same.

```ts
FieldSet.all(Person, {depth: 1})
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "bestFriend",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `fieldset.all/depth-two`

Depth 2 adds the related shapes, each shape once per path.

```ts
FieldSet.all(Article, {depth: 2})
```

```json
{
  "shape": "https://linked.cm/shape/field-notes/Article",
  "fields": [
    "title",
    "status",
    "rating",
    "wordCount",
    "tags",
    "published",
    "publishedOn",
    "updatedAt",
    "embargo",
    {
      "author": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    },
    {
      "sections": [
        "heading",
        "position",
        "subsections",
        "label",
        "type"
      ]
    },
    "related",
    "topics",
    "mainTopic",
    "license",
    "publisher",
    "sources",
    "location",
    "extra",
    {
      "keywords": [
        "first",
        "rest",
        "label",
        "type"
      ]
    },
    "contributors",
    "references",
    "code",
    "createdAt",
    "remarks",
    "legacyId",
    "label",
    {
      "type": [
        "label",
        "type"
      ]
    }
  ]
}
```

#### `fieldset.all/depth-self`

A shape that relates to itself is not repeated.

```ts
FieldSet.all(Pet, {depth: 3})
```

```json
{
  "shape": "https://linked.cm/shape/core/Pet",
  "fields": [
    "bestFriend",
    "label",
    {
      "type": [
        "label",
        "type"
      ]
    }
  ]
}
```

#### `fieldset.all/depth-zero`

Depth 0.

```ts
FieldSet.all(Person, {depth: 0})
```

Refused (build): 

```text
FieldSet.all() requires depth >= 1. Use a node reference ({id}) for depth 0.
```

## fieldset.compose

Composing selections.

#### `fieldset.compose/add`

`add` leaves out what is there.

```ts
FieldSet.for(Person, ['name']).add(['hobby', 'name', 'friends.name'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby",
    "friends.name"
  ]
}
```

#### `fieldset.compose/remove`

`remove`.

```ts
FieldSet.for(Person, ['name', 'hobby', 'friends']).remove(['hobby'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends"
  ]
}
```

#### `fieldset.compose/remove-nested`

`remove` compares the last label of a path.

```ts
FieldSet.for(Person, ['name', 'friends.name', 'hobby']).remove(['name'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "hobby"
  ]
}
```

#### `fieldset.compose/pick`

`pick` keeps the order of the set.

```ts
FieldSet.for(Person, ['name', 'hobby', 'friends']).pick(['friends', 'name'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends"
  ]
}
```

#### `fieldset.compose/set`

`set` replaces.

```ts
FieldSet.for(Person, ['name', 'hobby']).set(['friends'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends"
  ]
}
```

#### `fieldset.compose/select`

`select` does too.

```ts
FieldSet.for(Person, ['name', 'hobby']).select(['birthDate'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "birthDate"
  ]
}
```

#### `fieldset.compose/merge`

`merge` joins, each path once.

```ts
FieldSet.merge([FieldSet.for(Person, ['name', 'hobby']), FieldSet.for(Person, ['hobby', 'friends.name']), FieldSet.for(Person, ['name'])])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby",
    "friends.name"
  ]
}
```

#### `fieldset.compose/merge-aggregate`

A count and its path are different fields.

```ts
FieldSet.merge([FieldSet.for(Person, ['friends']), FieldSet.for(Person, (p) => [p.friends.size()])])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends",
    {
      "friends": {
        "aggregation": "count"
      }
    }
  ]
}
```

#### `fieldset.compose/merge-computed`

Two computed fields of one path.

```ts
FieldSet.merge([FieldSet.for(Person, (p) => ({upper: p.name.ucase()})), FieldSet.for(Person, (p) => ({lower: p.name.lcase()}))])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "upper"
    },
    {
      "value": [
        "LCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "lower"
    }
  ]
}
```

#### `fieldset.compose/merge-computed-same`

The same computed field once.

```ts
FieldSet.merge([FieldSet.for(Person, (p) => ({upper: p.name.ucase()})), FieldSet.for(Person, (p) => ({upper: p.name.ucase()}))])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "upper"
    }
  ]
}
```

#### `fieldset.compose/merge-filtered`

A path with a filter and without.

```ts
FieldSet.merge([FieldSet.for(Person, (p) => [p.friends.where((f) => f.name.equals('Moa')).name]), FieldSet.for(Person, ['friends.name'])])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    },
    "friends.name"
  ]
}
```

#### `fieldset.compose/merge-named`

A field with a name and without.

```ts
FieldSet.merge([FieldSet.for(Person, (p) => ({title: p.name})), FieldSet.for(Person, ['name'])])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "title"
      }
    },
    "name"
  ]
}
```

#### `fieldset.compose/merge-nested`

The fields of one relation come together.

```ts
FieldSet.merge([FieldSet.for(Person, (p) => [p.friends.select((f) => [f.name])]), FieldSet.for(Person, (p) => [p.friends.select((f) => [f.name, f.hobby])])])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby"
      ]
    }
  ]
}
```

#### `fieldset.compose/add-computed`

`add` keeps a computed field beside another.

```ts
FieldSet.for(Person, (p) => ({upper: p.name.ucase()})).add([FieldSet.for(Person, (p) => ({lower: p.name.lcase()})) as any])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "upper"
    },
    {
      "value": [
        "LCASE",
        {
          "@path": "name"
        }
      ],
      "customKey": "lower"
    }
  ]
}
```

#### `fieldset.compose/add-filtered`

And a path with another filter.

```ts
FieldSet.for(Person, ['friends.name']).add([FieldSet.for(Person, (p) => [p.friends.where((f) => f.name.equals('Moa')).name]) as any])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.name",
    {
      "friends.name": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fieldset.compose/shared-nodes`

Paths that end at the same node.

```ts
FieldSet.for(Person, [{path: 'bestFriend.hobby', as: 'hobby'}, {path: 'hobby', as: 'hobby'}] as any)
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend.hobby": {
        "sharedAs": "hobby"
      }
    },
    {
      "hobby": {
        "sharedAs": "hobby"
      }
    }
  ]
}
```

#### `fieldset.compose/in-select`

Used in a select.

```ts
SelectBuilder.from(Person).select(FieldSet.for(Person, ['name']).add(['hobby'])).limit(3)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby"
  ],
  "limit": 3
}
```

#### `fieldset.compose/empty`

Nothing left.

```ts
FieldSet.for(Person, ['name']).remove(['name'])
```

```json
{
  "shape": "https://linked.cm/shape/core/Person",
  "fields": []
}
```

#### `fieldset.compose/merge-none`

Merging nothing.

```ts
FieldSet.merge([])
```

Refused (build): 

```text
Cannot merge empty array of FieldSets
```

#### `fieldset.compose/merge-shapes`

Merging different shapes.

```ts
FieldSet.merge([FieldSet.for(Person, ['name']), FieldSet.for(Topic, ['name'])])
```

Refused (build): 

```text
Cannot merge FieldSets with different shapes: 'Person' and 'Topic'
```

## extensions.calls

Functions and aggregates of a query extension.

#### `extensions.calls/field`

A function as a field.

```ts
Booking.select((b) => ({long: b.during.measure()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    {
      "value": [
        "span.measure",
        {
          "@path": "during"
        }
      ],
      "customKey": "long"
    }
  ]
}
```

#### `extensions.calls/chain`

Chained, and with a method of core after it.

```ts
Booking.select((b) => ({long: b.during.widen(2).measure().round()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    {
      "value": [
        "ROUND",
        [
          "span.measure",
          [
            "span.widen",
            {
              "@path": "during"
            },
            2
          ]
        ]
      ],
      "customKey": "long"
    }
  ]
}
```

#### `extensions.calls/condition`

As a condition.

```ts
Booking.select((b) => b.name).where((b) => b.during.overlaps(new Span('1..5')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    "name"
  ],
  "where": [
    "span.overlaps",
    {
      "@path": "during"
    },
    {
      "@value": "1..5",
      "@type": "https://example.org/field/span"
    }
  ]
}
```

#### `extensions.calls/comparison`

Compared.

```ts
Booking.select((b) => b.name).where((b) => b.during.measure().gt(3))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    "name"
  ],
  "where": [
    ">",
    [
      "span.measure",
      {
        "@path": "during"
      }
    ],
    3
  ]
}
```

#### `extensions.calls/equals`

`equals` may be a function of the extension.

```ts
Booking.select((b) => b.name).where((b) => b.during.equals(new Span('1..5')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    "name"
  ],
  "where": [
    "span.same",
    {
      "@path": "during"
    },
    {
      "@value": "1..5",
      "@type": "https://example.org/field/span"
    }
  ]
}
```

#### `extensions.calls/path-argument`

A path as an argument.

```ts
Booking.select((b) => b.name).where((b) => b.during.overlaps(b.during))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    "name"
  ],
  "where": [
    "span.overlaps",
    {
      "@path": "during"
    },
    {
      "@path": "during"
    }
  ]
}
```

#### `extensions.calls/aggregate`

An aggregate.

```ts
Booking.select((b) => ({all: b.breaks.hull()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    {
      "value": [
        "span.hull",
        {
          "@path": "breaks"
        }
      ],
      "customKey": "all"
    }
  ]
}
```

#### `extensions.calls/set-method`

A set has the aggregates of the extension only.

```ts
Booking.select((b) => ({x: (b.breaks as any).measure()}))
```

Refused (serialize): 

```text
.measure() on 'breaks' would answer one value per member of a multi-valued path. Call it on each member, in .select((m) => …) or .some((m) => …) of the relation, or combine the values first (.hull()).
```

#### `extensions.calls/grouped`

In a group.

```ts
Booking.select((b) => ({name: b.name, all: b.during.hull(), n: Expr.count()})).groupBy('name')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "groupBy",
    "span"
  ],
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    },
    {
      "value": [
        "span.hull",
        {
          "@path": "during"
        }
      ],
      "customKey": "all"
    },
    {
      "value": [
        "count",
        {
          "@path": ""
        }
      ],
      "customKey": "n"
    }
  ],
  "groupBy": [
    "name"
  ]
}
```

#### `extensions.calls/sort`

As a sort key: `requires` names it.

```ts
Booking.select((b) => b.name).orderBy((b) => b.during.measure() as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "value": [
        "span.measure",
        {
          "@path": "during"
        }
      ],
      "direction": "ASC"
    }
  ]
}
```

#### `extensions.calls/minus`

In `minus`.

```ts
Booking.select((b) => b.name).minus((b) => b.during.overlaps(new Span('1..5')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": [
        "span.overlaps",
        {
          "@path": "during"
        },
        {
          "@value": "1..5",
          "@type": "https://example.org/field/span"
        }
      ]
    }
  ]
}
```

#### `extensions.calls/match`

In the condition of `match`, with an outer path.

```ts
Booking.select((b) => ({others: Booking.match((o) => o.during.overlaps(b.during)).select((o) => [o.name])}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "span"
  ],
  "fields": [
    {
      "match(Booking)": {
        "customKey": "others",
        "where": [
          "span.overlaps",
          {
            "@path": "during"
          },
          {
            "@path": "^.during"
          }
        ],
        "whereIndex": 0,
        "fields": [
          "name"
        ]
      }
    }
  ]
}
```

#### `extensions.calls/with-min`

Beside `min`: after the names of core.

```ts
Booking.select((b) => ({first: b.name.min(), long: b.during.measure()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "op": "select",
  "requires": [
    "min",
    "span"
  ],
  "fields": [
    {
      "value": [
        "min",
        {
          "@path": "name"
        }
      ],
      "customKey": "first"
    },
    {
      "value": [
        "span.measure",
        {
          "@path": "during"
        }
      ],
      "customKey": "long"
    }
  ]
}
```

#### `extensions.calls/value-only`

A value of its datatype alone is a literal: nothing is required.

```ts
Booking.select((b) => [b.name, b.during])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "fields": [
    "name",
    "during"
  ]
}
```

#### `extensions.calls/count`

A count names it as well.

```ts
Booking.select((b) => b.name).where((b) => b.during.overlaps(new Span('1..5'))).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "where": [
    "span.overlaps",
    {
      "@path": "during"
    },
    {
      "@value": "1..5",
      "@type": "https://example.org/field/span"
    }
  ]
}
```

#### `extensions.calls/ask`

An ask too.

```ts
Booking.select((b) => b.name).where((b) => b.during.overlaps(new Span('1..5'))).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "where": [
    "span.overlaps",
    {
      "@path": "during"
    },
    {
      "@value": "1..5",
      "@type": "https://example.org/field/span"
    }
  ]
}
```

#### `extensions.calls/create`

A value that is written: nothing is required.

```ts
Booking.create({name: 'Hall', during: new Span('1..5'), breaks: [new Span('2..3')]} as any)
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "data": {
    "name": "Hall",
    "during": {
      "@value": "1..5",
      "@type": "https://example.org/field/span"
    },
    "breaks": {
      "@list": [
        {
          "@value": "2..3",
          "@type": "https://example.org/field/span"
        }
      ]
    }
  }
}
```

#### `extensions.calls/update`

An update that computes.

```ts
Booking.update((b: any) => ({during: b.during.widen(1)})).for(entity('b1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "mode": "for",
  "data": {
    "during": [
      "span.widen",
      {
        "@path": "during"
      },
      1
    ]
  },
  "targetId": "linked://tmp/entities/b1"
}
```

#### `extensions.calls/update-where`

The filter of an update.

```ts
Booking.update({name: 'Hall'}).where((b: any) => b.during.measure().gt(3))
```

```json
{
  "v": "1.11",
  "op": "update",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "mode": "where",
  "data": {
    "name": "Hall"
  },
  "where": [
    ">",
    [
      "span.measure",
      {
        "@path": "during"
      }
    ],
    3
  ]
}
```

#### `extensions.calls/upsert`

An upsert.

```ts
Booking.upsert(((b: any) => ({during: b.during.widen(1)})) as any).for(entity('b1'))
```

```json
{
  "v": "1.11",
  "op": "upsert",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "mode": "for",
  "data": {
    "during": [
      "span.widen",
      {
        "@path": "during"
      },
      1
    ]
  },
  "targetId": "linked://tmp/entities/b1"
}
```

#### `extensions.calls/transaction`

The name stands before the `txId`.

```ts
inTransaction(Booking.deleteWhere((b) => b.during.measure().gt(3)), 'tx-1')
```

```json
{
  "v": "1.11",
  "op": "delete",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "mode": "where",
  "where": [
    ">",
    [
      "span.measure",
      {
        "@path": "during"
      }
    ],
    3
  ],
  "txId": "tx-1"
}
```

#### `extensions.calls/delete`

The filter of a delete.

```ts
Booking.deleteWhere((b) => b.during.measure().gt(3))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "requires": [
    "span"
  ],
  "shape": "https://linked.cm/shape/field-notes/Booking",
  "mode": "where",
  "where": [
    ">",
    [
      "span.measure",
      {
        "@path": "during"
      }
    ],
    3
  ]
}
```

## extensions.register

What an extension may be called.

#### `extensions.register/name`

A name that does not start with a lower-case letter.

```ts
registerQueryExtension({name: 'Span2'})
```

Refused (build): 

```text
Query extension name "Span2": letters and digits, a lower-case letter first.
```

#### `extensions.register/name-dash`

Or has another character.

```ts
registerQueryExtension({name: 'time-span'})
```

Refused (build): 

```text
Query extension name "time-span": letters and digits, a lower-case letter first.
```

#### `extensions.register/name-of-core`

The name of a feature of core.

```ts
registerQueryExtension({name: 'min'})
```

Refused (build): 

```text
Query extension name 'min' is a query feature of @_linked/core.
```

#### `extensions.register/member`

A function whose name has a dot.

```ts
registerQueryExtension({name: 'other', functions: {'a.b': {iri: 'https://example.org/field/x'}}})
```

Refused (build): 

```text
Query extension 'other': "a.b" is not a function name.
```

#### `extensions.register/member-twice`

A function and an aggregate of one name.

```ts
registerQueryExtension({name: 'other', functions: {x: {iri: 'https://example.org/field/x'}}, aggregates: {x: {iri: 'https://example.org/field/y'}}})
```

Refused (build): 

```text
Query extension 'other': 'x' is both a function and an aggregate.
```

#### `extensions.register/relative-iri`

An IRI that is not absolute.

```ts
registerQueryExtension({name: 'other', functions: {x: {iri: 'x'}}})
```

Refused (build): 

```text
Query extension 'other.x': "x" is not an absolute IRI.
```

#### `extensions.register/datatype-taken`

A datatype another extension has.

```ts
registerQueryExtension({name: 'other', datatypes: [{datatype: 'https://example.org/field/span', parse: (text) => new Span(text), expression: undefined}]})
```

Refused (build): 

```text
Query extension 'other': the datatype https://example.org/field/span belongs to the extension 'span'.
```

## fixtures.queries

The queries of core's own test suites.

#### `fixtures.queries/select-name`

Select name.

```ts
Person.select((p) => p.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ]
}
```

#### `fixtures.queries/select-friends`

Select friends.

```ts
Person.select((p) => p.friends)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends"
  ]
}
```

#### `fixtures.queries/select-birth-date`

Select birth date.

```ts
Person.select((p) => p.birthDate)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "birthDate"
  ]
}
```

#### `fixtures.queries/select-is-real-person`

Select is real person.

```ts
Person.select((p) => p.isRealPerson)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "isRealPerson"
  ]
}
```

#### `fixtures.queries/select-by-id`

Select by id.

```ts
Person.select((p) => p.name).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p1",
  "one": true
}
```

#### `fixtures.queries/select-by-id-reference`

Select by id reference.

```ts
Person.select((p) => p.name).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "linked://tmp/entities/p1",
  "one": true
}
```

#### `fixtures.queries/select-non-existing`

Select non existing.

```ts
Person.select((p) => p.name).for({id: 'https://does.not/exist'})
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "subject": "https://does.not/exist",
  "one": true
}
```

#### `fixtures.queries/select-undefined-only`

Select undefined only.

```ts
Person.select((p) => [p.hobby, p.bestFriend]).for(entity('p3'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "hobby",
    "bestFriend"
  ],
  "subject": "linked://tmp/entities/p3",
  "one": true
}
```

#### `fixtures.queries/select-friends-name`

Select friends name.

```ts
Person.select((p) => p.friends.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.name"
  ]
}
```

#### `fixtures.queries/select-nested-friends-name`

Select nested friends name.

```ts
Person.select((p) => p.friends.friends.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.friends.name"
  ]
}
```

#### `fixtures.queries/select-multiple-paths`

Select multiple paths.

```ts
Person.select((p) => [p.name, p.friends, p.bestFriend.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "friends",
    "bestFriend.name"
  ]
}
```

#### `fixtures.queries/select-best-friend-name`

Select best friend name.

```ts
Person.select((p) => p.bestFriend.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.name"
  ]
}
```

#### `fixtures.queries/select-best-friend-only`

Select best friend only.

```ts
Person.select((p) => p.bestFriend)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend"
  ]
}
```

#### `fixtures.queries/select-deep-nested`

Select deep nested.

```ts
Person.select((p) => p.friends.bestFriend.bestFriend.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.bestFriend.bestFriend.name"
  ]
}
```

#### `fixtures.queries/where-friends-name-equals`

Where friends name equals.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/where-friends-name-equals-chained`

Where friends name equals chained.

```ts
Person.select((p) => p.friends.where((f) => f.name.equals('Moa')).name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.name": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/where-best-friend-equals`

Where best friend equals.

```ts
Person.select().where((p) => p.bestFriend.equals(entity('p3')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "bestFriend": {
      "@id": "linked://tmp/entities/p3"
    }
  }
}
```

#### `fixtures.queries/where-hobby-equals`

Where hobby equals.

```ts
Person.select((p) => p.hobby.where((h) => h.equals('Jogging')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "hobby": {
        "where": {
          "": "Jogging"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/where-and`

Where and.

```ts
Person.select((p) =>
  p.friends.where((f) => f.name.equals('Moa').and(f.hobby.equals('Jogging'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "name": "Moa",
          "hobby": "Jogging"
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/where-or`

Where or.

```ts
Person.select((p) =>
  p.friends.where((f) => f.name.equals('Jinx').or(f.hobby.equals('Jogging'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "or": [
            {
              "name": "Jinx"
            },
            {
              "hobby": "Jogging"
            }
          ]
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/select-all-properties`

Select all properties.

```ts
Person.selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "bestFriend",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `fixtures.queries/select-all`

Select all.

```ts
Person.select()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person"
}
```

#### `fixtures.queries/select-where-name-semmy`

Select where name semmy.

```ts
Person.select().where((p) => p.name.equals('Semmy'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `fixtures.queries/where-and-or-and`

Where and or and.

```ts
Person.select((p) =>
  p.friends.where((f) =>
    f.name.equals('Jinx').or(f.hobby.equals('Jogging')).and(f.name.equals('Moa')),
  ),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "and": [
            {
              "or": [
                {
                  "name": "Jinx"
                },
                {
                  "hobby": "Jogging"
                }
              ]
            },
            {
              "name": "Moa"
            }
          ]
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/where-and-or-and-nested`

Where and or and nested.

```ts
Person.select((p) =>
  p.friends.where((f) =>
    f.name.equals('Jinx').or(f.hobby.equals('Jogging').and(f.name.equals('Moa'))),
  ),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "where": {
          "or": [
            {
              "name": "Jinx"
            },
            {
              "hobby": "Jogging",
              "name": "Moa"
            }
          ]
        },
        "whereIndex": 0
      }
    }
  ]
}
```

#### `fixtures.queries/where-some-implicit`

Where some implicit.

```ts
Person.select().where((p) => p.friends.name.equals('Moa'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "friends.name": "Moa"
  }
}
```

#### `fixtures.queries/where-some-explicit`

Where some explicit.

```ts
Person.select().where((p) => p.friends.some((f) => f.name.equals('Moa')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "friends.some": {
      "name": "Moa"
    }
  }
}
```

#### `fixtures.queries/where-every`

Where every.

```ts
Person.select().where((p) =>
  p.friends.every((f) => f.name.equals('Moa').or(f.name.equals('Jinx'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "friends.every": {
      "or": [
        {
          "name": "Moa"
        },
        {
          "name": "Jinx"
        }
      ]
    }
  }
}
```

#### `fixtures.queries/where-none`

Where none.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.none((f) => f.hobby.equals('Chess')),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "hobby": "Chess"
    }
  }
}
```

#### `fixtures.queries/where-some-not`

Where some not.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.some((f) => f.hobby.equals('Chess')).not(),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.none": {
      "hobby": "Chess"
    }
  }
}
```

#### `fixtures.queries/where-equals-not`

Where equals not.

```ts
Person.select((p) => p.name).where((p) =>
  p.name.equals('Alice').not(),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "name": "Alice"
    }
  }
}
```

#### `fixtures.queries/where-none-and-equals`

Where none and equals.

```ts
Person.select((p) => p.name).where((p) =>
  p.friends.none((f) => f.hobby.equals('Chess')).and(p.name.equals('Bob')),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "and": [
      {
        "friends.none": {
          "hobby": "Chess"
        }
      },
      {
        "name": "Bob"
      }
    ]
  }
}
```

#### `fixtures.queries/where-neq`

Where neq.

```ts
Person.select((p) => p.name).where(((p: any) => p.name.neq('Alice')) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "name": {
      "!=": "Alice"
    }
  }
}
```

#### `fixtures.queries/where-hobby-one-of`

Where hobby one of.

```ts
Person.select((p) => p.name).where((p) => p.hobby.oneOf(['Chess', 'Go']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "hobby": {
      "oneOf": [
        "Chess",
        "Go"
      ]
    }
  }
}
```

#### `fixtures.queries/where-hobby-not-one-of`

Where hobby not one of.

```ts
Person.select((p) => p.name).where((p) => p.hobby.notOneOf(['Golf']))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "hobby": {
      "notOneOf": [
        "Golf"
      ]
    }
  }
}
```

#### `fixtures.queries/where-best-friend-one-of`

Where best friend one of.

```ts
Person.select((p) => p.name).where((p) =>
  p.bestFriend.oneOf([entity('p1'), entity('p2')]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "oneOf": [
        {
          "@id": "linked://tmp/entities/p1"
        },
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  }
}
```

#### `fixtures.queries/where-expr-default-to`

Where expr default to.

```ts
Person.select().where(((p: any) => p.hobby.defaultTo('none').equals('none')) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": [
    "=",
    [
      "COALESCE",
      {
        "@path": "hobby"
      },
      "none"
    ],
    "none"
  ]
}
```

#### `fixtures.queries/where-expr-if-then`

Where expr if then.

```ts
Person.select().where(((p: any) =>
  Expr.ifThen(p.name.equals('Quinn'), 'quinn', p.hobby.str()).equals('quinn')) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": [
    "=",
    [
      "IF",
      [
        "=",
        {
          "@path": "name"
        },
        "Quinn"
      ],
      "quinn",
      [
        "STR",
        {
          "@path": "hobby"
        }
      ]
    ],
    "quinn"
  ]
}
```

#### `fixtures.queries/where-expr-not`

Where expr not.

```ts
Person.select((p) => p.name).where((p) =>
  Expr.not(p.name.equals('Alice').and((p as any).hobby.equals('Chess'))),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "not": {
      "name": "Alice",
      "hobby": "Chess"
    }
  }
}
```

#### `fixtures.queries/where-sequences`

Where sequences.

```ts
Person.select().where((p) =>
  p.friends
    .some((f) => f.name.equals('Jinx'))
    .and(p.name.equals('Semmy')),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "and": [
      {
        "friends.some": {
          "name": "Jinx"
        }
      },
      {
        "name": "Semmy"
      }
    ]
  }
}
```

#### `fixtures.queries/outer-where`

Outer where.

```ts
Person.select((p) => p.friends).where((p) => p.name.equals('Semmy'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends"
  ],
  "where": {
    "name": "Semmy"
  }
}
```

#### `fixtures.queries/where-with-context`

Where with context.

```ts
Person.select((p) => p.name).where((p) =>
  p.bestFriend.equals(getQueryContext('user')),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "bestFriend": {
      "@ctx": "user"
    }
  }
}
```

Runs after `setQueryContext('user', entity('p3'), Person)`.

#### `fixtures.queries/where-with-context-path`

Where with context path.

```ts
Person.select((p) => p.name).where((p) => {
  const userName = getQueryContext<Person>('user').name;
  return p.friends.some((f) => f.name.equals(userName));
})
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": {
    "friends.some": {
      "name": {
        "@ctx": "user",
        "@path": "name"
      }
    }
  }
}
```

Runs after `setQueryContext('user', entity('p3'), Person)`.

#### `fixtures.queries/count-friends`

Count friends.

```ts
Person.select((p) => p.friends.size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count"
      }
    }
  ]
}
```

#### `fixtures.queries/count-nested-friends`

Count nested friends.

```ts
Person.select((p) => p.friends.friends.size())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends.friends": {
        "aggregation": "count"
      }
    }
  ]
}
```

#### `fixtures.queries/count-label`

Count label.

```ts
Person.select((p) =>
  p.friends.select((f) => ({numFriends: f.friends.size()})),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "friends": {
            "aggregation": "count",
            "customKey": "numFriends"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/nested-object-property`

Nested object property.

```ts
Person.select((p) => p.friends.bestFriend)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.bestFriend"
  ]
}
```

#### `fixtures.queries/nested-object-property-single`

Nested object property single.

```ts
Person.select((p) => p.friends.bestFriend)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "friends.bestFriend"
  ]
}
```

#### `fixtures.queries/sub-select-single-prop`

Sub select single prop.

```ts
Person.select((p) => p.bestFriend.select((f) => ({name: f.name})))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-plural-custom`

Sub select plural custom.

```ts
Person.select((p) =>
  p.friends.select((f) => ({name: f.name, hobby: f.hobby})),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/double-nested-sub-select`

Double nested sub select.

```ts
Person.select((p) =>
  p.friends.select((p2) =>
    p2.bestFriend.select((p3) => ({name: p3.name})),
  ),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "bestFriend": [
            {
              "name": {
                "customKey": "name"
              }
            }
          ]
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-all-properties`

Sub select all properties.

```ts
Person.select((p) => p.friends.selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-all-properties-single`

Sub select all properties single.

```ts
Person.select((p) => p.bestFriend.selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-all-primitives`

Sub select all primitives.

```ts
Person.select((p) =>
  p.bestFriend.select((f) => [f.name, f.birthDate, f.isRealPerson]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "birthDate",
        "isRealPerson"
      ]
    }
  ]
}
```

#### `fixtures.queries/custom-result-equals-boolean`

Custom result equals boolean.

```ts
Person.select((p) => ({isBestFriend: p.bestFriend.equals(entity('p3'))}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "=",
        {
          "@path": "bestFriend"
        },
        {
          "@id": "linked://tmp/entities/p3"
        }
      ],
      "customKey": "isBestFriend"
    }
  ]
}
```

#### `fixtures.queries/custom-result-num-friends`

Custom result num friends.

```ts
Person.select((p) => ({numFriends: p.friends.size()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": {
        "aggregation": "count",
        "customKey": "numFriends"
      }
    }
  ]
}
```

#### `fixtures.queries/count-equals`

Count equals.

```ts
Person.select().where((p) => p.friends.size().equals(2))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "where": [
    "=",
    [
      "count",
      {
        "@path": "friends"
      }
    ],
    2
  ]
}
```

#### `fixtures.queries/sub-select-array`

Sub select array.

```ts
Person.select((p) => p.friends.select((f) => [f.name, f.hobby]))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby"
      ]
    }
  ]
}
```

#### `fixtures.queries/select-shape-set-as`

Select shape set as.

```ts
Person.select((p) => p.pets.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "pets.as(Dog).guardDogLevel"
  ]
}
```

#### `fixtures.queries/select-non-existing-multiple`

Select non existing multiple.

```ts
Person.select((p) => [p.bestFriend, p.friends])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend",
    "friends"
  ]
}
```

#### `fixtures.queries/select-shape-as`

Select shape as.

```ts
Person.select((p) => p.firstPet.as(Dog).guardDogLevel)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "firstPet.as(Dog).guardDogLevel"
  ]
}
```

#### `fixtures.queries/select-one`

Select one.

```ts
Person.select((p) => p.name).where((p) => p.equals(entity('p1'))).one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "one": true,
  "where": {
    "": {
      "@id": "linked://tmp/entities/p1"
    }
  }
}
```

#### `fixtures.queries/nested-queries2`

Nested queries2.

```ts
Person.select((p) => [
  p.friends.select((p2) => [
    p2.firstPet,
    p2.bestFriend.select((p3) => ({name: p3.name})),
  ]),
])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "firstPet",
        {
          "bestFriend": [
            {
              "name": {
                "customKey": "name"
              }
            }
          ]
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/plural-filtered-nested-sub-select`

Plural filtered nested sub select.

```ts
Person.select((p) =>
  p.pluralTestProp
    .where((pp) => pp.name.equals('Moa'))
    .select((pp) => [
      pp.name,
      pp.friends.select((f) => [f.name, f.hobby]),
    ]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pluralTestProp": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0,
        "fields": [
          "name",
          {
            "friends": [
              "name",
              "hobby"
            ]
          }
        ]
      }
    }
  ]
}
```

#### `fixtures.queries/nested-filtered-sub-selects`

Nested filtered sub selects.

```ts
Person.select((p) =>
  p.pluralTestProp
    .where((pp) => pp.name.equals('Moa'))
    .select((pp) => [
      pp.name,
      pp.friends
        .where((f) => f.name.equals('Jinx'))
        .select((f) => [f.name, f.hobby]),
    ]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "pluralTestProp": {
        "where": {
          "name": "Moa"
        },
        "whereIndex": 0,
        "fields": [
          "name",
          {
            "friends": {
              "where": {
                "name": "Jinx"
              },
              "whereIndex": 0,
              "fields": [
                "name",
                "hobby"
              ]
            }
          }
        ]
      }
    }
  ]
}
```

#### `fixtures.queries/select-duplicate-paths`

Select duplicate paths.

```ts
Person.select((p) => [
  p.bestFriend.name,
  p.bestFriend.hobby,
  p.bestFriend.isRealPerson,
])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "bestFriend.name",
    "bestFriend.hobby",
    "bestFriend.isRealPerson"
  ]
}
```

#### `fixtures.queries/outer-where-limit`

Outer where limit.

```ts
Person.select((p) => p.name)
  .where((p) => p.name.equals('Semmy').or(p.name.equals('Moa')))
  .limit(1)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "limit": 1,
  "where": {
    "or": [
      {
        "name": "Semmy"
      },
      {
        "name": "Moa"
      }
    ]
  }
}
```

#### `fixtures.queries/outer-where-different-props-or`

Outer where different props or.

```ts
Person.select((p) => [p.name, p.hobby])
  .where((p) => p.name.equals('Jinx').or(p.hobby.equals('Jogging')))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    "hobby"
  ],
  "where": {
    "or": [
      {
        "name": "Jinx"
      },
      {
        "hobby": "Jogging"
      }
    ]
  }
}
```

#### `fixtures.queries/sort-by-asc`

Sort by asc.

```ts
Person.select((p) => p.name).orderBy((p) => p.name)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "ASC"
    }
  ]
}
```

#### `fixtures.queries/sort-by-desc`

Sort by desc.

```ts
Person.select((p) => p.name).orderBy((p) => p.name, 'DESC')
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "sortBy": [
    {
      "name": "DESC"
    }
  ]
}
```

#### `fixtures.queries/update-simple`

Update simple.

```ts
const updateSimple = {hobby: 'Chess'};
Person.update(updateSimple).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": "Chess"
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/create-simple`

Create simple.

```ts
Person.create({name: 'Test Create', hobby: 'Chess'})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Test Create",
    "hobby": "Chess"
  }
}
```

#### `fixtures.queries/create-with-friends`

Create with friends.

```ts
Person.create({
  name: 'Test Create',
  friends: [entity('p2'), {name: 'New Friend'}],
})
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "name": "Test Create",
    "friends": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        },
        {
          "name": "New Friend"
        }
      ]
    }
  }
}
```

#### `fixtures.queries/create-with-fixed-id`

Create with fixed id.

```ts
Person.create({
  __id: `${tmpEntityBase}fixed-id`,
  name: 'Fixed',
  bestFriend: entity('fixed-id-2'),
} as any)
```

```json
{
  "v": "1.11",
  "op": "create",
  "shape": "https://linked.cm/shape/core/Person",
  "data": {
    "__id": "linked://tmp/entities/fixed-id",
    "name": "Fixed",
    "bestFriend": {
      "@id": "linked://tmp/entities/fixed-id-2"
    }
  }
}
```

#### `fixtures.queries/delete-single`

Delete single.

```ts
Person.delete(entity('to-delete'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/to-delete"
  ]
}
```

#### `fixtures.queries/delete-single-ref`

Delete single ref.

```ts
Person.delete(entity('to-delete'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/to-delete"
  ]
}
```

#### `fixtures.queries/delete-multiple`

Delete multiple.

```ts
Person.delete([entity('to-delete-1'), entity('to-delete-2')])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/to-delete-1",
    "linked://tmp/entities/to-delete-2"
  ]
}
```

#### `fixtures.queries/delete-multiple-full`

Delete multiple full.

```ts
Person.delete([entity('to-delete-1'), entity('to-delete-2')])
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "ids",
  "ids": [
    "linked://tmp/entities/to-delete-1",
    "linked://tmp/entities/to-delete-2"
  ]
}
```

#### `fixtures.queries/update-overwrite-set`

Update overwrite set.

```ts
const updateOverwriteSet = {friends: [entity('p2')]};
Person.update(updateOverwriteSet).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@list": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-unset-single-undefined`

Update unset single undefined.

```ts
const updateUnsetSingleUndefined = {hobby: undefined};
Person.update(updateUnsetSingleUndefined).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-unset-single-null`

Update unset single null.

```ts
const updateUnsetSingleNull = {hobby: null};
Person.update(updateUnsetSingleNull).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-overwrite-nested`

Update overwrite nested.

```ts
const updateOverwriteNested = {
  bestFriend: {name: 'Bestie'},
};
Person.update(updateOverwriteNested).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "name": "Bestie"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-pass-id-references`

Update pass id references.

```ts
const updatePassIdReferences = {
  bestFriend: entity('p2'),
};
Person.update(updatePassIdReferences).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "@id": "linked://tmp/entities/p2"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-add-remove-multi`

Update add remove multi.

```ts
const updateAddRemoveMulti = {
  friends: {add: [entity('p2')], remove: [entity('p3')]},
};
Person.update(updateAddRemoveMulti).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ],
      "@remove": [
        "linked://tmp/entities/p3"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-remove-multi`

Update remove multi.

```ts
const updateRemoveMulti = {
  friends: {remove: [entity('p2')]},
};
Person.update(updateRemoveMulti).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@remove": [
        "linked://tmp/entities/p2"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-add-remove-same`

Update add remove same.

```ts
const updateAddRemoveSame = {
  friends: {add: [entity('p2')], remove: [entity('p3')]},
};
Person.update(updateAddRemoveSame).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@add": [
        {
          "@id": "linked://tmp/entities/p2"
        }
      ],
      "@remove": [
        "linked://tmp/entities/p3"
      ]
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-unset-multi-undefined`

Update unset multi undefined.

```ts
const updateUnsetMultiUndefined = {friends: undefined};
Person.update(updateUnsetMultiUndefined).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "friends": {
      "@unset": true
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-nested-with-predefined-id`

Update nested with predefined id.

```ts
const updateNestedWithPredefinedId = {
  bestFriend: {id: `${tmpEntityBase}p3-best-friend`, name: 'Bestie'},
};
Person.update(updateNestedWithPredefinedId).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "bestFriend": {
      "__id": "linked://tmp/entities/p3-best-friend",
      "name": "Bestie"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-birth-date`

Update birth date.

```ts
const updateBirthDate = {
  birthDate: new Date('2020-01-01'),
};
Person.update(updateBirthDate).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "birthDate": {
      "@date": "2020-01-01T00:00:00.000Z"
    }
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/preload-best-friend`

Preload best friend.

```ts
const componentLike = {query: Person.select((p) => ({name: p.name}))};
Person.select((p) => p.bestFriend.preloadFor(componentLike))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/preload-best-friend-with-field-set`

Preload best friend with field set.

```ts
const componentFieldSet = FieldSet.for(Person.shape, ['name']);
const componentLikeWithFieldSet = {query: componentFieldSet, fields: componentFieldSet};
Person.select((p) => p.bestFriend.preloadFor(componentLikeWithFieldSet))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name"
      ]
    }
  ]
}
```

#### `fixtures.queries/query-builder-preload`

Query builder preload.

```ts
const componentLike = {query: Person.select((p) => ({name: p.name}))};
QueryBuilder.from(Person).select((p) => [p.name]).preload('bestFriend', componentLike)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/select-all-employee-properties`

Select all employee properties.

```ts
Employee.selectAll()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Employee",
  "fields": [
    "name",
    "bestFriend",
    "department",
    "hobby",
    "nickNames",
    "birthDate",
    "isRealPerson",
    "friends",
    "pets",
    "firstPet",
    "pluralTestProp",
    "label",
    "type"
  ]
}
```

#### `fixtures.queries/triple-nested-sub-select`

Triple nested sub select.

```ts
Person.select((p) =>
  p.friends.select((f) =>
    f.bestFriend.select((bf) =>
      bf.friends.select((ff) => ({name: ff.name, hobby: ff.hobby})),
    ),
  ),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "bestFriend": [
            {
              "friends": [
                {
                  "name": {
                    "customKey": "name"
                  }
                },
                {
                  "hobby": {
                    "customKey": "hobby"
                  }
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/double-nested-singular-plural`

Double nested singular plural.

```ts
Person.select((p) =>
  p.bestFriend.select((bf) =>
    bf.friends.select((f) => ({name: f.name, hobby: f.hobby})),
  ),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        {
          "friends": [
            {
              "name": {
                "customKey": "name"
              }
            },
            {
              "hobby": {
                "customKey": "hobby"
              }
            }
          ]
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/double-nested-plural-singular`

Double nested plural singular.

```ts
Person.select((p) =>
  p.friends.select((f) =>
    f.bestFriend.select((bf) => ({name: bf.name, isReal: bf.isRealPerson})),
  ),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "bestFriend": [
            {
              "name": {
                "customKey": "name"
              }
            },
            {
              "isRealPerson": {
                "customKey": "isReal"
              }
            }
          ]
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-array-of-paths`

Sub select array of paths.

```ts
Person.select((p) =>
  p.friends.select((f) => [f.name, f.hobby, f.birthDate]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby",
        "birthDate"
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-singular-array-paths`

Sub select singular array paths.

```ts
Person.select((p) =>
  p.bestFriend.select((bf) => [bf.name, bf.hobby, bf.isRealPerson]),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby",
        "isRealPerson"
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-with-count`

Sub select with count.

```ts
Person.select((p) =>
  p.friends.select((f) => ({
    name: f.name,
    numFriends: f.friends.size(),
  })),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "friends": {
            "aggregation": "count",
            "customKey": "numFriends"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/mixed-path-and-sub-select`

Mixed path and sub select.

```ts
Person.select((p) => [
  p.name,
  p.friends.select((f) => ({name: f.name, hobby: f.hobby})),
])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/multiple-sub-selects-in-array`

Multiple sub selects in array.

```ts
Person.select((p) => [
  p.friends.select((f) => ({name: f.name})),
  p.bestFriend.select((bf) => ({hobby: bf.hobby})),
])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        }
      ]
    },
    {
      "bestFriend": [
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-with-one`

Sub select with one.

```ts
Person.select((p) =>
  p.friends.select((f) => ({name: f.name, hobby: f.hobby})),
)
  .where((p) => p.equals(entity('p1')))
  .one()
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "hobby": {
            "customKey": "hobby"
          }
        }
      ]
    }
  ],
  "limit": 1,
  "one": true,
  "where": {
    "": {
      "@id": "linked://tmp/entities/p1"
    }
  }
}
```

#### `fixtures.queries/sub-select-all-plural`

Sub select all plural.

```ts
Person.select((p) => p.friends.selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "friends": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    }
  ]
}
```

#### `fixtures.queries/sub-select-all-singular`

Sub select all singular.

```ts
Person.select((p) => p.bestFriend.selectAll())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "bestFriend": [
        "name",
        "hobby",
        "nickNames",
        "birthDate",
        "isRealPerson",
        "bestFriend",
        "friends",
        "pets",
        "firstPet",
        "pluralTestProp",
        "label",
        "type"
      ]
    }
  ]
}
```

#### `fixtures.queries/employee-sub-select`

Employee sub select.

```ts
Employee.select((e) =>
  e.bestFriend.select((bf) => ({name: bf.name, dept: bf.department})),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Employee",
  "fields": [
    {
      "bestFriend": [
        {
          "name": {
            "customKey": "name"
          }
        },
        {
          "department": {
            "customKey": "dept"
          }
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/minus-shape`

Minus shape.

```ts
Person.select((p) => p.name).minus(Employee)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    }
  ]
}
```

#### `fixtures.queries/minus-root-is-blank`

Minus root is blank.

```ts
Person.select((p) => p.name).minus((p) => p.isBlank())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": [
        "isBlank",
        {
          "@path": ""
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/where-root-is-iri`

Where root is iri.

```ts
Person.select((p) => p.name).where((p) => p.isIri())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "where": [
    "isIRI",
    {
      "@path": ""
    }
  ]
}
```

#### `fixtures.queries/minus-condition`

Minus condition.

```ts
Person.select((p) => p.name).minus((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "where": {
        "hobby": "Chess"
      }
    }
  ]
}
```

#### `fixtures.queries/minus-chained`

Minus chained.

```ts
Person.select((p) => p.name).minus(Employee).minus((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    },
    {
      "where": {
        "hobby": "Chess"
      }
    }
  ]
}
```

#### `fixtures.queries/minus-multi-property`

Minus multi property.

```ts
Person.select((p) => p.name).minus((p) => [p.hobby, p.nickNames])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ],
        [
          "https://linked.cm/shape/core/Person.nickNames"
        ]
      ]
    }
  ]
}
```

#### `fixtures.queries/minus-nested-path`

Minus nested path.

```ts
Person.select((p) => p.name).minus((p) => [p.bestFriend.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.bestFriend",
          "https://linked.cm/shape/core/Person.name"
        ]
      ]
    }
  ]
}
```

#### `fixtures.queries/minus-mixed`

Minus mixed.

```ts
Person.select((p) => p.name).minus((p) => [p.hobby, p.bestFriend.name])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ],
        [
          "https://linked.cm/shape/core/Person.bestFriend",
          "https://linked.cm/shape/core/Person.name"
        ]
      ]
    }
  ]
}
```

#### `fixtures.queries/minus-single-property`

Minus single property.

```ts
Person.select((p) => p.name).minus((p) => p.hobby)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name"
  ],
  "minusEntries": [
    {
      "propertyPaths": [
        [
          "https://linked.cm/shape/core/Person.hobby"
        ]
      ]
    }
  ]
}
```

#### `fixtures.queries/delete-all`

Delete all.

```ts
Person.deleteAll()
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "all"
}
```

#### `fixtures.queries/delete-where`

Delete where.

```ts
Person.deleteWhere((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "hobby": "Chess"
  }
}
```

#### `fixtures.queries/delete-all-builder`

Delete all builder.

```ts
DeleteBuilder.from(Person).all()
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "all"
}
```

#### `fixtures.queries/delete-where-builder`

Delete where builder.

```ts
DeleteBuilder.from(Person).where((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": {
    "hobby": "Chess"
  }
}
```

#### `fixtures.queries/update-for-all`

Update for all.

```ts
Person.update({hobby: 'Chess'}).forAll()
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "forAll",
  "data": {
    "hobby": "Chess"
  }
}
```

#### `fixtures.queries/update-where`

Update where.

```ts
Person.update({hobby: 'Archived'}).where((p) => p.hobby.equals('Chess'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Archived"
  },
  "where": {
    "hobby": "Chess"
  }
}
```

#### `fixtures.queries/expr-strlen`

Expr strlen.

```ts
Person.select((p) => (p.name as any).strlen())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/expr-custom-key`

Expr custom key.

```ts
Person.select((p) => ({nameLen: (p.name as any).strlen()}))
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "nameLen"
    }
  ]
}
```

#### `fixtures.queries/expr-nested-path`

Expr nested path.

```ts
Person.select((p) => (p.bestFriend.name as any).ucase())
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "value": [
        "UCASE",
        {
          "@path": "bestFriend.name"
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/expr-multiple`

Expr multiple.

```ts
Person.select((p) => [
  p.name,
  (p.name as any).strlen(),
])
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    "name",
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ]
    }
  ]
}
```

#### `fixtures.queries/update-expr-callback`

Update expr callback.

```ts
Dog.update((p) => ({guardDogLevel: p.guardDogLevel.plus(1)})).for(entity('d1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Dog",
  "mode": "for",
  "data": {
    "guardDogLevel": [
      "+",
      {
        "@path": "guardDogLevel"
      },
      1
    ]
  },
  "targetId": "linked://tmp/entities/d1"
}
```

#### `fixtures.queries/update-expr-now`

Update expr now.

```ts
return Person.update({birthDate: Expr.now()}).for(entity('p1'));
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "birthDate": [
      "NOW"
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-expr-traversal`

Update expr traversal.

```ts
Person.update((p) => ({hobby: p.bestFriend.name.ucase()})).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "hobby": [
      "UCASE",
      {
        "@path": "bestFriend.name"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/update-expr-shared-traversal`

Update expr shared traversal.

```ts
Person.update((p) => ({
  name: p.bestFriend.name.ucase(),
  hobby: p.bestFriend.hobby.lcase(),
})).for(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "for",
  "data": {
    "name": [
      "UCASE",
      {
        "@path": "bestFriend.name"
      }
    ],
    "hobby": [
      "LCASE",
      {
        "@path": "bestFriend.hobby"
      }
    ]
  },
  "targetId": "linked://tmp/entities/p1"
}
```

#### `fixtures.queries/where-expr-strlen`

Where expr strlen.

```ts
Person.select((p) => ({name: p.name})).where(((p: any) => p.name.strlen().gt(5)) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    5
  ]
}
```

#### `fixtures.queries/where-expr-arithmetic`

Where expr arithmetic.

```ts
Person.select((p) => ({name: p.name})).where(((p: any) => p.name.strlen().plus(10).lt(100)) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": [
    "<",
    [
      "+",
      [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      10
    ],
    100
  ]
}
```

#### `fixtures.queries/where-expr-and-chain`

Where expr and chain.

```ts
Person.select((p) => ({name: p.name})).where(((p: any) =>
  p.name.strlen().gt(5).and(p.name.strlen().lt(20))
) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": {
    "and": [
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        5
      ],
      [
        "<",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        20
      ]
    ]
  }
}
```

#### `fixtures.queries/where-expr-mixed`

Where expr mixed.

```ts
Person.select((p) => ({name: p.name})).where((p) =>
  p.name.equals('Bob').and((p.name as any).strlen().gt(3)),
)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": {
    "and": [
      {
        "name": "Bob"
      },
      [
        ">",
        [
          "STRLEN",
          {
            "@path": "name"
          }
        ],
        3
      ]
    ]
  }
}
```

#### `fixtures.queries/where-expr-update-builder`

Where expr update builder.

```ts
Person.update({hobby: 'Archived'}).where(((p: any) => p.name.strlen().gt(3)) as any)
```

```json
{
  "v": "1.11",
  "op": "update",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "data": {
    "hobby": "Archived"
  },
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    3
  ]
}
```

#### `fixtures.queries/where-expr-delete-builder`

Where expr delete builder.

```ts
DeleteBuilder.from(Person).where(((p: any) => p.name.strlen().gt(3)) as any)
```

```json
{
  "v": "1.11",
  "op": "delete",
  "shape": "https://linked.cm/shape/core/Person",
  "mode": "where",
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    3
  ]
}
```

#### `fixtures.queries/where-expr-nested-path`

Where expr nested path.

```ts
Person.select((p) => ({name: p.name})).where(((p: any) =>
  p.bestFriend.name.strlen().gt(3)
) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    }
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "bestFriend.name"
      }
    ],
    3
  ]
}
```

#### `fixtures.queries/where-expr-with-projection`

Where expr with projection.

```ts
Person.select((p) => ({
  name: p.name,
  nameLen: (p.name as any).strlen(),
})).where(((p: any) => p.name.strlen().gt(2)) as any)
```

```json
{
  "v": "1.11",
  "shape": "https://linked.cm/shape/core/Person",
  "fields": [
    {
      "name": {
        "customKey": "name"
      }
    },
    {
      "value": [
        "STRLEN",
        {
          "@path": "name"
        }
      ],
      "customKey": "nameLen"
    }
  ],
  "where": [
    ">",
    [
      "STRLEN",
      {
        "@path": "name"
      }
    ],
    2
  ]
}
```

## fixtures.counts

The counts of core's own test suites.

#### `fixtures.counts/count-all`

Count all.

```ts
Person.count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person"
}
```

#### `fixtures.counts/count-where`

Count where.

```ts
Person.select().where((p) => p.name.equals('Semmy')).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `fixtures.counts/count-by-id`

Count by id.

```ts
Person.select().for(entity('p1')).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```

#### `fixtures.counts/count-minus`

Count minus.

```ts
Person.select().minus(Employee).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "minusEntries": [
    {
      "shapeId": "https://linked.cm/shape/core/Employee"
    }
  ]
}
```

#### `fixtures.counts/count-normalised`

Count normalised.

```ts
Person.select((p) => [p.name, p.friends.name])
  .orderBy((p) => p.name)
  .where((p) => p.name.equals('Semmy'))
  .count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `fixtures.counts/count-paginated`

Count paginated.

```ts
Person.select((p) => p.friends.name)
  .where((p) => p.name.equals('Semmy'))
  .offset(10)
  .limit(50)
  .count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `fixtures.counts/count-by-subjects`

Count by subjects.

```ts
Person.select().forAll([entity('p1'), entity('p2')]).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subjects": [
    "linked://tmp/entities/p1",
    "linked://tmp/entities/p2"
  ]
}
```

#### `fixtures.counts/count-by-context-subject`

Count by context subject.

```ts
Person.select().for(getQueryContext('user')).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p3"
}
```

Runs after `setQueryContext('user', entity('p3'), Person)`.

#### `fixtures.counts/count-multi-valued-where`

Count multi valued where.

```ts
Person.select().where((p) => p.nickNames.equals('Sem')).count()
```

```json
{
  "v": "1.11",
  "op": "count",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "nickNames": "Sem"
  }
}
```

## fixtures.asks

The asks of core's own test suites.

#### `fixtures.asks/exists-by-id`

Exists by id.

```ts
Person.exists(entity('p1'))
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```

#### `fixtures.asks/exists-where`

Exists where.

```ts
Person.select().where((p) => p.name.equals('Semmy')).exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "where": {
    "name": "Semmy"
  }
}
```

#### `fixtures.asks/exists-normalised`

Exists normalised.

```ts
Person.select((p) => [p.name, p.friends.name])
  .orderBy((p) => p.name)
  .for(entity('p1'))
  .exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```

#### `fixtures.asks/exists-paginated`

Exists paginated.

```ts
Person.select((p) => p.friends.name)
  .for(entity('p1'))
  .offset(10)
  .limit(50)
  .exists()
```

```json
{
  "v": "1.11",
  "op": "ask",
  "shape": "https://linked.cm/shape/core/Person",
  "subject": "linked://tmp/entities/p1"
}
```
