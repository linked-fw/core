# Coverage

Generated from core by `npm run contract:update`; do not edit. Every public member of the TypeScript DSL and of its shape functions, and the cases that use it. The contract test of core fails when a member is neither used nor excused.

## Shape (statics)

| Member | Cases |
| --- | --- |
| `targetClass` | none: part of a declaration, see `shapes.json` |
| `shape` | none: the metadata, see `shapes.json` |
| `defaultReadGraphs` | none: applied where the query is lowered, never written to the JSON |
| `typesToShapes` | none: internal to core |
| `id` | none: internal to core |
| `nodeShape` | none: internal to core |
| `uri` | none: internal to core |
| `registerByType` | none: internal to core |
| `select` | `select.fields/none`, `select.fields/literal`, `select.fields/literal-array` and 772 more |
| `selectAll` | `select.all/shape`, `select.all/subclass`, `select.all/three-levels` and 1 more |
| `exists` | `ask/by-id`, `ask/by-string`, `ask/shapeless` |
| `count` | `count/shape` |
| `update` | `where.outer/update`, `context/update-target-then-changed`, `context/update-target-then-set` and 65 more |
| `upsert` | `context/upsert-target-then-changed`, `context/upsert-target`, `upsert/one` and 3 more |
| `create` | `context/create-value`, `create/literals`, `create/order` and 22 more |
| `delete` | `context/delete-set`, `context/delete`, `context.server/delete` and 8 more |
| `deleteAll` | `delete/all` |
| `match` | `select.match/subselect`, `select.match/unnamed`, `select.match/property` and 18 more |
| `deleteWhere` | `where.outer/delete`, `where.match/delete`, `delete/where` and 1 more |
| `mapPropertyShapes` | none: internal to core |
| `getSetOf` | none: internal to core |

## Select

| Member | Cases |
| --- | --- |
| `from` | `select.fields/root-shape-properties`, `select.all/builder`, `select.type/label` and 19 more |
| `select` | `select.fields/root-shape-properties`, `select.type/label`, `select.preload/builder` and 6 more |
| `selectAll` | `select.all/builder` |
| `where` | `select.class-relation/quantifier`, `select.class-relation/nested-quantifier`, `select.class-relation/equals` and 309 more |
| `minus` | `select.minus/shape`, `select.minus/condition`, `select.minus/condition-and` and 23 more |
| `orderBy` | `select.class-relation/sort`, `select.match/sort`, `select.type/sort` and 24 more |
| `sortBy` | `select.sort/old-name` |
| `limit` | `select.target/for-after-limit`, `select.target/one-after-limit`, `select.target/limit-after-one` and 10 more |
| `offset` | `select.paging/offset`, `select.paging/both`, `select.paging/zero` and 4 more |
| `for` | `select.target/reference`, `select.target/string`, `select.target/prefixed` and 21 more |
| `hasPendingContext` | none: reads the query back, no JSON of its own |
| `forAll` | `select.target/several`, `select.target/several-strings`, `select.target/several-none` and 24 more |
| `groupBy` | `select.shared-nodes/grouped`, `group-by/count`, `group-by/context` and 44 more |
| `expressionTrees` | none: internal to core |
| `whereExpression` | none: internal to core |
| `requiredFeatures` | none: internal to core |
| `one` | `select.target/none-first`, `select.target/several-after-first`, `select.target/several-first` and 8 more |
| `exists` | `ask/context-where`, `ask/where`, `ask/projection-dropped` and 4 more |
| `count` | `where.outer/count`, `count/where`, `count/projection-dropped` and 4 more |
| `toCount` | `select.shared-nodes/count-one`, `count/to-count`, `count/context` and 8 more |
| `preload` | `select.preload/builder`, `select.preload/builder-two`, `select.preload/builder-alone` |
| `fields` | none: reads the query back, no JSON of its own |
| `toJSON` | none: writes the `wire` of every case |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `toRawInput` | none: internal to core |
| `shape` | none: reads the query back, no JSON of its own |
| `catalog` | none: reads the query back, no JSON of its own |
| `exec` | none: runs the query; the JSON is that of the query itself |
| `live` | none: runs the query; the JSON is that of the query itself |
| `then` | none: runs the query; the JSON is that of the query itself |
| `catch` | none: runs the query; the JSON is that of the query itself |
| `finally` | none: runs the query; the JSON is that of the query itself |

## Grouped select

| Member | Cases |
| --- | --- |
| `keys` | none: reads the query back, no JSON of its own |
| `having` | `group-by/having-missing`, `group-by/having-missing-not`, `group-by/having` and 17 more |
| `orderBy` | `group-by/order-missing`, `group-by/order-missing-descending`, `group-by/order` and 3 more |
| `limit` | `group-by/paging`, `group-by/everything`, `group-by/everything-max` |
| `offset` | `group-by/paging`, `group-by/everything` |
| `from` | `group-by/graphs` |
| `shape` | none: reads the query back, no JSON of its own |
| `catalog` | none: reads the query back, no JSON of its own |
| `requiredFeatures` | none: internal to core |
| `toRawInput` | none: internal to core |
| `toJSON` | none: writes the `wire` of every case |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `exec` | none: runs the query; the JSON is that of the query itself |
| `then` | none: runs the query; the JSON is that of the query itself |
| `catch` | none: runs the query; the JSON is that of the query itself |
| `finally` | none: runs the query; the JSON is that of the query itself |

## Grouped select: a field in `having`

