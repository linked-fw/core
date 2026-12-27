import {NodeReferenceValue} from './QueryFactory.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';
import type {QueryFeature} from './queryFeatures.js';

export type IRDirection = 'ASC' | 'DESC';
export type IRAlias = string;

import type {TypedLiteral} from '../extensions/TypedLiteral.js';

export type IRValue = string | number | boolean | null;

export type IRQuery =
  | IRSelectQuery
  | IRAskQuery
  | IRCountQuery
  | IRCreateMutation
  | IRUpdateMutation
  | IRUpsertMutation
  | IRDeleteMutation
  | IRDeleteAllMutation
  | IRDeleteWhereMutation
  | IRDeleteShapelessMutation
  | IRUpdateWhereMutation;

export type IRSelectQuery = {
  kind: 'select';
  root: IRShapeScanPattern;
  patterns: IRGraphPattern[];
  projection: IRProjectionItem[];
  where?: IRExpression;
  orderBy?: IROrderByItem[];
  limit?: number;
  offset?: number;
  subjectId?: string;
  subjectIds?: string[];
  singleResult?: boolean;
  resultMap?: IRResultMapEntry[];
  /**
   * The graphs the read is restricted to (`.from()`), as the caller named them, portable names
   * included; the store expands them before compiling. Absent = the default graph.
   */
  graphs?: string[];
  /**
   * A grouped select (`.groupBy(…)`): the group keys, each the expression of one projection item.
   * When present the rows are groups, not entities: the root is not projected, every projection
   * item is a key or an aggregate, and a row has no `id`. Absent = rows are the root's entities
   * (an aggregate in the projection then counts per entity, as `.size()` does).
   */
  groupBy?: IRExpression[];
  /** The group filter of a grouped select (`.having(…)`), over keys and aggregates. */
  having?: IRExpression;
  /**
   * Paths that end at the same node (fields named alike with `.as('x')`), each group two or more
   * expressions of the projection or the nodes of its nested selects. A row is an instance and one
   * node every path of a group reaches; an instance without such a node is left out.
   */
  shared?: IRExpression[][];
  /**
   * The features beyond the baseline this query uses (`queries/queryFeatures.ts`). A store that
   * reads the IR and does not support one of them must refuse the query rather than answer it
   * without that part. Absent or empty = baseline only.
   */
  requires?: QueryFeature[];
};

/**
 * A query whose answer is a boolean.
 *
 * Carries a pattern and nothing else. There is no `projection`, `orderBy`,
 * `limit` or `offset`: each of those shapes or windows a *solution sequence*, and
 * an ask has none — so rather than being ignored during conversion, or guarded
 * against, they are unrepresentable.
 *
 * `root` is **optional**. Absent means no `rdf:type` constraint at all — "does a
 * node with this IRI exist", under any shape or none — which lowers to
 * `ASK { <iri> ?p ?o }`. A rootless ask carries no `patterns` or `where`, since
 * both reference properties and a property is only resolvable through a shape.
 */
export type IRAskQuery = {
  kind: 'ask';
  root?: IRShapeScanPattern;
  patterns: IRGraphPattern[];
  where?: IRExpression;
  subjectId?: string;
  subjectIds?: string[];
  /**
   * The graphs the read is restricted to (`.from()`), as the caller named them, portable names
   * included; the store expands them before compiling. Absent = the default graph.
   */
  graphs?: string[];
};

/**
 * A query whose answer is a single number: how many instances of a shape match.
 *
 * Like {@link IRAskQuery}, it carries a **pattern and nothing else**. There is no
 * `projection`, `orderBy`, `limit` or `offset`: each of those shapes or windows a
 * *solution sequence*, and a count has none — the number it answers is a property
 * of the whole match set. So rather than being ignored during conversion, or
 * guarded against, they are unrepresentable.
 *
 * That is the entire reason this is a distinct IR kind and not a flag on
 * {@link IRSelectQuery}: a count of a windowed query is meaningless, and a type
 * that cannot hold the window cannot half-drop it.
 *
 * `root` is **required**, unlike an ask's. A shapeless count would count every
 * node in the store, which is never what a caller means.
 */