| Member | Cases |
| --- | --- |
| `equals` | `group-by/having-two`, `group-by/having-relation`, `group-by/having-set` and 6 more |
| `eq` | `group-by/having-names` |
| `notEquals` | `group-by/having-names` |
| `neq` | `group-by/having-key`, `group-by/having-literals` |
| `gt` | `group-by/having-missing`, `group-by/having-missing-not`, `group-by/having` and 5 more |
| `greaterThan` | `group-by/having-names` |
| `gte` | `group-by/having-size` |
| `greaterThanOrEqual` | `group-by/having-names` |
| `lt` | `group-by/having-names`, `group-by/everything-max` |
| `lessThan` | `group-by/having-names` |
| `lte` | `group-by/having-names` |
| `lessThanOrEqual` | `group-by/having-names` |

## Count

| Member | Cases |
| --- | --- |
| `catalog` | none: reads the query back, no JSON of its own |
| `of` | none: internal to core |
| `from` | `count/graphs-on-count` |
| `requiredFeatures` | none: internal to core |
| `shape` | none: reads the query back, no JSON of its own |
| `toRawInput` | none: internal to core |
| `toJSON` | none: writes the `wire` of every case |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `exec` | none: runs the query; the JSON is that of the query itself |
| `live` | none: runs the query; the JSON is that of the query itself |
| `then` | none: runs the query; the JSON is that of the query itself |
| `catch` | none: runs the query; the JSON is that of the query itself |
| `finally` | none: runs the query; the JSON is that of the query itself |

## Ask

| Member | Cases |
| --- | --- |
| `catalog` | none: reads the query back, no JSON of its own |
| `of` | none: internal to core |
| `forNode` | `ask/nobody-shapeless`, `ask/shapeless-builder`, `ask/shapeless-graphs` |
| `from` | `ask/shapeless-graphs` |
| `requiredFeatures` | none: internal to core |
| `shape` | none: reads the query back, no JSON of its own |
| `toRawInput` | none: internal to core |
| `toJSON` | none: writes the `wire` of every case |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `exec` | none: runs the query; the JSON is that of the query itself |
| `live` | none: runs the query; the JSON is that of the query itself |
| `then` | none: runs the query; the JSON is that of the query itself |
| `catch` | none: runs the query; the JSON is that of the query itself |
| `finally` | none: runs the query; the JSON is that of the query itself |

## Create

| Member | Cases |
| --- | --- |
| `from` | `create/single-in-list`, `create/with-id`, `create/with-prefixed-id` and 2 more |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `set` | `create/single-in-list`, `create/with-id`, `create/with-prefixed-id` and 2 more |
| `withId` | `create/with-id`, `create/with-prefixed-id` |
| `into` | refused: `create/into`, `create/into-empty` |
| `shape` | none: reads the query back, no JSON of its own |
| `catalog` | none: reads the query back, no JSON of its own |
| `toJSON` | none: writes the `wire` of every case |
| `exec` | none: runs the query; the JSON is that of the query itself |

## Update and upsert

| Member | Cases |
| --- | --- |
| `from` | `update/builder` |
| `upsertFrom` | `upsert/builder` |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `for` | `update/one`, `update/string-id`, `update/prefixed-id` and 41 more |
| `forAll` | `update.expression/for-all`, `update.bulk/all`, `update.bulk/all-after-one` and 1 more |
| `where` | `update.expression/where`, `update.bulk/where`, `update.bulk/where-and` and 5 more |
| `set` | `update/builder`, `upsert/builder` |
| `requiredFeatures` | none: internal to core |
| `shape` | none: reads the query back, no JSON of its own |
| `catalog` | none: reads the query back, no JSON of its own |
| `into` | refused: `update/into` |
| `toJSON` | none: writes the `wire` of every case |
| `exec` | none: runs the query; the JSON is that of the query itself |

## Delete

| Member | Cases |
| --- | --- |
| `from` | `delete/all-builder`, `delete/where-builder`, `delete/builder-ids` and 2 more |
| `forNodes` | `delete.shapeless/builder` |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `all` | `delete/all-builder`, `delete/where-after-all` |
| `where` | `delete/where-builder`, `delete/where-twice`, `delete/where-after-all` |
| `shape` | none: reads the query back, no JSON of its own |
| `isShapeless` | none: reads the query back, no JSON of its own |
| `requiredFeatures` | none: internal to core |
| `catalog` | none: reads the query back, no JSON of its own |
| `into` | refused: `delete/into`, `delete.shapeless/into` |
| `toJSON` | none: writes the `wire` of every case |
| `exec` | none: runs the query; the JSON is that of the query itself |

## Triples

| Member | Cases |
| --- | --- |
| `forNode` | `triples/node`, `triples/node-predicate`, `triples/graphs` and 4 more |
| `toNode` | `triples/to-node`, `triples/to-node-predicate`, `triples.terms/objects` and 9 more |
| `withPredicate` | `triples/predicate`, `triples/node-predicate`, `triples/to-node-predicate` and 7 more |
| `of` | none: internal to core |
| `from` | `triples/predicate`, `triples/graphs`, `triples/everything` and 9 more |
| `limit` | `triples/everything`, `triples/graph-limit`, `triples/exists` and 1 more |
| `toTriplesQuery` | `triples/node`, `triples/to-node`, `triples/predicate` and 6 more |
| `toTriplesTermsQuery` | `triples.terms/objects`, `triples.terms/objects-predicate`, `triples.terms/predicates` and 8 more |
| `exec` | `triples/exec` |
| `exists` | `triples/exists`, `triples.terms/exists` |
| `whichExist` | `triples.terms/which-exist` |
| `then` | none: runs the query; the JSON is that of the query itself |
| `catch` | none: runs the query; the JSON is that of the query itself |