export type IRCountQuery = {
  kind: 'count';
  root: IRShapeScanPattern;
  patterns: IRGraphPattern[];
  where?: IRExpression;
  subjectId?: string;
  subjectIds?: string[];
  /**
   * The variable the `COUNT` is bound to (`(COUNT(DISTINCT ?a0) AS ?count)`).
   * Carried in the IR rather than hardcoded in two places so lowering and result
   * mapping cannot disagree about it.
   */
  alias: IRAlias;
  /**
   * The graphs the read is restricted to (`.from()`), as the caller named them, portable names
   * included; the store expands them before compiling. Absent = the default graph.
   */
  graphs?: string[];
};

export type IRProjectionItem = {
  alias: IRAlias;
  expression: IRExpression;
  /**
   * The nested select a computed value belongs to, by the alias of its members: the result carries
   * the value on each of them. Absent for a value of the root, and for a path, which names its node.
   */
  scope?: IRAlias;
};

export type IROrderByItem = {
  expression: IRExpression;
  direction: IRDirection;
};

export type IRResultMapEntry = {
  key: string;
  alias: IRAlias;
};

export type IRGraphPattern =
  | IRShapeScanPattern
  | IRTraversePattern
  | IRJoinPattern
  | IROptionalPattern
  | IRUnionPattern
  | IRExistsPattern
  | IRMinusPattern;

export type IRShapeScanPattern = {
  kind: 'shape_scan';
  shape: string;
  alias: IRAlias;
};

export type IRTraversePattern = {
  kind: 'traverse';
  from: IRAlias;
  to: IRAlias;
  property: string;
  pathExpr?: PathExpr;
  filter?: IRExpression;
  /**
   * The traversals `filter` reads, from this pattern's node or from one of an enclosing scope
   * (`d.shops.where((s) => s.location.within(d.region.boundary))`). They belong to the filter: a
   * node without them is not left out for that, and they bind nothing outside it.
   */
  filterPatterns?: IRTraversePattern[];
  maxCount?: number;
  /**
   * The step to a node the query knows by itself (a query context): `to` is this node when it is an
   * instance of `shape`, else no node. `property` is `<shape>/$node`.
   */
  node?: string;
  shape?: string;
  /** The key the members have in the result, when the select named it (`{buddies: p.friends.select(…)}`). */
  resultKey?: string;
  /**
   * Inner LIMIT/OFFSET/ORDER BY for a nested select on this traversal's
   * related collection. When set, the root→child traverse is wrapped in a
   * SPARQL sub-SELECT to bound the collection per parent. Only valid when the
   * outer query targets a single root subject (enforced in irToAlgebra).
   */
  innerLimit?: number;
  innerOffset?: number;
  innerOrderBy?: IRInnerOrderBy[];
};

export type IRInnerOrderBy = {
  property: string;
  direction: IRDirection;
};

export type IRJoinPattern = {
  kind: 'join';
  patterns: IRGraphPattern[];
};

export type IROptionalPattern = {
  kind: 'optional';
  pattern: IRGraphPattern;
};

export type IRUnionPattern = {
  kind: 'union';
  branches: IRGraphPattern[];
};

export type IRExistsPattern = {
  kind: 'exists';
  pattern: IRGraphPattern;
};

export type IRMinusPattern = {
  kind: 'minus';
  pattern: IRGraphPattern;
  filter?: IRExpression;
};

export type IRExpression =
  | IRLiteralExpression
  | IRReferenceExpression
  | IRAliasExpression
  | IRPropertyExpression
  | IRBinaryExpression
  | IRLogicalExpression
  | IRNotExpression
  | IRFunctionExpression
  | IRAggregateExpression
  | IREntityAggregateExpression
  | IRExistsExpression
  | IRInExpression;

/**
 * Membership test — `value IN (…)` / `NOT IN (…)`.
 * `source` is forward-shaped: today only the explicit-`list` arm exists (Rung 1);
 * a `{query}` arm (Rung 2 — membership against a subquery, lowering to EXISTS)
 * can be added without changing the node's identity or the `oneOf`/`notOneOf` DSL.
 */
export type IRInExpression = {
  kind: 'in_expr';
  negated: boolean;
  value: IRExpression;
  source: {list: IRExpression[]};
};

export type IRLiteralExpression = {
  kind: 'literal_expr';
  /**
   * `Date` is admitted alongside `IRValue`: a temporal comparison has to reach the
   * SPARQL layer still knowing it is temporal, or the literal is emitted untyped
   * and never equals the `^^xsd:dateTime` term the mutation side writes.
   */
  value: IRValue | Date;
  /**
   * The datatype of a literal JavaScript has no value for (a `TypedLiteral`); `value` is then its
   * lexical form. Absent for every other literal, which is typed from its JavaScript value.
   */
  datatype?: string;
};

export type IRReferenceExpression = {
  kind: 'reference_expr';
  /** The referenced node IRI. Optional only while a `contextName` is unresolved. */
  value?: string;
  /**
   * A query-context reference (`{@ctx}` on the wire). When set, `value` is filled
   * by `lower()` from the live context map — resolved or thrown there, never baked
   * at build time. Absent for a plain node reference.
   */
  contextName?: string;
};

export type IRAliasExpression = {
  kind: 'alias_expr';
  alias: IRAlias;
};

export type IRPropertyExpression = {
  kind: 'property_expr';
  sourceAlias: IRAlias;
  property: string;
  pathExpr?: import('../paths/PropertyPathExpr.js').PathExpr;
  maxCount?: number;
  /**
   * The property is a list (`list: true`): its value is an `rdf:List`, and a projection of it
   * reads the members in list order. Set on a projected path, as `maxCount`.
   */
  list?: true;
};

export type IRBinaryOperator =
  | '='
  | '!='
  | '>'
  | '>='
  | '<'
  | '<='
  | '+'
  | '-'
  | '*'
  | '/';

export type IRBinaryExpression = {
  kind: 'binary_expr';
  operator: IRBinaryOperator;
  left: IRExpression;
  right: IRExpression;
};

export type IRLogicalOperator = 'and' | 'or';

export type IRLogicalExpression = {
  kind: 'logical_expr';
  operator: IRLogicalOperator;
  expressions: IRExpression[];
};

export type IRNotExpression = {
  kind: 'not_expr';
  expression: IRExpression;
};

export type IRFunctionExpression = {
  kind: 'function_expr';
  name: string;
  args: IRExpression[];
};

/**
 * An aggregate over the rows of a group (a grouped select's group, or each root entity's rows).
 * A `count` always counts **distinct** values: the values of one subject and property are a set
 * in RDF, and a select that joins two multi-valued paths yields their cross product, so counting
 * rows would multiply each count by the other path's size.
 */
export type IRAggregateExpression = {
  kind: 'aggregate_expr';
  /** A built-in aggregate, or a query extension's (`geo.aggUnion`). */
  name: 'count' | 'sum' | 'avg' | 'min' | 'max' | `${string}.${string}`;
  args: IRExpression[];
};

/**
 * An aggregate over one entity's own values, as a value of that entity: `p.friends.size()` in a
 * condition, a computed value or a sort key, or beside a field that reads the same relation. It
 * is computed apart from the query's rows, so no filter or field of the query changes it.
 */
export type IREntityAggregateExpression = {
  kind: 'entity_aggregate_expr';
  /** The entity it is computed for. */
  entity: IRAlias;
  /** Nodes around the entity that a filter in `patterns` reads: the value is one for each of them too. */
  around?: IRAlias[];
  /** Names the value: unique in the query. */
  alias: IRAlias;
  aggregate: IRAggregateExpression;
  /** The traversals from `entity` to what the aggregate reads; read by it alone. */
  patterns: IRTraversePattern[];
};

export type IRExistsExpression = {
  kind: 'exists_expr';
  pattern: IRGraphPattern;
  /**
   * The node the filter is a condition on. The traversals of `pattern` that lead to it are the
   * quantified path; the others only read what the filter needs, and may be missing.
   */
  member?: IRAlias;
  filter?: IRExpression;
};

export type IRCreateMutation = {
  kind: 'create';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  data: IRNodeData;
};

export type IRTraversalPattern = {
  from: string;       // source alias
  property: string;   // property IRI
  to: string;         // target alias
  /** A node known by itself, and the shape it is read as (see {@link IRTraversePattern}). */
  node?: string;
  shape?: string;
};

export type IRUpdateMutation = {
  kind: 'update';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  /**
   * The graphs an existing subject may live in (its shape's routed read set), when there are
   * several: the mutation runs in the one that holds the subject, found inside the same update.
   * Set by the store from its graph routing; never carried in DSL-JSON.
   */
  writeGraphs?: string[];
  id: string;
  data: IRNodeData;
  traversalPatterns?: IRTraversalPattern[];
};

/**
 * Create-or-replace against a known id, in one request.
 *
 * Structurally identical to {@link IRUpdateMutation} — it lowers through the same
 * DELETE/INSERT/WHERE body — and differs in two triples: upsert asserts
 * `?id rdf:type <targetClass>` in the INSERT, and its WHERE does not require the node's type
 * (an update's does, so an update of an absent id writes nothing). It is a distinct IR kind
 * rather than a flag on the update mutation so that a consumer which does not know about
 * upsert fails loudly, instead of quietly writing nothing and reporting success.
 */