## Graph queries

| Member | Cases |
| --- | --- |
| `targetClass` | none: part of a declaration, see `shapes.json` |
| `storedInGraph` | none: applied where the query is lowered, never written to the JSON |
| `recordFields` | none: a type only |
| `name` | none: read like any property (`graph-queries/records`) |
| `contentHash` | none: read like any property (`graph-queries/records`) |
| `feedsHierarchy` | none: a record field, written as given (`graph-queries/create-all-fields`) |
| `modified` | none: read like any property (`graph-queries/records`) |
| `sources` | none: a record field, written as given (`graph-queries/create-all-fields`) |
| `attributedTo` | none: a record field, written as given (`graph-queries/create-all-fields`) |
| `create` | `graph-queries/create`, `graph-queries/create-bare`, `graph-queries/create-all-fields` and 3 more |
| `update` | `graph-queries/update`, `graph-queries/update-replace`, `graph-queries/update-patch` and 1 more |
| `replaceContent` | `graph-queries/update-replace`, `graph-queries/replace`, `graph-queries/replace-text-first` and 2 more |
| `patchContent` | `graph-queries/update-patch`, `graph-queries/patch-both`, `graph-queries/patch-delete-first` and 4 more |
| `readContent` | `triples/graph`, `triples/graph-limit` |
| `delete` | `graph-queries/drop`, `graph-queries/shapes-name`, `graph-queries/exec` |
| `upsert` | refused: `graph-queries/upsert` |
| `deleteAll` | refused: `graph-queries/delete-all` |
| `deleteWhere` | refused: `graph-queries/delete-where` |
| `package` | none: a record field, written as given (`graph-queries/create`) |
| `version` | none: a record field, written as given (`graph-queries/create`) |
| `packageHashes` | none: a record field, written as given (`graph-queries/create-all-fields`) |
| `iriFor` | `graph-queries/own-name`, `graph-queries/shapes-name` |
| `commit` | none: a record field, written as given, as `version` |
| `toGraphQuery` | `graph-queries/create`, `graph-queries/create-bare`, `graph-queries/create-all-fields` and 17 more |
| `exec` | `graph-queries/replace-text-first-sent`, `graph-queries/patch-delete-first-sent`, `graph-queries/exec` |
| `then` | none: runs the query; the JSON is that of the query itself |
| `catch` | none: runs the query; the JSON is that of the query itself |
| `of` | none: internal to core |
| `start` | none: internal to core |
| `withContent` | `graph-queries/create-content`, `graph-queries/create-content-hash` |

## FieldSet

| Member | Cases |
| --- | --- |
| `shape` | none: reads the query back, no JSON of its own |
| `entries` | none: reads the query back, no JSON of its own |
| `traceResponse` | none: internal to core |
| `parentSegments` | none: internal to core |
| `shapeType` | none: internal to core |
| `parentWherePath` | none: internal to core |
| `parentWherePathIndex` | none: internal to core |
| `sharedAs` | none: internal to core |
| `innerLimit` | none: internal to core |
| `innerOffset` | none: internal to core |
| `innerOrderBy` | none: internal to core |
| `catalog` | none: reads the query back, no JSON of its own |
| `for` | `select.preload/fieldset-component`, `select.builder/fieldset`, `fieldset/labels` and 29 more |
| `forSubSelect` | none: internal to core |
| `all` | `fieldset.all/all`, `fieldset.all/subclass`, `fieldset.all/depth-one` and 2 more |
| `merge` | `fieldset.compose/merge`, `fieldset.compose/merge-aggregate`, `fieldset.compose/merge-computed` and 4 more |
| `select` | `fieldset.compose/select` |
| `limit` | `select.match/paging`, `select.nested-paging/limit`, `select.nested-paging/limit-offset` and 5 more |
| `offset` | `select.nested-paging/limit-offset`, `select.nested-paging/everything` |
| `orderBy` | `select.match/paging`, `select.nested-paging/order-label`, `select.nested-paging/order-direction` and 6 more |
| `add` | `fieldset.compose/add`, `fieldset.compose/add-computed`, `fieldset.compose/add-filtered` and 1 more |
| `remove` | `fieldset.compose/remove`, `fieldset.compose/remove-nested`, `fieldset.compose/empty` |
| `set` | `fieldset.compose/set` |
| `pick` | `fieldset.compose/pick` |
| `paths` | none: reads the query back, no JSON of its own |
| `labels` | none: reads the query back, no JSON of its own |
| `toJSON` | none: writes the `wire` of every case |
| `fromJSON` | none: decodes; every case is decoded and encoded again |
| `collectPropertySegments` | none: internal to core |
| `segmentsFromStart` | none: internal to core |
| `pathIdsOf` | none: internal to core |
| `inlineFilterOf` | none: internal to core |
| `extractComponentFieldSet` | none: internal to core |
| `createFromEntries` | none: internal to core |
| `extractSubSelectEntriesPublic` | none: internal to core |

## Query proxy: a single node

| Member | Cases |
| --- | --- |
| `wherePath` | none: internal to core |
| `sharedAs` | none: internal to core |
| `generatePathValue` | none: internal to core |
| `getOriginalValue` | none: internal to core |
| `getPropertyStep` | none: internal to core |
| `preloadFor` | `select.preload/field`, `select.preload/field-min`, `select.preload/field-set` and 2 more |
| `limit` | none: has no effect on a path; a sub-select takes `.limit()` |
| `getPropertyPath` | none: internal to core |
| `id` | none: the id of a context node, written as `@ctx` (see `context`) |
| `create` | none: internal to core |
| `as` | `select.class-relation/path-single`, `select.shared-nodes/relations`, `select.shared-nodes/subselect` and 17 more |
| `equals` | `select.inline-filter/member-itself`, `select.match/subselect`, `select.match/unnamed` and 34 more |
| `$type` | `select.type/subject`, `select.type/named`, `select.type/nested` and 12 more |
| `str` | `where.terms/string-of-node`, `where.terms/string-of-relation`, `expr.type/str-node` |
| `isIri` | `where.quantifier-nesting/three`, `where.quantifier-logic/chain-mixed`, `where.quantifier-logic/and-chain` and 6 more |
| `isBlank` | `where.quantifier-logic/and-quantifier`, `where.terms/subject-blank`, `where.terms/relation-blank` and 1 more |
| `isDefined` | `where.quantifiers/filtered-cast`, `where.existence/relation`, `expr.null/relation-defined` |
| `isNotDefined` | `where.existence/relation-not`, `expr.null/relation-defined` |
| `countDistinct` | `expr.aggregates/count-distinct-relation` |
| `oneOf` | `select.inline-filter/member-one-of`, `select.type/where-some`, `where.one-of/nodes` and 4 more |
| `notOneOf` | `where.one-of/not-nodes`, `where.one-of/subject-not` |
| `select` | `select.subselect/single-valued`, `select.subselect/nested`, `select.subselect/siblings` and 6 more |
| `selectAll` | `select.all/relation` |

## Query proxy: a set of nodes

| Member | Cases |
| --- | --- |
| `queryShapes` | none: internal to core |
| `create` | none: internal to core |
| `proxifyShapeSet` | none: internal to core |
| `as` | `select.class-relation/path`, `select.class-relation/subselect`, `select.class-relation/filter` and 35 more |
| `add` | none: internal to core |
| `concat` | none: internal to core |
| `getOriginalValue` | none: internal to core |
| `callPropertyShapeAccessor` | none: internal to core |
| `$type` | `select.type/nested`, `select.type/where-nested` |
| `equals` | `select.class-relation/equals`, `select.type/where`, `select.type/where-both` and 9 more |
| `size` | `select.inline-filter/count`, `select.inline-filter/count-named`, `select.inline-filter/count-second-segment` and 40 more |
| `where` | `select.subselect/twice-filtered`, `select.class-relation/filter`, `select.all/filtered` and 52 more |
| `select` | `select.subselect/one`, `select.subselect/list`, `select.subselect/object` and 55 more |
| `selectAll` | `select.all/relation-set`, `select.all/cast`, `select.all/filtered` |
| `some` | `select.class-relation/quantifier`, `select.class-relation/nested-quantifier`, `select.inline-filter/quantifier` and 88 more |
| `every` | `select.class-relation/nested-quantifier`, `where.quantifiers/every`, `where.quantifiers/every-or` and 20 more |
| `none` | `select.type/where-none`, `where.quantifiers/none`, `where.quantifiers/none-not` and 18 more |

## Query proxy: a literal

| Member | Cases |
| --- | --- |
| `as` | `select.shared-nodes/texts`, `select.shared-nodes/matches`, `select.shared-nodes/through-set` and 9 more |
| `equals` | `select.subselect/twice-filtered`, `select.class-relation/filter`, `select.class-relation/quantifier` and 181 more |
| `oneOf` | `select.combinations/report`, `where.one-of/strings`, `where.one-of/numbers` and 7 more |
| `notOneOf` | `where.one-of/not-strings`, `where.size/not-one-of`, `expr.compare/not-one-of` |
| `where` | `select.inline-filter/literal`, `select.inline-filter/literal-nested` |

## Query proxy: a set of literals

| Member | Cases |
| --- | --- |
| `contents` | none: internal to core |
| `add` | none: internal to core |
| `values` | none: internal to core |
| `as` | `select.shared-nodes/set` |
| `matches` | `select.shared-nodes/set-matches` |
| `createNew` | none: internal to core |
| `equals` | `where.implicit-some/literal-set`, `where.logic/several-literals-not`, `where.logic/several-double-not` and 2 more |
| `getPropertyStep` | none: internal to core |
| `getPropertyPath` | none: internal to core |
| `size` | `select.size/literal`, `select.size/two`, `where.size/literal` and 5 more |
| `min` | `select.preload/field-min`, `expr.aggregates/min`, `expr.aggregates/min-max` and 2 more |
| `max` | `expr.aggregates/max`, `expr.aggregates/min-max`, `expr.aggregates/where` and 2 more |

## Query proxy: `.size()`

| Member | Cases |
| --- | --- |
| `countExpression` | none: internal to core |
| `equals` | `where.size/equals` |
| `eq` | `where.size/eq` |
| `neq` | `where.size/neq` |
| `notEquals` | `where.size/not-equals` |
| `gt` | `where.size/gt`, `where.size/literal`, `where.size/nested` and 7 more |
| `greaterThan` | `where.size/greater-than` |
| `gte` | `where.size/gte` |
| `greaterThanOrEqual` | `where.size/greater-than-or-equal` |
| `lt` | `where.size/lt` |
| `lessThan` | `where.size/less-than` |
| `lte` | `where.size/lte` |
| `lessThanOrEqual` | `where.size/less-than-or-equal` |
| `as` | `select.size/label` |
| `getPropertyPath` | none: internal to core |