export type IRUpsertMutation = {
  kind: 'upsert';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  /**
   * The graphs an existing subject may live in (its shape's routed read set), when there are
   * several: the mutation runs in the one that holds the subject, found inside the same update.
   * Set by the store from its graph routing; never carried in DSL-JSON.
   */
  writeGraphs?: string[];
  id: string;
  data: IRNodeData;
  traversalPatterns?: IRTraversalPattern[];
};

export type IRDeleteMutation = {
  kind: 'delete';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  /**
   * The graphs an existing subject may live in (its shape's routed read set), when there are
   * several: the mutation runs in the one that holds the subject, found inside the same update.
   * Set by the store from its graph routing; never carried in DSL-JSON.
   */
  writeGraphs?: string[];
  ids: NodeReferenceValue[];
  /**
   * Delete only each subject's own description: its triples, its blank values and its owned
   * subtree, but not the links other nodes hold to it (`?s ?p <id>`). Used by the one-time
   * cleanup of shapes that moved to their shape graph; carried in DSL-JSON as the delete's
   * `keepIncoming` field. A store that builds its own deletes from the IR must honour it or
   * refuse the delete.
   */
  keepIncoming?: boolean;
};

/**
 * A shapeless delete (`Shape.delete(ids)` on the base class): every triple whose subject is one of
 * `ids`, and every triple that links to one of them, in every data graph of the dataset: the
 * default graph and each named graph (never by way of `graphs.union`), but never the graph
 * registry or a graph it records as a shapes or ontology graph. No shape, so no type guard, no
 * blank-value or owned cascade.
 */
export type IRDeleteShapelessMutation = {
  kind: 'delete_shapeless';
  ids: NodeReferenceValue[];
  /** Delete only the subjects' own triples, not the links into them; carried as `keepIncoming`. */
  keepIncoming?: boolean;
};

export type IRDeleteAllMutation = {
  kind: 'delete_all';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  /**
   * The graphs an existing subject may live in (its shape's routed read set), when there are
   * several: the mutation runs in the one that holds the subject, found inside the same update.
   * Set by the store from its graph routing; never carried in DSL-JSON.
   */
  writeGraphs?: string[];
};

export type IRDeleteWhereMutation = {
  kind: 'delete_where';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  /**
   * The graphs an existing subject may live in (its shape's routed read set), when there are
   * several: the mutation runs in the one that holds the subject, found inside the same update.
   * Set by the store from its graph routing; never carried in DSL-JSON.
   */
  writeGraphs?: string[];
  where: IRExpression;
  wherePatterns: IRGraphPattern[];
};

export type IRUpdateWhereMutation = {
  kind: 'update_where';
  shape: string;
  /**
   * The named graph the mutation writes (`.into()`, or set by the store from its graph routing);
   * absent = the default graph. Never carried in DSL-JSON: a receiving process derives it.
   */
  graph?: string;
  /**
   * The graphs an existing subject may live in (its shape's routed read set), when there are
   * several: the mutation runs in the one that holds the subject, found inside the same update.
   * Set by the store from its graph routing; never carried in DSL-JSON.
   */
  writeGraphs?: string[];
  data: IRNodeData;
  where?: IRExpression;
  wherePatterns?: IRGraphPattern[];
  traversalPatterns?: IRTraversalPattern[];
};

export type IRNodeData = {
  shape: string;
  fields: IRFieldUpdate[];
  id?: string;
};

export type IRFieldUpdate = {
  property: string;
  value: IRFieldValue;
};

export type IRSetModificationValue = {
  add?: IRFieldValue[];
  remove?: NodeReferenceValue[];
};

export type IRFieldValue =
  | IRValue
  | Date
  | TypedLiteral
  | NodeReferenceValue
  | IRNodeData
  | IRSetModificationValue
  | IRFieldValue[]
  | IRExpression
  | undefined;

// ---------------------------------------------------------------------------
// Store result types
// ---------------------------------------------------------------------------
// These types describe what an IDataset implementation should return.
// The calling layer (LinkedStorage via queryDispatch) threads the precise
// DSL-level TypeScript result type back to the caller, so the store
// only needs to produce data that satisfies these structural contracts.
// ---------------------------------------------------------------------------