## Quantifiers

| Member | Cases |
| --- | --- |
| `not` | `where.quantifiers/some-not`, `where.quantifiers/none-not`, `where.quantifiers/every-not` and 7 more |
| `and` | `where.quantifier-nesting/chain-inside`, `where.quantifier-nesting/chain-inside-none`, `where.quantifier-logic/and-condition` and 13 more |
| `or` | `where.quantifier-nesting/chain-inside-every`, `where.quantifier-logic/or-condition`, `where.quantifier-logic/or-quantifier` and 4 more |
| `chain` | none: internal to core |

## Expressions: any value

| Member | Cases |
| --- | --- |
| `eq` | `where.equals/eq` |
| `equals` | `where.equals/date-with-time`, `where.equals/string`, `where.equals/integer` and 137 more |
| `neq` | `where.compare/neq`, `where.compare/neq-string`, `where.compare/neq-boolean` and 7 more |
| `notEquals` | `where.compare/not-equals` |
| `oneOf` | `where.one-of/strings`, `where.one-of/numbers`, `where.one-of/dates` and 5 more |
| `notOneOf` | `where.one-of/not-strings`, `expr.compare/not-one-of` |
| `isDefined` | `where.quantifiers/member-defined`, `where.existence/defined`, `where.existence/nested` and 2 more |
| `isNotDefined` | `where.existence/not-defined`, `where.existence/or`, `expr.null/not-defined` |
| `defaultTo` | `expr.null/default`, `expr.null/default-path`, `expr.null/default-where` |
| `str` | `where.one-of/computed-members`, `expr.type/str`, `expr.functions/concat` and 2 more |
| `lang` | `expr.type/lang`, `expr.type/lang-where` |
| `datatype` | `expr.type/datatype` |
| `iri` | `expr.type/iri` |
| `isIri` | `expr.type/is-iri` |
| `isLiteral` | `expr.type/is-literal` |
| `isBlank` | `expr.type/is-blank` |
| `isNumeric` | `expr.type/is-numeric` |
| `md5` | `expr.hash/md5` |
| `sha256` | `expr.hash/sha256` |
| `sha512` | `expr.hash/sha512` |

## Expressions: numbers

| Member | Cases |
| --- | --- |
| `plus` | `expr.arithmetic/plus`, `expr.arithmetic/power-of-computed`, `expr.arithmetic/chain` and 5 more |
| `minus` | `expr.arithmetic/minus`, `expr.functions/if-then-nested` |
| `times` | `expr.arithmetic/times`, `expr.arithmetic/other-property`, `expr.arithmetic/nested-argument` |
| `divide` | `expr.arithmetic/divide` |
| `abs` | `expr.arithmetic/abs` |
| `round` | `expr.arithmetic/round` |
| `ceil` | `expr.arithmetic/ceil` |
| `floor` | `expr.arithmetic/floor` |
| `power` | `expr.arithmetic/power`, `expr.arithmetic/power-one` |
| `gt` | `where.compare/gt`, `where.compare/path`, `expr.compare/gt` and 1 more |
| `greaterThan` | `where.compare/greater-than` |
| `gte` | `where.compare/gte`, `where.compare/range`, `expr.compare/gte` |
| `greaterThanOrEqual` | `where.compare/greater-than-or-equal` |
| `lt` | `where.compare/lt`, `where.compare/range`, `expr.compare/lt` |
| `lessThan` | `where.compare/less-than` |
| `lte` | `where.compare/lte`, `expr.compare/lte` |
| `lessThanOrEqual` | `where.compare/less-than-or-equal` |

## Expressions: strings

| Member | Cases |
| --- | --- |
| `concat` | `expr.string/concat`, `expr.string/concat-many`, `expr.fields/subselect-deep` |
| `contains` | `expr.string/contains`, `expr.string/contains-path`, `expr.where/not` |
| `startsWith` | `expr.string/starts-with` |
| `endsWith` | `expr.string/ends-with` |
| `substr` | `expr.string/substr`, `expr.string/substr-length`, `expr.where/chain` |
| `before` | `expr.string/before` |
| `after` | `expr.string/after` |
| `replace` | `expr.string/replace`, `expr.string/replace-flags`, `expr.string/replace-empty-flags` |
| `ucase` | `expr.string/ucase`, `expr.functions/concat`, `expr.functions/computed-argument` and 3 more |
| `lcase` | `expr.string/lcase`, `expr.where/equals` |
| `strlen` | `expr.arithmetic/nested-path`, `expr.string/strlen`, `expr.functions/computed-argument-size` and 11 more |
| `encodeForUri` | `expr.string/encode-for-uri` |
| `matches` | `expr.string/matches`, `expr.string/matches-flags` |
| `gt` | `where.compare/string-gt` |
| `lt` | `where.compare/string` |
| `gte` | `where.compare/string-gte` |
| `lte` | `where.compare/string-lte` |

## Expressions: dates

| Member | Cases |
| --- | --- |
| `year` | `expr.date/year`, `expr.date/date-property`, `expr.date/where` |
| `month` | `expr.date/month` |
| `day` | `expr.date/day` |
| `hours` | `expr.date/hours` |
| `minutes` | `expr.date/minutes` |
| `seconds` | `expr.date/seconds` |
| `timezone` | `expr.date/timezone` |
| `tz` | `expr.date/tz` |
| `gt` | `where.compare/date` |
| `lt` | `expr.functions/now-where` |
| `gte` | `where.compare/date-gte` |
| `lte` | `where.compare/nested` |

## Expressions: booleans

| Member | Cases |
| --- | --- |
| `and` | `where.logic/boolean-property`, `where.logic/boolean-property-nested`, `where.logic/boolean-property-both` and 1 more |
| `or` | `where.logic/boolean-property-or` |
| `not` | `where.logic/boolean-property-not`, `where.logic/boolean-property-not-and`, `where.logic/boolean-property-both` and 1 more |

## Expressions: aggregates

| Member | Cases |
| --- | --- |
| `countDistinct` | `expr.aggregates/count-distinct`, `group-by/count-distinct`, `group-by/missing-values` and 1 more |
| `min` | `expr.aggregates/min-single`, `group-by/min-max`, `group-by/missing-values` |
| `max` | `group-by/min-max`, `group-by/missing-values`, `group-by/two-paths` and 7 more |

## Expressions: arithmetic on an aggregate

| Member | Cases |
| --- | --- |
| `plus` | `expr.aggregates/arithmetic-all`, `group-by/arithmetic` |
| `minus` | `expr.aggregates/arithmetic` |
| `times` | `expr.aggregates/arithmetic-all`, `group-by/arithmetic` |
| `divide` | `expr.aggregates/arithmetic-all` |
| `abs` | `expr.aggregates/arithmetic-all` |
| `round` | `expr.aggregates/arithmetic` |
| `ceil` | `expr.aggregates/arithmetic-all` |
| `floor` | `expr.aggregates/arithmetic-all` |

## Expressions: the value they are called on

| Member | Cases |
| --- | --- |
| `plus` | `where.cast/computed`, `expr.arithmetic/plus`, `expr.arithmetic/power-of-computed` and 6 more |
| `minus` | `expr.arithmetic/minus`, `expr.arithmetic/chain`, `expr.functions/if-then-nested` |
| `times` | `expr.arithmetic/times`, `expr.arithmetic/chain`, `expr.arithmetic/other-property` and 1 more |
| `divide` | `expr.arithmetic/divide` |
| `abs` | `expr.arithmetic/abs` |
| `round` | `expr.arithmetic/round` |
| `ceil` | `expr.arithmetic/ceil` |
| `floor` | `expr.arithmetic/floor` |
| `power` | `expr.arithmetic/power`, `expr.arithmetic/power-one`, `expr.arithmetic/power-of-computed` |
| `eq` | `where.equals/eq` |
| `equals` | `where.equals/date-with-time`, `where.equals/string`, `where.equals/integer` and 141 more |
| `neq` | `where.compare/neq`, `where.compare/neq-string`, `where.compare/neq-boolean` and 7 more |
| `notEquals` | `where.compare/not-equals` |
| `gt` | `where.compare/gt`, `where.compare/date`, `where.compare/string-gt` and 25 more |
| `greaterThan` | `where.compare/greater-than` |
| `gte` | `where.compare/gte`, `where.compare/string-gte`, `where.compare/date-gte` and 3 more |
| `greaterThanOrEqual` | `where.compare/greater-than-or-equal` |
| `lt` | `where.compare/lt`, `where.compare/string`, `where.compare/range` and 5 more |
| `lessThan` | `where.compare/less-than` |
| `lte` | `where.compare/lte`, `where.compare/string-lte`, `where.compare/nested` and 2 more |
| `lessThanOrEqual` | `where.compare/less-than-or-equal` |
| `oneOf` | `where.one-of/strings`, `where.one-of/numbers`, `where.one-of/dates` and 6 more |
| `notOneOf` | `where.one-of/not-strings`, `where.one-of/computed-not`, `expr.compare/not-one-of` |
| `concat` | `expr.string/concat`, `expr.string/concat-many`, `expr.functions/computed-argument` and 1 more |
| `contains` | `where.terms/string-of-relation`, `expr.string/contains`, `expr.string/contains-path` and 1 more |
| `startsWith` | `where.terms/string-of-node`, `expr.string/starts-with` |
| `endsWith` | `expr.string/ends-with` |
| `substr` | `expr.string/substr`, `expr.string/substr-length`, `expr.where/chain` |
| `before` | `expr.string/before` |
| `after` | `expr.string/after` |
| `replace` | `expr.string/replace`, `expr.string/replace-flags`, `expr.string/replace-empty-flags` |
| `ucase` | `expr.string/ucase`, `expr.functions/concat`, `expr.functions/computed-argument` and 4 more |
| `lcase` | `where.one-of/computed`, `where.one-of/computed-not`, `expr.string/lcase` and 1 more |
| `strlen` | `where.quantifiers/in-expression`, `where.outer/computed`, `where.outer/cast` and 15 more |
| `encodeForUri` | `expr.string/encode-for-uri` |
| `matches` | `expr.string/matches`, `expr.string/matches-flags` |
| `year` | `expr.date/year`, `expr.date/date-property`, `expr.date/where` |
| `month` | `expr.date/month` |
| `day` | `expr.date/day` |
| `hours` | `expr.date/hours` |
| `minutes` | `expr.date/minutes` |
| `seconds` | `expr.date/seconds` |
| `timezone` | `expr.date/timezone` |
| `tz` | `expr.date/tz` |
| `and` | `where.compare/range`, `where.logic/and`, `where.logic/and-operators` and 36 more |
| `or` | `where.logic/or`, `where.logic/or-three`, `where.logic/or-then-and` and 12 more |
| `not` | `where.one-of/negated`, `where.logic/not`, `where.logic/not-and` and 22 more |
| `isDefined` | `where.quantifiers/member-defined`, `where.existence/defined`, `where.existence/nested` and 5 more |
| `isNotDefined` | `where.existence/not-defined`, `where.existence/or`, `expr.null/not-defined` |
| `defaultTo` | `expr.null/default`, `expr.null/default-path`, `expr.null/default-where` |
| `lang` | `expr.type/lang`, `expr.type/lang-where` |
| `datatype` | `expr.type/datatype` |
| `str` | `where.one-of/computed-members`, `expr.type/str`, `expr.functions/concat` and 2 more |
| `iri` | `expr.type/iri` |
| `isIri` | `expr.type/is-iri` |
| `isLiteral` | `expr.type/is-literal` |
| `isBlank` | `expr.type/is-blank` |
| `isNumeric` | `expr.type/is-numeric` |
| `md5` | `expr.hash/md5` |
| `sha256` | `expr.hash/sha256` |
| `sha512` | `expr.hash/sha512` |
| `countDistinct` | `expr.aggregates/count-distinct`, `group-by/count-distinct`, `group-by/missing-values` and 1 more |
| `min` | `expr.aggregates/min-single`, `group-by/min-max`, `group-by/missing-values` |
| `max` | `group-by/min-max`, `group-by/missing-values`, `group-by/two-paths` and 7 more |