/**
 * A single result row — an object with a node id and dynamic fields.
 * Used in select and create results.
 */
export type ResultRow = {id: string; [key: string]: ResultFieldValue};

/**
 * Possible field values in a select or create result row.
 */
export type ResultFieldValue =
  | string
  | number
  | boolean
  | Date
  | TypedLiteral
  | null
  | undefined
  | ResultRow
  | ResultRow[]
  | string[]
  | number[]
  | boolean[]
  | Date[]
  | TypedLiteral[];

/**
 * What a select (`IDataset.readQuery`) should return.
 *
 * - Array of rows for multi-result queries (the default).
 * - A single row when `query.singleResult` is true (`.one()` or subject-targeted query).
 * - `null` when `singleResult` is true and the target node doesn't exist.
 */
export type SelectResult = ResultRow[] | ResultRow | null;

/**
 * What `createQuery` should return.
 *
 * A single row with the generated `id` and the created field values.
 * Nested creates appear as nested `ResultRow` objects (with their own ids).
 * Array fields (e.g. friends) appear as `ResultRow[]`.
 */
export type CreateResult = ResultRow;

/**
 * When a set property is fully overwritten, the result contains `updatedTo`
 * with the new complete set of values.
 */
export type SetOverwriteResult = {updatedTo: ResultRow[]};

/**
 * When a set property is incrementally modified with `{add, remove}`,
 * the result contains the added and removed entries.
 */
export type SetModificationResult = {added: ResultRow[]; removed: ResultRow[]};

/**
 * Possible field values in an update result row.
 * Extends `ResultFieldValue` with set modification shapes.
 */
export type UpdateFieldValue =
  | ResultFieldValue
  | SetOverwriteResult
  | SetModificationResult;

/**
 * What `updateQuery` should return.
 *
 * A single row with the target node's `id` and only the changed fields.
 * Fields not included in the update are omitted (not returned).
 *
 * Field value shapes depend on the type of update:
 * - Literal fields: the new value (string, number, boolean, Date).
 * - Single object fields: a `ResultRow` with the referenced/created node.
 * - Set overwrite (passing an array): `{updatedTo: ResultRow[]}`.
 * - Set add/remove (passing `{add, remove}`): `{added: ResultRow[], removed: ResultRow[]}`.
 * - Unset single field (passing `undefined` or `null`): field is `undefined`.
 * - Unset multi-value field (passing `undefined`): empty array `[]`.
 */
export type UpdateResult = {id: string; [key: string]: UpdateFieldValue};

// ---------------------------------------------------------------------------
// Graph queries: whole-graph operations (`IDataset.graphQuery`)
// ---------------------------------------------------------------------------

/**
 * The kinds of graph query. Each is one operation on a whole named graph and its record in the
 * graph registry (`graphs.registry`), applied by a store in one transaction.
 */
export type GraphQueryKind = 'graph_create' | 'graph_replace' | 'graph_patch' | 'graph_drop';

/** A graph body as RDF text. */
export interface GraphContent {
  mediaType: 'text/turtle' | 'application/n-triples';
  text: string;
}

/**
 * A graph query: what the graph statics (`NamedGraph`, `OntologyGraph`, …) send to
 * `IDataset.graphQuery`. Plain data, so it is its own wire form (see `parseGraphQuery`) and needs
 * no lowering.
 */
export interface GraphQuery {
  kind: GraphQueryKind;
  /** The graph IRI. */
  graph: string;
  /** The class IRI of the graph's record, from the static's receiver (`OntologyGraph` → `core:OntologyGraph`). */
  recordClass: string;
  /** The record class's own fields (`{package, version}`); the automatic fields are never passed. */
  record?: Record<string, unknown>;
  /** The body, for `graph_create` and `graph_replace`. */
  content?: GraphContent;
  /** The change, for `graph_patch`. */
  patch?: {insert?: GraphContent; delete?: GraphContent};
  /** A hash the caller computed (for instance a file's new hash); otherwise the store hashes the content. */
  contentHash?: string;
}

/** What a store answers a graph query with. */
export interface GraphResult {
  graph: string;
  /** The record's content hash after the query (absent after a drop). */
  contentHash?: string;
  /** The record's load time after the query, ISO `xsd:dateTime`. */
  modified?: string;
  /**
   * Whether the query wrote anything: the graph's body, or its record's fields (a record-only
   * update that sets a field, such as `feedsHierarchy`, is a change); false only for an update
   * with neither a body nor a field.
   */
  changed: boolean;
}