## `Expr` functions

| Member | Cases |
| --- | --- |
| `now` | `expr.functions/now`, `expr.functions/now-where` |
| `concat` | `expr.functions/concat`, `expr.functions/concat-properties` |
| `firstDefined` | `expr.functions/first-defined`, `expr.functions/first-defined-size`, `expr.functions/relation-argument` |
| `ifThen` | `expr.functions/if-then`, `expr.functions/if-then-nested`, `expr.functions/if-then-where` and 1 more |
| `count` | `expr.functions/count` |
| `not` | `expr.functions/not`, `expr.functions/not-property` |

## Options of a shape

| Member | Cases |
| --- | --- |
| `name` | `shapes.json` |
| `description` | `shapes.json` |
| `dependent` | `shapes.json` |
| `closed` | `shapes.json` |
| `ignoredProperties` | `shapes.json` |
| `sharedTargetClass` | `shapes.json` |

## Options of a property

| Member | Cases |
| --- | --- |
| `path` | `shapes.json` |
| `required` | `shapes.json` |
| `nodeKind` | `shapes.json` |
| `minCount` | `shapes.json` |
| `maxCount` | `shapes.json` |
| `equals` | `shapes.json` |
| `disjoint` | `shapes.json` |
| `hasValue` | `shapes.json` |
| `name` | `shapes.json` |
| `description` | `shapes.json` |
| `order` | `shapes.json` |
| `group` | `shapes.json` |
| `displayRank` | `shapes.json` |
| `displayHidden` | `shapes.json` |
| `deactivated` | `shapes.json` |
| `defaultValue` | `shapes.json` |
| `in` | `shapes.json` |
| `sortBy` | `shapes.json` |
| `list` | `shapes.json` |
| `lessThan` | `shapes.json` |
| `lessThanOrEquals` | `shapes.json` |
| `minExclusive` | `shapes.json` |
| `minInclusive` | `shapes.json` |
| `maxExclusive` | `shapes.json` |
| `maxInclusive` | `shapes.json` |
| `minLength` | `shapes.json` |
| `maxLength` | `shapes.json` |
| `pattern` | `shapes.json` |
| `languageIn` | `shapes-layer.json` |
| `uniqueLang` | `shapes-layer.json` |
| `datatype` | `shapes.json` |
| `class` | `shapes.json` |
| `shape` | `shapes.json` |
| `contains` | `shapes.json` |

## Registry: finding shapes

| Member | Cases |
| --- | --- |
| `getShapeRegistryInstanceCount` | none: internal to core |
| `withShapeCatalog` | none: a second set of shapes for one query, which a library may design its own way |
| `outsideShapeCatalog` | none: a second set of shapes for one query, which a library may design its own way |
| `getActiveShapeCatalog` | none: a second set of shapes for one query, which a library may design its own way |
| `catalogOf` | none: a second set of shapes for one query, which a library may design its own way |
| `attachCatalog` | none: a second set of shapes for one query, which a library may design its own way |
| `shapeCatalogKey` | none: a second set of shapes for one query, which a library may design its own way |
| `captureCatalog` | none: a second set of shapes for one query, which a library may design its own way |
| `assertNoActiveCatalog` | none: a second set of shapes for one query, which a library may design its own way |
| `getRegistryVersion` | none: internal to core |
| `registerNodeShape` | none: part of a declaration |
| `getNodeShape` | `registry.lookup/by-iri`, `registry.lookup/by-reference`, `registry.lookup/unknown` |
| `getAllNodeShapes` | `registry.lookup/all` |
| `getOrCreateShapeAdapter` | none: makes a class for a shape given as data |
| `getSuperShapes` | `registry.inheritance/super`, `registry.inheritance/super-one`, `registry.inheritance/super-root` |
| `getSubShapes` | `registry.inheritance/sub`, `registry.inheritance/sub-direct`, `registry.inheritance/sub-none` and 1 more |
| `isSubShapeOf` | `registry.inheritance/is-sub`, `registry.inheritance/is-not-sub` |
| `getTargetClassId` | `registry.target-class/own`, `registry.target-class/inherited`, `registry.target-class/none` |
| `getShapesForTargetClass` | `registry.target-class/one`, `registry.target-class/several`, `registry.target-class/sub-shape-left-out` and 2 more |
| `addNodeShapeToShapeClass` | none: part of a declaration |
| `resolveShapeConstructor` | none: makes a class for a shape given as data |
| `getQueryShapeClass` | none: makes a class for a shape given as data |
| `getShapeClass` | `registry.lookup/class-by-iri` |
| `getRegisteredShapeClass` | none: as `getShapeClass`, past a catalog |
| `getAllShapeClasses` | `registry.lookup/all-classes` |
| `getSubShapesClasses` | none: as `getSubShapes`, in an order that depends on the sort of the runtime |
| `getSuperShapesClasses` | none: as `getSuperShapes`, in an order that depends on the sort of the runtime |
| `getPropertyShapeByLabel` | none: as `getPropertyShape` |
| `hasSuperClass` | none: as `isSubShapeOf` |
| `hasSubClass` | none: as `isSubShapeOf`, the other way round |
| `getLeastSpecificShapeClasses` | none: internal to core |
| `getMostSpecificSubShapes` | none: internal to core |

## Registry: the properties of a shape

| Member | Cases |
| --- | --- |
| `createNodeShapeData` | none: part of a declaration |
| `createPropertyShapeData` | none: part of a declaration |
| `getPropertyShapes` | `registry.properties/own`, `registry.properties/all`, `registry.properties/root` and 1 more |
| `findPropertyShapeById` | none: internal to core |
| `propertyLabelOf` | none: internal to core |
| `getUniquePropertyShapes` | `registry.properties/unique`, `registry.properties/unique-employee` |
| `getPropertyShape` | `registry.properties/by-label`, `registry.properties/by-label-own` |
| `nodeTypePropertyShape` | none: the property behind `$type`, see SPEC section 2 |
| `matchedShapeOf` | none: about a lowered query, which has no form on the wire; for the access check of a data server |
| `matchPropertyShape` | none: internal to core |
| `knownNodeStep` | none: internal to core |
| `knownNodeStepOf` | none: about a lowered query, which has no form on the wire; for the access check of a data server |
| `getQueryPropertyShape` | none: as `getPropertyShape`, and `$type`; every path of the `dsl` layer uses it |
| `nodeShapeEquals` | none: internal to core |
| `addPropertyShape` | none: part of a declaration |
| `clonePropertyShape` | none: part of a declaration |
| `propertyShapeToResult` | none: internal to core |

## Query extensions

| Member | Cases |
| --- | --- |
| `registerQueryExtension` | refused: `extensions.register/name`, `extensions.register/name-dash`, `extensions.register/name-of-core` and 4 more |
| `queryExtensionNames` | none: internal to core |
| `isQueryExtension` | none: internal to core |
| `extensionOfCall` | none: internal to core |
| `assertExtensionCall` | none: what a reader does with an unknown function, see `catalogs.decode/unknown-extension` |
| `extensionDatatype` | none: internal to core |
| `typedLiteralValue` | none: what a result holds, see SPEC section 26 |

## Shapes to Turtle

| Member | Cases |
| --- | --- |
| `shapesToTurtle` | `turtle.shapes/Person`, `turtle.shapes/Employee`, `turtle.shapes/Pet` and 32 more |
| `singleOwnerShapesTurtle` | `turtle.single-owner/one`, `turtle.single-owner/lists`, `turtle.single-owner/several` and 3 more |
| `packageShapes` | `registry.packages/shapes`, `registry.packages/base-uri`, `registry.packages/core` and 2 more |
| `packagesWithShapes` | `registry.packages/names` |
| `packageShapesTurtle` | `turtle.packages/core`, `turtle.packages/package`, `turtle.packages/base-uri` and 1 more |

## Shapes to Turtle: options

| Member | Cases |
| --- | --- |
| `prefixes` | `turtle.shapes/Person`, `turtle.shapes/Employee`, `turtle.shapes/Pet` and 28 more |
| `ownNamespace` | `turtle.options/own-namespace` |

## Shape sync

| Member | Cases |
| --- | --- |
| `buildPropertyShapeData` | none: the property part of `buildNodeShapeData` |
| `buildNodeShapeData` | `shape-hash.shapes/Topic`, `shape-hash.shapes/Section`, `shape-hash.shapes/Entry` and 31 more |
| `shapeSyncHash` | `shape-hash.shapes/Topic`, `shape-hash.shapes/Section`, `shape-hash.shapes/Entry` and 31 more |
| `readStoredHashes` | none: the first read of every sync |
| `syncShapes` | `shape-sync.all/empty-store`, `shape-sync.all/unchanged`, `shape-sync.all/one-changed` and 12 more |
| `syncShape` | `shape-sync.data/Topic`, `shape-sync.data/Section`, `shape-sync.data/Entry` and 20 more |

## Shape sync: options

| Member | Cases |
| --- | --- |
| `orphanScope` | `shape-sync.orphans/all`, `shape-sync.orphans/owned`, `shape-sync.orphans/owned-built-in-only` and 3 more |
| `force` | `shape-sync.data/Topic`, `shape-sync.data/Section`, `shape-sync.data/Entry` and 12 more |
