import type {
  IRSelectQuery,
  IRAskQuery,
  IRCountQuery,
  IRCreateMutation,
  IRUpdateMutation,
  IRUpsertMutation,
  IRDeleteMutation,
  IRDeleteAllMutation,
  IRDeleteWhereMutation,
  IRDeleteShapelessMutation,
  IRUpdateWhereMutation,
  IRGraphPattern,
  IRAggregateExpression,
  IREntityAggregateExpression,
  IRProjectionItem,
  IRExpression,
  IRTraversalPattern,
  IRFieldValue,
  IRNodeData,
  IRSetModificationValue,
  IRTraversePattern,
  IRPropertyExpression,
} from '../queries/IntermediateRepresentation.js';
import {RegistryCache} from '../utils/registryCache.js';
import {ontologyHierarchyVersion, subClassesOf, superClassesOf} from '../ontology/classHierarchy.js';
import {findPropertyShapeById, getPropertyShapes, knownNodeStepOf, matchedShapeOf, propertyLabelOf} from '../shapes/nodeShapeData.js';
import type {NodeShapeData, PropertyShapeData} from '../shapes/nodeShapeData.js';
import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {pathExprToSparql, collectPathUris} from '../paths/pathExprToSparql.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';
import type {
  SparqlSelectPlan,
  SparqlAskPlan,
  SparqlInsertDataPlan,
  SparqlDeleteInsertPlan,
  SparqlAlgebraNode,
  SparqlBGP,
  SparqlTriple,
  SparqlTerm,
  SparqlExpression,
  SparqlProjectionItem,
  SparqlOrderCondition,
  SparqlAggregateBinding,
  SparqlAggregateExpr,
  SparqlLeftJoin,
  SparqlFilter,
  SparqlGraphTriples,
} from './SparqlAlgebra.js';
import {type SparqlCompileOptions, assertSafeIri, generateEntityUri, listCellVars} from './sparqlUtils.js';
import {VariableNames, projectedNames as nameProjection} from './variableNames.js';
import {comparesConditions, isCondition, projectedEntityAliases} from '../queries/IRProjection.js';
import {referringGraphsForShape, sortGraphSet, type ShapeGraphRouting} from '../utils/graphRouting.js';
import {
  selectPlanToSparql,
  askPlanToSparql,
  insertDataPlanToSparql,
  deleteInsertPlanToSparql,
} from './algebraToString.js';
import {rdf} from '../ontologies/rdf.js';
import {shacl} from '../ontologies/shacl.js';
import {xsd} from '../ontologies/xsd.js';
import {getSimplePathId} from '../paths/normalizePropertyPath.js';
import {listFieldValue} from '../queries/listValues.js';
import {
  attachCatalog,
  catalogOf,
  getActiveShapeCatalog,
  getAllNodeShapes,
  getNodeShape,
  getShapeClass,
  getSubShapes,
  getTargetClassId,
  isSubShapeOf,
  withShapeCatalog,
} from '../utils/ShapeClass.js';
import {UnresolvedContextError} from '../queries/QueryContext.js';
import {containsAggregate as irContainsAggregate} from '../queries/irExpressions.js';
import {
  aliasOf,
  scopeAlgebraToGraphs,
  scopeMutationWhere,
  type MutationSubjectGraph,
  type ReadGraphScope,
} from './graphScope.js';
import {graphs} from '../ontologies/graphs.js';
import {coreOntology} from '../ontologies/linked-core.js';
import {GraphQueryError} from '../queries/graphQuery.js';
import {isLiteralObject, isTypedLiteral} from '../extensions/TypedLiteral.js';
import {extensionDatatype} from '../extensions/queryExtensions.js';

// The `*ToAlgebra` / `*ToSparql` exports compile in the catalog the IR was lowered in (its
// non-enumerable `catalog` field). An IR without one — built by hand, or copied with a spread,
// which drops the field — compiles in the active catalog, or globally outside any scope.

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RDF_TYPE = rdf.type.id;
const RDF_NIL = rdf.nil.id;
const XSD_DATETIME = xsd.dateTime.id;
const XSD_DATE = xsd.date.id;
const XSD_TIME = xsd.time.id;
const XSD_BOOLEAN = xsd.boolean.id;
const XSD_INTEGER = xsd.integer.id;
const XSD_DOUBLE = xsd.double.id;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * The IRI terms of triples (subjects, objects, ids of mutations and `.for()` targets) are built
 * here, so this is where a blank-node label used as an id is refused: `_:b0` is SPARQL /
 * N-Triples blank-node syntax, never an IRI (an IRI scheme starts with a letter). Filter
 * expressions build their IRIs separately (`iri_expr`) and are not checked.
 */
function iriTerm(value: string): SparqlTerm {
  if (typeof value === 'string' && value.startsWith('_:')) {
    throw new Error(
      `${JSON.stringify(value)} is a blank-node label, not an IRI. A blank node has no id to ` +
        `address it by: it cannot be linked, updated with update().for() or deleted by id. ` +
        `Change it through the property that holds it (replace or unset that property, or ` +
        `delete its owner).`,
    );
  }
  return {kind: 'iri', value};
}

function varTerm(name: string): SparqlTerm {
  return {kind: 'variable', name};
}

/** The node of an alias in a triple: its variable, or its IRI when the query knows it by itself. */
const nodeTerm = (alias: string, nodes: ReadonlyMap<string, string>): SparqlTerm => {
  const node = nodes.get(alias);
  return node === undefined ? varTerm(alias) : {...iriTerm(node), known: alias} as SparqlTerm;
};

function literalTerm(value: string, datatype?: string): SparqlTerm {
  if (datatype) {
    return {kind: 'literal', value, datatype};
  }
  return {kind: 'literal', value};
}

function tripleOf(
  subject: SparqlTerm,
  predicate: SparqlTerm,
  object: SparqlTerm,
): SparqlTriple {
  return {subject, predicate, object};
}

/**
 * Resolve the shape a query scans to the IRI written and matched as its `rdf:type`.
 *
 * That IRI is the shape's declared `targetClass` — a node in its own right, which in
 * a real dataset carries `rdf:type rdfs:Class`. `targetClass` is read off the shape
 * *class*, so JavaScript static inheritance already walks the superclass chain: a
 * subclass that declares none inherits its parent's.
 *
 * A temporary (`linked://tmp/`) targetClass is honoured like any other. It is a real,
 * separate node — just one whose IRI has not been finalised — and it round-trips
 * consistently through both the scan and the create side.
 *
 * **A shape with no targetClass anywhere in its chain throws.** It used to fall back
 * to the shape's *own* IRI, which typed instances as the shape that describes them —
 * conflating a class with its description, and silently disagreeing with the declared
 * `targetClass` whenever that was still temporary.
 */
function resolveShapeScanIri(shapeId: string): string {
  // `getTargetClassId` reads the METAMODEL registry as well as the class registry, and
  // walks `extends` for a data-only shape — reading only `getShapeClass(...)` here made
  // `SelectBuilder.from(dataOnlyIri)` resolve, build an IR, and then die at this line.
  const targetClassId = getTargetClassId(shapeId);
  if (!targetClassId) {
    throw new Error(
      `Cannot resolve an rdf:type for shape "${shapeId}": no targetClass is declared ` +
      'on it or on any shape it extends. Declare one — `static targetClass = ' +
      "{id: 'https://example.org/Person'}` — pointing at the class node instances are " +
      'typed with. The shape\'s own IRI is not a substitute: it identifies the ' +
      'description, not the class being described.',
    );
  }
  return targetClassId;
}

/**
 * Resolve a SHACL property-shape id to the predicate term used in a triple.
 *
 * - Simple single-IRI path → `{kind:'iri'}` (byte-for-byte unchanged behaviour).
 * - Structured path (sequence / inverse / alternative / …) → `{kind:'path'}` built from the property
 *   shape's `sh:path`, reusing the same `pathExprToSparql` / `collectPathUris` machinery as the
 *   inline-`pathExpr` branches. Without this, structured named-property paths collapsed to a shadow IRI
 *   that matched nothing.
 * - No matching property shape at all → `{kind:'iri'}` of the id as given (nothing
 *   better is knowable; the caller passed an id no registered shape declares).
 */
// Memoizes resolved predicate terms across the many call sites that resolve the
// same property. One map per catalog; the global one is rebuilt when the registry
// version moves. Only successful resolutions are cached — a not-found fallback is never
// stored, so a predicate resolved before its shape registers can still resolve
// correctly afterwards.
const predicateTermCache = new RegistryCache<string, SparqlTerm>();

/**
 * The `sh:datatype` declared for a property, if any. Lets the serializer emit the
 * term the shape asks for rather than one inferred from the JavaScript value: a
 * numeric property gets the numeric type it declares, and an `xsd:date` /
 * `xsd:time` property its own lexical form instead of a full timestamp.
 */
function resolvePropertyDatatype(propertyId: string): string | undefined {
  return findPropertyShapeById(propertyId)?.datatype?.id;
}

function resolvePropertyPredicateTerm(propertyId: string): SparqlTerm {
  const cache = predicateTermCache.get();
  const cached = cache.get(propertyId);
  if (cached) return cached;

  const propertyShape = findPropertyShapeById(propertyId);
  if (propertyShape) {
    const simplePathId = getSimplePathId(propertyShape.path);
    let term: SparqlTerm;
    if (simplePathId !== null) {
      // Simple single-IRI path: the declared `sh:path` IS the predicate. There is
      // no fallback to the property shape's own IRI — that identifies the
      // *description* of the property, not the property itself.
      term = iriTerm(simplePathId);
    } else {
      // Structured sh:path — emit a property-path predicate instead of a shadow IRI.
      term = {
        kind: 'path',
        value: pathExprToSparql(propertyShape.path),
        uris: collectPathUris(propertyShape.path),
      };
    }
    cache.set(propertyId, term);
    return term;
  }
  return iriTerm(propertyId);
}

/**
 * Resolve the predicate term for a traversal/property node: a structured
 * property-path when an explicit `pathExpr` is present, otherwise the
 * registry-resolved predicate for `property`. Centralizes the invariant that
 * these two branches stay in lockstep across every triple-building site.
 */
function buildPredicateTerm(spec: {pathExpr?: PathExpr; property: string}): SparqlTerm {
  return spec.pathExpr
    ? {
        kind: 'path',
        value: pathExprToSparql(spec.pathExpr),
        uris: collectPathUris(spec.pathExpr),
      }
    : resolvePropertyPredicateTerm(spec.property);
}


/**
 * The triple that binds `object` as a value of a step from `subject`. The step to every node of a
 * shape (`Shop.match(…)`), or to a node known by itself (a query context), follows no link: its
 * triple says what the node is, not how it is reached.
 */
function stepTriple(subject: SparqlTerm, step: {pathExpr?: PathExpr; property: string}, object: SparqlTerm): SparqlTriple {
  const matched = matchedShapeOf(step.property) ?? knownNodeStepOf(step.property)?.shape;
  return matched === undefined
    ? tripleOf(subject, buildPredicateTerm(step), object)
    : tripleOf(object, iriTerm(RDF_TYPE), iriTerm(resolveShapeScanIri(matched)));
}

const IR_EXPRESSION_KINDS = new Set([
  'literal_expr', 'property_expr', 'binary_expr', 'logical_expr',
  'not_expr', 'function_expr', 'aggregate_expr', 'reference_expr',
  'alias_expr', 'exists_expr', 'in_expr', 'entity_aggregate_expr',
]);

export function isIRExpression(value: unknown): value is IRExpression {
  return !!value && typeof value === 'object' && 'kind' in value &&
    typeof (value as {kind: unknown}).kind === 'string' &&
    IR_EXPRESSION_KINDS.has((value as {kind: string}).kind);
}

/**
 * Wrap a single node in a LeftJoin, making `right` optional relative to `left`.
 */
function wrapOptional(
  left: SparqlAlgebraNode,
  right: SparqlAlgebraNode,
): SparqlLeftJoin {
  return {type: 'left_join', left, right};
}

/**
 * Join two algebra nodes. If left is null, returns right.
 */
function joinNodes(
  left: SparqlAlgebraNode | null,
  right: SparqlAlgebraNode,
): SparqlAlgebraNode {
  if (!left) return right;
  return {type: 'join', left, right};
}

/** `rdf:rest*`: from a list node to each of its cells (itself included), and `rdf:nil`. */
const REST_STAR: SparqlTerm = {
  kind: 'path',
  value: pathExprToSparql({zeroOrMore: {id: rdf.rest.id}}),
  uris: [rdf.rest.id],
};

/**
 * The cells of the list bound to `headVar` (a projected list property, `list: true`): every
 * cell with its `rdf:first` and `rdf:rest` (each OPTIONAL, so a malformed cell is still seen),
 * bound to {@link listCellVars} of the head variable; the result mapper puts the members in order
 * from them. Blank-node and IRI cells are read alike. It is joined only where the head is bound.
 */
function listCellsBlock(headVar: string): SparqlAlgebraNode {
  const vars = listCellVars(headVar);
  const cell = varTerm(vars.cell);
  let cells: SparqlAlgebraNode = {type: 'bgp', triples: [tripleOf(varTerm(headVar), REST_STAR, cell)]};
  cells = wrapOptional(cells, {type: 'bgp', triples: [tripleOf(cell, iriTerm(rdf.first.id), varTerm(vars.first))]});
  cells = wrapOptional(cells, {type: 'bgp', triples: [tripleOf(cell, iriTerm(rdf.rest.id), varTerm(vars.rest))]});
  return cells;
}

/** The head variable of a property triple that binds a projected list, or undefined. */
function listHead(triple: SparqlTriple, registry: VariableRegistry): string | undefined {
  return triple.object.kind === 'variable' && registry.isList(triple.object.name) ? triple.object.name : undefined;
}

/**
 * The OPTIONAL block of a property triple. For a projected list property, the block also reads
 * the list's cells ({@link listCellsBlock}), whichever part of the query made the triple (the
 * projection, or an inline filter that reads the same path).
 */
function propertyBlock(triple: SparqlTriple, registry: VariableRegistry): SparqlAlgebraNode {
  const head: SparqlAlgebraNode = {type: 'bgp', triples: [triple]};
  const block = triple.object.kind === 'variable' && registry.block(triple.object.name);
  if (block) return block;
  const headVar = listHead(triple, registry);
  return headVar ? wrapOptional(head, listCellsBlock(headVar)) : head;
}

/**
 * `{ SELECT ?entity (COUNT(DISTINCT ?x) AS ?alias) WHERE { ?entity <path> ?x } GROUP BY ?entity }`:
 * an aggregate over an entity's own values, apart from the rows of the query. An entity without
 * any has no row in it.
 */
function entityAggregateBlock(expr: IREntityAggregateExpression, registry: VariableRegistry): SparqlAlgebraNode {
  const keys = [expr.entity, ...(expr.around ?? [])].filter((alias) => !registry.nodes.has(alias));
  const {subjects} = registry;
  const own = registry.part();
  const {values, expression} = aggregatedValues(
    expr, own, subjects && keys.includes(subjects.alias) ? {type: 'values', variable: subjects.alias, iris: subjects.iris} : null);
  return {
    type: 'subselect',
    projection: keys,
    expressions: [{alias: expr.alias, expression}],
    // A constant reads nothing and has one row.
    inner: values ?? {type: 'bgp', triples: []},
    groupBy: keys,
  };
}

/**
 * The aggregates an EXISTS reads of its member, in one sub-select that starts with `path`, the pattern
 * that binds the member: `{ SELECT ?a0 ?a1 (COUNT(DISTINCT ?a2) AS ?v) WHERE { ?a0 <friends> ?a1 .
 * OPTIONAL { ?a1 <friends> ?a2 } } GROUP BY ?a0 ?a1 }`. It stands first and projects the outer node, so
 * a store computes that node's members for each row. Anywhere else (in an OPTIONAL, or joined with a
 * triple) Jena computes it for the whole store, for every row. The rows of one aggregate repeat those of
 * the next, so a `sum` or an `avg` (which an envelope can hold) has a sub-select of its own.
 */
function memberAggregateBlock(
  aggregates: IREntityAggregateExpression[], path: SparqlAlgebraNode, keys: string[], registry: VariableRegistry,
): SparqlAlgebraNode {
  const block = (together: IREntityAggregateExpression[]): SparqlAlgebraNode => {
    let inner = path;
    // One source of names, so two properties with one label get two variables.
    const names = registry.part();
    const expressions = together.map((expr) => {
      const {values, expression} = aggregatedValues(expr, expr.patterns.length > 0 ? names.scope() : names, null);
      if (values) inner = wrapOptional(inner, values);
      return {alias: expr.alias, expression};
    });
    return {type: 'subselect', projection: keys, expressions, inner, groupBy: keys};
  };
  const repeats = ({aggregate}: IREntityAggregateExpression) => aggregate.name === 'sum' || aggregate.name === 'avg';
  const together = aggregates.filter((expr) => !repeats(expr));
  return [...(together.length > 0 ? [together] : []), ...aggregates.filter(repeats).map((expr) => [expr])]
    .map(block).reduce((left, right) => joinNodes(left, right));
}

/**
 * The pattern of the values an aggregate reads, joined to `start`, and the aggregate over them. `own` names
 * them; without a pattern, it had them all already or the aggregate reads none.
 */
function aggregatedValues(
  expr: IREntityAggregateExpression, own: VariableRegistry, start: SparqlAlgebraNode | null,
): {values: SparqlAlgebraNode | null; expression: SparqlExpression} {
  let inner = start;
  const filters: {filter: IRExpression; beyond: IRTraversePattern[]; compares: boolean}[] = [];
  for (const pattern of expr.patterns) {
    own.set(pattern.from, pattern.property, pattern.to);
    inner = joinNodes(inner, {type: 'bgp', triples: [buildTraverseTriple(pattern, own)]});
    if (!pattern.filter) continue;
    // One that compares nodes joins what it cannot hold without, as `filterBlockOf` does.
    const compares = [...freeAliases(pattern.filter)].some((alias) => alias !== pattern.to) || matchedShapeOf(pattern.property) !== undefined;
    filters.push({filter: pattern.filter, beyond: pattern.filterPatterns ?? [], compares});
  }
  const triples: SparqlTriple[] = [];
  for (const arg of expr.aggregate.args) processExpressionForProperties(arg, own, triples);
  for (const triple of triples) inner = joinNodes(inner, propertyBlock(triple, own));
  // What a filter reads limits the members, not the values counted of them.
  const ofFilters = own.scope();
  for (const {filter, beyond, compares} of filters) {
    inner = filterOn(inner!, filter, beyond, ofFilters, compares ? undefined : new Set());
  }
  return {values: inner, expression: convertExpression(expr.aggregate, own, [])};
}

function bindingKey(alias: string, property: string): string {
  return `${alias}::${property}`;
}

/**
 * Defense-in-depth: a `reference_expr` must arrive here with its
 * IRI already resolved (lowering's `resolveContextRefs` fills it from `contextName`). If it
 * didn't — an unresolved `{@ctx}` reaching the algebra through some path that bypassed
 * resolution — fail with a clear `UnresolvedContextError` instead of an opaque
 * `undefined.substring` crash deeper in URI formatting.
 */
function resolvedContextIri(iri: string | undefined, contextName?: string): string {
  if (iri === undefined) {
    throw new UnresolvedContextError(contextName ?? '<unknown>');
  }
  return iri;
}

function mergeKeySets(...sets: ReadonlySet<string>[]): Set<string> {
  const merged = new Set<string>();
  for (const set of sets) {
    for (const key of set) {
      merged.add(key);
    }
  }
  return merged;
}

function intersectKeySets(sets: ReadonlySet<string>[]): Set<string> {
  if (sets.length === 0) {
    return new Set<string>();
  }

  const [first, ...rest] = sets;
  const intersection = new Set(first);
  for (const value of intersection) {
    if (!rest.every((set) => set.has(value))) {
      intersection.delete(value);
    }
  }
  return intersection;
}

// ---------------------------------------------------------------------------
// Pattern helpers
// ---------------------------------------------------------------------------

/**
 * Recursively collects all traversal alias target variables from IR patterns.
 * Used to ensure traversal aliases appear in the SELECT projection for result grouping.
 */
function collectTraversalAliases(patterns: IRGraphPattern[]): string[] {
  const aliases: string[] = [];
  for (const p of patterns) {
    if (p.kind === 'traverse') {
      aliases.push(p.to);
    } else if (p.kind === 'join') {
      aliases.push(...collectTraversalAliases(p.patterns));
    } else if (p.kind === 'optional') {
      aliases.push(...collectTraversalAliases([p.pattern]));
    } else if (p.kind === 'union') {
      for (const branch of p.branches) {
        aliases.push(...collectTraversalAliases([branch]));
      }
    }
  }
  return aliases;
}

function buildTraverseTriple(pattern: IRTraversePattern, registry: VariableRegistry): SparqlTriple {
  return stepTriple(registry.term(pattern.from), pattern, registry.term(pattern.to));
}

function collectTraversePatternsInOrder(
  patterns: IRGraphPattern[],
  out: IRTraversePattern[] = [],
): IRTraversePattern[] {
  for (const pattern of patterns) {
    switch (pattern.kind) {
      case 'traverse':
        out.push(pattern);
        break;
      case 'join':
        collectTraversePatternsInOrder(pattern.patterns, out);
        break;
      case 'optional':
      case 'exists':
        collectTraversePatternsInOrder([pattern.pattern], out);
        break;
      case 'union':
        for (const branch of pattern.branches) {
          collectTraversePatternsInOrder([branch], out);
        }
        break;
      case 'shape_scan':
      case 'minus':
        break;
    }
  }
  return out;
}

/**
 * The traversals the projection reads, computed values included (`p.bestFriend.name.strlen()`): a
 * projection keeps every instance, so they are OPTIONAL. In a grouped select too: a member without
 * the path is still a member of its group, and is still counted by `Expr.count()`.
 */
function collectDirectProjectionAliases(
  query: IRSelectQuery,
  rootAlias: string,
): Set<string> {
  const grouped = !!query.groupBy && query.groupBy.length > 0;
  const aliases = new Set<string>();
  for (const item of query.projection) {
    // What a computed value or an aggregate reads is optional too: an instance without it is kept.
    collectExpressionAliases(item.expression, aliases);
    if (item.scope !== undefined) aliases.add(item.scope);
  }
  aliases.delete(rootAlias);
  return aliases;
}

function collectExpressionAliases(
  expr: IRExpression,
  aliases: Set<string>,
): void {
  switch (expr.kind) {
    case 'property_expr':
      aliases.add(expr.sourceAlias);
      break;
    case 'alias_expr':
      aliases.add(expr.alias);
      break;
    case 'binary_expr':
      collectExpressionAliases(expr.left, aliases);
      collectExpressionAliases(expr.right, aliases);
      break;
    case 'in_expr':
      collectExpressionAliases(expr.value, aliases);
      for (const el of expr.source.list) collectExpressionAliases(el, aliases);
      break;
    case 'logical_expr':
      for (const sub of expr.expressions) {
        collectExpressionAliases(sub, aliases);
      }
      break;
    case 'not_expr':
      collectExpressionAliases(expr.expression, aliases);
      break;
    case 'function_expr':
    case 'aggregate_expr':
      for (const arg of expr.args) {
        collectExpressionAliases(arg, aliases);
      }
      break;
    case 'entity_aggregate_expr':
      aliases.add(expr.entity);
      break;
    case 'exists_expr':
      if (expr.filter) {
        collectExpressionAliases(expr.filter, aliases);
      }
      break;
    case 'literal_expr':
    case 'reference_expr':
      break;
  }
}

function markAliasAndAncestors(
  alias: string,
  traversePatternMap: ReadonlyMap<string, IRTraversePattern>,
  target: Set<string>,
): void {
  let currentAlias: string | undefined = alias;
  while (currentAlias && traversePatternMap.has(currentAlias)) {
    if (target.has(currentAlias)) {
      return;
    }
    target.add(currentAlias);
    currentAlias = traversePatternMap.get(currentAlias)?.from;
  }
}

// ---------------------------------------------------------------------------
// Variable Registry
// ---------------------------------------------------------------------------

/**
 * Maps (alias, property) → SPARQL variable name.
 * Used to deduplicate variables across traverse and property_expr nodes.
 */
class VariableRegistry {
  private map = new Map<string, string>();
  private entries: {alias: string; property: string; variable: string}[] = [];
  private lists = new Set<string>();
  /** A nested scope's: the registry around it, and which aliases' bindings are the scope's own. */
  private around?: {registry: VariableRegistry; own: (alias: string) => boolean};

  /**
   * A registry for a part whose variables the rest of the query does not see (an inline filter's block).
   * A property of an alias in `own` gets a variable of the part's own, bound inside it: what the query
   * projects of the same property, optional and in a block of its own, neither reaches the part nor is
   * narrowed by it. Every other alias is read as the query reads it.
   */
  scoped(own: (alias: string) => boolean): VariableRegistry {
    const scope = this.scope();
    scope.lists = this.lists;
    scope.around = {registry: this, own};
    return scope;
  }

  /** Record that `variable` holds values of a property, without making it the property's variable. */
  link(alias: string, property: string, variable: string): void {
    this.entries.push({alias, property, variable});
    this.names.take(variable);
  }

  /** `nodes`: the aliases of nodes the query knows by itself, whose IRI stands wherever another has a variable. */
  constructor(readonly names = new VariableNames(), readonly nodes: ReadonlyMap<string, string> = new Map()) {}

  /** The node of an alias in a triple. */
  term(alias: string): SparqlTerm {
    return nodeTerm(alias, this.nodes);
  }

  /** A registry for the inside of an EXISTS: it binds what it reads itself, under names free in the query. */
  scope(): VariableRegistry {
    return this.part(this.names.apart());
  }

  /** A registry for a part of the query that binds what it reads itself, under the names of the query. */
  part(names = this.names): VariableRegistry {
    const inner = new VariableRegistry(names, this.nodes);
    inner.entries = this.entries;
    return inner;
  }

  /** Every (alias, property) → variable binding, in the order they were made. */
  bindings(): readonly {alias: string; property: string; variable: string}[] {
    return this.entries;
  }

  private key(alias: string, property: string): string {
    return bindingKey(alias, property);
  }

  has(alias: string, property: string): boolean {
    return this.get(alias, property) !== undefined;
  }

  get(alias: string, property: string): string | undefined {
    return this.around && !this.around.own(alias)
      ? this.around.registry.get(alias, property)
      : this.map.get(this.key(alias, property));
  }

  set(alias: string, property: string, variable: string): void {
    if (this.around && !this.around.own(alias)) {
      this.around.registry.set(alias, property, variable);
      return;
    }
    this.map.set(this.key(alias, property), variable);
    this.names.take(variable);
    this.entries.push({alias, property, variable});
  }

  /** The subjects the query reads, when it names them: a block for each entity reads only these. */
  subjects?: {alias: string; iris: string[]};
  private readonly blocks = new Map<string, SparqlAlgebraNode>();

  /** The pattern that computes `variable`, when it is not one triple's value. */
  block(variable: string): SparqlAlgebraNode | undefined {
    return this.blocks.get(variable);
  }

  setBlock(variable: string, block: SparqlAlgebraNode): void {
    this.names.take(variable);
    this.blocks.set(variable, block);
  }

  /** Mark `variable` as the head of a projected list property, whose cells the select reads. */
  markList(variable: string): void {
    this.lists.add(variable);
  }

  isList(variable: string): boolean {
    return this.lists.has(variable);
  }

  getOrCreate(alias: string, property: string): string {
    const existing = this.get(alias, property);
    if (existing) return existing;
    if (this.around && !this.around.own(alias)) return this.around.registry.getOrCreate(alias, property);
    const varName = this.names.of(alias, property);
    this.set(alias, property, varName);
    return varName;
  }
}

// ---------------------------------------------------------------------------
// Select conversion
// ---------------------------------------------------------------------------

/**
 * The named graph a shape's instances are stored in, when its class declares one
 * (`static storedInGraph`, inherited by subclasses). Only the graph-registry record shapes do;
 * other shapes read the default graph.
 */
function storedGraphOf(shapeId: string): string | undefined {
  const cls = getShapeClass(shapeId) as {storedInGraph?: unknown} | undefined;
  return typeof cls?.storedInGraph === 'string' && cls.storedInGraph ? cls.storedInGraph : undefined;
}

/**
 * The graphs a read of a shape covers under graph routing: the graph its class stores its
 * instances in (`storedInGraph`, the graph-registry records), else its routed read set.
 */
function routedGraphsOfShape(shapeId: string, routing: ShapeGraphRouting): readonly string[] {
  const storedIn = storedGraphOf(shapeId);
  return storedIn ? [storedIn] : routing.readGraphsForShape(shapeId);
}

/**
 * The per-subject graph sets of a routed read: the root alias reads its shape's set, and every
 * variable bound through an object property reads the set of that property's value shape (so a
 * traversal's target, a filter's linked node and a nested select all read where their shape is
 * routed), except through a `contains` property: an owned node lives in its owner's graph, so it
 * reads its owner's set (and so do the cells of a projected list). A subject of unknown shape
 * (an object property without a value shape) may be anywhere the routing writes. `undefined` when
 * every subject of known shape reads only the default graph: the query is then compiled exactly
 * as without routing.
 */
function routedReadScope(
  rootAlias: string,
  rootShape: string,
  registry: VariableRegistry,
  routing: ShapeGraphRouting,
): {bySubject: Map<string, readonly string[]>; otherSubjects: readonly string[]} | undefined {
  const bySubject = new Map<string, readonly string[]>([
    [rootAlias, routedGraphsOfShape(rootShape, routing)],
  ]);
  // Bindings are made parent first, so one pass in order resolves every chain.
  for (const {alias, property, variable} of registry.bindings()) {
    const ownerSet = bySubject.get(alias);
    if (!ownerSet || bySubject.has(variable)) continue;
    const ps = findPropertyShapeById(property);
    if (ps?.contains && ps.valueShape?.id) {
      // An owned node lives in its owner's graph (a nested create is written there).
      bySubject.set(variable, ownerSet);
    } else if (ps?.valueShape?.id) {
      bySubject.set(variable, routedGraphsOfShape(ps.valueShape.id, routing));
    }
  }
  // A projected list's cells are owned by its subject, as its head is: read in the same graphs.
  for (const [variable, set] of [...bySubject]) {
    if (registry.isList(variable)) bySubject.set(listCellVars(variable).cell, set);
  }
  const otherSubjects = routing.allGraphs();
  const onlyDefault = (set: readonly string[]) => set.length === 1 && set[0] === graphs.default;
  if ([...bySubject.values()].every(onlyDefault)) return undefined;
  return {bySubject, otherSubjects};
}

const oneSameGraph = (a?: readonly string[], b?: readonly string[]): boolean =>
  a?.length === 1 && b?.length === 1 && a[0] === b[0];

/**
 * A routed read's algebra with its complex paths made readable across graphs. The scoper reads a
 * triple in its subject's graphs, but `?a ^<p> ?b` is stored as `?b <p> ?a`, in `?b`'s graph: when
 * the two ends of a pure inverse step may live in different graphs it is written the stored way
 * round (and so read with `?b`). Any other complex path (a sequence, an alternative, a repetition)
 * between such ends is refused with `GraphQueryError('unsupported-query-kind')`: its middle nodes
 * have no graph to be read in. Ends that both read the same one graph are left as they are. Covers
 * the select's traversals and the properties it reads as values (in its projection, where clause,
 * `EXISTS` included, and order), and so counts and asks, which reuse this algebra.
 */
function routedPathsTheStoredWay(
  algebra: SparqlAlgebraNode,
  query: IRSelectQuery,
  registry: VariableRegistry,
  scope: {bySubject: ReadonlyMap<string, readonly string[]>; otherSubjects: readonly string[]},
  routing: ShapeGraphRouting,
): SparqlAlgebraNode {
  const parts = [query.patterns, query.where, query.having, query.projection, query.orderBy];
  // Every link the read follows: its traversals, and the properties it reads as values (a path's
  // last step, `w.articles`, `w.articles.size()`), bound to the variable the registry gave them.
  const links: MutationTraversal[] = [...traverseNodesIn(parts)];
  for (const {sourceAlias, property, pathExpr} of propertyExpressionsIn(parts)) {
    // A literal value has no graph of its own (a path to it that passes through another node:
    // backlog 073).
    if (findPropertyShapeById(property)?.nodeKind?.id === shacl.Literal.id) continue;
    // Several, when a count or an EXISTS binds the property for itself.
    for (const b of registry.bindings()) {
      if (b.alias !== sourceAlias || b.property !== property || links.some((link) => link.to === b.variable)) continue;
      links.push({from: sourceAlias, property, to: b.variable, ...(pathExpr ? {pathExpr} : {})});
    }
  }
  // The graphs of each end. A node the scoper has no set for (one bound only inside `EXISTS` or
  // `MINUS`, which it reads in every graph) is judged by its link, as a mutation's linked node is
  // (`linkedGraphSets`): its value shape's read set, its owner's through `contains`.
  const sets = new Map<string, readonly string[]>(scope.bySubject);
  for (let changed = true; changed; ) {
    changed = false;
    for (const {from, property, to} of links) {
      const fromSet = sets.get(from);
      if (sets.has(to) || !fromSet) continue;
      const ps = findPropertyShapeById(property);
      if (ps?.contains && ps.valueShape?.id) sets.set(to, fromSet);
      else if (ps?.valueShape?.id) sets.set(to, routedGraphsOfShape(ps.valueShape.id, routing));
      else sets.set(to, scope.otherSubjects);
      changed = true;
    }
  }
  const setOf = (variable: string) => sets.get(variable) ?? scope.otherSubjects;
  const inverses = inverseTraversals(links, (t) => !oneSameGraph(setOf(t.from), setOf(t.to)), 'read');
  return inverses.length > 0 ? storedWayRound(algebra, inverses) : algebra;
}

/** Every `property_expr` in `value` (part of an IR query), at any depth. */
function propertyExpressionsIn(value: unknown): {sourceAlias: string; property: string; pathExpr?: PathExpr}[] {
  const out: {sourceAlias: string; property: string; pathExpr?: PathExpr}[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== 'object') return;
    const node = value as {kind?: unknown; sourceAlias?: unknown; property?: unknown; pathExpr?: unknown};
    if (node.kind === 'property_expr' && typeof node.sourceAlias === 'string' && typeof node.property === 'string') {
      out.push({
        sourceAlias: node.sourceAlias,
        property: node.property,
        ...(node.pathExpr ? {pathExpr: node.pathExpr as PathExpr} : {}),
      });
    }
    for (const child of Object.values(value)) visit(child);
  };
  visit(value);
  return out;
}

/**
 * Converts an IRSelectQuery to a SparqlSelectPlan.
 */
export function selectToAlgebra(
  query: IRSelectQuery,
  _options?: SparqlCompileOptions,
): SparqlSelectPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => selectToAlgebra(query, _options));
  }
  const plan = query.groupBy?.length && (
    aggregatesIn([query.projection, query.having, query.orderBy]).some((a) => a.name !== 'count') ||
    knownNodesOf([query.patterns, query.having]).size > 0)
    ? groupValuesApart(query, _options)
    : planSelect(query, _options);
  return withoutFreeNodes(plan, knownNodesOf(query));
}

/** The nodes a query knows by itself (a query context), by the alias of the step to each. */
function knownNodesOf(query: unknown, nodes = new Map<string, string>()): Map<string, string> {
  if (!query || typeof query !== 'object') return nodes;
  const {kind, to, node, property} = query as Partial<IRTraversePattern>;
  if (to !== undefined && property !== undefined && (node !== undefined || knownNodeStepOf(property))) {
    if (typeof node !== 'string' || node === '') throw new Error(`The ${kind ?? 'traversal'} to '${to}' has no node: it needs the IRI of one.`);
    nodes.set(to, node);
  }
  for (const part of Object.values(query)) knownNodesOf(part, nodes);
  return nodes;
}

/**
 * `plan`, once it is sure that it names every known node by its IRI. A variable in place of one would
 * match any node: a write would reach them all.
 */
function withoutFreeNodes<P extends object>(plan: P, nodes: ReadonlyMap<string, string>): P {
  if (nodes.size === 0) return plan;
  const visit = (part: unknown, key?: string): void => {
    const free = typeof part === 'string' ? ['projection', 'groupBy', 'variable'].includes(key!) && nodes.has(part)
      : !!part && typeof part === 'object' && ['variable', 'variable_expr'].includes((part as {kind?: string}).kind!) && nodes.has((part as {name: string}).name);
    if (free) throw new Error(`Refused: the plan reads a query context as the variable ${JSON.stringify(part)}, which would match every node. This is a bug in @_linked/core.`);
    if (Array.isArray(part)) for (const item of part) visit(item, key);
    else if (part && typeof part === 'object') for (const [name, value] of Object.entries(part)) visit(value, name);
  };
  visit(plan);
  return plan;
}

/** Every aggregate over the rows in `value` (part of an IR query), at any depth, in order. */
function aggregatesIn(value: unknown): IRAggregateExpression[] {
  if (!value || typeof value !== 'object') return [];
  const node = value as IRExpression;
  return node.kind === 'aggregate_expr' ? [node] : Object.values(value).flatMap(aggregatesIn);
}

/** An expression as a key, the same for two that read the same: a path by its node and property only. */
const readKey = (expr: IRExpression): string => JSON.stringify(expr, function (this: Record<string, unknown>, key, value) {
  if (this[key] instanceof Date) return {date: value};
  return value?.kind === 'property_expr' ? [value.sourceAlias, value.property] : value;
});

/**
 * A grouped select with a `min`, `max`, `sum` or `avg`, or with a path of a query context. In SPARQL one member without a value makes the
 * aggregate an error, and the values of one path repeat for each value of another. So the groups and
 * their counts are one sub-select, and the values an aggregate reads another, over distinct rows that
 * have one: `{ SELECT ?level (COUNT(…) AS ?n) … } OPTIONAL { { SELECT ?group_0 (MAX(?score) AS ?top) … } }`.
 * A group where no member has a value has no row in the second, so its aggregate stays unbound.
 *
 * What `having` reads of a query context is no part of a group. It is read in an EXISTS, so of several
 * values one is enough, and none for the negation, as in `where`.
 */
function groupValuesApart(query: IRSelectQuery, options?: SparqlCompileOptions): SparqlSelectPlan {
  const names = new VariableRegistry(nameProjection(query.projection), knownNodesOf(query));
  const traversals = new Map(collectTraversePatternsInOrder(query.patterns).map((t) => [t.to, t]));
  // A relation that a path of the query follows is read as the node on that path.
  const asNode = (e: IRExpression): IRExpression => {
    const step = e.kind === 'property_expr'
      ? [...traversals.values()].reverse().find((t) => !t.filter && t.from === e.sourceAlias && t.property === e.property) : undefined;
    return step ? {kind: 'alias_expr', alias: step.to} : e;
  };
  const keys = query.groupBy!.map(asNode);
  /** The traversed nodes on the paths `exprs` read. */
  const nodesOf = (exprs: readonly IRExpression[]): Set<string> => {
    const aliases = new Set<string>();
    for (const expr of exprs) collectExpressionAliases(expr, aliases);
    const onPath = new Set<string>();
    for (const alias of aliases) markAliasAndAncestors(alias, traversals, onPath);
    return onPath;
  };

  // Each aggregate once, under a name of its own.
  const aggregates = new Map(
    aggregatesIn([query.projection, query.having, query.orderBy]).map((expression) => [readKey(expression), expression]));
  const named = [...aggregates].map(([key, expression], i) => ({key, expression, alias: `value_${i}`}));
  const aliasOf = new Map(named.map(({key, alias}) => [key, alias]));

  // The query's members with the paths of the keys, the where and `read`, not those of the other aggregates.
  const isKey = (expr: IRExpression) => keys.some((key) => readKey(key) === readKey(asNode(expr)));
  /** The values of a query context `expr` compares a group with: what it reads that is no key, outside its aggregates. */
  const besideGroup = (expr: unknown): IRExpression[] => {
    if (!expr || typeof expr !== 'object') return [];
    const e = expr as IRExpression;
    if (e.kind === 'aggregate_expr' || e.kind === 'exists_expr') return [];
    return e.kind === 'property_expr' ? (isKey(e) ? [] : [e]) : Object.values(expr).flatMap(besideGroup);
  };
  const ofAggregates = nodesOf([...named.flatMap((a) => a.expression.args), ...besideGroup(query.having)]);
  const membersWith = (read: IRProjectionItem[], group: boolean, registry: VariableRegistry): SparqlSelectPlan => {
    const wanted = nodesOf([...keys, ...(query.where ? [query.where] : []), ...read.map((item) => item.expression)]);
    return planSelect({
      ...query,
      patterns: query.patterns.filter((p) => p.kind !== 'traverse' || wanted.has(p.to) || !ofAggregates.has(p.to)),
      projection: [...keys.map((expression, i) => ({alias: `key_${i}`, expression})), ...read],
      groupBy: group ? keys : undefined, having: undefined, orderBy: undefined, limit: undefined, offset: undefined,
    }, options, registry);
  };
  // A key to join on and whether it has a value: an unbound variable would join with every group.
  const joinKeys = keys.flatMap((_, i) => [`group_${i}`, `keyed_${i}`]);
  const keyVariables = (registry: VariableRegistry) => keys.map((key) => resolveExpressionVariable(key, registry)!);
  const withJoinKeys = (inner: SparqlAlgebraNode, registry: VariableRegistry): SparqlAlgebraNode =>
    keyVariables(registry).reduce<SparqlAlgebraNode>((node, name, i) => ({
      type: 'extend', variable: `keyed_${i}`, expression: {kind: 'bound_expr', variable: name},
      inner: {
        type: 'extend', inner: node, variable: `group_${i}`,
        expression: {kind: 'function_expr', name: 'COALESCE', args: [{kind: 'variable_expr', name}, {kind: 'literal_expr', value: ''}]},
      },
    }), inner);

  const groups = names.part();
  const {algebra: members, projection: counted, groupBy} = membersWith(named.filter((a) => a.expression.name === 'count'), true, groups);
  let algebra = withJoinKeys({
    type: 'subselect',
    projection: groupBy!,
    expressions: counted.flatMap((p) => (p.kind === 'variable' ? [] : [{alias: p.alias, expression: p.expression}])),
    inner: members,
    groupBy,
  }, groups);

  // The aggregates of one argument read the same rows.
  const ofArgument = new Map<string, typeof named>();
  for (const value of named) {
    if (value.expression.name === 'count') continue;
    const key = readKey(value.expression.args[0]);
    ofArgument.set(key, [...(ofArgument.get(key) ?? []), value]);
  }
  for (const values of ofArgument.values()) {
    const [argument] = values[0].expression.args;
    const registry = names.scope();
    const {algebra: inner} = membersWith([{alias: 'read', expression: argument}], false, registry);
    const single = resolveExpressionVariable(argument, registry);
    const read = single ?? 'read';
    // One row for each value of a member, by each path to it, however many rows the where or a key makes.
    const rows: SparqlAlgebraNode = {
      type: 'subselect',
      distinct: true,
      projection: [...new Set([
        query.root.alias, ...keyVariables(registry), ...[...nodesOf([argument])].filter((alias) => !registry.nodes.has(alias)),
        ...propertyExpressionsIn(argument).map((p) => registry.getOrCreate(p.sourceAlias, p.property)),
      ])],
      expressions: single ? [] : [{alias: read, expression: convertExpression(argument, registry, [])}],
      inner,
    };
    algebra = wrapOptional(algebra, {
      type: 'subselect',
      projection: joinKeys,
      expressions: values.map(({alias, expression: {name}}) => (
        {alias, expression: {kind: 'aggregate_expr', name, args: [{kind: 'variable_expr', name: read}]}})),
      inner: withJoinKeys({type: 'filter', expression: {kind: 'bound_expr', variable: read}, inner: rows}, registry),
      groupBy: joinKeys,
    });
  }

  // From here on a row is a group, with a variable for each key and each aggregate.
  const ofGroup = (value: unknown): unknown => {
    if (!value || typeof value !== 'object' || value instanceof Date) return value;
    if (Array.isArray(value)) return value.map(ofGroup);
    const e = value as IRExpression;
    if (e.kind === 'aggregate_expr') return {kind: 'alias_expr', alias: aliasOf.get(readKey(e))!};
    if (e.kind === 'property_expr' && isKey(e)) return {kind: 'alias_expr', alias: resolveExpressionVariable(asNode(e), groups)!};
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, ofGroup(v)]));
  };
  const outer = names.scope();
  const converted = (expr: IRExpression) => convertExpression(ofGroup(expr) as IRExpression, outer, []);
  /** `condition`, each negation in it over values of a query context as a value of the group: they hold for none. */
  const negationsApart = (condition: IRExpression): IRExpression => {
    if (besideGroup(condition).length === 0) return condition;
    if (condition.kind === 'logical_expr') return {...condition, expressions: condition.expressions.map(negationsApart)};
    if (condition.kind !== 'not_expr') return condition;
    const expression = holds(condition);
    const alias = `none_${negations++}`;
    algebra = {type: 'extend', inner: algebra, variable: alias, expression};
    return {kind: 'alias_expr', alias};
  };
  let negations = 0;
  const holds = (condition: IRExpression): SparqlExpression => {
    const negated = condition.kind === 'not_expr';
    const apart = negationsApart(negated ? condition.expression : condition);
    const nodes = nodesOf(besideGroup(apart));
    const ofValues = ofGroup(apart) as IRExpression;
    if (nodes.size === 0) return convertCondition(negated ? {kind: 'not_expr', expression: ofValues} : ofValues, outer);
    const steps = [...traversals.values()].filter((t) => nodes.has(t.to));
    const exists: SparqlExpression = {kind: 'exists_expr', pattern: filterOn({type: 'bgp', triples: []}, ofValues, steps, names.scope()), negated: false};
    return negated ? {kind: 'not_expr', inner: exists} : exists;
  };
  const having = query.having && holds(query.having);
  const projection: SparqlProjectionItem[] = [
    ...groupBy!.map((name) => ({kind: 'variable' as const, name})),
    ...query.projection.filter((item) => !isKey(item.expression))
      .map(({alias, expression}) => ({kind: 'expression' as const, alias, expression: converted(expression)})),
  ];
  const scoped = scopeSelect(having ? {type: 'filter', expression: having, inner: algebra} : algebra, query, names, options);
  return {
    type: 'select',
    algebra: scoped.algebra,
    ...(scoped.dataset ? {dataset: scoped.dataset} : {}),
    projection,
    orderBy: orderWithBoundFirst(
      query.orderBy?.map(({expression, direction}) => ({expression: converted(expression), direction})), query.root.alias, projection),
    limit: query.limit,
    offset: query.offset,
  };
}

/** The plan of `query`, as a part of another select when `within` gives it its names: then its graphs are not scoped yet. */
function planSelect(query: IRSelectQuery, _options?: SparqlCompileOptions, within?: VariableRegistry): SparqlSelectPlan {
  const registry = within ?? new VariableRegistry(undefined, knownNodesOf(query));
  nameProjection(query.projection, registry.names);
  const subjectIris = query.subjectIds?.length ? query.subjectIds : query.subjectId ? [query.subjectId] : undefined;
  if (subjectIris && query.root) registry.subjects = {alias: query.root.alias, iris: [...new Set(subjectIris)]};

  // A grouped select (`groupBy`): its rows are groups. The root is not projected, GROUP BY is
  // the key variables (not inferred), and HAVING is its group filter.
  const grouped = !!query.groupBy && query.groupBy.length > 0;

  // Promote bindings only when the top-level WHERE would reject rows without
  // them. This keeps human-like SPARQL for null-rejecting filters without
  // over-constraining OR cases that can still match through other branches.
  const requiredPropertyKeys = query.where
    ? requiredBindings(query.where)
    : new Set<string>();

  const requiredPropertyTriples: SparqlTriple[] = [];
  // Track property triples that need to be added as OPTIONAL
  const optionalPropertyTriples: SparqlTriple[] = [];

  // Track filtered traversals (inline where) — these get their own OPTIONAL blocks
  const filteredTraverseBlocks: FilteredTraversal[] = [];

  // 1. Root shape scan → BGP with type triple
  if (!query?.root) {
    throw new Error(
      'selectToAlgebra: query.root is undefined. The query IR is missing its root shape scan. ' +
      'This usually means the query was built with a null/undefined subject (e.g. getQueryContext returned null).',
    );
  }
  const rootAlias = query.root.alias;
  const shapeUri = query.root.shape;
  const typeTriple = tripleOf(
    varTerm(rootAlias),
    iriTerm(RDF_TYPE),
    iriTerm(resolveShapeScanIri(shapeUri)),
  );
  const requiredTriples: SparqlTriple[] = [typeTriple];

  // Track traverse triples (required pattern)
  const traverseTriples: SparqlTriple[] = [];
  const traversePatternsInOrder = collectTraversePatternsInOrder(query.patterns);
  const traversePatternMap = new Map(
    traversePatternsInOrder.map((pattern) => [pattern.to, pattern] as const),
  );

  // ── Nested-select inner LIMIT/OFFSET (Option A: single-subject only) ──────
  // A nested select on a related collection may carry an inner LIMIT/OFFSET.
  // A plain SPARQL sub-SELECT is uncorrelated, so its LIMIT bounds GLOBALLY.
  // That only equals per-parent windowing when the outer query targets exactly
  // ONE root subject — then we inline that subject into the sub-SELECT.
  const paginatedTraversePatterns = traversePatternsInOrder.filter(
    (p) =>
      typeof p.innerLimit === 'number' ||
      typeof p.innerOffset === 'number' ||
      (p.innerOrderBy && p.innerOrderBy.length > 0),
  );
  const singleSubjectIri: string | undefined =
    query.subjectId ??
    (query.subjectIds && query.subjectIds.length === 1
      ? query.subjectIds[0]
      : undefined);
  if (paginatedTraversePatterns.length > 0 && !singleSubjectIri) {
    throw new Error(
      'Inner LIMIT/OFFSET on a nested select is only supported when the outer ' +
      'query targets a single subject; multi-parent per-group pagination is not ' +
      'yet implemented.',
    );
  }
  // Only root→child traversals can be inlined against the single subject.
  // A paginated traversal deeper than root→child has a parent collection that is
  // itself multi-valued (effectively multi-parent), so a sub-SELECT LIMIT there
  // would bound globally, not per-parent. Reject it loudly rather than silently
  // dropping the inner limit.
  const deepPaginated = paginatedTraversePatterns.filter((p) => p.from !== rootAlias);
  if (deepPaginated.length > 0) {
    throw new Error(
      'Inner LIMIT/OFFSET on a nested select is only supported on a direct nested ' +
      'select of the single root subject; pagination on a deeper (grandchild) ' +
      'collection is multi-parent and not yet implemented.',
    );
  }
  const subSelectAliases = new Set<string>(
    paginatedTraversePatterns.map((p) => p.to),
  );

  // 2. Process patterns → traverse triples, populate variable registry.
  //    Skip sub-SELECT-wrapped traversals here — they are emitted separately
  //    (their child variable is still registered so projection/optionals work).
  for (const pattern of query.patterns) {
    processPattern(
      pattern,
      registry,
      traverseTriples,
      optionalPropertyTriples,
      filteredTraverseBlocks,
      subSelectAliases,
    );
  }

  // 2b. Paths that end at one node (`.as('x')`). Two properties read one variable, each in a required
  //     triple: a join a store answers from its indexes. An end that is also a traversal's node is
  //     bound already, so it is compared.
  const sharedVars = new Map<string, string>();
  const equalEnds: IRExpression[] = [];
  const readsAggregate = grouped || query.projection.some((p) => irContainsAggregate(p.expression));
  for (const ends of query.shared ?? []) {
    for (const end of ends) {
      let alias = end.kind === 'property_expr' ? end.sourceAlias : end.kind === 'alias_expr' ? end.alias : rootAlias;
      for (let step = traversePatternMap.get(alias); step; step = traversePatternMap.get(alias)) {
        if (step.filter || subSelectAliases.has(alias)) {
          throw new Error(
            "A path named with .as('…') cannot go through a filtered or paginated relation. Compare the values in its " +
              '`.where(…)` instead.',
          );
        }
        alias = step.from;
      }
      // An instance without the node one of the paths starts at has no common end.
      if (end.kind === 'property_expr') requiredPropertyKeys.add(bindingKey(end.sourceAlias, ''));
    }
    const free = ends.every(
      (end) => end.kind === 'property_expr' && !end.list && !registry.has(end.sourceAlias, end.property),
    );
    if (!free || readsAggregate) {
      for (const end of ends.slice(1)) {
        // The same term, as one variable would be: `=` holds between "1" and "1.0" as well.
        equalEnds.push({kind: 'function_expr', name: 'SAMETERM', args: [ends[0], end]});
      }
      continue;
    }
    const [first, ...others] = ends as IRPropertyExpression[];
    const variable = registry.getOrCreate(first.sourceAlias, first.property);
    for (const end of [first, ...others]) {
      if (end !== first) {
        // The result still reads each path under its own name.
        sharedVars.set(bindingKey(end.sourceAlias, end.property), registry.names.of(end.sourceAlias, end.property));
        registry.set(end.sourceAlias, end.property, variable);
      }
      requiredPropertyTriples.push(stepTriple(registry.term(end.sourceAlias), end, varTerm(variable)));
    }
  }
  if (equalEnds.length > 0) {
    const conditions = query.where ? [query.where, ...equalEnds] : equalEnds;
    query = {
      ...query,
      where: conditions.length === 1 ? conditions[0] : {kind: 'logical_expr', operator: 'and', expressions: conditions},
    };
    for (const end of equalEnds) for (const key of requiredBindings(end)) requiredPropertyKeys.add(key);
  }

  // 3. Build the filtered blocks' patterns BEFORE processing projections: a property the filter
  //    reads of the filtered node is bound inside its block, where the projection reads it too.
  const blockContext = {rootAlias, typeTriple, subjects: query.subjectIds ?? (query.subjectId ? [query.subjectId] : undefined), traversals: traversePatternMap, projection: query.projection};
  const filterBlocks = filteredTraverseBlocks.map((block) => filterBlockOf(block, registry, blockContext));

  // 4. Process projection expressions, where clause, orderBy expressions
  //    to discover any additional property_expr references.
  //    Properties already registered by inline filters (above) will be skipped.
  for (const item of query.projection) {
    processExpressionForProperties(
      item.expression,
      registry,
      optionalPropertyTriples,
      requiredPropertyTriples,
      requiredPropertyKeys,
    );
  }

  if (query.where) {
    processExpressionForProperties(
      query.where,
      registry,
      optionalPropertyTriples,
      requiredPropertyTriples,
      requiredPropertyKeys,
    );
  }

  if (query.having) {
    processExpressionForProperties(
      query.having,
      registry,
      optionalPropertyTriples,
      requiredPropertyTriples,
      requiredPropertyKeys,
    );
  }

  if (query.orderBy) {
    for (const orderItem of query.orderBy) {
      processExpressionForProperties(
        orderItem.expression,
        registry,
        optionalPropertyTriples,
        requiredPropertyTriples,
        requiredPropertyKeys,
      );
    }
  }

  const projectedTraversalAliases = new Set<string>();
  const directProjectionAliases = collectDirectProjectionAliases(query, rootAlias);
  // A sort path's traversal is OPTIONAL like a projected one: an instance without it is kept
  // and sorts last. (A grouped select sorts by its fields, which the projection covers.)
  if (!grouped) {
    for (const item of query.orderBy ?? []) {
      const aliases = new Set<string>();
      collectExpressionAliases(item.expression, aliases);
      for (const alias of aliases) if (alias !== rootAlias) directProjectionAliases.add(alias);
    }
  }
  // So is what the where reads, unless it cannot hold without it.
  if (query.where) collectExpressionAliases(query.where, directProjectionAliases);
  for (const alias of directProjectionAliases) {
    markAliasAndAncestors(alias, traversePatternMap, projectedTraversalAliases);
  }

  const requiredTraversalAliases = requiredTraversals(requiredPropertyKeys, traversePatternMap);

  const optionalTraversalAliases = new Set(
    [...projectedTraversalAliases].filter((alias) => {
      const pattern = traversePatternMap.get(alias);
      // Lower projection-only traversals into OPTIONAL subtrees regardless of
      // cardinality, so a parent with an empty relationship is preserved (with
      // an empty array / null child) instead of being inner-joined away. The
      // result grouper already collects multiple child bindings into an array.
      //
      // Excluded:
      //  - filtered traversals (`.where(...)`) — each is a filtered OPTIONAL block of its own (5b)
      //  - aliases otherwise required by the query (e.g. used in a top-level filter)
      //  - paginated traversals — emitted separately as a sub-SELECT (section 5a),
      //    so lowering them here too would double-emit the traverse triple
      return !!pattern &&
        !pattern.filter &&
        !subSelectAliases.has(alias) &&
        !requiredTraversalAliases.has(alias);
    }),
  );

  const requiredTraverseTriples = traverseTriples.filter((triple) => {
    // The step to every node of a shape is a type triple: it binds its subject.
    const bound = triple.object.kind === 'variable' ? triple.object : triple.subject;
    return !optionalTraversalAliases.has(aliasOf(bound) ?? '');
  });

  const nestedOptionalPropertyTriplesByAlias = new Map<string, SparqlTriple[]>();
  const topLevelOptionalPropertyTriples: SparqlTriple[] = [];
  // Property triples whose subject is a sub-SELECT child alias must be nested
  // INSIDE the sub-SELECT's OPTIONAL block (keyed by alias), so that ?childVar
  // stays scoped — otherwise an empty window leaves ?childVar unbound and the
  // outer property OPTIONAL leaks across the whole graph.
  const subSelectChildPropertyTriplesByAlias = new Map<string, SparqlTriple[]>();
  // Same scoping rule for filtered traversals (`.where(...)`): anything anchored
  // on the filtered alias must live inside its filtered OPTIONAL block — when
  // the filter matches nothing, the alias is unbound and a top-level OPTIONAL
  // would range over the whole graph.
  const filteredTraverseAliases = new Set(filteredTraverseBlocks.map((b) => b.pattern.to));
  const filteredChildPropertyTriplesByAlias = new Map<string, SparqlTriple[]>();
  for (const propTriple of optionalPropertyTriples) {
    const subject = aliasOf(propTriple.subject) ?? '';
    const inside = subSelectAliases.has(subject) ? subSelectChildPropertyTriplesByAlias
      : filteredTraverseAliases.has(subject) ? filteredChildPropertyTriplesByAlias
      : optionalTraversalAliases.has(subject) ? nestedOptionalPropertyTriplesByAlias
      : undefined;
    if (inside) inside.set(subject, [...(inside.get(subject) ?? []), propTriple]);
    else topLevelOptionalPropertyTriples.push(propTriple);
  }

  const childOptionalAliasesByParent = new Map<string, string[]>();
  for (const pattern of traversePatternsInOrder) {
    if (!optionalTraversalAliases.has(pattern.to)) continue;
    const siblings = childOptionalAliasesByParent.get(pattern.from) ?? [];
    siblings.push(pattern.to);
    childOptionalAliasesByParent.set(pattern.from, siblings);
  }

  const rootOptionalTraversalAliases = traversePatternsInOrder
    .filter((pattern) =>
      optionalTraversalAliases.has(pattern.to) &&
      !optionalTraversalAliases.has(pattern.from) &&
      // Children of a filtered traversal nest inside its filtered block (5b), children of a
      // paginated one inside its sub-SELECT block (5a): an empty parent leaves them unbound
      !filteredTraverseAliases.has(pattern.from) &&
      !subSelectAliases.has(pattern.from),
    )
    .map((pattern) => pattern.to);

  // 5. Build the algebra tree
  //    - Start with the required BGP (type triple + traverse triples)
  //    - Wrap each optional property triple in a LeftJoin
  const requiredBgp: SparqlBGP = {
    type: 'bgp',
    triples: [...requiredTriples, ...requiredTraverseTriples, ...requiredPropertyTriples],
  };

  let algebra: SparqlAlgebraNode = requiredBgp;
  // A projected list whose head the where clause requires: the head is always bound, so its
  // cells are read next to the required pattern.
  for (const triple of requiredPropertyTriples) {
    const headVar = listHead(triple, registry);
    if (headVar) algebra = wrapOptional(algebra, listCellsBlock(headVar));
  }

  // 5a. Nested-select inner LIMIT/OFFSET → sub-SELECT (single-subject only).
  //     Wrap each root→child paginated traversal in a sub-SELECT that inlines
  //     the single subject, projecting only the child variable. The child's own
  //     property triples stay OUTSIDE (as OPTIONALs), joined on the child var —
  //     so the flat-row structure and result mapping are unchanged.
  // Every pattern here is a root→child paginated traversal (the deep-pagination
  // guard above rejected anything else), so each maps 1:1 to a sub-SELECT.
  // Each block is attached after 5b's builders exist, so its own OPTIONAL and filtered children
  // nest inside it.
  const subSelectBlocks: {alias: string; block: SparqlAlgebraNode}[] = [];
  for (const pattern of paginatedTraversePatterns) {
    const innerTriple = stepTriple(iriTerm(singleSubjectIri!), pattern, varTerm(pattern.to));
    // Default ORDER BY ?childVar for a deterministic window, unless the nested
    // select supplied its own ordering. When it did, each ordered property must
    // also be bound inside the sub-SELECT so the ORDER BY variable resolves. It is
    // OPTIONAL there, and a bound-first key precedes it: sorting never drops a child,
    // and a child without the value sorts last.
    let orderBy: SparqlOrderCondition[];
    // A filter on the relation (`p.friends.where(…).select(…).limit(3)`) decides which members the
    // window is cut from, so it is applied inside; its subject is the one the query is bound to.
    let innerNode: SparqlAlgebraNode = {type: 'bgp', triples: [innerTriple]};
    if (pattern.filter) {
      const block = filterBlockOf({pattern}, registry.scoped(() => true), {
        ...blockContext,
        alone: true,
      });
      innerNode = {type: 'filter', expression: block.filter, inner: block.inner};
    }
    if (pattern.innerOrderBy && pattern.innerOrderBy.length > 0) {
      orderBy = pattern.innerOrderBy.flatMap((o) => {
        const orderVar = registry.getOrCreate(pattern.to, o.property);
        innerNode = wrapOptional(innerNode, {
          type: 'bgp',
          triples: [tripleOf(varTerm(pattern.to), resolvePropertyPredicateTerm(o.property), varTerm(orderVar))],
        });
        return [boundFirst(orderVar), {
          expression: {kind: 'variable_expr' as const, name: orderVar},
          direction: o.direction,
        }];
      });
    } else {
      orderBy = [{
        expression: {kind: 'variable_expr', name: pattern.to},
        direction: 'ASC',
      }];
    }
    const subSelect: SparqlAlgebraNode = {
      type: 'subselect',
      projection: [pattern.to],
      inner: innerNode,
      orderBy,
      ...(typeof pattern.innerLimit === 'number' ? {limit: pattern.innerLimit} : {}),
      ...(typeof pattern.innerOffset === 'number' ? {offset: pattern.innerOffset} : {}),
    };
    // Nest the child's own property triples (e.g. ?a1 <name> ?a1_name) INSIDE
    // this block, each as its own OPTIONAL, so they only bind when the window
    // produced a ?childVar. This keeps the flat-row projection unchanged.
    let childBlock: SparqlAlgebraNode = subSelect;
    for (const propTriple of subSelectChildPropertyTriplesByAlias.get(pattern.to) ?? []) {
      childBlock = wrapOptional(childBlock, propertyBlock(propTriple, registry));
    }
    // OPTIONAL so a parent with an empty (or fully-windowed-out) child set is
    // still returned — the sub-SELECT yields no ?a1 binding, but the parent row
    // survives (mirrors the plain nested-traverse OPTIONAL behaviour).
    subSelectBlocks.push({alias: pattern.to, block: childBlock});
  }

  // 5b. Build filtered OPTIONAL blocks for inline where traversals.
  //     Each block contains: traverse triple + OPTIONAL property triples + FILTER.
  //     Filter property triples are nested as OPTIONALs so that OR filters work
  //     even when some entities lack certain properties.
  // Where each block goes: inside its parent's filtered block, or inside its parent's OPTIONAL
  // traversal subtree (`p.bestFriend.friends.where(…)`: the best-friend hop stays OPTIONAL), so an
  // empty parent leaves the block unbound instead of cross-producting it over the whole graph;
  // else at the top level.
  const filteredBlockIdxByAlias = new Map<string, number>(
    filteredTraverseBlocks.map((block, i) => [block.pattern.to, i]),
  );
  const filteredChildrenByParent = new Map<string, number[]>();
  const rootFilteredBlockIdx: number[] = [];
  for (let i = filteredTraverseBlocks.length - 1; i >= 0; i--) {
    const parent = filteredTraverseBlocks[i].pattern.from;
    const parentIdx = filteredBlockIdxByAlias.get(parent);
    if (
      ((parentIdx !== undefined && parentIdx !== i) || optionalTraversalAliases.has(parent) || subSelectAliases.has(parent))
    ) {
      const children = filteredChildrenByParent.get(parent) ?? [];
      children.push(i);
      filteredChildrenByParent.set(parent, children);
    } else {
      rootFilteredBlockIdx.unshift(i);
    }
  }

  const wrapFilteredChildren = (node: SparqlAlgebraNode, alias: string): SparqlAlgebraNode => {
    let wrapped = node;
    for (const i of filteredChildrenByParent.get(alias) ?? []) wrapped = wrapOptional(wrapped, buildFilteredBlock(i));
    return wrapped;
  };

  const buildOptionalTraversalSubtree = (alias: string): SparqlAlgebraNode => {
    const pattern = traversePatternMap.get(alias);
    if (!pattern) {
      throw new Error(`Missing traverse pattern for alias "${alias}"`);
    }
    let subtree: SparqlAlgebraNode = {type: 'bgp', triples: [buildTraverseTriple(pattern, registry)]};
    for (const propTriple of nestedOptionalPropertyTriplesByAlias.get(alias) ?? []) {
      subtree = wrapOptional(subtree, propertyBlock(propTriple, registry));
    }
    for (const childAlias of childOptionalAliasesByParent.get(alias) ?? []) {
      subtree = wrapOptional(subtree, buildOptionalTraversalSubtree(childAlias));
    }
    return wrapFilteredChildren(subtree, alias);
  };

  function buildFilteredBlock(i: number): SparqlFilter {
    const block = filteredTraverseBlocks[i];
    const alias = block.pattern.to;
    // The traversal and what its filter reads
    let blockInner = filterBlocks[i].inner;
    // Projected property triples on the filtered alias that aren't part of the
    // filter (e.g. `.where(name=...).select(pp => [pp.hobby])`)
    for (const propTriple of filteredChildPropertyTriplesByAlias.get(alias) ?? []) {
      blockInner = wrapOptional(blockInner, propertyBlock(propTriple, registry));
    }
    // Optional child traversal subtrees (nested sub-selects below the filtered
    // alias) — kept inside the block so an empty filter match leaves them unbound
    for (const childAlias of childOptionalAliasesByParent.get(alias) ?? []) {
      blockInner = wrapOptional(blockInner, buildOptionalTraversalSubtree(childAlias));
    }
    return {type: 'filter', expression: filterBlocks[i].filter, inner: wrapFilteredChildren(blockInner, alias)};
  }

  for (const {alias, block} of subSelectBlocks) {
    let wrapped = block;
    for (const childAlias of childOptionalAliasesByParent.get(alias) ?? []) {
      wrapped = wrapOptional(wrapped, buildOptionalTraversalSubtree(childAlias));
    }
    algebra = wrapOptional(algebra, wrapFilteredChildren(wrapped, alias));
  }

  for (const i of rootFilteredBlockIdx) {
    algebra = wrapOptional(algebra, buildFilteredBlock(i));
  }

  for (const alias of rootOptionalTraversalAliases) {
    algebra = wrapOptional(algebra, buildOptionalTraversalSubtree(alias));
  }

  // Wrap each optional property triple in its own OPTIONAL (LeftJoin)
  for (const propTriple of topLevelOptionalPropertyTriples) {
    algebra = wrapOptional(algebra, propertyBlock(propTriple, registry));
  }

  // 5. Where clause → Filter wrapping
  if (query.where) {
    const filterExpr = convertCondition(query.where, registry, optionalPropertyTriples);
    if (irContainsAggregate(query.where)) {
      throw new Error(
        'A where clause filters single entities, so it cannot hold an aggregate over the rows: ' +
        (grouped
          ? "filter the groups with having (`.having('n', (n) => n.gt(1))`)."
          : 'an aggregate over the values of one entity is an `entity_aggregate_expr`.'),
      );
    }
    algebra = {
      type: 'filter',
      expression: filterExpr,
      inner: algebra,
    };
  }

  // 5b. MINUS patterns — wrap algebra in SparqlMinus for each minus pattern
  for (const pattern of query.patterns) {
    if (pattern.kind === 'minus') {
      // Evaluated apart from the query, with which it shares the subject only.
      const inner = registry.scope();
      let minusAlgebra = convertExistsPattern(pattern.pattern, inner);
      if (pattern.filter) {
        // The condition's own traversals; when it can hold without any from the instance (one from a
        // query context leaves it unbound), the instance is matched by its type.
        const traversals = traversePatternsOf(pattern.pattern);
        const kind = patternsBesideTraversals(pattern.pattern)[0]?.kind ?? (traversals.some((t) => t.filter) ? 'filter' : undefined);
        const beside = kind ? `'${kind}'` : unreadLink(traversals, pattern.filter);
        if (traversals.length > 0 && beside) {
          throw new Error(
            `A \`minus\` with a filter holds links that the filter reads, or no link at all, in its pattern: ${beside} would be left out, ` +
            'and more nodes taken away. Put it in the filter, for example as an `exists_expr`.',
          );
        }
        const required = requiredTraversals(requiredBindings(pattern.filter), new Map(traversals.map((t) => [t.to, t])));
        minusAlgebra = filterOn(
          traversals.length === 0 ? minusAlgebra
            : traversals.some((t) => t.from === rootAlias && t.node === undefined && required.has(t.to))
              ? {type: 'bgp', triples: []}
              : convertExistsPattern(query.root, inner),
          pattern.filter,
          traversals,
          inner,
        );
      }
      algebra = {type: 'minus', left: algebra, right: minusAlgebra};
    }
  }

  // 6. SubjectId → Filter / SubjectIds → VALUES
  if (query.subjectIds && query.subjectIds.length > 0) {
    // Multiple subjects: use VALUES clause for efficient filtering
    algebra = joinNodes(
      {type: 'values', variable: rootAlias, iris: [...new Set(query.subjectIds)]},
      algebra,
    );
  } else if (query.subjectId) {
    const subjectFilter: SparqlExpression = {
      kind: 'binary_expr',
      op: '=',
      left: {kind: 'variable_expr', name: rootAlias},
      right: {kind: 'iri_expr', value: query.subjectId},
    };
    algebra = {
      type: 'filter',
      expression: subjectFilter,
      inner: algebra,
    };
  }

  // 7. Build projection
  const projection: SparqlProjectionItem[] = [];
  const aggregates: SparqlAggregateBinding[] = [];
  let hasAggregates = false;

  // Include the root alias as the first projection variable: each row is an entity. Not in a
  // grouped select, whose rows are groups (the root would become a key of every group).
  if (!grouped) projection.push({kind: 'variable', name: rootAlias});

  for (const item of query.projection) {
    const sparqlExpr = convertExpression(item.expression, registry, optionalPropertyTriples);

    if (sparqlExpr.kind === 'aggregate_expr') {
      hasAggregates = true;
      projection.push({kind: 'aggregate', expression: sparqlExpr, alias: item.alias});
      aggregates.push({variable: item.alias, aggregate: sparqlExpr});
    } else {
      // For property_expr, the variable is the resolved name from registry
      const varName = resolveExpressionVariable(item.expression, registry);
      const sharedName = item.expression.kind === 'property_expr'
        ? sharedVars.get(bindingKey(item.expression.sourceAlias, item.expression.property))
        : undefined;
      if (varName && sharedName) {
        if (!projection.some((p) => p.kind === 'expression' && p.alias === sharedName)) {
          projection.push({kind: 'expression', expression: {kind: 'variable_expr', name: varName}, alias: sharedName});
        }
      } else if (varName && (varName !== rootAlias || grouped)) {
        // Two fields over one path (`{a: p.hobby, b: p.hobby}`) read one variable: project it once.
        if (projection.some((p) => p.kind === 'variable' && p.name === varName)) continue;
        projection.push({kind: 'variable', name: varName});
        // A list property's cells, which the result mapper orders the members by.
        if (item.expression.kind === 'property_expr' && item.expression.list) {
          const vars = listCellVars(varName);
          for (const name of [vars.cell, vars.first, vars.rest]) projection.push({kind: 'variable', name});
        }
      } else if (!varName) {
        // Non-variable expression (binary_expr, function_expr, etc.)
        // → project as (expr AS ?alias)
        projection.push({kind: 'expression', expression: sparqlExpr, alias: item.alias});
      }
    }
  }

  // 7b. Include traversal aliases needed for result grouping
  //     When nested results are projected (e.g. p.friends.name), the result
  //     mapping needs the traversal alias variable (?a1) in the bindings to
  //     group nested rows by entity. Without this, mapNestedRows() can't
  //     identify which nested fields belong to which traversed entity.
  const fieldAliases = projectedEntityAliases(query.projection, traversePatternMap);
  const projectedNames = new Set<string>();
  for (const p of projection) {
    if (p.kind === 'variable') projectedNames.add(p.name);
    else if (p.kind === 'aggregate' || p.kind === 'expression') projectedNames.add(p.alias);
  }
  //     Beside an aggregate each variable is a key of its group, so only the entities the
  //     fields belong to are included: another (`{n: p.name, m: p.friends.name.max()}`) splits it.
  //     Nor are the nodes read from a known one (a query context): the result holds none of them.
  const fromKnownNode = new Set<string>();
  for (const {to, from, node} of traversePatternsInOrder) if (node !== undefined || fromKnownNode.has(from)) fromKnownNode.add(to);
  for (const alias of grouped ? [] : collectTraversalAliases(query.patterns)) {
    if (!projectedNames.has(alias) && fromKnownNode.has(alias)) continue;
    if (!projectedNames.has(alias) && (!hasAggregates || fieldAliases.has(alias))) {
      projection.push({kind: 'variable', name: alias});
      projectedNames.add(alias);
    }
  }

  // 8. GROUP BY: the keys of a grouped select, else inferred
  let groupBy: string[] | undefined;
  if (grouped) {
    hasAggregates = true;
    groupBy = query.groupBy!.map((key) => {
      if (key.kind === 'property_expr' && key.list) {
        throw new Error('selectToAlgebra: a group key cannot be a list property (`list: true`): a list is read as a whole.');
      }
      const name = resolveExpressionVariable(key, registry);
      if (!name) {
        throw new Error('selectToAlgebra: a group key must be a path (a variable), not a computed expression.');
      }
      return name;
    }).filter((name, i, all) => all.indexOf(name) === i);
  }
  const havingExpr = grouped && query.having
    ? convertCondition(query.having, registry, optionalPropertyTriples)
    : undefined;
  if (hasAggregates && !grouped) {
    // All non-aggregate projected variables become GROUP BY targets
    groupBy = projection
      .filter((p): p is {kind: 'variable'; name: string} => p.kind === 'variable')
      .map((p) => p.name);
  }

  // 9. OrderBy
  let orderBy: SparqlOrderCondition[] | undefined;
  if (query.orderBy) {
    orderBy = query.orderBy.map((item) => ({
      expression: convertExpression(item.expression, registry, optionalPropertyTriples),
      direction: item.direction,
    }));
  }

  // LIMIT/OFFSET page over root subjects, not solution rows. A subject reached through a
  // traversal, or with a path in the projection or the order, can span one row per value; such
  // a select is paged by a sub-SELECT of subjects (`pageBySubject`, below). Paging does not trust
  // a declared `maxCount: 1`: data can hold more values than its shape allows (a label in two
  // languages), and a row LIMIT would then count a subject twice. A select of one subject
  // (`.for(id)`) needs no LIMIT at all: a row LIMIT would cut its values.
  const multiRowPerSubject = !grouped && rowsPerSubjectMayExceedOne(query);
  const rowsMayFanOut = !grouped && (multiRowPerSubject || readsPathPerRow(query));
  const oneSubjectRead =
    rowsMayFanOut && !!query.subjectId && !query.offset && query.limit !== 0;
  const pageSubjects =
    rowsMayFanOut && !oneSubjectRead && (query.limit !== undefined || query.offset !== undefined);
  // An ungrouped select that projects an aggregate groups its rows by subject and values, and a
  // sort path outside those is out of scope after GROUP BY: the sub-SELECT's one key per subject
  // sorts it instead.
  const subjectSubSelect =
    pageSubjects ||
    (!grouped &&
      aggregates.length > 0 &&
      (orderBy ?? []).some((o) => !(o.expression.kind === 'variable_expr' && o.expression.name === rootAlias)));

  const scoped: ReturnType<typeof scopeSelect> = within ? {algebra} : scopeSelect(algebra, query, registry, _options);
  const paged = subjectSubSelect
    ? pageBySubject(
      scoped.algebra,
      rootAlias,
      orderBy,
      pageSubjects ? query.limit : undefined,
      pageSubjects ? query.offset : undefined,
      (query.orderBy ?? []).map((item) => readsThroughMultiValuedTraversal(item.expression, traversePatternMap)),
    )
    : undefined;
  // Unpaged, a sort key that is an expression (`p.hobby.strlen()`) is bound to a variable of its
  // own, so a row without its value can be told apart and sorted last (BOUND takes a variable).
  let unpagedAlgebra = scoped.algebra;
  let unpagedOrderBy = orderBy;
  // Here a row is a subject. On a page, ties are broken by the subject, and an offset without an
  // order pages in subject order, so that consecutive pages neither repeat nor skip one.
  const rootKey: SparqlOrderCondition = {expression: {kind: 'variable_expr', name: rootAlias}, direction: 'ASC'};
  if (
    !paged &&
    !grouped &&
    (orderBy ? query.limit !== undefined || query.offset !== undefined : query.offset !== undefined) &&
    !(orderBy ?? []).some((o) => o.expression.kind === 'variable_expr' && o.expression.name === rootAlias)
  ) {
    unpagedOrderBy = [...(orderBy ?? []), rootKey];
  }
  if (!paged && !grouped && unpagedOrderBy) {
    unpagedOrderBy = unpagedOrderBy.map((condition, i) => {
      const e = condition.expression;
      if (e.kind === 'variable_expr' || e.kind === 'aggregate_expr') return condition;
      const variable = `order_${i}`;
      unpagedAlgebra = {type: 'extend', inner: unpagedAlgebra, variable, expression: e};
      return {expression: {kind: 'variable_expr', name: variable}, direction: condition.direction};
    });
  }
  return {
    type: 'select',
    algebra: paged ? paged.algebra : unpagedAlgebra,
    ...(scoped.dataset ? {dataset: scoped.dataset} : {}),
    projection,
    distinct: !hasAggregates ? true : undefined,
    // The outer rows follow the page's order; without grouping, the select's own order
    // expressions then order each subject's values as before.
    orderBy: paged
      ? paged.orderBy && [
        ...paged.orderBy,
        ...(hasAggregates ? [] : orderWithBoundFirst(orderBy, rootAlias) ?? []).filter(
          (o) => !paged.orderBy!.some((k) => JSON.stringify(k) === JSON.stringify(o)),
        ),
      ]
      : orderWithBoundFirst(unpagedOrderBy, rootAlias, grouped ? projection : undefined),
    limit: pageSubjects || oneSubjectRead ? undefined : query.limit,
    offset: pageSubjects ? undefined : query.offset,
    // An ungrouped select with an aggregate groups its rows by subject and values; the page's
    // sort keys are one per subject, so grouping by them too changes nothing and lets the outer
    // ORDER BY read them.
    groupBy: paged ? (hasAggregates && groupBy ? [...groupBy, ...paged.keys] : undefined) : groupBy,
    having: havingExpr,
    aggregates: aggregates.length > 0 ? aggregates : undefined,
  };
}

/**
 * The algebra of a select, read in its graphs. `.from()` scopes the read to its graphs (expanded by the
 * store); without it, a shape whose instances live in one named graph (the graph-registry records,
 * `NamedGraph.storedInGraph`) is read there. Counts and asks reuse this algebra and its dataset clause.
 *
 * With graph routing (the store passes it only when its dataset has routes) and no `.from()`,
 * each subject group reads the graphs its shape is routed to (see `routedReadScope`).
 */
function scopeSelect(
  algebra: SparqlAlgebraNode, query: IRSelectQuery, registry: VariableRegistry, options?: SparqlCompileOptions,
): ReturnType<typeof scopeAlgebraToGraphs> {
  const storedIn = storedGraphOf(query.root.shape);
  const routed = !query.graphs && options?.routing
    ? routedReadScope(query.root.alias, query.root.shape, registry, options.routing)
    : undefined;
  return scopeAlgebraToGraphs(
    routed && options?.routing ? routedPathsTheStoredWay(algebra, query, registry, routed, options.routing) : algebra,
    query.graphs ?? routed ?? (storedIn ? [storedIn] : undefined),
    options,
  );
}

// ---------------------------------------------------------------------------
// Paging over subjects
// ---------------------------------------------------------------------------

/** The traversals that bind values in the rows: not those inside an exists or a minus. */
function collectRowTraversals(patterns: IRGraphPattern[], out: IRTraversePattern[] = []): IRTraversePattern[] {
  for (const p of patterns) {
    // The step to a known node binds it, one for every row.
    if (p.kind === 'traverse') out.push(...(p.node === undefined ? [p] : []));
    else if (p.kind === 'join') collectRowTraversals(p.patterns, out);
    else if (p.kind === 'optional') collectRowTraversals([p.pattern], out);
    else if (p.kind === 'union') collectRowTraversals(p.branches, out);
  }
  return out;
}

/**
 * Whether an expression reads a path of the row (not inside an aggregate): a multi-valued one,
 * or with `anyMaxCount` any path, whatever its declared `maxCount`.
 */
function readsMultiValuedPath(expr: IRExpression, anyMaxCount = false): boolean {
  const reads = (e: IRExpression) => readsMultiValuedPath(e, anyMaxCount);
  switch (expr.kind) {
    case 'property_expr': {
      // A list is one value, but its members are read one row per cell.
      if (anyMaxCount || expr.list) return true;
      // A projected path carries its maxCount; an order or where path is looked up.
      const maxCount = expr.maxCount ?? findPropertyShapeById(expr.property)?.maxCount;
      return !(typeof maxCount === 'number' && maxCount <= 1);
    }
    case 'binary_expr':
      return reads(expr.left) || reads(expr.right);
    case 'logical_expr':
      return expr.expressions.some(reads);
    case 'not_expr':
      return reads(expr.expression);
    case 'function_expr':
      return expr.args.some(reads);
    case 'in_expr':
      return reads(expr.value);
    // An aggregate collapses its values into one per subject; an exists binds nothing.
    default:
      return false;
  }
}

/**
 * Whether a row of an ungrouped select carries any value besides its subject: a traversal (not
 * inside an exists or minus), or a path in the projection or the order, whatever its declared
 * `maxCount`. Without one, each subject is exactly one row.
 */
function readsPathPerRow(query: IRSelectQuery): boolean {
  return (
    collectRowTraversals(query.patterns).length > 0 ||
    query.projection.some((item) => readsMultiValuedPath(item.expression, true)) ||
    (query.orderBy ?? []).some((item) => readsMultiValuedPath(item.expression, true))
  );
}

/**
 * Whether one subject of an ungrouped select can span several solution rows: a multi-valued
 * traversal (not inside an exists or minus), or a multi-valued path in the projection or the
 * order. A single-valued traversal (`bestFriend`) adds no rows; what it reads is checked as a path.
 */
function rowsPerSubjectMayExceedOne(query: IRSelectQuery): boolean {
  return (
    collectRowTraversals(query.patterns).some((t) => !(typeof t.maxCount === 'number' && t.maxCount <= 1)) ||
    query.projection.some((item) => readsMultiValuedPath(item.expression)) ||
    (query.orderBy ?? []).some((item) => readsMultiValuedPath(item.expression))
  );
}

/** The variables an expression reads, including those of an EXISTS pattern. */
function expressionVariables(expr: SparqlExpression | undefined, out: Set<string> = new Set()): Set<string> {
  if (!expr) return out;
  switch (expr.kind) {
    case 'variable_expr':
      out.add(expr.name);
      break;
    case 'bound_expr':
      out.add(expr.variable);
      break;
    case 'binary_expr':
      expressionVariables(expr.left, out);
      expressionVariables(expr.right, out);
      break;
    case 'logical_expr':
      for (const e of expr.exprs) expressionVariables(e, out);
      break;
    case 'not_expr':
      expressionVariables(expr.inner, out);
      break;
    case 'function_expr':
    case 'aggregate_expr':
      for (const e of expr.args) expressionVariables(e, out);
      break;
    case 'in_expr':
      expressionVariables(expr.value, out);
      for (const e of expr.list) expressionVariables(e, out);
      break;
    case 'exists_expr':
      for (const v of nodeVariables(expr.pattern)) out.add(v);
      break;
    case 'iri_expr':
    case 'literal_expr':
      break;
  }
  return out;
}

function termVariable(term: SparqlTerm, out: Set<string>): void {
  if (term.kind === 'variable') out.add(term.name);
}

/** Every variable a pattern mentions (an over-approximation of what it binds). */
function nodeVariables(node: SparqlAlgebraNode, out: Set<string> = new Set()): Set<string> {
  switch (node.type) {
    case 'bgp':
      for (const t of node.triples) {
        termVariable(t.subject, out);
        termVariable(t.predicate, out);
        termVariable(t.object, out);
      }
      break;
    case 'join':
    case 'union':
    case 'minus':
      nodeVariables(node.left, out);
      nodeVariables(node.right, out);
      break;
    case 'left_join':
      nodeVariables(node.left, out);
      nodeVariables(node.right, out);
      expressionVariables(node.condition, out);
      break;
    case 'filter':
      nodeVariables(node.inner, out);
      expressionVariables(node.expression, out);
      break;
    case 'extend':
      nodeVariables(node.inner, out);
      expressionVariables(node.expression, out);
      out.add(node.variable);
      break;
    case 'graph':
      if (node.variable !== undefined) out.add(node.variable);
      nodeVariables(node.inner, out);
      break;
    case 'values':
      out.add(node.variable);
      break;
    case 'subselect':
      for (const v of node.projection) out.add(v);
      for (const e of node.expressions ?? []) out.add(e.alias);
      break;
  }
  return out;
}

const union = (a: ReadonlySet<string>, b: Iterable<string>): Set<string> => {
  const out = new Set(a);
  for (const v of b) out.add(v);
  return out;
};

/**
 * The pattern that selects a page's subjects: `node` without the OPTIONAL blocks that only bind
 * variables nothing in `needed` reads. An OPTIONAL never removes a row of its left side, so
 * dropping it leaves the set of matching subjects as it was; it only drops the row fan-out of
 * the values the outer query reads anyway. A kept block's variables become needed on its other
 * side, since they are what joins the two.
 */
function prunePagePattern(node: SparqlAlgebraNode, needed: ReadonlySet<string>): SparqlAlgebraNode {
  switch (node.type) {
    case 'left_join': {
      const leftVars = nodeVariables(node.left);
      const rightVars = nodeVariables(node.right);
      expressionVariables(node.condition, rightVars);
      const rightOnly = [...rightVars].filter((v) => !leftVars.has(v));
      if (!rightOnly.some((v) => needed.has(v))) return prunePagePattern(node.left, needed);
      return {
        ...node,
        left: prunePagePattern(node.left, union(needed, rightVars)),
        right: prunePagePattern(node.right, union(needed, leftVars)),
      };
    }
    case 'join':
      return {
        ...node,
        left: prunePagePattern(node.left, union(needed, nodeVariables(node.right))),
        right: prunePagePattern(node.right, union(needed, nodeVariables(node.left))),
      };
    case 'union':
      return {...node, left: prunePagePattern(node.left, needed), right: prunePagePattern(node.right, needed)};
    case 'minus':
      return {...node, left: prunePagePattern(node.left, union(needed, nodeVariables(node.right)))};
    case 'filter':
      return {...node, inner: prunePagePattern(node.inner, union(needed, expressionVariables(node.expression)))};
    case 'extend':
      return {
        ...node,
        inner: prunePagePattern(node.inner, union(needed, [...expressionVariables(node.expression), node.variable])),
      };
    case 'graph':
      return {
        ...node,
        inner: prunePagePattern(node.inner, node.variable !== undefined ? union(needed, [node.variable]) : needed),
      };
    case 'bgp':
    case 'values':
    case 'subselect':
      return node;
  }
}

/** The key that sorts the rows binding `variable` before those that leave it unbound. */
function boundFirst(variable: string): SparqlOrderCondition {
  return {expression: {kind: 'bound_expr', variable}, direction: 'DESC'};
}

/**
 * The ORDER BY of a select: each key preceded by a bound-first key, so a row without a value for
 * a key sorts after every row with one, ascending and descending. The subject itself and a
 * count are always bound and need none. A grouped select's key that is not a variable (an
 * aggregate field) is tested through the alias its projection gives it.
 */
function orderWithBoundFirst(
  orderBy: SparqlOrderCondition[] | undefined,
  rootAlias: string,
  groupedProjection?: readonly SparqlProjectionItem[],
): SparqlOrderCondition[] | undefined {
  return orderBy?.flatMap((condition) => {
    const e = condition.expression;
    let variable: string | undefined;
    if (e.kind === 'variable_expr') {
      if (e.name === rootAlias) return [condition];
      variable = e.name;
    } else if (!(e.kind === 'aggregate_expr' && e.name === 'count')) {
      const key = JSON.stringify(e);
      const item = groupedProjection?.find(
        (p) => p.kind !== 'variable' && JSON.stringify(p.expression) === key,
      );
      variable = item && item.kind !== 'variable' ? item.alias : undefined;
    }
    return variable ? [boundFirst(variable), condition] : [condition];
  });
}

/**
 * Whether a sort expression reads through a multi-valued traversal (`p.friends.hobby`): then a
 * subject has a row per member, and some rows may lack the value while others have it.
 */
function readsThroughMultiValuedTraversal(
  expr: IRExpression,
  traversePatternMap: ReadonlyMap<string, IRTraversePattern>,
): boolean {
  const aliases = new Set<string>();
  collectExpressionAliases(expr, aliases);
  for (const alias of aliases) {
    for (let t = traversePatternMap.get(alias); t; t = traversePatternMap.get(t.from)) {
      const maxCount = t.maxCount ?? findPropertyShapeById(t.property)?.maxCount;
      if (!(typeof maxCount === 'number' && maxCount <= 1)) return true;
    }
  }
  return false;
}

/**
 * Page an ungrouped select over its root subjects. A sub-SELECT picks the page:
 *
 *   { SELECT ?a0 (MIN(?a0_x) AS ?page_order_0) WHERE { <where part> }
 *     GROUP BY ?a0 ORDER BY ASC(?page_order_0) LIMIT n OFFSET m }
 *
 * or, with no sort value, `{ SELECT DISTINCT ?a0 WHERE { … } [ORDER BY ASC(?a0)]
 * LIMIT n OFFSET m }`, and is joined to the select's own pattern, which reads every value of those subjects. The
 * outer query orders its rows by the same keys, so the result keeps the page's order.
 *
 * Each sort key is one value per subject: the subject's first value in that key's direction —
 * the lowest ascending (`MIN`), the highest descending (`MAX`). A key that is the subject itself
 * sorts as is. A subject without the value sorts after every subject with one, in both
 * directions (a bound-first key precedes each key). Ties are broken by the subject IRI,
 * ascending.
 *
 * A key read through a multi-valued traversal (`p.friends.hobby`) can be bound on some of a subject's rows
 * and not on others (a friend without a hobby), and a store may answer `MIN` over such a group
 * as unbound (Jena does: an aggregate over an error is an error). Such a key is computed by a
 * sub-SELECT of its own over the rows that bind it, joined OPTIONAL to the page:
 *
 *   OPTIONAL { SELECT ?a0 (MIN(?page_value_0) AS ?page_order_0)
 *              WHERE { <pattern> BIND(<key> AS ?page_value_0) FILTER(BOUND(?page_value_0)) }
 *              GROUP BY ?a0 }
 */
function pageBySubject(
  algebra: SparqlAlgebraNode,
  rootAlias: string,
  orderBy: SparqlOrderCondition[] | undefined,
  limit: number | undefined,
  offset: number | undefined,
  ownKeyPage: readonly boolean[] = [],
): {algebra: SparqlAlgebraNode; orderBy: SparqlOrderCondition[] | undefined; keys: string[]} {
  const expressions: Array<{alias: string; expression: SparqlExpression}> = [];
  const keyPages: Array<{alias: string; page: SparqlAlgebraNode}> = [];
  const needed = new Set<string>([rootAlias]);
  const keys: SparqlOrderCondition[] = (orderBy ?? []).flatMap((condition, i) => {
    const e = condition.expression;
    if (e.kind === 'variable_expr' && e.name === rootAlias) return [condition];
    const alias = `page_order_${i}`;
    const aggregate = (arg: SparqlExpression): SparqlExpression => ({
      kind: 'aggregate_expr',
      name: condition.direction === 'DESC' ? 'max' : 'min',
      args: [arg],
    });
    if (ownKeyPage[i]) {
      const value = `page_value_${i}`;
      const keyNeeded = new Set<string>([rootAlias]);
      expressionVariables(e, keyNeeded);
      keyPages.push({
        alias,
        page: {
          type: 'subselect',
          projection: [rootAlias],
          expressions: [{alias, expression: aggregate({kind: 'variable_expr', name: value})}],
          inner: {
            type: 'filter',
            expression: {kind: 'bound_expr', variable: value},
            inner: {type: 'extend', inner: prunePagePattern(algebra, keyNeeded), variable: value, expression: e},
          },
          groupBy: [rootAlias],
        },
      });
    } else {
      expressionVariables(e, needed);
      expressions.push({alias, expression: aggregate(e)});
    }
    return [boundFirst(alias), {expression: {kind: 'variable_expr', name: alias}, direction: condition.direction}];
  });
  // Ties are broken by the subject, so that consecutive pages neither repeat nor skip one. An
  // offset without an order pages in subject order, for the same reason.
  if ((keys.length > 0 || offset !== undefined) && !keys.some((k) => k.expression.kind === 'variable_expr' && k.expression.name === rootAlias)) {
    keys.push({expression: {kind: 'variable_expr', name: rootAlias}, direction: 'ASC'});
  }
  // A key computed by its own sub-SELECT is one value per subject: grouping by it changes nothing.
  const keyAliases = keyPages.map((k) => k.alias);
  const inner = keyPages.reduce<SparqlAlgebraNode>(
    (left, {page}) => ({type: 'left_join', left, right: page}),
    prunePagePattern(algebra, needed),
  );
  // Without a sort value to aggregate, the page is the distinct subjects: a
  // DISTINCT streams (a store can stop at the LIMIT), where a GROUP BY reads every subject first.
  const distinctSubjects = expressions.length === 0 && keyPages.length === 0;
  const page: SparqlAlgebraNode = {
    type: 'subselect',
    ...(distinctSubjects ? {distinct: true} : {}),
    projection: [rootAlias, ...keyAliases],
    ...(expressions.length > 0 ? {expressions} : {}),
    inner,
    ...(distinctSubjects ? {} : {groupBy: [rootAlias, ...keyAliases]}),
    ...(keys.length > 0 ? {orderBy: keys} : {}),
    ...(limit !== undefined ? {limit} : {}),
    ...(offset !== undefined ? {offset} : {}),
  };
  return {
    algebra: {type: 'join', left: page, right: algebra},
    orderBy: keys.length > 0 ? keys : undefined,
    keys: [...keyAliases, ...expressions.map((e) => e.alias)],
  };
}

// ---------------------------------------------------------------------------
// Pattern processing
// ---------------------------------------------------------------------------

/** A traversal with an inline filter (`p.friends.where(…)`): an OPTIONAL block of its own. */
type FilteredTraversal = {pattern: IRTraversePattern & {filter?: IRExpression}};

/** The aliases an expression reads that it does not bind itself (in an `EXISTS`). */
function freeAliases(expr: IRExpression, out: Set<string> = new Set()): Set<string> {
  switch (expr.kind) {
    case 'exists_expr': {
      const bound = new Set(traverseNodesIn(expr.pattern).map((t) => t.to));
      const inner = new Set(traverseNodesIn(expr.pattern).map((t) => t.from));
      if (expr.filter) freeAliases(expr.filter, inner);
      for (const alias of inner) if (!bound.has(alias)) out.add(alias);
      return out;
    }
    case 'property_expr':
      return out.add(expr.sourceAlias);
    case 'alias_expr':
      return out.add(expr.alias);
    case 'binary_expr':
      freeAliases(expr.left, out);
      return freeAliases(expr.right, out);
    case 'in_expr':
      freeAliases(expr.value, out);
      for (const element of expr.source.list) freeAliases(element, out);
      return out;
    case 'logical_expr':
      for (const part of expr.expressions) freeAliases(part, out);
      return out;
    case 'not_expr':
      return freeAliases(expr.expression, out);
    case 'function_expr':
    case 'aggregate_expr':
      for (const arg of expr.args) freeAliases(arg, out);
      return out;
    case 'entity_aggregate_expr': // Its patterns bind everything else it reads.
      for (const alias of [expr.entity, ...(expr.around ?? [])]) out.add(alias);
      return out;
    default:
      return out;
  }
}

/**
 * The block of a filtered traversal: its triple and everything its filter reads, and the filter.
 *
 * The filter may read values of the nodes around it (`^.boundary`). The block is evaluated on its
 * own before it is joined to them, so it binds those nodes itself, by the links that lead from them
 * to the filtered one (or by their type when no link does, below `Shop.match(…)`); the join on the
 * nodes makes the block theirs again.
 */
function filterBlockOf(
  block: FilteredTraversal,
  registry: VariableRegistry,
  context: {
    rootAlias: string;
    typeTriple: SparqlTriple;
    subjects?: readonly string[];
    /** The block stands alone (a sub-SELECT): it binds the root itself. */
    alone?: boolean;
    traversals: ReadonlyMap<string, IRTraversePattern>;
    projection: IRSelectQuery['projection'];
  },
): {inner: SparqlAlgebraNode; filter: SparqlExpression} {
  const {pattern} = block;
  const filter = pattern.filter!;
  const steps = pattern.filterPatterns ?? [];
  const own = new Set([pattern.to]);
  for (const step of steps) {
    if (own.has(step.from)) own.add(step.to);
    registry.link(step.from, step.property, step.to);
  }
  const reached = new Set(steps.map((step) => step.to));
  const outer = new Set<string>();
  for (const alias of [...freeAliases(filter), ...steps.map((step) => step.from)]) {
    if (!own.has(alias) && !reached.has(alias)) outer.add(alias);
  }
  const scope = registry.scoped((alias) =>
    outer.has(alias) || (reached.has(alias) && !own.has(alias)));
  const optional: SparqlTriple[] = [];
  const triples = [buildTraverseTriple(pattern, registry)];

  // A plain filter reads its node's own properties, each OPTIONAL. One that compares nodes takes
  // what the comparison cannot do without as part of the pattern: a join of the two, which a store
  // can answer from an index, instead of a filter over every pair.
  const compares = steps.length > 0 || outer.size > 0 || matchedShapeOf(pattern.property) !== undefined;
  const required: SparqlTriple[] = [];
  const requiredKeys = compares ? requiredBindings(filter) : new Set<string>();
  processExpressionForProperties(filter, scope, optional, required, requiredKeys);
  // A list the query projects is read here, cells included, when the filter reads it first.
  for (const {expression} of context.projection) {
    if (expression.kind !== 'property_expr' || !expression.list || expression.sourceAlias !== pattern.to) continue;
    const head = scope.get(expression.sourceAlias, expression.property);
    if (head) registry.markList(head);
  }

  const requiredSteps = requiredTraversals(requiredKeys, new Map(steps.map((step) => [step.to, step])));
  for (const step of steps) if (requiredSteps.has(step.to)) triples.push(buildTraverseTriple(step, registry));
  triples.push(...required);

  // The nodes around: linked to the filtered one, or found by their type.
  const mentions = (alias: string) =>
    triples.some((t) => [t.subject, t.object].some((term) => aliasOf(term) === alias));
  const anchors: SparqlTriple[] = [];
  const anchor = (triple: SparqlTriple) => {
    if (![...anchors, triples[0]].some((t) => JSON.stringify(t) === JSON.stringify(triple))) anchors.push(triple);
  };
  let rootByType = false;
  for (const alias of outer) {
    let current = pattern.from;
    while (current !== alias && context.traversals.has(current)) {
      const link = context.traversals.get(current)!;
      anchor(buildTraverseTriple(link, registry));
      current = link.from;
    }
    const linked = [triples[0], ...anchors].some((t) => aliasOf(t.subject) === alias);
    if (linked) continue;
    if (alias === context.rootAlias) {
      rootByType = true;
      anchor(context.typeTriple);
    } else {
      const link = context.traversals.get(alias);
      if (link) anchor(buildTraverseTriple(link, registry));
      else if (!mentions(alias)) {
        throw new Error('A filter reads a node of a scope that does not lead to the relation it filters.');
      }
    }
  }

  let inner: SparqlAlgebraNode = {type: 'bgp', triples: [...triples, ...anchors]};
  if ((rootByType || context.alone) && context.subjects) {
    inner = joinNodes({type: 'values', variable: context.rootAlias, iris: [...context.subjects]}, inner);
  }
  // Optional values, and the optional steps with everything read beyond them inside.
  const withOptionals = (node: SparqlAlgebraNode, aliases: (alias: string) => boolean): SparqlAlgebraNode => {
    let wrapped = node;
    for (const triple of optional) {
      if (aliases(aliasOf(triple.subject) ?? '')) {
        wrapped = wrapOptional(wrapped, propertyBlock(triple, scope));
      }
    }
    for (const step of steps) {
      if (requiredSteps.has(step.to) || !aliases(step.from)) continue;
      const beyond = withOptionals({type: 'bgp', triples: [buildTraverseTriple(step, registry)]}, (alias) => alias === step.to);
      wrapped = wrapOptional(wrapped, beyond);
    }
    return wrapped;
  };
  const optionalSteps = new Set(steps.filter((step) => !requiredSteps.has(step.to)).map((step) => step.to));
  inner = withOptionals(inner, (alias) => !optionalSteps.has(alias));
  return {inner, filter: convertCondition(filter, scope, optional)};
}

function processPattern(
  pattern: IRGraphPattern,
  registry: VariableRegistry,
  traverseTriples: SparqlTriple[],
  optionalPropertyTriples: SparqlTriple[],
  filteredTraverseBlocks?: FilteredTraversal[],
  subSelectAliases?: ReadonlySet<string>,
): void {
  switch (pattern.kind) {
    case 'shape_scan':
      // Additional shape scans (non-root) are handled as type triples
      // but this case is rare — root is handled separately
      break;

    case 'traverse': {
      // Register the traverse variable: (from, property) → to
      // A filtered one holds some of the values only: the path itself (`{all: p.friends, some:
      // p.friends.where(…)}`) reads them under a variable of its own.
      if (pattern.filter) registry.link(pattern.from, pattern.property, pattern.to);
      else registry.set(pattern.from, pattern.property, pattern.to);
      // Traversals wrapped in a sub-SELECT (inner LIMIT/OFFSET) are emitted
      // separately — don't add their triple to the required BGP here.
      if (subSelectAliases?.has(pattern.to)) {
        break;
      }
      // Add traverse triple to required pattern (or filtered block if inline where)
      const triple = buildTraverseTriple(pattern, registry);
      if (pattern.filter && filteredTraverseBlocks) {
        filteredTraverseBlocks.push({pattern: pattern as FilteredTraversal['pattern']});
      } else {
        traverseTriples.push(triple);
      }
      break;
    }

    case 'join': {
      for (const sub of pattern.patterns) {
        processPattern(sub, registry, traverseTriples, optionalPropertyTriples, filteredTraverseBlocks, subSelectAliases);
      }
      break;
    }

    case 'optional': {
      // Optional patterns — process inner patterns but keep them optional
      processPattern(pattern.pattern, registry, traverseTriples, optionalPropertyTriples, filteredTraverseBlocks, subSelectAliases);
      break;
    }

    case 'union': {
      for (const branch of pattern.branches) {
        processPattern(branch, registry, traverseTriples, optionalPropertyTriples, filteredTraverseBlocks, subSelectAliases);
      }
      break;
    }

    case 'exists': {
      processPattern(pattern.pattern, registry, traverseTriples, optionalPropertyTriples, filteredTraverseBlocks, subSelectAliases);
      break;
    }

    case 'minus': {
      // MINUS patterns are handled separately in selectToAlgebra — skip in processPattern.
      break;
    }
  }
}

// ---------------------------------------------------------------------------
// Expression processing — discover property_expr references
// ---------------------------------------------------------------------------

function processExpressionForProperties(
  expr: IRExpression,
  registry: VariableRegistry,
  optionalPropertyTriples: SparqlTriple[],
  requiredPropertyTriples: SparqlTriple[] = [],
  requiredPropertyKeys = new Set<string>(),
): void {
  switch (expr.kind) {
    case 'property_expr': {
      if (!registry.has(expr.sourceAlias, expr.property)) {
        const varName = registry.getOrCreate(expr.sourceAlias, expr.property);
        const triple = stepTriple(registry.term(expr.sourceAlias), expr, varTerm(varName));
        const triples = requiredPropertyKeys.has(bindingKey(expr.sourceAlias, expr.property))
          ? requiredPropertyTriples
          : optionalPropertyTriples;
        triples.push(triple);
      }
      // A projected list reads its cells too, also when another part of the query (a filter)
      // made the triple of its head.
      if (expr.list) registry.markList(registry.get(expr.sourceAlias, expr.property)!);
      break;
    }
    case 'binary_expr':
      processExpressionForProperties(
        expr.left,
        registry,
        optionalPropertyTriples,
        requiredPropertyTriples,
        requiredPropertyKeys,
      );
      processExpressionForProperties(
        expr.right,
        registry,
        optionalPropertyTriples,
        requiredPropertyTriples,
        requiredPropertyKeys,
      );
      break;
    case 'in_expr':
      // What an element of the list reads stays optional: another element may match.
      processExpressionForProperties(
        expr.value,
        registry,
        optionalPropertyTriples,
        requiredPropertyTriples,
        requiredPropertyKeys,
      );
      for (const element of expr.source.list) {
        processExpressionForProperties(element, registry, optionalPropertyTriples, requiredPropertyTriples, requiredPropertyKeys);
      }
      break;
    case 'logical_expr':
      for (const sub of expr.expressions) {
        processExpressionForProperties(
          sub,
          registry,
          optionalPropertyTriples,
          requiredPropertyTriples,
          requiredPropertyKeys,
        );
      }
      break;
    case 'not_expr':
      processExpressionForProperties(
        expr.expression,
        registry,
        optionalPropertyTriples,
        requiredPropertyTriples,
        requiredPropertyKeys,
      );
      break;
    case 'function_expr':
      for (const arg of expr.args) {
        processExpressionForProperties(
          arg,
          registry,
          optionalPropertyTriples,
          requiredPropertyTriples,
          requiredPropertyKeys,
        );
      }
      break;
    case 'aggregate_expr':
      for (const arg of expr.args) {
        processExpressionForProperties(
          arg,
          registry,
          optionalPropertyTriples,
          requiredPropertyTriples,
          requiredPropertyKeys,
        );
      }
      break;
    case 'entity_aggregate_expr':
      if (!registry.block(expr.alias)) {
        registry.setBlock(expr.alias, entityAggregateBlock(expr, registry));
        // Stands for the block (`propertyBlock`), at the place of a property of the entity.
        optionalPropertyTriples.push(tripleOf(registry.term(expr.entity), varTerm(expr.alias), varTerm(expr.alias)));
      }
      break;
    case 'exists_expr':
      // exists_expr filter properties belong INSIDE the EXISTS block, not in
      // the outer scope. Do NOT register them here — convertExpression's
      // exists_expr handler will collect and emit them locally.
      break;
    case 'literal_expr':
    case 'reference_expr':
    case 'alias_expr':
      // No property references to discover
      break;
  }
}

/**
 * The bindings a condition cannot be true without: those a FILTER on it may join. The others stay
 * OPTIONAL. A comparison with a missing value is false ({@link convertCondition}), so what is
 * negated needs no value, and an `or` only what every branch needs. A traversed node is
 * `bindingKey(alias, '')`.
 */
function requiredBindings(expr: IRExpression, truth = true): Set<string> {
  const all = (exprs: readonly IRExpression[]) => mergeKeySets(...exprs.map((e) => requiredBindings(e, truth)));
  switch (expr.kind) {
    case 'not_expr':
      return requiredBindings(expr.expression, !truth);
    case 'logical_expr':
      return (expr.operator === 'and') === truth
        ? all(expr.expressions)
        : intersectKeySets(expr.expressions.map((e) => requiredBindings(e, truth)));
  }
  if (!truth) return new Set<string>();
  switch (expr.kind) {
    case 'property_expr':
      return new Set([bindingKey(expr.sourceAlias, expr.property)]);
    case 'alias_expr':
      return new Set([bindingKey(expr.alias, '')]);
    case 'in_expr':
      // The tested value must be bound; an element of the list need not be, as another may match.
      return requiredValues(expr.value);
    case 'binary_expr': {
      // The truth of a condition is false without its values.
      const required = (e: IRExpression) => (comparesTruth(expr) && isCondition(e) ? new Set<string>() : requiredValues(e));
      return mergeKeySets(required(expr.left), required(expr.right));
    }
    case 'function_expr': {
      // BOUND tests for a value and COALESCE has a fallback for it; the branches of an IF may
      // each read what the other does without.
      const name = expr.name.toUpperCase();
      // A value is only there with the node it is read from: `p.bestFriend.hobby.isDefined()`.
      if (name === 'BOUND') {
        return new Set([...mergeKeySets(...expr.args.map(requiredValues))].map((key) => bindingKey(key.slice(0, key.indexOf('::')), '')));
      }
      return ['COALESCE', 'IF'].includes(name)
        ? new Set<string>()
        : mergeKeySets(...expr.args.map(requiredValues));
    }
    default: // Aggregates, quantifiers and constants; an unknown kind is refused where it is converted.
      return new Set<string>();
  }
}

/** Whether a comparison reads a condition as true or false. */
const comparesTruth = (expr: IRExpression & {kind: 'binary_expr'}): boolean =>
  (expr.operator === '=' || expr.operator === '!=') && (isCondition(expr.left) || isCondition(expr.right));

/** The bindings an operand has no value without. What it negates, combines or tests with BOUND may still be missing. */
const requiredValues = (operand: IRExpression): Set<string> =>
  operand.kind === 'not_expr' || operand.kind === 'logical_expr' ||
  (operand.kind === 'function_expr' && operand.name.toUpperCase() === 'BOUND') ? new Set() : requiredBindings(operand);

/** Whether an expression always has a value, whatever its node lacks. */
function alwaysHasValue(expr: IRExpression): boolean {
  switch (expr.kind) {
    case 'literal_expr':
    case 'reference_expr':
    case 'exists_expr':
    case 'not_expr': // In a condition, where a missing value under it counts as false.
      return true;
    case 'entity_aggregate_expr':
      return expr.aggregate.name === 'count';
    case 'binary_expr':
      return comparesConditions(expr) || [expr.left, expr.right].every((e) => e.kind !== 'not_expr' && e.kind !== 'logical_expr' && alwaysHasValue(e));
    case 'logical_expr':
      return expr.expressions.every(alwaysHasValue);
    case 'function_expr':
      return expr.name.toUpperCase() === 'BOUND';
    default:
      return false;
  }
}

/**
 * Convert the condition of a FILTER. In SPARQL a comparison with a missing value is an error, and
 * so is its negation, so both would leave the node out. Here the comparison is false and its
 * negation true: `!COALESCE(?a0_hobby = "Go", false)`.
 */
function convertCondition(expr: IRExpression, registry: VariableRegistry, triples: SparqlTriple[] = []): SparqlExpression {
  /** True or false, also without a value. */
  const truthOf = (e: IRExpression): SparqlExpression => {
    const inner = convertCondition(e, registry, triples);
    return alwaysHasValue(e) ? inner
      : {kind: 'function_expr', name: 'COALESCE', args: [inner, {kind: 'literal_expr', value: 'false', datatype: xsd.boolean.id}]};
  };
  switch (expr.kind) {
    case 'not_expr':
      return {kind: 'not_expr', inner: truthOf(expr.expression)};
    case 'binary_expr': {
      if (!comparesTruth(expr)) return convertExpression(expr, registry, triples);
      const side = (e: IRExpression) => (isCondition(e) ? truthOf(e) : convertExpression(e, registry, triples));
      return {kind: 'binary_expr', op: expr.operator, left: side(expr.left), right: side(expr.right)};
    }
    case 'logical_expr':
      return {kind: 'logical_expr', op: expr.operator, exprs: expr.expressions.map((e) => convertCondition(e, registry, triples))};
    default:
      return convertExpression(expr, registry, triples);
  }
}

/** The traversed nodes among `required` bindings, with those they are reached through. */
function requiredTraversals(
  required: ReadonlySet<string>,
  traversals: ReadonlyMap<string, IRTraversePattern>,
): Set<string> {
  const out = new Set<string>();
  for (const key of required) markAliasAndAncestors(key.slice(0, key.indexOf('::')), traversals, out);
  return out;
}

/**
 * `node` with what `condition` reads over `traversals` of its own, and the condition as a FILTER. What
 * the condition cannot hold without is joined; the rest is OPTIONAL, below the node it is read from.
 */
function filterOn(
  node: SparqlAlgebraNode,
  condition: IRExpression,
  traversals: readonly IRTraversePattern[],
  registry: VariableRegistry,
  required = requiredBindings(condition),
): SparqlFilter {
  for (const t of traversals) registry.set(t.from, t.property, t.to);
  const joined = requiredTraversals(required, new Map(traversals.map((t) => [t.to, t])));
  const optional = traversals.filter((t) => !joined.has(t.to));
  const optionalTriples: SparqlTriple[] = [];
  const requiredTriples: SparqlTriple[] = [];
  processExpressionForProperties(condition, registry, optionalTriples, requiredTriples, required);

  const isOf = (triple: SparqlTriple, alias: string) => aliasOf(triple.subject) === alias;
  const withOptionals = (inner: SparqlAlgebraNode, triples: SparqlTriple[], children: IRTraversePattern[]): SparqlAlgebraNode => {
    for (const triple of triples) inner = wrapOptional(inner, propertyBlock(triple, registry));
    for (const child of children) {
      inner = wrapOptional(inner, withOptionals(
        {type: 'bgp', triples: [buildTraverseTriple(child, registry)]},
        optionalTriples.filter((triple) => isOf(triple, child.to)),
        optional.filter((t) => t.from === child.to),
      ));
    }
    return inner;
  };
  const triples = [...traversals.filter((t) => joined.has(t.to)).map((t) => buildTraverseTriple(t, registry)), ...requiredTriples];
  const inner = withOptionals(
    triples.length === 0 ? node : joinNodes(node.type === 'bgp' && node.triples.length === 0 ? null : node, {type: 'bgp', triples}),
    optionalTriples.filter((triple) => !optional.some((t) => isOf(triple, t.to))),
    optional.filter((t) => !optional.some((parent) => parent.to === t.from)),
  );
  return {type: 'filter', expression: convertCondition(condition, registry), inner};
}

// ---------------------------------------------------------------------------
// Expression conversion
// ---------------------------------------------------------------------------

/**
 * The `sh:datatype` of the property a literal is being compared AGAINST, when the
 * comparison has one. Only temporal values use it (see the `literal_expr` case):
 * it is what tells an `xsd:date` property's filter to render `"2020-01-01"^^xsd:date`
 * rather than a full timestamp that can never equal the stored term.
 */
function siblingDatatype(expr: IRExpression | undefined): string | undefined {
  if (!expr) return undefined;
  if (expr.kind === 'property_expr') {
    return resolvePropertyDatatype(expr.property);
  }
  return undefined;
}

function convertExpression(
  expr: IRExpression,
  registry: VariableRegistry,
  optionalPropertyTriples: SparqlTriple[],
  datatypeHint?: string,
): SparqlExpression {
  switch (expr.kind) {
    case 'literal_expr': {
      const value = expr.value;
      if (value === null || value === undefined) {
        return {kind: 'literal_expr', value: ''};
      }
      // A temporal literal must carry its datatype. SPARQL's `=` on a plain literal
      // and an `^^xsd:dateTime` one is a type error, so the row is dropped: an
      // untyped date filter matched NOTHING against data core itself wrote. The
      // lexical form follows the compared property's declared datatype, the same
      // rule `dateToTerm` applies on the mutation side.
      if (value instanceof Date) {
        const term = dateToTerm(value, datatypeHint);
        return {
          kind: 'literal_expr',
          value: term.kind === 'literal' ? term.value : String(value),
          datatype: term.kind === 'literal' ? term.datatype : XSD_DATETIME,
        };
      }
      if (expr.datatype !== undefined) {
        return {kind: 'literal_expr', value: String(value), datatype: expr.datatype};
      }
      if (typeof value === 'string' && datatypeHint && isStringLexicalDatatype(datatypeHint)) {
        return {kind: 'literal_expr', value, datatype: datatypeHint};
      }
      if (typeof value === 'boolean') {
        return {
          kind: 'literal_expr',
          value: String(value),
          datatype: XSD_BOOLEAN,
        };
      }
      if (typeof value === 'number') {
        if (Number.isInteger(value)) {
          return {
            kind: 'literal_expr',
            value: String(value),
            datatype: XSD_INTEGER,
          };
        }
        return {
          kind: 'literal_expr',
          value: String(value),
          datatype: XSD_DOUBLE,
        };
      }
      return {kind: 'literal_expr', value: String(value)};
    }

    case 'reference_expr':
      return {kind: 'iri_expr', value: resolvedContextIri(expr.value, expr.contextName)};

    case 'alias_expr': {
      const node = registry.nodes.get(expr.alias);
      return node === undefined ? {kind: 'variable_expr', name: expr.alias} : {kind: 'iri_expr', value: node};
    }

    case 'property_expr': {
      const varName = registry.getOrCreate(expr.sourceAlias, expr.property);
      return {kind: 'variable_expr', name: varName};
    }

    case 'in_expr': {
      const listHint = siblingDatatype(expr.value);
      return {
        kind: 'in_expr',
        negated: expr.negated,
        value: convertExpression(expr.value, registry, optionalPropertyTriples),
        list: expr.source.list.map((e) =>
          convertExpression(e, registry, optionalPropertyTriples, listHint),
        ),
      };
    }

    case 'binary_expr':
      return {
        kind: 'binary_expr',
        op: expr.operator,
        left: convertExpression(
          expr.left, registry, optionalPropertyTriples, siblingDatatype(expr.right),
        ),
        right: convertExpression(
          expr.right, registry, optionalPropertyTriples, siblingDatatype(expr.left),
        ),
      };

    case 'logical_expr':
      return {
        kind: 'logical_expr',
        op: expr.operator,
        exprs: expr.expressions.map((e) =>
          convertExpression(e, registry, optionalPropertyTriples),
        ),
      };

    case 'not_expr':
      return {
        kind: 'not_expr',
        inner: convertExpression(expr.expression, registry, optionalPropertyTriples),
      };

    case 'function_expr':
      return {
        kind: 'function_expr',
        name: expr.name,
        args: expr.args.map((a) =>
          convertExpression(a, registry, optionalPropertyTriples),
        ),
      };

    case 'aggregate_expr':
      return {
        kind: 'aggregate_expr',
        name: expr.name,
        args: expr.args.map((a) =>
          convertExpression(a, registry, optionalPropertyTriples),
        ),
        // A count counts distinct values (see IRAggregateExpression): a select that joins two
        // multi-valued paths yields their cross product, and COUNT(?x) would count its rows.
        ...(expr.name === 'count' ? {distinct: true} : {}),
      };

    case 'entity_aggregate_expr': {
      const value: SparqlExpression = {kind: 'variable_expr', name: expr.alias};
      return expr.aggregate.name === 'count'
        ? {kind: 'function_expr', name: 'COALESCE', args: [value, {kind: 'literal_expr', value: '0', datatype: XSD_INTEGER}]}
        : value;
    }

    case 'exists_expr': {
      // Convert exists expression with inner pattern + filter.
      // Filter property triples must live INSIDE the EXISTS block
      // (not in the outer scope), so we collect them locally.
      if (!expr.filter) return {kind: 'exists_expr', pattern: convertExistsPattern(expr.pattern, registry), negated: false};
      // The path to the member is matched; what the filter reads from there on, as it needs it.
      const {member, filter} = expr;
      if (member === undefined) {
        return {kind: 'exists_expr', pattern: filterOn(convertExistsPattern(expr.pattern, registry), filter, [], registry), negated: false};
      }
      const traversals = traversePatternsOf(expr.pattern);
      const onPath = new Set<string>();
      markAliasAndAncestors(member, new Map(traversals.map((t) => [t.to, t])), onPath);
      const path = traversals.filter((t) => onPath.has(t.to));
      const others = traversals.filter((t) => !onPath.has(t.to));
      const inner = registry.scope();
      // One of a node further out is a sub-select of its own (`entityAggregateBlock`), joined on that node.
      const reached = new Set([...path.map((t) => t.from), member]);
      const aggregates = entityAggregatesIn(filter).filter(({entity}) => reached.has(entity));
      const rest = patternsBesideTraversals(expr.pattern);
      const typed = (patterns = rest) => convertExistsPattern({kind: 'join', patterns}, registry);
      let node: SparqlAlgebraNode;
      if (path.length > 0) {
        node = {type: 'bgp', triples: path.map((t) => buildTraverseTriple(t, registry))};
        if (rest.length > 0) node = joinNodes(node, typed());
      } else {
        // The type of the member is not asked for beside a triple of its own.
        const untyped = aggregates.length === 0 && requiresTripleOf(member, filter, others);
        node = typed(untyped ? rest.filter((p) => p.kind !== 'shape_scan') : rest);
      }
      if (aggregates.length > 0) {
        // A known node is no variable to group by, and the step to it starts at none.
        const keys = [...path.filter((t) => t.node === undefined).map((t) => t.from), member].filter((alias) => !inner.nodes.has(alias));
        node = memberAggregateBlock(aggregates, node, keys, inner);
        for (const {alias} of aggregates) inner.setBlock(alias, node);
      }
      // Beside that sub-select nothing is joined: the filter alone asks for what it needs.
      const pattern = filterOn(node, filter, others, inner, aggregates.length > 0 ? new Set() : undefined);
      return {kind: 'exists_expr', pattern, negated: false};
    }

    default:
      throw new Error(`Unknown IR expression kind: ${(expr as never as {kind: string}).kind}`);
  }
}

/** The traversals a condition's pattern is made of. */
const traversePatternsOf = (pattern: IRGraphPattern): IRTraversePattern[] =>
  pattern.kind === 'traverse' ? [pattern] : pattern.kind === 'join' ? pattern.patterns.flatMap(traversePatternsOf) : [];

/**
 * A link that `condition` reads neither itself nor on the way to a node it reads, as text for a refusal. It would
 * be OPTIONAL, so its absence would leave no node out. Core lowers each link from a path of the condition.
 */
function unreadLink(traversals: readonly IRTraversePattern[], condition: IRExpression): string | undefined {
  const named = new Set<unknown>();
  const visit = (part: unknown): void => {
    if (!part || typeof part !== 'object') return;
    const {kind, sourceAlias, alias, entity, member, from} = part as Record<string, unknown>;
    if (kind === 'literal_expr') return;
    for (const name of [sourceAlias, alias, entity, member, from]) named.add(name);
    Object.values(part).forEach(visit);
  };
  visit(condition);
  const read = new Set<string>();
  const byTarget = new Map(traversals.map((t) => [t.to, t]));
  for (const {to} of traversals) if (named.has(to)) markAliasAndAncestors(to, byTarget, read);
  const unread = traversals.find((t) => !read.has(t.to));
  return unread && `the link to '${unread.to}'`;
}

/**
 * The links the condition of a bulk write reads. A pattern that asks for more would narrow the write; the
 * lowering puts that in the condition, so one in hand-written IR is refused rather than dropped.
 */
function writeTraversals(query: IRDeleteWhereMutation | IRUpdateWhereMutation): IRTraversePattern[] {
  const patterns = query.wherePatterns ?? [];
  const beside = patterns.flatMap(patternsBesideTraversals).map(({kind}) => `'${kind}'`);
  const traversals = patterns.flatMap(traversePatternsOf);
  if (traversals.some((traversal) => traversal.filter)) beside.push("'filter'");
  const unread = query.where && unreadLink(traversals, query.where);
  if (unread) beside.push(unread);
  if (beside.length > 0) {
    throw new Error(
      `A ${query.kind} mutation holds only plain links that its \`where\` reads in its \`wherePatterns\`: ${beside[0]} would be ` +
      'left out, and the write would reach more nodes. Put it in `where`, for example as an `exists_expr`.',
    );
  }
  if (traversals.length > 0 && !query.where) {
    throw new Error(`A ${query.kind} mutation has \`wherePatterns\` but no \`where\` that reads them, so it would write every instance.`);
  }
  return traversals;
}

/** The aggregates a condition reads of its own entity, not those inside a quantifier. */
function entityAggregatesIn(expr: IRExpression): IREntityAggregateExpression[] {
  switch (expr.kind) {
    case 'entity_aggregate_expr':
      return [expr];
    case 'binary_expr':
      return [expr.left, expr.right].flatMap(entityAggregatesIn);
    case 'logical_expr':
      return expr.expressions.flatMap(entityAggregatesIn);
    case 'not_expr':
      return entityAggregatesIn(expr.expression);
    case 'function_expr':
      return expr.args.flatMap(entityAggregatesIn);
    case 'in_expr':
      return [expr.value, ...expr.source.list].flatMap(entityAggregatesIn);
    default:
      return [];
  }
}

/** What a condition's pattern holds beside those: its type checks, and any `union` or `optional` as it stands. */
const patternsBesideTraversals = (pattern: IRGraphPattern): IRGraphPattern[] =>
  pattern.kind === 'traverse' ? [] : pattern.kind === 'join' ? pattern.patterns.flatMap(patternsBesideTraversals) : [pattern];

/** Whether `condition` cannot hold without a triple of `alias` itself, so that its pattern binds it. */
function requiresTripleOf(alias: string, condition: IRExpression, traversals: readonly IRTraversePattern[]): boolean {
  const required = requiredBindings(condition);
  const joined = requiredTraversals(required, new Map(traversals.map((t) => [t.to, t])));
  return traversals.some((t) => t.from === alias && joined.has(t.to)) ||
    [...required].some((key) => key.startsWith(bindingKey(alias, '')) && key !== bindingKey(alias, ''));
}

/**
 * Convert an exists pattern (from exists_expr) into an algebra node.
 * Recursively handles all IR graph pattern kinds.
 */
function convertExistsPattern(
  pattern: IRGraphPattern,
  registry: VariableRegistry,
): SparqlAlgebraNode {
  switch (pattern.kind) {
    case 'traverse': {
      return {type: 'bgp', triples: [buildTraverseTriple(pattern, registry)]};
    }

    case 'join': {
      let result: SparqlAlgebraNode | null = null;
      for (const sub of pattern.patterns) {
        const subNode = convertExistsPattern(sub, registry);
        result = result ? joinNodes(result, subNode) : subNode;
      }
      return result || {type: 'bgp', triples: []};
    }

    case 'shape_scan': {
      return {
        type: 'bgp',
        triples: [
          tripleOf(
            registry.term(pattern.alias),
            iriTerm(RDF_TYPE),
            iriTerm(resolveShapeScanIri(pattern.shape)),
          ),
        ],
      };
    }

    case 'optional': {
      const inner = convertExistsPattern(pattern.pattern, registry);
      return wrapOptional({type: 'bgp', triples: []}, inner);
    }

    case 'union': {
      let result: SparqlAlgebraNode | null = null;
      for (const branch of pattern.branches) {
        const branchNode = convertExistsPattern(branch, registry);
        if (!result) {
          result = branchNode;
        } else {
          result = {type: 'union', left: result, right: branchNode};
        }
      }
      return result || {type: 'bgp', triples: []};
    }

    case 'exists': {
      return convertExistsPattern(pattern.pattern, registry);
    }

    case 'minus': {
      return convertExistsPattern(pattern.pattern, registry);
    }

    default:
      throw new Error(`Unsupported pattern kind in EXISTS: ${(pattern as never as {kind: string}).kind}`);
  }
}

/**
 * Resolve what variable name an IR expression ultimately refers to.
 */
function resolveExpressionVariable(
  expr: IRExpression,
  registry: VariableRegistry,
): string | null {
  switch (expr.kind) {
    case 'alias_expr':
      return expr.alias;
    case 'property_expr':
      return registry.getOrCreate(expr.sourceAlias, expr.property);
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Mutation conversions
// ---------------------------------------------------------------------------

/** The numeric datatypes a shape may declare, and the DSL accepts a number for. */
const NUMERIC_DATATYPES = new Set([
  XSD_INTEGER,
  XSD_DOUBLE,
  xsd.long.id,
  xsd.decimal.id,
  xsd.float.id,
]);

/**
 * The datatype to write a number as: the one its property declares, falling back
 * to the shape of the value itself. Without the declared datatype a property
 * typed `xsd:long` stored `xsd:integer` and one typed `xsd:decimal` stored
 * `xsd:double` — a value the store round-trips as a different term than the
 * shape says it holds.
 */
function numericDatatype(value: number, datatype?: string): string {
  if (datatype && NUMERIC_DATATYPES.has(datatype)) return datatype;
  return Number.isInteger(value) ? XSD_INTEGER : XSD_DOUBLE;
}

/**
 * A `Date` in the lexical form its property asks for. `xsd:date` and `xsd:dateTime` take a `Date`
 * and only a `Date`, so the declared `sh:datatype` is what decides whether that instant is
 * written as a date or a full timestamp. With no declared datatype the term stays `xsd:dateTime`.
 *
 * `xsd:time` takes a STRING instead (see `STRING_LEXICAL_DATATYPES`): a `Date` cannot represent a
 * time of day without inventing a date alongside it, which then has to be discarded here and
 * makes two identical clock times on different days compare unequal. The `XSD_TIME` branch below
 * remains for a `Date` that reaches an `xsd:time` property some other way.
 */
function dateToTerm(value: Date, datatype?: string): SparqlTerm {
  const iso = value.toISOString();
  if (datatype === XSD_DATE) return literalTerm(iso.slice(0, 10), XSD_DATE);
  if (datatype === XSD_TIME) return literalTerm(iso.slice(11), XSD_TIME);
  return literalTerm(iso, XSD_DATETIME);
}

/**
 * Datatypes whose lexical form IS a string, so a plain string value must be typed from the
 * DECLARED datatype rather than written as a plain literal.
 *
 * A deliberate allow-list rather than "type every string from whatever is declared". A string
 * reaching a numeric or boolean property is a mistake that `assertValid` rejects; typing it here
 * would instead write a well-formed-looking `"abc"^^xsd:integer` and hide the error in the data.
 * Only datatypes a string is a VALID lexical form for belong here.
 */
const STRING_LEXICAL_DATATYPES = new Set<string>([XSD_TIME]);

/** {@link STRING_LEXICAL_DATATYPES}, and the datatypes of the registered query extensions (`geo:wktLiteral`). */
function isStringLexicalDatatype(datatype: string): boolean {
  return STRING_LEXICAL_DATATYPES.has(datatype) || extensionDatatype(datatype) !== undefined;
}

/**
 * Convert a field value to one or more SparqlTerm objects for triple objects.
 *
 * `datatype` is the property's declared `sh:datatype`. It decides the term type for temporal
 * values and for the string-lexical datatypes above; every other literal is still typed from the
 * JavaScript value, because that is what makes a wrong JS type a visible failure rather than a
 * silently mistyped triple.
 */
function fieldValueToTerms(
  value: IRFieldValue,
  options?: SparqlCompileOptions,
  datatype?: string,
): SparqlTerm[] {
  if (value === null || value === undefined) {
    return [];
  }

  if (typeof value === 'string') {
    // A plain literal is `xsd:string` in RDF 1.1, so a string for an `xsd:string` property needs
    // no explicit datatype. Anything else in the allow-list must carry one, or it is written
    // untyped and stops matching the property it was meant to fill.
    if (datatype && isStringLexicalDatatype(datatype)) {
      return [literalTerm(value, datatype)];
    }
    return [literalTerm(value)];
  }

  if (typeof value === 'number') {
    return [literalTerm(String(value), numericDatatype(value, datatype))];
  }

  if (typeof value === 'boolean') {
    return [literalTerm(String(value), XSD_BOOLEAN)];
  }

  if (value instanceof Date) {
    return [dateToTerm(value, datatype)];
  }

  if (isTypedLiteral(value)) return [literalTerm(value.lexical, value.datatype)];

  // Computed/expression value in create: create lowers to INSERT DATA (ground
  // triples, no WHERE), so an expression can't be evaluated here. Fail loudly
  // instead of silently emitting no triple (report 021 §3, G4).
  if (
    value &&
    typeof value === 'object' &&
    (isIRExpression(value) || 'ir' in (value as object))
  ) {
    throw new Error(
      'Computed/expression values are not supported in create (INSERT DATA has no WHERE clause to evaluate them). Use a literal value, or use update.',
    );
  }

  // NodeReferenceValue
  if (typeof value === 'object' && 'id' in value && !('shape' in value) && !('fields' in value)) {
    return [iriTerm((value as NodeReferenceValue).id)];
  }

  // IRNodeData — should not produce a term directly (handled by nested create)
  if (typeof value === 'object' && 'shape' in value && 'fields' in value) {
    return []; // Handled separately
  }

  // Array
  if (Array.isArray(value)) {
    const terms: SparqlTerm[] = [];
    for (const item of value) {
      terms.push(...fieldValueToTerms(item, options, datatype));
    }
    return terms;
  }

  return [];
}

/**
 * Mints the labels of the blank nodes of one INSERT DATA. Only a create passes one: blank
 * nodes in a `DELETE/INSERT … WHERE` template are minted once per WHERE solution, and the
 * update's cleanup UNION yields several, so the structure would be written several times.
 */
type BlankNodeMinter = {next: number};

/** How a nested create is written: an IRI-named, typed node, or an untyped blank node. */
type NestedNodeKind = 'iri' | 'blank';

/**
 * Where the nodes of a nested create are written under graph routing. An owned node (reached
 * through a `contains` property) and a blank node live with the node that holds them; any other
 * nested node is written into its own shape's routed graph, in the same update, because that is
 * where a read of its shape finds it. The link triple stays with the holder.
 *
 * `target` is the graph the triples being generated go to: `null` for the plan's own graph (what
 * the plan's `graph`, `WITH` or `graphIn` names), else a graph IRI (`graphs.default` for the
 * default graph). Triples for another target are collected in `elsewhere`.
 */
type NestedPlacement = {
  routing: ShapeGraphRouting;
  /** The plan's own graph when it is known at compile time; `undefined` when found at write time. */
  planGraph: string | undefined;
  elsewhere: Map<string, SparqlTriple[]>;
  target: string | null;
};

/** A placement for a mutation compiled with `routing`, or `undefined` without routing. */
function nestedPlacement(
  options: SparqlCompileOptions | undefined,
  planGraph: string | undefined,
): NestedPlacement | undefined {
  return options?.routing
    ? {routing: options.routing, planGraph, elsewhere: new Map(), target: null}
    : undefined;
}

/**
 * The plan's `elsewhere` blocks. With `WITH <g>` (`withGraph`) a template triple outside a `GRAPH`
 * block goes to `<g>`, so the default graph is named with the store's name for it.
 */
function elsewhereBlocks(
  placement: NestedPlacement | undefined,
  options: SparqlCompileOptions | undefined,
  withGraph?: string,
): SparqlGraphTriples[] | undefined {
  if (!placement || placement.elsewhere.size === 0) return undefined;
  return [...placement.elsewhere].map(([graph, triples]) => ({
    graph: graph === graphs.default && withGraph !== undefined ? defaultGraphStoreName(options) : graph,
    triples,
  }));
}

/** The store's name for the default graph (`SparqlOptions.mapGraphName`), or a refusal. */
function defaultGraphStoreName(
  options: SparqlCompileOptions | undefined,
  what = 'This write may find its subject in the default graph or in named graphs',
): string {
  const name = options?.mapGraphName ? options.mapGraphName(graphs.default) : null;
  if (!name) {
    throw new GraphQueryError(
      'unsupported-query-kind',
      `${what}, which a SPARQL store addresses through its own name for the default graph; this ` +
        'store has none (SparqlOptions.mapGraphName).',
      graphs.default,
    );
  }
  return name;
}

/**
 * True when the property's `sh:nodeKind` allows blank-node values (`sh:BlankNode`,
 * `sh:BlankNodeOrIRI`, `sh:BlankNodeOrLiteral`). A nested create under such a property may be
 * minted as a blank node, and a delete / replace through it removes its blank value.
 */
function isBlankCapable(ps: {nodeKind?: {id?: string}} | undefined): boolean {
  const nk = ps?.nodeKind?.id;
  return nk === shacl.BlankNode.id || nk === shacl.BlankNodeOrIRI.id || nk === shacl.BlankNodeOrLiteral.id;
}

/** `label` (shape) of a property shape, for error messages. */
function describeProperty(propertyId: string): string {
  const ps = findPropertyShapeById(propertyId);
  return ps?.label ? `'${ps.label}' (${propertyId})` : propertyId;
}

/**
 * How a nested create under `propertyId` is written, from the property's `sh:nodeKind`:
 *
 * | nodeKind | without id | with id |
 * |---|---|---|
 * | unset, `sh:IRI`, `sh:IRIOrLiteral` | IRI (minted) | IRI |
 * | `sh:BlankNode` | blank node | error: a blank node has no id |
 * | `sh:BlankNodeOrIRI` | blank node | IRI |
 * | `sh:BlankNodeOrLiteral` | blank node | error: an IRI is not allowed |
 * | `sh:Literal` | error | error |
 *
 * The rule is read from the receiving side's registry, so nothing about it travels on the wire.
 */
function nestedNodeKind(propertyId: string, data: IRNodeData): NestedNodeKind {
  const nk = findPropertyShapeById(propertyId)?.nodeKind?.id;
  switch (nk) {
    case shacl.BlankNodeOrIRI.id:
      return data.id ? 'iri' : 'blank';
    case shacl.BlankNode.id:
    case shacl.BlankNodeOrLiteral.id:
      if (data.id) {
        throw new Error(
          `Property ${describeProperty(propertyId)} is ${nk === shacl.BlankNode.id ? 'sh:BlankNode' : 'sh:BlankNodeOrLiteral'}: ` +
            `its nested value is written as a blank node, which has no id, but the value carries ` +
            `the id ${data.id}.`,
        );
      }
      return 'blank';
    case shacl.Literal.id:
      throw new Error(
        `Property ${describeProperty(propertyId)} is sh:Literal and cannot hold a nested node.`,
      );
    default:
      return 'iri';
  }
}

/**
 * Give every nested create of a mutation that will be written as an IRI and has no id a minted
 * one, in place, the way the store mints the id of a create's subject. The compiler then writes
 * the node under that id and the result mapper returns it, so the caller can address the node it
 * created. A node written as a blank node (see {@link nestedNodeKind}) keeps no id.
 */
export function mintNestedIds(
  query: IRCreateMutation | IRUpdateMutation | IRUpsertMutation | IRUpdateWhereMutation,
  options?: SparqlCompileOptions,
): void {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    withShapeCatalog(catalog, () => mintNestedIds(query, options));
    return;
  }
  mintNodeIds(query.data, options);
}

function mintNodeIds(data: IRNodeData, options?: SparqlCompileOptions): void {
  for (const field of data.fields) {
    for (const item of nestedCreatesOf(field.value)) {
      if (!item.id && mintsAsIri(field.property)) {
        item.id = generateEntityUri(item.shape, options);
      }
      mintNodeIds(item, options);
    }
  }
}

/** The nested creates a field value writes: itself, the items of an array, or a set's `add` items. */
function nestedCreatesOf(value: IRFieldValue): IRNodeData[] {
  const isNode = (v: unknown): v is IRNodeData =>
    !!v && typeof v === 'object' && 'shape' in v && 'fields' in v;
  if (Array.isArray(value)) return value.filter(isNode);
  if (isNode(value)) return [value];
  if (value && typeof value === 'object' && !isLiteralObject(value) && 'add' in value) {
    return ((value as IRSetModificationValue).add ?? []).filter(isNode);
  }
  return [];
}

/** True when a nested create without an id under `propertyId` is written as a (minted) IRI. */
function mintsAsIri(propertyId: string): boolean {
  const ps = findPropertyShapeById(propertyId);
  return !isBlankCapable(ps) && ps?.nodeKind?.id !== shacl.Literal.id;
}

/**
 * The triples of a nested create held by `subjectTerm` through `propertyId`: the edge, then the
 * nested node's own triples. `blanks` is the create's label minter; without one (the update
 * paths) a value that would be minted blank throws, see `generateNodeDataTriples`.
 */
function nestedCreateTriples(
  subjectTerm: SparqlTerm,
  propertyId: string,
  propertyTerm: SparqlTerm,
  data: IRNodeData,
  options?: SparqlCompileOptions,
  blanks?: BlankNodeMinter,
  placement?: NestedPlacement,
): SparqlTriple[] {
  const kind = nestedNodeKind(propertyId, data);
  if (kind === 'blank' && !blanks) {
    throw new Error(
      `Cannot write a blank node in an update: property ${describeProperty(propertyId)} allows ` +
        `blank nodes and its nested value has no id. An update writes its INSERT once per WHERE ` +
        `solution, which would duplicate the blank node. Write the value with the create of its ` +
        `parent${findPropertyShapeById(propertyId)?.nodeKind?.id === shacl.BlankNodeOrIRI.id ? ', or give it an id to write it as an IRI' : ''}.`,
    );
  }
  const child = placement && childPlacement(placement, propertyId, data, kind);
  const nested = generateNodeDataTriples(data, options, blanks, kind, child);
  const link = tripleOf(subjectTerm, propertyTerm, nested.term);
  if (!placement || !child || child.target === placement.target) return [link, ...nested.triples];
  const key = child.target!;
  const bucket = placement.elsewhere.get(key);
  if (bucket) bucket.push(...nested.triples);
  else placement.elsewhere.set(key, nested.triples);
  return [link];
}

/**
 * The placement of a nested node (see {@link NestedPlacement}): an owned or blank node stays
 * with its holder; any other node goes to its shape's routed graph. That graph is the plan's own
 * (`null`) when the two are the same, the plan's graph is known and the holder is written there
 * too; below a holder written elsewhere, the plan's graph is named, so the node's triples are
 * collected in a block of their own rather than with the holder's.
 */
function childPlacement(
  placement: NestedPlacement,
  propertyId: string,
  data: IRNodeData,
  kind: NestedNodeKind,
): NestedPlacement {
  if (kind === 'blank' || findPropertyShapeById(propertyId)?.contains) return placement;
  const graph = placement.routing.graphForShape(data.shape);
  return {...placement, target: graph === placement.planGraph && placement.target === null ? null : graph};
}

/**
 * Recursively generate triples for an IRNodeData (used in create and nested creates).
 * Returns the term used for this node and all generated triples.
 *
 * `kind` is decided by the caller from the property that holds the node (`nestedNodeKind`);
 * the root of a create is always an IRI. A blank node gets a fresh label and only its field
 * triples, no `rdf:type`: its shape is known from the property, and a SHACL path operator, the
 * case blank nodes exist for here, must be the subject of exactly one triple.
 */
function generateNodeDataTriples(
  data: IRNodeData,
  options?: SparqlCompileOptions,
  blanks?: BlankNodeMinter,
  kind: NestedNodeKind = 'iri',
  placement?: NestedPlacement,
): {term: SparqlTerm; triples: SparqlTriple[]} {
  const triples: SparqlTriple[] = [];
  let subjectTerm: SparqlTerm;
  if (kind === 'blank') {
    // Callers only pass 'blank' with a minter (`nestedCreateTriples` checks).
    subjectTerm = {kind: 'blank', label: `b${blanks!.next++}`};
  } else {
    subjectTerm = iriTerm(data.id || generateEntityUri(data.shape, options));
    // Type triple — resolve the SHACL NodeShapeData id in the IR to the ontology
    // targetClass URI (sibling of PR #77's SELECT-side resolveShapeScanIri).
    // Mutations were not covered by #77; see mutation-uri-fidelity.test.ts.
    triples.push(tripleOf(subjectTerm, iriTerm(RDF_TYPE), iriTerm(resolveShapeScanIri(data.shape))));
  }

  // Field triples
  for (const listedField of data.fields) {
    const propertyTerm = resolvePropertyPredicateTerm(listedField.property);
    // A list property writes its cells (a nested create of the first one).
    const field = {
      property: listedField.property,
      value: listFieldValue(listedField, subjectTerm.kind === 'iri' ? subjectTerm.value : undefined),
    };

    // Skip undefined/null values in create
    if (field.value === undefined || field.value === null) {
      continue;
    }

    // Handle arrays (multi-value fields)
    if (Array.isArray(field.value)) {
      for (const item of field.value) {
        if (item && typeof item === 'object' && 'shape' in item && 'fields' in item) {
          triples.push(
            ...nestedCreateTriples(subjectTerm, field.property, propertyTerm, item as IRNodeData, options, blanks, placement),
          );
        } else {
          const terms = fieldValueToTerms(item, options, resolvePropertyDatatype(field.property));
          for (const term of terms) {
            triples.push(tripleOf(subjectTerm, propertyTerm, term));
          }
        }
      }
      continue;
    }

    // Handle nested IRNodeData
    if (typeof field.value === 'object' && 'shape' in field.value && 'fields' in field.value) {
      triples.push(
        ...nestedCreateTriples(subjectTerm, field.property, propertyTerm, field.value as IRNodeData, options, blanks, placement),
      );
      continue;
    }

    // Simple value
    const terms = fieldValueToTerms(field.value, options, resolvePropertyDatatype(field.property));
    for (const term of terms) {
      triples.push(tripleOf(subjectTerm, propertyTerm, term));
    }
  }

  return {term: subjectTerm, triples};
}

/**
 * A mutation plan writing into `graph` (the mutation's `.into()` graph or the store's routed one):
 * `INSERT DATA { GRAPH <g> { … } }`, or `WITH <g>` before a DELETE/INSERT, which makes the graph
 * the target of both templates and the dataset of the WHERE, so an update's old values and an
 * owned walk are read and removed in that graph only (a delete's incoming references and a linked
 * node's reads under routing name their own graphs inside it: `deleteInGraphs`,
 * `readLinkedNodesInTheirGraphs`).
 * Without a graph the plan is unchanged (the default graph).
 */
function inGraph<P extends SparqlInsertDataPlan | SparqlDeleteInsertPlan>(plan: P, graph: string | undefined): P {
  return graph === undefined ? plan : {...plan, graph};
}

/**
 * A DELETE/INSERT plan of a mutation on existing subjects. With `writeGraphs` (the subject may
 * live in any graph of its shape's read set) the plan runs in the graph that holds it, found in
 * the same update (`graphIn`, see `deleteInsertPlanToSparql`); an upsert of a subject found in
 * none of them writes the shape's routed graph. Otherwise `inGraph`.
 */
function inWriteGraph(
  plan: SparqlDeleteInsertPlan,
  query: {kind: string; shape: string; graph?: string; writeGraphs?: string[]},
  options: SparqlCompileOptions | undefined,
  subject?: string,
): SparqlDeleteInsertPlan {
  if (!query.writeGraphs || query.writeGraphs.length === 0) return inGraph(plan, query.graph);
  const storeName = (graph: string): string =>
    graph === graphs.default ? defaultGraphStoreName(options) : graph;
  // A graph variable no pattern of the plan uses (with its `_p`, `_o`, `_found` companions).
  const used = collectVariableNames(
    [plan.deletePatterns, plan.insertPatterns, plan.whereAlgebra, plan.insertElsewhere],
    new Set(),
  );
  let variable = 'g_w';
  for (let n = 2; [variable, `${variable}_p`, `${variable}_o`, `${variable}_found`].some((v) => used.has(v)); n++) {
    variable = `g_w${n}`;
  }
  return {
    ...plan,
    graphIn: {
      variable,
      graphs: query.writeGraphs.map(storeName),
      ...(subject ? {subject} : {}),
      ...(query.kind === 'upsert' ? {fallback: storeName(query.graph ?? graphs.default)} : {}),
      ...(subject && !getTargetClassId(query.shape) ? {untyped: true as const} : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// Writes across graphs: a mutation's WHERE reads a linked node in its own shape's graphs
// ---------------------------------------------------------------------------

/**
 * A link a query follows (a mutation's WHERE, a routed read): `from` → `to` through `property`,
 * along `pathExpr` when the pattern carries one (else the property's declared `sh:path`).
 */
type MutationTraversal = {from: string; property: string; to: string; pathExpr?: PathExpr};

/** The alias a computed field's traversals start from (see `processUpdateFields`). */
const COMPUTED_SUBJECT_ALIAS = '__mutation_subject__';

/**
 * Every traversal of a mutation's WHERE: computed fields' (`traversalPatterns`) and, for a bulk
 * change, the where clause's patterns and the patterns of its `EXISTS` expressions.
 */
function mutationTraversals(query: {
  traversalPatterns?: IRTraversalPattern[];
  where?: IRExpression;
  wherePatterns?: IRGraphPattern[];
}): MutationTraversal[] {
  return [...(query.traversalPatterns ?? []), ...traverseNodesIn([query.wherePatterns, query.where])];
}

/**
 * The relations over a complex path that a write's condition reads as values (`w.articles.size()` over
 * `^author`), each to the variable its triple binds.
 */
function complexLinksReadAsValues(algebra: SparqlAlgebraNode, where: IRExpression | undefined): MutationTraversal[] {
  const out: MutationTraversal[] = [];
  for (const read of propertyExpressionsIn(where)) {
    const link = {from: read.sourceAlias, property: read.property, ...(read.pathExpr ? {pathExpr: read.pathExpr} : {})};
    if (!complexPathOf({...link, to: ''}) || findPropertyShapeById(read.property)?.nodeKind?.id === shacl.Literal.id) continue;
    const predicate = JSON.stringify(buildPredicateTerm(read));
    mapAlgebraTriples(algebra, (t) => {
      if (
        aliasOf(t.subject) === read.sourceAlias && t.object.kind === 'variable' &&
        JSON.stringify(t.predicate) === predicate
      ) out.push({...link, to: t.object.name});
      return t;
    });
  }
  return out;
}

/** Every `traverse` pattern in `value` (an IR query, or part of one), at any depth, in order. */
function traverseNodesIn(value: unknown): MutationTraversal[] {
  const out: MutationTraversal[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!value || typeof value !== 'object') return;
    const node = value as {kind?: unknown; from?: unknown; to?: unknown; property?: unknown; pathExpr?: unknown};
    if (
      node.kind === 'traverse' &&
      typeof node.from === 'string' &&
      typeof node.to === 'string' &&
      typeof node.property === 'string'
    ) {
      out.push({
        from: node.from,
        to: node.to,
        property: node.property,
        ...(node.pathExpr ? {pathExpr: node.pathExpr as PathExpr} : {}),
      });
    }
    for (const child of Object.values(value)) visit(child);
  };
  visit(value);
  return out;
}

/**
 * The graph set of every node a mutation's WHERE reads through a link, by variable, under graph
 * routing: the routed read set of the property's value shape (where a read of that shape finds
 * it), or every graph the routing knows for a property without a value shape. A node reached
 * through `contains` lives in its owner's graph: from the subject it stays with the subject (it
 * is not listed), from a linked node it has that node's set. `subjectAliases` are the aliases
 * that stand for the mutation's subject.
 */
function linkedGraphSets(
  traversals: MutationTraversal[],
  subjectAliases: readonly string[],
  routing: ShapeGraphRouting,
): Map<string, readonly string[]> {
  const linked = new Map<string, readonly string[]>();
  const withSubject = new Set<string>(subjectAliases);
  // Traversals come parent first, but a fixpoint does not depend on it.
  let changed = true;
  while (changed) {
    changed = false;
    for (const {from, property, to} of traversals) {
      if (linked.has(to) || withSubject.has(to)) continue;
      const fromSet = linked.get(from);
      if (!fromSet && !withSubject.has(from)) continue;
      const ps = findPropertyShapeById(property);
      if (ps?.contains && ps.valueShape?.id) {
        if (fromSet) linked.set(to, fromSet);
        else withSubject.add(to);
      } else if (ps?.valueShape?.id) {
        linked.set(to, routedGraphsOfShape(ps.valueShape.id, routing));
      } else {
        linked.set(to, routing.allGraphs());
      }
      changed = true;
    }
  }
  return linked;
}

/** The path a traversal follows when it is not one IRI (`undefined` for a plain predicate). */
function complexPathOf(traversal: MutationTraversal): PathExpr | undefined {
  if (traversal.pathExpr) return getSimplePathId(traversal.pathExpr) === null ? traversal.pathExpr : undefined;
  const ps = findPropertyShapeById(traversal.property);
  return ps && getSimplePathId(ps.path) === null ? ps.path : undefined;
}

/**
 * The traversals between nodes read in different graphs (`linkedElsewhere`) whose path is `^<p>`:
 * their stored triple is `?to <p> ?from`, held in the linked node's graph, so it is rewritten that
 * way round (`storedWayRound`, and read there). Any other complex path (a sequence, an
 * alternative, a repetition) between such nodes is refused, for a write or a read: its
 * intermediate nodes have no graph of their own to be read in.
 */
function inverseTraversals(
  traversals: MutationTraversal[],
  linkedElsewhere: (traversal: MutationTraversal) => boolean,
  operation: 'read' | 'write' = 'write',
): {to: string; predicate: SparqlTerm}[] {
  const out: {to: string; predicate: SparqlTerm}[] = [];
  for (const traversal of traversals) {
    if (!linkedElsewhere(traversal)) continue;
    const path = complexPathOf(traversal);
    if (!path || storedWithItsSubject(path)) continue;
    if (typeof path === 'object' && path !== null && 'inv' in path && getSimplePathId(path.inv) !== null) {
      out.push({to: traversal.to, predicate: iriTerm(getSimplePathId(path.inv)!)});
      continue;
    }
    throw new GraphQueryError(
      'unsupported-query-kind',
      operation === 'write'
        ? `This write follows <${traversal.property}> (the property path ${pathExprToSparql(path)}) into a ` +
          `node that lives in another graph than the mutation's subject; a path other than one IRI or ` +
          `its inverse cannot be read across graphs. Read the ids first and change them by id.`
        : `This read follows <${traversal.property}> (the property path ${pathExprToSparql(path)}) from a ` +
          `node to one that may live in another graph under the store's graph routing; a path other than ` +
          `one IRI or its inverse cannot be read across graphs (its middle nodes have no graph to be read ` +
          `in). Follow the path one property at a time, or route both shapes to one graph.`,
    );
  }
  return out;
}

/**
 * `node` with each inverse-path triple into one of `inverses`' targets (`?from ^<p> ?to`) written
 * the way it is stored, `?to <p> ?from`, so a graph scoper groups (and reads) it with `?to`.
 * Matched on the target, which one traversal binds.
 */
function storedWayRound(
  node: SparqlAlgebraNode,
  inverses: {to: string; predicate: SparqlTerm}[],
): SparqlAlgebraNode {
  return mapAlgebraTriples(node, (t) => {
    const inverse = inverses.find(
      (i) => t.predicate.kind === 'path' && t.object.kind === 'variable' && t.object.name === i.to,
    );
    return inverse ? tripleOf(t.object, inverse.predicate, t.subject) : t;
  });
}

/**
 * Whether every triple `path` matches is stored with its subject: an alternative of forward IRIs
 * (`<a>|<b>`), which has no middle node and no inverse step, and so is read in the subject's graph.
 */
function storedWithItsSubject(path: PathExpr): boolean {
  if (getSimplePathId(path) !== null) return true;
  return typeof path === 'object' && path !== null && 'alt' in path && path.alt.every((p) => storedWithItsSubject(p as PathExpr));
}

/** `node` with every triple passed through `map` (EXISTS patterns in expressions included). */
function mapAlgebraTriples(node: SparqlAlgebraNode, map: (t: SparqlTriple) => SparqlTriple): SparqlAlgebraNode {
  const expr = (e: SparqlExpression): SparqlExpression => {
    switch (e.kind) {
      case 'exists_expr':
        return {...e, pattern: mapAlgebraTriples(e.pattern, map)};
      case 'binary_expr':
        return {...e, left: expr(e.left), right: expr(e.right)};
      case 'logical_expr':
        return {...e, exprs: e.exprs.map(expr)};
      case 'not_expr':
        return {...e, inner: expr(e.inner)};
      case 'function_expr':
      case 'aggregate_expr':
        return {...e, args: e.args.map(expr)};
      case 'in_expr':
        return {...e, value: expr(e.value), list: e.list.map(expr)};
      default:
        return e;
    }
  };
  switch (node.type) {
    case 'bgp':
      return {...node, triples: node.triples.map(map)};
    case 'join':
    case 'union':
    case 'minus':
      return {...node, left: mapAlgebraTriples(node.left, map), right: mapAlgebraTriples(node.right, map)};
    case 'left_join':
      return {
        ...node,
        left: mapAlgebraTriples(node.left, map),
        right: mapAlgebraTriples(node.right, map),
        ...(node.condition ? {condition: expr(node.condition)} : {}),
      };
    case 'filter':
    case 'extend':
      return {...node, expression: expr(node.expression), inner: mapAlgebraTriples(node.inner, map)};
    case 'subselect':
    case 'graph':
      return {...node, inner: mapAlgebraTriples(node.inner, map)};
    case 'values':
      return node;
  }
}

/** Where a DELETE/INSERT plan writes its subject (see `inWriteGraph`). */
function planSubjectGraph(plan: SparqlDeleteInsertPlan): MutationSubjectGraph {
  if (plan.graphIn) return {kind: 'variable', variable: plan.graphIn.variable};
  if (plan.graph) return {kind: 'fixed', iri: plan.graph};
  return {kind: 'plain'};
}

/** Whether a node read in `set` is read where the subject lives anyway. */
function readsWithSubject(subject: MutationSubjectGraph, set: readonly string[]): boolean {
  if (subject.kind === 'variable') return false;
  const graph = subject.kind === 'fixed' ? subject.iri : graphs.default;
  return set.length === 1 && set[0] === graph;
}

/**
 * Under graph routing, a plan whose WHERE follows a link to a node that may live in another graph
 * than the subject (a where-clause traversal, a computed field's traversal) reads that node in
 * its own shape's graph set, in a block nested in the plan's graph (`scopeMutationWhere`); the
 * templates stay in the subject's graph. Otherwise (and always without routing) the plan is returned unchanged.
 */
function readLinkedNodesInTheirGraphs(
  plan: SparqlDeleteInsertPlan,
  query: Parameters<typeof mutationTraversals>[0],
  subjectAliases: readonly string[],
  options: SparqlCompileOptions | undefined,
): SparqlDeleteInsertPlan {
  withoutFreeNodes(plan, knownNodesOf(query));
  if (!options?.routing) return plan;
  const traversals = [...mutationTraversals(query), ...complexLinksReadAsValues(plan.whereAlgebra, query.where)];
  const linked = linkedGraphSets(traversals, subjectAliases, options.routing);
  const subjectGraph = planSubjectGraph(plan);
  const elsewhere = (alias: string): boolean => {
    const set = linked.get(alias);
    return set !== undefined && !readsWithSubject(subjectGraph, set);
  };
  if (![...linked.keys()].some(elsewhere)) return plan;
  // A link can also lead back to the subject's graph: from a query context in another one.
  const inverses = inverseTraversals(traversals, ({from, to}) =>
    (elsewhere(from) || elsewhere(to)) && !oneSameGraph(linked.get(from), linked.get(to)));
  let whereAlgebra = plan.whereAlgebra;
  if (inverses.length > 0) {
    // `?from ^<p> ?to` → `?to <p> ?from`, grouped (and read) with the linked node. Matched on the
    // target alias, which one traversal binds: a computed field's first hop starts from the plan's
    // subject term (`<id>` or `?a0`), not from its alias.
    whereAlgebra = storedWayRound(whereAlgebra, inverses);
  }
  // The plan's own graph variable (and its lookup's companions) is taken.
  const reserved = plan.graphIn
    ? ['', '_p', '_o', '_found'].map((suffix) => `${plan.graphIn!.variable}${suffix}`)
    : [];
  return {
    ...plan,
    whereAlgebra: scopeMutationWhere(whereAlgebra, {subjectGraph, linked, reserved}, options),
  };
}

/**
 * Converts an IRCreateMutation to a SparqlInsertDataPlan.
 */
export function createToAlgebra(
  query: IRCreateMutation,
  options?: SparqlCompileOptions,
): SparqlInsertDataPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => createToAlgebra(query, options));
  }
  const placement = nestedPlacement(options, query.graph ?? graphs.default);
  const {triples} = generateNodeDataTriples(query.data, options, {next: 0}, 'iri', placement);
  const elsewhere = elsewhereBlocks(placement, options);
  const plan: SparqlInsertDataPlan = {type: 'insert_data', triples, ...(elsewhere ? {elsewhere} : {})};
  return inGraph(plan, query.graph);
}

// ---------------------------------------------------------------------------
// Shared update field processing
// ---------------------------------------------------------------------------

/** A bare `{id}` reference: a link to an existing node, not a nested create. */
export function isBareNodeReference(value: unknown): value is NodeReferenceValue {
  return (
    !!value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !isLiteralObject(value) &&
    typeof (value as {id?: unknown}).id === 'string' &&
    !('shape' in value) &&
    !('fields' in value)
  );
}

/**
 * The values a `contains` replace keeps: the bare `{id}`s of the new single value or of
 * the overwrite array. A nested create that carries an id is not kept — it rewrites that
 * node completely, as it always has.
 */
function keptReferences(value: IRFieldValue): SparqlTerm[] {
  const items = Array.isArray(value) ? value : [value];
  return items.filter(isBareNodeReference).map((ref) => iriTerm(ref.id));
}

/**
 * A computed field: `BIND(expression AS ?variable)`. `dropped` is the variable of the old value its
 * result replaces; `read` that of the old value the expression itself reads, when it does. With
 * `bound` (it owns nothing that must go with the old value) `dropped` is bound from `read`, not
 * matched again: matching it beside `read` costs the square of the number of values.
 */
type ComputedField = {variable: string; expression: SparqlExpression; dropped: string; read?: string; bound?: boolean};

/**
 * Processes IRNodeData fields into DELETE/INSERT/WHERE triples.
 * Shared between updateToAlgebra (IRI subject) and updateWhereToAlgebra (variable subject).
 */
function processUpdateFields(
  data: IRNodeData,
  subjectTerm: SparqlTerm,
  nodes: ReadonlyMap<string, string>,
  options?: SparqlCompileOptions,
  placement?: NestedPlacement,
  names = new VariableNames(),
): {
  deletePatterns: SparqlTriple[];
  insertPatterns: SparqlTriple[];
  oldValueTriples: SparqlTriple[];
  extends: ComputedField[];
  cascadeOptionals: SparqlAlgebraNode[];
} {
  const deletePatterns: SparqlTriple[] = [];
  const insertPatterns: SparqlTriple[] = [];
  const oldValueTriples: SparqlTriple[] = [];
  const extends_: ComputedField[] = [];
  // Owned cleanup on `contains` replace/remove: dropping a `contains` edge must delete
  // the old object itself (its own triples) AND its owned subtree, not just unlink the
  // one-hop edge — otherwise the old node orphans (backlog 032).
  const containsOldVars: Array<{
    oldVar: string;
    propertyTerm: SparqlTerm;
    keep: SparqlTerm[];
    valueShapeId: string;
  }> = [];
  const cascadeOptionals: SparqlAlgebraNode[] = [];

  for (const listedField of data.fields) {
    const propertyTerm = resolvePropertyPredicateTerm(listedField.property);
    // A list property replaces its cells: a nested create of the first one (or rdf:nil), and the
    // old cells go as the owned value they are.
    const field = {
      property: listedField.property,
      value: listFieldValue(listedField, subjectTerm.kind === 'iri' ? subjectTerm.value : undefined),
    };
    const suffix = names.of('old', field.property).slice('old_'.length);
    // A computed field drops an old value only when it has a result (see `buildUpdateWhere`), so what
    // it drops has a variable apart from the old value its expression may read.
    const oldName = isIRExpression(field.value) ? `drop_${suffix}` : `old_${suffix}`;
    const fieldShape = findPropertyShapeById(field.property);
    // Ownership is the property's own: a `contains` property with a value shape and a simple
    // path (an IRI predicate term). A plain property on a predicate another shape declares
    // `contains` owns nothing.
    const valueShapeId =
      propertyTerm.kind === 'iri' && fieldShape?.contains ? fieldShape.valueShape?.id : undefined;

    // Check for set modification ({add, remove})
    if (
      field.value &&
      typeof field.value === 'object' &&
      !Array.isArray(field.value) &&
      !isLiteralObject(field.value) &&
      !('id' in field.value) &&
      !('shape' in field.value) &&
      ('add' in field.value || 'remove' in field.value)
    ) {
      const setMod = field.value as IRSetModificationValue;

      if (setMod.remove) {
        // A value that is removed and added back in the same modification stays: its edge
        // is deleted and re-inserted (a no-op), and the node itself is not touched.
        const readdedIds = new Set(
          (setMod.add ?? []).filter(isBareNodeReference).map((ref) => ref.id),
        );
        setMod.remove.forEach((removeItem, ri) => {
          const removeId = (removeItem as NodeReferenceValue).id;
          const removeTerm = iriTerm(removeId);
          const edge = tripleOf(subjectTerm, propertyTerm, removeTerm);
          deletePatterns.push(edge);
          oldValueTriples.push(edge);
          // For a `contains` set, removing a value deletes the removed node itself
          // (its own triples) and its owned subtree — exclusive ownership via the edge.
          if (valueShapeId && !readdedIds.has(removeId)) {
            const prefix = `ucr_${suffix}_${ri}_`;
            const self = buildOwnedSelfDelete(subjectTerm, propertyTerm, removeTerm, prefix);
            deletePatterns.push(...self.deletePatterns);
            cascadeOptionals.push(...self.whereOptionals);
            const blank = subjectBlankCascade(valueShapeId, removeTerm, [edge], `${prefix}vb_`);
            if (blank) {
              deletePatterns.push(...blank.deletePatterns);
              cascadeOptionals.push(blank.whereBlock);
            }
            // The edge leads every branch: the removed node's subtree may only be deleted
            // while the node is still owned here.
            const owned = ownedSubtreeBlocks(valueShapeId, removeTerm, [edge], prefix);
            deletePatterns.push(...owned.deletePatterns);
            cascadeOptionals.push(...owned.whereBlocks);
          }
        });
      }

      if (setMod.add) {
        for (const addItem of setMod.add) {
          if (addItem && typeof addItem === 'object' && 'shape' in addItem && 'fields' in addItem) {
            insertPatterns.push(
              ...nestedCreateTriples(subjectTerm, field.property, propertyTerm, addItem as IRNodeData, options, undefined, placement),
            );
          } else {
            const terms = fieldValueToTerms(addItem, options, resolvePropertyDatatype(field.property));
            for (const term of terms) {
              insertPatterns.push(tripleOf(subjectTerm, propertyTerm, term));
            }
          }
        }
      }

      continue;
    }

    // Replace / unset / overwrite of a blank-capable property: its old blank value and the
    // blank nodes below it go (the branch binds `oldName` through the edge itself).
    if (isBlankCapable(fieldShape)) {
      const blank = buildBlankCascade(
        [tripleOf(subjectTerm, propertyTerm, varTerm(oldName))],
        varTerm(oldName),
        null,
        blankWalkPredicates([fieldShape!]),
        `ub_${suffix}_`,
      );
      if (blank) {
        deletePatterns.push(...blank.deletePatterns);
        cascadeOptionals.push(blank.whereBlock);
      }
    }

    // Non-set-modification replace of a `contains` property: cascade the old value's
    // subtree (every branch below binds `oldName` in the WHERE).
    if (valueShapeId) {
      containsOldVars.push({
        oldVar: oldName,
        propertyTerm,
        keep: keptReferences(field.value),
        valueShapeId,
      });
    }

    // Unset (undefined/null) — delete only
    if (field.value === undefined || field.value === null) {
      const oldVar = varTerm(`old_${suffix}`);
      deletePatterns.push(tripleOf(subjectTerm, propertyTerm, oldVar));
      oldValueTriples.push(tripleOf(subjectTerm, propertyTerm, oldVar));
      continue;
    }

    // Array overwrite — delete old values + insert new ones
    if (Array.isArray(field.value)) {
      const oldVar = varTerm(`old_${suffix}`);
      deletePatterns.push(tripleOf(subjectTerm, propertyTerm, oldVar));
      oldValueTriples.push(tripleOf(subjectTerm, propertyTerm, oldVar));

      for (const item of field.value) {
        if (item && typeof item === 'object' && 'shape' in item && 'fields' in item) {
          insertPatterns.push(
            ...nestedCreateTriples(subjectTerm, field.property, propertyTerm, item as IRNodeData, options, undefined, placement),
          );
        } else {
          const terms = fieldValueToTerms(item, options, resolvePropertyDatatype(field.property));
          for (const term of terms) {
            insertPatterns.push(tripleOf(subjectTerm, propertyTerm, term));
          }
        }
      }
      continue;
    }

    // Nested create (single object field)
    if (typeof field.value === 'object' && 'shape' in field.value && 'fields' in field.value) {
      const oldVar = varTerm(`old_${suffix}`);
      deletePatterns.push(tripleOf(subjectTerm, propertyTerm, oldVar));
      oldValueTriples.push(tripleOf(subjectTerm, propertyTerm, oldVar));

      insertPatterns.push(
        ...nestedCreateTriples(subjectTerm, field.property, propertyTerm, field.value as IRNodeData, options, undefined, placement),
      );
      continue;
    }

    // IRExpression — computed value update (e.g. p.age.plus(1))
    if (isIRExpression(field.value)) {
      const expr = field.value as IRExpression;
      const readName = `old_${suffix}`;
      const computedVarName = `computed_${suffix}`;
      const computedVar = varTerm(computedVarName);

      // DELETE old value
      deletePatterns.push(tripleOf(subjectTerm, propertyTerm, varTerm(oldName)));

      // Discover additional property references in the expression and add OPTIONAL triples
      const registry = new VariableRegistry(names, nodes);
      const mutationSubjectAlias = COMPUTED_SUBJECT_ALIAS;
      // Pre-register the subject variable mapping for the field being updated
      registry.set(mutationSubjectAlias, field.property, readName);

      const additionalOptionals: SparqlTriple[] = [];
      processExpressionForProperties(expr, registry, additionalOptionals);

      // Add any additional property OPTIONAL triples (for refs to other properties)
      for (const triple of additionalOptionals) {
        // Rewrite the subject from the placeholder variable to the actual subject term
        if (triple.subject.kind === 'variable' && triple.subject.name === mutationSubjectAlias) {
          oldValueTriples.push(tripleOf(subjectTerm, triple.predicate, triple.object));
        } else {
          oldValueTriples.push(triple);
        }
      }

      // Convert IRExpression to SparqlExpression
      const sparqlExpr = convertExpression(expr, registry, additionalOptionals);

      // BIND computed expression
      const readsOld = collectVariableNames(sparqlExpr, new Set()).has(readName);
      if (readsOld) oldValueTriples.push(tripleOf(subjectTerm, propertyTerm, varTerm(readName)));
      const bound = readsOld && !valueShapeId && !isBlankCapable(fieldShape);
      if (!bound) oldValueTriples.push(tripleOf(subjectTerm, propertyTerm, varTerm(oldName)));
      extends_.push({
        variable: computedVarName,
        expression: sparqlExpr,
        dropped: oldName,
        ...(readsOld ? {read: readName} : {}),
        ...(bound ? {bound} : {}),
      });

      // INSERT computed value
      insertPatterns.push(tripleOf(subjectTerm, propertyTerm, computedVar));
      continue;
    }

    // Simple value update — delete old + insert new
    const oldVar = varTerm(`old_${suffix}`);
    deletePatterns.push(tripleOf(subjectTerm, propertyTerm, oldVar));
    oldValueTriples.push(tripleOf(subjectTerm, propertyTerm, oldVar));

    const terms = fieldValueToTerms(field.value, options, resolvePropertyDatatype(field.property));
    for (const term of terms) {
      insertPatterns.push(tripleOf(subjectTerm, propertyTerm, term));
    }
  }

  // For each replaced `contains` property: delete the old value's own triples
  // (exclusive ownership via the edge — backlog 032) then cascade any owned descendants.
  // Values re-sent as a bare `{id}` are kept: their blocks are filtered, so re-sending the
  // current value is a no-op (the edge is deleted and re-inserted).
  containsOldVars.forEach(({oldVar, propertyTerm, keep, valueShapeId}, n) => {
    const oldTerm = varTerm(oldVar);
    const edge = tripleOf(subjectTerm, propertyTerm, oldTerm);
    const self = buildOwnedSelfDelete(subjectTerm, propertyTerm, oldTerm, `uc${n}_`, keep);
    deletePatterns.push(...self.deletePatterns);
    cascadeOptionals.push(...self.whereOptionals);
    // The old value's own blank values go with it.
    const blank = subjectBlankCascade(valueShapeId, oldTerm, [edge], `uc${n}_vb_`);
    if (blank) {
      deletePatterns.push(...blank.deletePatterns);
      cascadeOptionals.push(keepFilter(blank.whereBlock, oldTerm, keep));
    }
    // Every subtree branch binds `?old` itself through the owning edge, like the self-delete
    // block does. Without it an absent old value leaves `?old` unbound and the branch matches
    // the owned subtree of EVERY node in the graph.
    const owned = ownedSubtreeBlocks(valueShapeId, oldTerm, [edge], `uc${n}_`, keep);
    deletePatterns.push(...owned.deletePatterns);
    cascadeOptionals.push(...owned.whereBlocks);
  });

  return {
    deletePatterns,
    insertPatterns,
    oldValueTriples,
    extends: extends_,
    cascadeOptionals,
  };
}

/**
 * Wraps old-value triples in OPTIONAL (LEFT JOIN) so UPDATE succeeds
 * even when the old value doesn't exist.
 */
function wrapOldValueOptionals(
  base: SparqlAlgebraNode,
  oldValueTriples: SparqlTriple[],
): SparqlAlgebraNode {
  let algebra = base;
  if (oldValueTriples.length === 0) {
    return algebra;
  }
  for (const triple of oldValueTriples) {
    algebra = {
      type: 'left_join',
      left: algebra,
      right: {type: 'bgp', triples: [triple]},
    };
  }
  return algebra;
}

/**
 * Converts an IRUpdateMutation to a SparqlDeleteInsertPlan.
 */
export function updateToAlgebra(
  query: IRUpdateMutation,
  options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => updateToAlgebra(query, options));
  }
  return readLinkedNodesInTheirGraphs(
    inWriteGraph(buildDeleteInsertPlan(query, options), query, options, query.id),
    query,
    [COMPUTED_SUBJECT_ALIAS],
    options,
  );
}

/**
 * Converts an IRUpsertMutation to a SparqlDeleteInsertPlan.
 *
 * The plan `update` produces, with `<id> a <targetClass>` in the INSERT and without the
 * update's required `<id> a ?t` in the WHERE: the WHERE is a bare OPTIONAL, so it matches —
 * and therefore inserts — whether or not the node exists. The type triple is what turns that
 * into a create. Re-asserting it on an existing node is a no-op, RDF graphs being sets, so it
 * needs no guard.
 */
export function upsertToAlgebra(
  query: IRUpsertMutation,
  options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => upsertToAlgebra(query, options));
  }
  const plan = inWriteGraph(buildDeleteInsertPlan(query, options, {
    // Must match the IRI `create` asserts and `select` scans for; the raw shape id is
    // not the same thing, and a node typed with it would be invisible to queries.
    ensureType: resolveShapeScanIri(query.shape),
  }), query, options, query.id);
  return readLinkedNodesInTheirGraphs(plan, query, [COMPUTED_SUBJECT_ALIAS], options);
}

/**
 * Shared body of the id-targeted DELETE/INSERT/WHERE plans. `ensureType` is the only
 * difference between `update` and `upsert`: with it the INSERT types the subject, without it
 * the WHERE requires the subject to be typed.
 */
function buildDeleteInsertPlan(
  query: IRUpdateMutation | IRUpsertMutation,
  options?: SparqlCompileOptions,
  opts?: {ensureType?: string},
): SparqlDeleteInsertPlan {
  const subjectTerm = iriTerm(query.id);
  const placement = nestedPlacement(options, knownPlanGraph(query));
  const result = processUpdateFields(query.data, subjectTerm, knownNodesOf(query.traversalPatterns), options, placement);

  let whereAlgebra = buildUpdateWhere({type: 'bgp', triples: []}, result, query.traversalPatterns, subjectTerm);

  // An update changes a node that exists: the WHERE requires the subject's type (any type), so an
  // update of an absent id matches nothing and writes nothing (an untyped node does not count as
  // one). As `FILTER(EXISTS { <id> a ?t })`, so a node with several types is still one solution
  // (a computed `UUID()` or `RAND()` stays one value). An upsert's WHERE stays bare: it creates
  // the node when it is absent. A shape without a targetClass (core's `ClassAxioms`) has no
  // instances to exist: it can only be updated by id, and its update writes whatever node it
  // names, typed or not.
  if (!opts?.ensureType && getTargetClassId(query.shape)) {
    // `?t` must not be bound outside the EXISTS, or it would constrain the type.
    const used = collectVariableNames(
      [result.deletePatterns, result.insertPatterns, result.oldValueTriples, result.extends, result.cascadeOptionals],
      new Set(),
    );
    for (const t of query.traversalPatterns ?? []) used.add(t.to);
    for (const ext of result.extends) used.add(ext.variable);
    let typeVar = 't';
    for (let n = 2; used.has(typeVar); n++) typeVar = `t${n}`;
    whereAlgebra = {
      type: 'filter',
      expression: {
        kind: 'exists_expr',
        pattern: {type: 'bgp', triples: [tripleOf(subjectTerm, iriTerm(RDF_TYPE), varTerm(typeVar))]},
        negated: false,
      },
      inner: whereAlgebra,
    };
  }

  // The type triple leads the INSERT, mirroring `create`'s triple order.
  const insertPatterns = opts?.ensureType
    ? [
        tripleOf(subjectTerm, iriTerm(RDF_TYPE), iriTerm(opts.ensureType)),
        ...result.insertPatterns,
      ]
    : result.insertPatterns;

  const insertElsewhere = elsewhereBlocks(placement, options, withGraphOf(query));
  return {
    type: 'delete_insert',
    deletePatterns: result.deletePatterns,
    insertPatterns,
    whereAlgebra,
    ...(insertElsewhere ? {insertElsewhere} : {}),
  };
}

/**
 * The graph a change to existing subjects writes when it is known at compile time: its one graph
 * (`WITH <g>`, or the default graph). `undefined` when the store finds the subject's graph at
 * write time (`writeGraphs`).
 */
function knownPlanGraph(query: {graph?: string; writeGraphs?: string[]}): string | undefined {
  return query.writeGraphs && query.writeGraphs.length > 0 ? undefined : (query.graph ?? graphs.default);
}

/** The `WITH <g>` graph of a change to existing subjects, if it has one (see `inWriteGraph`). */
function withGraphOf(query: {graph?: string; writeGraphs?: string[]}): string | undefined {
  return query.writeGraphs && query.writeGraphs.length > 0 ? undefined : query.graph;
}

/** Left-nested UNION of `blocks` (at least one). */
function unionOf(blocks: SparqlAlgebraNode[]): SparqlAlgebraNode {
  let union = blocks[0];
  for (let i = 1; i < blocks.length; i++) {
    union = {type: 'union', left: union, right: blocks[i]};
  }
  return union;
}

/** Every variable name an expression mentions, including inside EXISTS patterns. */
function collectVariableNames(value: unknown, into: Set<string>): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectVariableNames(item, into);
  } else if (value && typeof value === 'object') {
    const node = value as {kind?: string; name?: unknown; variable?: unknown};
    if ((node.kind === 'variable_expr' || node.kind === 'variable') && typeof node.name === 'string') {
      into.add(node.name);
    }
    if (node.kind === 'bound_expr' && typeof node.variable === 'string') {
      into.add(node.variable);
    }
    for (const child of Object.values(value)) collectVariableNames(child, into);
  }
  return into;
}

/**
 * The WHERE shared by `update`, `upsert` and `updateWhere`, on top of `base` (empty for
 * an id-targeted update; the type guard and filter for an update-where).
 *
 * The old values and owned-cleanup blocks are independent of each other, so they are
 * joined as ONE OPTIONAL over a UNION, never as a chain of OPTIONALs. A chain is a join:
 * the old values of two multi-valued properties, or an owned node's own triples and its
 * owned subtree, multiply into one solution per combination. A UNION yields each block's
 * matches once, so the solutions add up, and the DELETE removes exactly the same triples
 * (a template triple a solution leaves unbound is skipped). The OPTIONAL keeps one
 * solution when nothing matches, so the INSERT still happens.
 *
 * Old values that a computed field's BIND reads stay in `base` as before, together with
 * the traversals they need, because the BIND needs them bound in the same solution. With
 * a single independent block the output is the one OPTIONAL it always was.
 *
 * A computed field without a result (a value it reads is missing, or a function fails) keeps its old
 * value and what that owns. So the blocks follow the BINDs, and the OPTIONAL takes a block of a
 * computed field only with a result; when the expression reads the old value itself, each old
 * value goes by its own result, and is bound from the value read when it owns nothing.
 */
function buildUpdateWhere(
  base: SparqlAlgebraNode,
  result: ReturnType<typeof processUpdateFields>,
  traversalPatterns: IRUpdateMutation['traversalPatterns'],
  subjectTerm: SparqlTerm,
): SparqlAlgebraNode {
  // Partition old-value/optional triples into subject-anchored ones and those
  // anchored on a traversal target variable (e.g. `?a1 <name> ?a1_name` from a
  // `p.bestFriend.name.ucase()` expression). Traversal-anchored triples MUST be
  // nested inside the same OPTIONAL group as their traversal edge — otherwise,
  // when the subject has no such edge, the leaf variable is unbound and the
  // property triple matches every entity in the graph (data-corruption bug).
  const nodes = knownNodesOf(traversalPatterns);
  const travTos = new Set((traversalPatterns ?? []).map((t) => t.to));
  const travAnchoredByTo = new Map<string, SparqlTriple[]>();
  const subjectAnchored: SparqlTriple[] = [];
  for (const triple of result.oldValueTriples) {
    const subject = aliasOf(triple.subject) ?? '';
    if (travTos.has(subject)) {
      travAnchoredByTo.set(subject, [...(travAnchoredByTo.get(subject) ?? []), triple]);
    } else {
      subjectAnchored.push(triple);
    }
  }

  // Old values a BIND reads must share its solution; the rest are independent blocks.
  const readByBinds = new Set<string>();
  for (const ext of result.extends) collectVariableNames(ext.expression, readByBinds);
  const correlated: SparqlTriple[] = [];
  const independent: SparqlAlgebraNode[] = [];
  for (const triple of subjectAnchored) {
    const vars = collectVariableNames([triple.subject, triple.predicate, triple.object], new Set());
    if ([...vars].some((v) => readByBinds.has(v))) {
      correlated.push(triple);
    } else {
      independent.push({type: 'bgp', triples: [triple]});
    }
  }

  let whereAlgebra = wrapOldValueOptionals(base, correlated);

  // Add traversal OPTIONAL patterns (for multi-segment expression refs). The
  // traversal edge and its dependent leaf property triples share one OPTIONAL
  // group so the leaf variable is scoped to the traversal target. These come
  // BEFORE expression BINDs since the BINDs reference the traversal variables.
  // A step from another traversal's node goes inside that one's OPTIONAL: beside it, a missing node
  // would leave the step's start unbound, and it would match every such link in the graph.
  const withTraversals = (node: SparqlAlgebraNode, from: string): SparqlAlgebraNode => {
    for (const trav of traversalPatterns ?? []) {
      if (trav.from !== from) continue;
      const fromTerm = from === COMPUTED_SUBJECT_ALIAS ? subjectTerm : nodeTerm(from, nodes);
      // The traversal edge binds the target var; each dependent leaf property is
      // a nested OPTIONAL *within* that scope, so a missing optional property
      // (e.g. a bestFriend with no hobby) doesn't drop the whole group, while an
      // absent edge still leaves every leaf var unbound (no cross-entity match).
      const edge: SparqlAlgebraNode = {type: 'bgp', triples: [stepTriple(fromTerm, {property: trav.property}, nodeTerm(trav.to, nodes))]};
      const leaves = wrapOldValueOptionals(edge, travAnchoredByTo.get(trav.to) ?? []);
      node = wrapOptional(node, withTraversals(leaves, trav.to));
    }
    return node;
  };
  whereAlgebra = withTraversals(whereAlgebra, COMPUTED_SUBJECT_ALIAS);

  // Add BIND expressions for computed fields
  for (const ext of result.extends) {
    whereAlgebra = {
      type: 'extend',
      inner: whereAlgebra,
      variable: ext.variable,
      expression: ext.expression,
    };
    if (ext.bound) {
      // Without a result the IF is an error, and `dropped` stays unbound.
      const computed: SparqlExpression = {kind: 'variable_expr', name: ext.variable};
      whereAlgebra = {
        type: 'extend',
        inner: whereAlgebra,
        variable: ext.dropped,
        expression: {
          kind: 'function_expr',
          name: 'IF',
          args: [{kind: 'bound_expr', variable: ext.variable}, {kind: 'variable_expr', name: ext.read!}, computed],
        },
      };
    }
  }

  // Independent old values + owned-subtree cleanup for `contains` replace/remove.
  const blocks = [...independent, ...result.cascadeOptionals];
  if (blocks.length > 0) {
    const conditions = result.extends.filter((ext) => !ext.bound).map(dropsWithResult);
    whereAlgebra = {
      type: 'left_join',
      left: whereAlgebra,
      right: unionOf(blocks),
      ...(conditions.length > 0
        ? {condition: conditions.length === 1 ? conditions[0] : {kind: 'logical_expr', op: 'and', exprs: conditions}}
        : {}),
    };
  }
  return whereAlgebra;
}

/**
 * `!BOUND(?dropped) || !sameTerm(?dropped, ?computed)`: false for an old value without a result, since
 * `sameTerm` of an unbound variable is an error, and for one that is the result, which stays with
 * what it owns. With `read`, an old value goes only by the result computed from it.
 */
function dropsWithResult({variable, dropped, read}: ComputedField): SparqlExpression {
  const same = (other: string): SparqlExpression => ({
    kind: 'function_expr', name: 'sameTerm', args: [dropped, other].map((name) => ({kind: 'variable_expr', name})),
  });
  const replaced: SparqlExpression = {kind: 'not_expr', inner: same(variable)};
  return {
    kind: 'logical_expr',
    op: 'or',
    exprs: [
      {kind: 'not_expr', inner: {kind: 'bound_expr', variable: dropped}},
      read ? {kind: 'logical_expr', op: 'and', exprs: [same(read), replaced]} : replaced,
    ],
  };
}

// ---------------------------------------------------------------------------
// Blank-node cascade: blank values are deleted through the blank-capable properties
// (`isBlankCapable`) that hold them, never through `contains`.
// ---------------------------------------------------------------------------

const shapeById = (id: string) => getShapeClass(id)?.shape ?? getNodeShape(id);

/** The blank-capable property shapes of a shape (own and inherited) and of its sub-shapes. */
function blankCapableProperties(shapeId: string): PropertyShapeData[] {
  const out: PropertyShapeData[] = [];
  for (const sid of [shapeId, ...getSubShapes(shapeId).map((sub) => sub.id)]) {
    const nodeShape = shapeById(sid);
    if (!nodeShape) continue;
    for (const ps of getPropertyShapes(nodeShape, true)) {
      if (isBlankCapable(ps)) out.push(ps);
    }
  }
  return out;
}

/** The simple-path predicates of property shapes, deduplicated in order. */
function simplePredicates(props: PropertyShapeData[]): string[] {
  const predicates = new Set<string>();
  for (const ps of props) {
    const predicate = getSimplePathId(ps.path);
    if (predicate) predicates.add(predicate);
  }
  return [...predicates];
}

const blankWalkCache = new RegistryCache<string, string[]>();

/**
 * The predicates the blank-node cascade follows *below* a blank value held by one of `start`:
 * the blank-capable properties of every shape the value (and, transitively, its blank values)
 * can have — a property's value shape and its sub-shapes. A blank-capable property without a
 * value shape is polymorphic (`sh:path`, the `PathNode` slots, `PathList.first`) and may hold
 * any shape, so it yields every blank-capable predicate in the registry. Precision is not what
 * keeps the walk safe:
 * `buildBlankCascade` refuses any node reached through an IRI.
 */
function blankWalkPredicates(start: PropertyShapeData[]): string[] {
  const cache = blankWalkCache.get();
  const key = start.map((ps) => ps.id).join('|');
  const cached = cache.get(key);
  if (cached) return cached;

  let everything = false;
  const predicates: PropertyShapeData[] = [];
  const seen = new Set<string>();
  const queue: string[] = [];
  const follow = (ps: PropertyShapeData) => {
    if (!ps.valueShape?.id) {
      everything = true;
      return;
    }
    if (!seen.has(ps.valueShape.id)) {
      seen.add(ps.valueShape.id);
      queue.push(ps.valueShape.id);
    }
  };
  start.forEach(follow);
  while (queue.length > 0 && !everything) {
    for (const ps of blankCapableProperties(queue.shift()!)) {
      predicates.push(ps);
      follow(ps);
    }
  }
  if (everything) {
    predicates.length = 0;
    for (const nodeShape of getAllNodeShapes().values()) {
      if (!nodeShape) continue;
      for (const ps of getPropertyShapes(nodeShape, false)) {
        if (isBlankCapable(ps)) predicates.push(ps);
      }
    }
  }
  const result = simplePredicates(predicates);
  cache.set(key, result);
  return result;
}

/** A SPARQL property-path term over `predicates`: `(p1|…|pn)`, then `*` / `+` when given. */
function predicatePathTerm(predicates: string[], repeat?: 'zeroOrMore' | 'oneOrMore'): SparqlTerm {
  const step: PathExpr =
    predicates.length === 1 ? {id: predicates[0]} : {alt: predicates.map((id) => ({id}))};
  const expr: PathExpr = repeat === 'zeroOrMore' ? {zeroOrMore: step} : repeat === 'oneOrMore' ? {oneOrMore: step} : step;
  return {kind: 'path', value: pathExprToSparql(expr), uris: collectPathUris(expr)};
}

const isBlankExpr = (name: string): SparqlExpression => ({
  kind: 'function_expr',
  name: 'isBlank',
  args: [{kind: 'variable_expr', name}],
});

/**
 * One UNION branch that deletes the blank values `owner` holds through `first`, and every blank
 * node below them through `inner`:
 *
 * ```sparql
 * DELETE { ?bn ?bnp ?bno }
 * WHERE {
 *   …ownerTriples…  <owner> (first…) ?bn0 . FILTER(isBlank(?bn0))
 *   ?bn0 (inner…)* ?bn . ?bn ?bnp ?bno . FILTER(isBlank(?bn))
 *   FILTER NOT EXISTS { ?bn0 (inner…)* ?mid . ?mid (inner…)+ ?bn . FILTER(!isBlank(?mid)) }
 * }
 * ```
 *
 * `first: null` means the owner term *is* the blank value (the old value of a replaced
 * blank-capable property, bound by `ownerTriples`). Every deleted node is a blank node, so no IRI
 * — a predicate such as `schema:image`, an entity a list merely lists — is ever deleted. The
 * `NOT EXISTS` refuses a blank node reached *through* an IRI: a property path cannot constrain
 * the nodes between its ends, and the walk may include every blank-capable predicate
 * (`blankWalkPredicates`), so without it a blank list's `rdf:first` could lead into a listed
 * entity and delete that entity's blank values. Blank structures core writes are trees, so the
 * guard removes nothing they own. Returns null when there is nothing to follow.
 */
function buildBlankCascade(
  ownerTriples: SparqlTriple[],
  ownerTerm: SparqlTerm,
  first: string[] | null,
  inner: string[],
  varPrefix: string,
): {deletePatterns: SparqlTriple[]; whereBlock: SparqlAlgebraNode} | null {
  if (first !== null && first.length === 0) return null;
  let bn0Name: string;
  const reach: SparqlTriple[] = [...ownerTriples];
  if (first === null) {
    if (ownerTerm.kind !== 'variable') return null;
    bn0Name = ownerTerm.name;
  } else {
    bn0Name = `${varPrefix}bn0`;
    reach.push(tripleOf(ownerTerm, predicatePathTerm(first), varTerm(bn0Name)));
  }
  const bn0 = varTerm(bn0Name);
  const reached: SparqlAlgebraNode = {
    type: 'filter',
    expression: isBlankExpr(bn0Name),
    inner: {type: 'bgp', triples: reach},
  };
  const bp = varTerm(`${varPrefix}bnp`);
  const bo = varTerm(`${varPrefix}bno`);
  if (inner.length === 0) {
    const own = tripleOf(bn0, bp, bo);
    return {
      deletePatterns: [own],
      whereBlock: {type: 'join', left: reached, right: {type: 'bgp', triples: [own]}},
    };
  }
  const bnName = `${varPrefix}bn`;
  const bn = varTerm(bnName);
  const mid = varTerm(`${varPrefix}bnm`);
  const own = tripleOf(bn, bp, bo);
  const throughIri: SparqlExpression = {
    kind: 'exists_expr',
    negated: true,
    pattern: {
      type: 'filter',
      expression: {kind: 'not_expr', inner: isBlankExpr(`${varPrefix}bnm`)},
      inner: {
        type: 'bgp',
        triples: [
          tripleOf(bn0, predicatePathTerm(inner, 'zeroOrMore'), mid),
          tripleOf(mid, predicatePathTerm(inner, 'oneOrMore'), bn),
        ],
      },
    },
  };
  return {
    deletePatterns: [own],
    whereBlock: {
      type: 'filter',
      expression: {kind: 'logical_expr', op: 'and', exprs: [isBlankExpr(bnName), throughIri]},
      inner: {
        type: 'join',
        // Filter the blank values before the inner walk runs from each of them.
        left: reached,
        right: {
          type: 'bgp',
          triples: [tripleOf(bn0, predicatePathTerm(inner, 'zeroOrMore'), bn), own],
        },
      },
    },
  };
}

/**
 * The blank-node cascade of a subject: its blank values through the blank-capable properties of
 * its shape, and their blank descendants. `ownerTriples` anchors a variable subject (the bulk
 * deletes pass its type triple).
 */
function subjectBlankCascade(
  shapeId: string,
  subjectTerm: SparqlTerm,
  ownerTriples: SparqlTriple[],
  varPrefix: string,
): {deletePatterns: SparqlTriple[]; whereBlock: SparqlAlgebraNode} | null {
  const props = blankCapableProperties(shapeId);
  if (props.length === 0) return null;
  return buildBlankCascade(ownerTriples, subjectTerm, simplePredicates(props), blankWalkPredicates(props), varPrefix);
}

// ---------------------------------------------------------------------------
// Owned-subtree walk
//
// A `contains` property (with a value shape and a simple path) owns its value: replacing,
// unsetting or set-removing the value, or deleting the subject, deletes the value node, then
// the values that node's shape owns, and so on down. Ownership is decided per property: the
// walk starts at the root's shape and follows only the `contains` properties the reached
// shapes declare (own and inherited), so a plain property on a predicate that another shape
// declares `contains` is never followed. A registered sub-shape that adds `contains`
// properties contributes hops guarded by its class (`?n a <SubClass>`), which the store's
// RDFS inference also matches on the nodes of every subclass. Every node the walk reaches loses
// its own triples and its blank values; `dependent` plays no part.
//
// Recursion: a shape that owns itself through an unguarded edge (`List.rest`) is followed with
// a closure (`rdf:rest*`), since every such edge from one of its nodes is its own. Any other
// recursion (a cycle through several shapes, a sub-shape's edge back into the walk) is unrolled
// into hops typed `?n a <C>` with the declaring shape's class (subclass nodes match through
// inference), up to `MAX_OWNED_RECURSION` repeated shapes per path; deeper values are left.
// ---------------------------------------------------------------------------

/**
 * How many times one walk path may re-enter a shape it already passed through (a cycle through
 * several shapes, or a sub-shape's edge back into its own kind). Values below are not deleted.
 */
export const MAX_OWNED_RECURSION = 4;

/** Above this many branches for one root shape, lowering warns once (see backlog 055). */
export const OWNED_BRANCH_WARNING = 64;

/** One owned edge of the shape graph: a `contains` property and its value shape. */
type OwnedEdge = {guard?: string; predicate: string; target: string};

/**
 * One hop of the walk from the current position: when `typeClasses` is set the position must
 * have one of them as its `rdf:type`; then along `predicate`, then `closure*` when the target
 * shape owns itself.
 */
type OwnedHop = {typeClasses?: string[]; predicate: string; closure: string[]};

/** A node the walk deletes: the hops leading to it and its shape's blank-capable properties. */
type OwnedTarget = {hops: OwnedHop[]; blankProps: PropertyShapeData[]};

type OwnedWalk = {
  /** The root shape's self-loop predicates (`List.rest`). */
  rootClosure: string[];
  /** The blank-capable properties of the root shape. */
  rootBlankProps: PropertyShapeData[];
  targets: OwnedTarget[];
};

/** The simple-path predicate through which a property owns its value, or null when it does not. */
function ownedPredicate(ps: PropertyShapeData): string | null {
  if (!ps.contains || !ps.valueShape?.id) return null;
  return getSimplePathId(ps.path) ?? null;
}

const classHoldersCache = new RegistryCache<string, string[]>((holders) => {
  for (const nodeShape of getAllNodeShapes().values()) {
    const cls = nodeShape?.targetClass?.id;
    if (!cls) continue;
    holders.set(cls, [...(holders.get(cls) ?? []), nodeShape.id]);
  }
});

/**
 * Every registered shape whose nodes `?n a <classId>` matches: the shapes targeting the class or
 * any subclass of it in the in-memory hierarchy (the shape tree plus the ontology data once
 * loaded), since the store infers the superclass types. The hierarchy is a safety net here: it
 * also finds a shape on an ontology subclass that does not extend the class's shape.
 */
function classHolders(classId: string): string[] {
  const byClass = classHoldersCache.get();
  const out: string[] = [];
  for (const cls of subClassesOf(classId)) out.push(...(byClass.get(cls) ?? []));
  return out;
}

/**
 * Why the added `contains` property `ps` of the sub-shape `sub` cannot be followed from nodes of
 * the sub-shape's class, or null when it can. The guard `?n a <C>` also matches the nodes of
 * every other shape targeting `C` or a subclass of it, so it is refused when one of them is a super-shape of `sub`
 * (its own nodes would match) or declares the same predicate as a plain property (following it
 * would delete that shape's references). A holder that does not declare the predicate, or owns
 * it too, does not block it.
 */
function blockedGuard(sub: NodeShapeData, ps: PropertyShapeData): string | null {
  const cls = sub.targetClass?.id;
  if (!cls) return 'has no targetClass';
  const predicate = getSimplePathId(ps.path);
  for (const id of classHolders(cls)) {
    if (id === sub.id || isSubShapeOf(id, sub.id)) continue;
    if (isSubShapeOf(sub.id, id)) return `shares its targetClass with its super-shape '${id}'`;
    const holder = shapeById(id);
    const plain = holder && getPropertyShapes(holder, true).some(
      (q) => !q.contains && getSimplePathId(q.path) === predicate,
    );
    if (!plain) continue;
    const holderClass = holder?.targetClass?.id;
    if (holderClass && holderClass !== cls) {
      return `its targetClass's subclass <${holderClass}> is held by '${id}', which holds <${predicate}> as a plain property`;
    }
    return `shares its targetClass with '${id}', which holds <${predicate}> as a plain property`;
  }
  return null;
}

const warnedUnguardable = new Set<string>();

/**
 * The owned edges of a shape: its own and inherited `contains` properties, then, per registered
 * sub-shape, the `contains` properties it adds, guarded by its `targetClass`. The store infers a
 * node's superclass types, so a guard also matches the nodes of every subclass: an edge whose
 * predicate and target are already followed under a superclass's guard is not added again. An added property
 * whose guard cannot tell the sub-shape's nodes apart (`blockedGuard`) is not followed and is
 * warned once, unless the sub-shape is a profile or data-only copy of its direct super-shape (same
 * class or none, the property inherited from that super-shape), which is skipped silently: that
 * super-shape's entry covers it.
 */
function ownedEdges(shapeId: string): OwnedEdge[] {
  const nodeShape = shapeById(shapeId);
  if (!nodeShape) return [];
  const edges = new Map<string, OwnedEdge>();
  const add = (ps: PropertyShapeData, guard?: string) => {
    const predicate = ownedPredicate(ps);
    if (!predicate) return;
    const target = ps.valueShape!.id;
    edges.set(`${guard ?? ''} ${predicate} ${target}`, {guard, predicate, target});
  };
  const own = getPropertyShapes(nodeShape, true);
  own.forEach((ps) => add(ps));
  const ownIds = new Set(own.map((ps) => ps.id));
  for (const sub of getSubShapes(shapeId)) {
    const extra = getPropertyShapes(sub, true).filter((ps) => !ownIds.has(ps.id) && ownedPredicate(ps));
    if (extra.length === 0) continue;
    const parent = sub.extends?.id ? shapeById(sub.extends.id) : undefined;
    const inherited = new Set(parent ? getPropertyShapes(parent, true).map((ps) => ps.id) : []);
    for (const ps of extra) {
      const reason = blockedGuard(sub, ps);
      if (!reason) {
        add(ps, sub.targetClass!.id);
        continue;
      }
      // A profile or data-only copy of its direct super-shape (same class, or none) is that
      // super-shape's node by type: the super-shape's own entry covers the property, unless
      // that super-shape is this walk's shape itself (no other entry covers it, so warn).
      const sameKind = !sub.targetClass?.id || sub.targetClass.id === parent?.targetClass?.id;
      if (sameKind && inherited.has(ps.id) && parent?.id !== shapeId) continue;
      const key = `${sub.id} ${ps.id} ${reason}`;
      if (warnedUnguardable.has(key)) continue;
      warnedUnguardable.add(key);
      console.warn(
        `[linked] Shape '${sub.id}' adds the contains property "${ps.label}" to '${shapeId}', but ` +
          `${reason}, so its nodes cannot be told apart by rdf:type: deleting through ` +
          `'${shapeId}' does not follow it. Give the shape a targetClass of its own.`,
      );
    }
  }
  return withoutCoveredEdges([...edges.values()]);
}

/**
 * The edges minus those another kept edge already follows: same predicate and target, unguarded
 * or guarded by a superclass of the edge's guard (`?n a <Super>` matches every subclass node).
 * Unguarded and more general guards are kept first, so a class cycle keeps one of its guards.
 */
function withoutCoveredEdges(edges: OwnedEdge[]): OwnedEdge[] {
  const depth = (e: OwnedEdge) => (e.guard ? superClassesOf(e.guard).size : 0);
  const ordered = edges.map((e, i) => ({e, i, d: depth(e)})).sort((a, b) => a.d - b.d || a.i - b.i);
  const kept: OwnedEdge[] = [];
  for (const {e} of ordered) {
    const covered = kept.some(
      (k) =>
        k.predicate === e.predicate &&
        k.target === e.target &&
        (!k.guard || (!!e.guard && superClassesOf(e.guard).has(k.guard))),
    );
    if (!covered) kept.push(e);
  }
  return edges.filter((e) => kept.includes(e));
}

/**
 * The classes a cycle hop into `shapeId` is typed with: its targetClass, whose `?n a <C>` matches
 * every subclass node through inference. A shape without one takes the most general classes of
 * its registered sub-shapes.
 */
function shapeClasses(shapeId: string): string[] {
  const nodeShape = shapeById(shapeId);
  if (!nodeShape) return [];
  if (nodeShape.targetClass?.id) return [nodeShape.targetClass.id];
  const classes = new Set<string>();
  for (const shape of getSubShapes(shapeId)) {
    if (shape.targetClass?.id) classes.add(shape.targetClass.id);
  }
  const general = [...classes].filter(
    (c) => ![...classes].some((other) => other !== c && superClassesOf(c).has(other)),
  );
  // A class cycle among them leaves none most general: keep them all.
  return general.length > 0 ? general : [...classes];
}

/** Walks per root shape, for one shape-registry version (or catalog) and one hierarchy version. */
const ownedWalkCache = new RegistryCache<string, {hierarchy: number; walk: OwnedWalk}>();
const warnedBranches = new Set<string>();

/**
 * The owned subtree of a root shape, as hops (memoized per registry and hierarchy version; read-only).
 *
 * One target per path from the root. A self-loop (`S` owns `S` through an unguarded edge) is a
 * closure, exact because every such edge from an `S` node is `S`'s own. Every other edge is an
 * explicit hop. A hop is typed when it is a sub-shape's (its class) or when it stays inside a
 * cycle of several shapes (the declaring shape's classes), and a path stops after
 * `MAX_OWNED_RECURSION` hops into a shape already on it.
 */
function ownedWalk(rootShapeId: string): OwnedWalk {
  const cache = ownedWalkCache.get();
  const hierarchy = ontologyHierarchyVersion();
  const cached = cache.get(rootShapeId);
  if (cached && cached.hierarchy === hierarchy) return cached.walk;

  const edgesOf = new Map<string, OwnedEdge[]>();
  const pending = [rootShapeId];
  while (pending.length > 0) {
    const id = pending.pop()!;
    if (edgesOf.has(id)) continue;
    const edges = ownedEdges(id);
    edgesOf.set(id, edges);
    for (const edge of edges) if (!edgesOf.has(edge.target)) pending.push(edge.target);
  }
  const isSelfLoop = (from: string, e: OwnedEdge) => !e.guard && e.target === from;
  const closureOf = (id: string) => [
    ...new Set(edgesOf.get(id)!.filter((e) => isSelfLoop(id, e)).map((e) => e.predicate)),
  ];

  // Tarjan's strongly connected components, over the edges that are not closures.
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const groupOf = new Map<string, number>();
  const groupSize: number[] = [];
  const strong = (v: string) => {
    index.set(v, index.size);
    low.set(v, index.get(v)!);
    stack.push(v);
    onStack.add(v);
    for (const e of edgesOf.get(v)!) {
      if (isSelfLoop(v, e)) continue;
      const w = e.target;
      if (!index.has(w)) {
        strong(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (onStack.has(w)) {
        low.set(v, Math.min(low.get(v)!, index.get(w)!));
      }
    }
    if (low.get(v) !== index.get(v)) return;
    let w: string;
    let size = 0;
    do {
      w = stack.pop()!;
      onStack.delete(w);
      groupOf.set(w, groupSize.length);
      size++;
    } while (w !== v);
    groupSize.push(size);
  };
  strong(rootShapeId);
  // A non-closure edge back to its own shape (a sub-shape's guarded edge) counts as a cycle too.
  const inCycle = (from: string, e: OwnedEdge) =>
    e.target === from || (groupOf.get(from) === groupOf.get(e.target) && groupSize[groupOf.get(from)!] > 1);

  const targets: OwnedTarget[] = [];
  const visit = (shape: string, hops: OwnedHop[], path: string[], repeats: number) => {
    for (const edge of edgesOf.get(shape)!) {
      if (isSelfLoop(shape, edge)) continue;
      const repeat = path.includes(edge.target) ? 1 : 0;
      if (repeats + repeat > MAX_OWNED_RECURSION) continue;
      const typeClasses = edge.guard
        ? [edge.guard]
        : inCycle(shape, edge)
          ? shapeClasses(shape)
          : undefined;
      const hop: OwnedHop = {
        ...(typeClasses?.length ? {typeClasses} : {}),
        predicate: edge.predicate,
        closure: closureOf(edge.target),
      };
      const next = [...hops, hop];
      targets.push({hops: next, blankProps: blankCapableProperties(edge.target)});
      visit(edge.target, next, [...path, edge.target], repeats + repeat);
    }
  };
  visit(rootShapeId, [], [rootShapeId], 0);
  if (targets.length > OWNED_BRANCH_WARNING && !warnedBranches.has(rootShapeId)) {
    warnedBranches.add(rootShapeId);
    console.warn(
      `[linked] Deleting a '${rootShapeId}' walks ${targets.length} owned paths (more than ` +
        `${OWNED_BRANCH_WARNING}); each is one UNION branch of the delete.`,
    );
  }
  const walk: OwnedWalk = {
    rootClosure: closureOf(rootShapeId),
    rootBlankProps: blankCapableProperties(rootShapeId),
    targets,
  };
  cache.set(rootShapeId, {hierarchy, walk});
  return walk;
}

/** `FILTER(!sameTerm(?n, rdf:nil))`: the walk never deletes `rdf:nil`, which every list ends in. */
function notNil(term: SparqlTerm): SparqlExpression | null {
  if (term.kind !== 'variable') return null;
  return {
    kind: 'not_expr',
    inner: {
      kind: 'function_expr',
      name: 'sameTerm',
      args: [{kind: 'variable_expr', name: term.name}, {kind: 'iri_expr', value: RDF_NIL}],
    },
  };
}

/** `inner` filtered by every expression in `filters` (unchanged when there are none). */
function filtered(inner: SparqlAlgebraNode, filters: SparqlExpression[]): SparqlAlgebraNode {
  if (filters.length === 0) return inner;
  return {
    type: 'filter',
    expression: filters.length === 1 ? filters[0] : {kind: 'logical_expr', op: 'and', exprs: filters},
    inner,
  };
}

/**
 * DELETE patterns and UNION branches that delete the owned subtree below `rootTerm`, a node of
 * `rootShapeId` (see `ownedWalk`). The root itself is the caller's: the subject wildcard of a
 * delete, or `buildOwnedSelfDelete` for a replaced value. Each branch deletes one node per
 * solution, its own triples and its blank values. Schematically (variable names simplified):
 *
 * ```sparql
 * …anchor…  <root> (r…)* ?w .                  # the root shape's self-loop, if any
 * ?w a <SubClass> .                             # a typed hop only
 * ?w <c1> ?x0e . ?x0e (s…)* ?x0 .               # closure only for a self-owning target shape
 * ?x0 ?x0p ?x0o .  FILTER(!sameTerm(?x0, rdf:nil))
 * ```
 *
 * `anchor` leads every branch: the owning edge that binds a variable root (`<s> <p> ?old`), or a
 * bulk delete's type triple, so a branch evaluated on its own never runs with an unbound root.
 * `keep` filters every branch on the root (`FILTER(?old NOT IN (…))`).
 */
function ownedSubtreeBlocks(
  rootShapeId: string,
  rootTerm: SparqlTerm,
  anchor: SparqlTriple[],
  varPrefix: string,
  keep?: SparqlTerm[],
): {deletePatterns: SparqlTriple[]; whereBlocks: SparqlAlgebraNode[]} {
  const walk = ownedWalk(rootShapeId);
  const deletePatterns: SparqlTriple[] = [];
  const whereBlocks: SparqlAlgebraNode[] = [];
  const emit = (
    reach: SparqlTriple[],
    filters: SparqlExpression[],
    node: SparqlTerm,
    blankProps: PropertyShapeData[],
    prefix: string,
  ) => {
    const nil = notNil(node);
    const all = nil ? [...filters, nil] : filters;
    const own = tripleOf(node, varTerm(`${prefix}p`), varTerm(`${prefix}o`));
    deletePatterns.push(own);
    whereBlocks.push(keepFilter(filtered({type: 'bgp', triples: [...anchor, ...reach, own]}, all), rootTerm, keep));
    if (blankProps.length === 0) return;
    const blank = buildBlankCascade(
      [...anchor, ...reach],
      node,
      simplePredicates(blankProps),
      blankWalkPredicates(blankProps),
      `${prefix}b_`,
    );
    if (!blank) return;
    deletePatterns.push(...blank.deletePatterns);
    whereBlocks.push(keepFilter(filtered(blank.whereBlock, all), rootTerm, keep));
  };

  let base = rootTerm;
  const baseReach: SparqlTriple[] = [];
  if (walk.rootClosure.length > 0) {
    // The other nodes of the root's own kind (the tail cells of a list).
    const others = varTerm(`${varPrefix}r`);
    emit(
      [tripleOf(rootTerm, predicatePathTerm(walk.rootClosure, 'oneOrMore'), others)],
      [],
      others,
      walk.rootBlankProps,
      `${varPrefix}r`,
    );
    if (walk.targets.length > 0) {
      base = varTerm(`${varPrefix}w`);
      baseReach.push(tripleOf(rootTerm, predicatePathTerm(walk.rootClosure, 'zeroOrMore'), base));
    }
  }
  walk.targets.forEach((target, t) => {
    const reach = [...baseReach];
    const filters: SparqlExpression[] = [];
    let at = base;
    target.hops.forEach((hop, h) => {
      const name = `${varPrefix}${t}_${h}`;
      if (hop.typeClasses?.length === 1) {
        reach.push(tripleOf(at, iriTerm(RDF_TYPE), iriTerm(hop.typeClasses[0])));
      } else if (hop.typeClasses) {
        reach.push(tripleOf(at, iriTerm(RDF_TYPE), varTerm(`${name}t`)));
        filters.push({
          kind: 'in_expr',
          negated: false,
          value: {kind: 'variable_expr', name: `${name}t`},
          list: hop.typeClasses.map((value) => ({kind: 'iri_expr' as const, value})),
        });
      }
      const end = varTerm(hop.closure.length > 0 ? `${name}e` : name);
      reach.push(tripleOf(at, iriTerm(hop.predicate), end));
      if (hop.closure.length > 0) {
        reach.push(tripleOf(end, predicatePathTerm(hop.closure, 'zeroOrMore'), varTerm(name)));
      }
      at = varTerm(name);
    });
    emit(reach, filters, at, target.blankProps, `${varPrefix}${t}_`);
  });
  return {deletePatterns, whereBlocks};
}

/**
 * Wrap an owned-cleanup block in `FILTER(?old NOT IN (<k1>, …))` so a value the mutation
 * keeps (re-sent as a bare `{id}`) is not deleted. The filter sits inside the block, next
 * to the edge triple that binds `?old`, so it only removes that block's matches; the
 * edge-only delete of the same value stays and is undone by the INSERT. With an IRI old
 * term, or nothing to keep, the block is returned unchanged.
 */
function keepFilter(
  block: SparqlAlgebraNode,
  oldTerm: SparqlTerm,
  keep?: SparqlTerm[],
): SparqlAlgebraNode {
  const kept = (keep ?? []).flatMap((term) =>
    term.kind === 'iri' ? [{kind: 'iri_expr' as const, value: term.value}] : [],
  );
  if (oldTerm.kind !== 'variable' || kept.length === 0) return block;
  return {
    type: 'filter',
    expression: {
      kind: 'in_expr',
      negated: true,
      value: {kind: 'variable_expr', name: oldTerm.name},
      list: kept,
    },
    inner: block,
  };
}

/**
 * Build DELETE + WHERE OPTIONAL that removes the *old node's own* one-hop triples when a
 * `contains` edge is replaced, unset, or set-removed. A `contains` edge asserts exclusive
 * ownership, so overwriting it must delete the previously owned child fully — not merely
 * unlink it — or the child orphans (backlog 032). Ownership via the edge is sufficient.
 * Owned descendants *below* the old node are deleted separately (`ownedSubtreeBlocks`).
 *
 * The owning edge `<subject> <prop> ?old` is re-asserted INSIDE the WHERE group so `?old`
 * is bound there: when no old value exists the group matches nothing and the DELETE is a
 * no-op, rather than an unbound `?old` matching (and deleting) the whole graph. When
 * `oldTerm` is a concrete IRI (set-remove), the guard just confirms the link still holds.
 *
 * `keep` lists the bare `{id}`s the mutation writes again (a re-sent current value, the
 * retained ids of an array overwrite). With a variable `oldTerm` the block is wrapped in
 * `FILTER(?old NOT IN (…))`, so a kept value is not deleted; its edge is deleted and
 * re-inserted, a no-op. A nested create carrying an id is never kept: it rewrites that node.
 */
export function buildOwnedSelfDelete(
  subjectTerm: SparqlTerm,
  propertyTerm: SparqlTerm,
  oldTerm: SparqlTerm,
  varPrefix: string,
  keep?: SparqlTerm[],
): {deletePatterns: SparqlTriple[]; whereOptionals: SparqlAlgebraNode[]} {
  const p = varTerm(`${varPrefix}sp`);
  const o = varTerm(`${varPrefix}so`);
  const wildcard = tripleOf(oldTerm, p, o);
  const nil = notNil(oldTerm);
  return {
    deletePatterns: [wildcard],
    whereOptionals: [
      keepFilter(
        filtered(
          {type: 'bgp', triples: [tripleOf(subjectTerm, propertyTerm, oldTerm), wildcard]},
          nil ? [nil] : [],
        ),
        oldTerm,
        keep,
      ),
    ],
  };
}

/**
 * Converts an IRDeleteMutation to a SparqlDeleteInsertPlan (DELETE + WHERE).
 *
 * The WHERE is the type guard of every id, joined with ONE UNION of independent
 * blocks: per id its own triples, its incoming references, its blank values and one branch
 * per owned path, plus that node's blank values (`ownedSubtreeBlocks`: the shape's own and
 * inherited `contains` properties, their value shapes' in turn, and the extra ones of
 * registered sub-shapes behind a type guard; none for a shape that owns nothing). The
 * bulk deletes (`deleteAllToAlgebra`, `deleteWhereToAlgebra`) add the same owned blocks,
 * rooted at the subject variable (see `bulkDeleteUnion`).
 *
 * The blocks must not be chained as OPTIONALs. A chain of OPTIONALs is a join, so
 * the solutions multiply: own triples x incoming references x owned triples of each
 * owned path. Deleting one shape description with the shape sync's cascade
 * produced ~27,000 solutions for ~130 triples and took over 30 seconds on Fuseki,
 * which re-evaluated the former registry-wide cascade path for every left-hand row. A UNION
 * yields each block's matches once, so the solutions add up instead, and it deletes
 * exactly the same triples: a DELETE template triple whose variables a solution
 * leaves unbound is skipped, as it was for an OPTIONAL that did not match.
 *
 * The guards stay required for every id, as before: when any id is not of the
 * shape, the WHERE has no solution and nothing is deleted.
 */
export function deleteToAlgebra(
  query: IRDeleteMutation,
  _options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => deleteToAlgebra(query, _options));
  }
  if (query.writeGraphs && query.ids.length > 1) {
    throw new Error(
      'deleteToAlgebra: a delete whose subjects may live in different graphs (writeGraphs) is one ' +
        'plan per id; compile it with deleteToSparql, which writes one operation per id.',
    );
  }
  const deletePatterns: SparqlTriple[] = [];
  const guards: SparqlTriple[] = [];
  const blocks: SparqlAlgebraNode[] = [];
  // Under graph routing, the links to a deleted subject are removed in every graph that may hold
  // one (`incomingGraphs`), not only in the subject's own graph.
  const incomingGraphs = query.keepIncoming ? undefined : incomingReferenceGraphs(query, _options);
  const deleteInGraphs: {variable: string; triples: SparqlTriple[]}[] = [];

  for (let i = 0; i < query.ids.length; i++) {
    const subjectTerm = iriTerm(query.ids[i].id);
    const idx = query.ids.length > 1 ? `_${i}` : '';

    const subjWild = tripleOf(subjectTerm, varTerm(`p${idx}`), varTerm(`o${idx}`));
    const objWild = tripleOf(varTerm(`s${idx}`), varTerm(`p2${idx}`), subjectTerm);
    const typeGuard = tripleOf(subjectTerm, iriTerm(RDF_TYPE), iriTerm(resolveShapeScanIri(query.shape)));

    // DELETE block: all patterns (subject-wildcard, object-wildcard, type); with
    // `keepIncoming` only the subject's own description, not the links to it.
    deletePatterns.push(
      ...(query.keepIncoming || incomingGraphs ? [subjWild, typeGuard] : [subjWild, objWild, typeGuard]),
    );

    // WHERE: the type guard is required; the subject's own triples and its
    // incoming references (the entity may have none) are separate UNION blocks.
    guards.push(typeGuard);
    blocks.push({type: 'bgp', triples: [subjWild]});
    if (incomingGraphs) {
      // `VALUES ?g_in { … } GRAPH ?g_in { ?s ?p2 <id> }`, deleted from the graph it matched in.
      const variable = `g_in${idx}`;
      deleteInGraphs.push({variable, triples: [objWild]});
      blocks.push({
        type: 'join',
        left: {type: 'values', variable, iris: incomingGraphs},
        right: {type: 'graph', variable, inner: {type: 'bgp', triples: [objWild]}},
      });
    } else if (!query.keepIncoming) {
      blocks.push({type: 'bgp', triples: [objWild]});
    }

    // The subject's own blank values (through its blank-capable properties) and the blank
    // nodes below them.
    const blank = subjectBlankCascade(query.shape, subjectTerm, [], `b${idx}_`);
    if (blank) {
      deletePatterns.push(...blank.deletePatterns);
      blocks.push(blank.whereBlock);
    }

    // The owned subtree: every node the subject's `contains` properties reach (`ownedWalk`).
    const owned = ownedSubtreeBlocks(query.shape, subjectTerm, [], `c${idx}_`);
    deletePatterns.push(...owned.deletePatterns);
    blocks.push(...owned.whereBlocks);
  }

  const whereAlgebra: SparqlAlgebraNode = {
    type: 'join',
    left: {type: 'bgp', triples: guards},
    right: unionOf(blocks),
  };

  const plan = inWriteGraph({
    type: 'delete_insert',
    deletePatterns,
    insertPatterns: [],
    whereAlgebra,
  }, query, _options, query.ids[0]?.id);
  return incomingGraphs ? {...plan, deleteInGraphs} : plan;
}

/**
 * The graphs (store names) a delete by id removes the links to its subjects from, under graph
 * routing: the graphs that may hold a link to the shape (`referringGraphsForShape`) and the subject's own
 * graph set. `undefined` when that is only the one graph the delete runs in (or without routing):
 * the links are then removed there, as before.
 */
function incomingReferenceGraphs(
  query: IRDeleteMutation,
  options: SparqlCompileOptions | undefined,
): string[] | undefined {
  if (!options?.routing) return undefined;
  const own =
    query.writeGraphs && query.writeGraphs.length > 0 ? query.writeGraphs : [query.graph ?? graphs.default];
  const set = sortGraphSet([...own, ...referringGraphsForShape(options.routing, query.shape)]);
  if (set.length === 1 && own.length === 1 && set[0] === own[0]) return undefined;
  return set.map((graph) =>
    graph === graphs.default
      ? defaultGraphStoreName(
          options,
          'This delete removes the links to its subject held in the default graph and in named graphs',
        )
      : graph,
  );
}

/**
 * The cleanup blocks of a bulk delete, already joined with the root's own triples as ONE
 * UNION so their matches add up instead of multiplying; `null` when there is nothing to
 * clean up (the root wildcard then stays in the required BGP).
 *
 * - The blank-node cascade of the shape's blank-capable properties (`subjectBlankCascade`).
 * - The same owned subtree as a delete by id (`ownedSubtreeBlocks`), rooted at the subject
 *   variable. Each owned block is led by the subject's type triple. With a linear join it is
 *   redundant; it keeps a branch that is evaluated on its own from running `?a0 <c> ?x` with
 *   both ends unbound, which matches every edge in the graph.
 */
function bulkDeleteUnion(
  shapeId: string,
  subjectVar: string,
  rootWildcard: SparqlTriple,
  typeTriple: SparqlTriple,
  deletePatterns: SparqlTriple[],
): SparqlAlgebraNode | null {
  const blocks: SparqlAlgebraNode[] = [];
  const blank = subjectBlankCascade(shapeId, varTerm(subjectVar), [typeTriple], 'b_');
  if (blank) {
    deletePatterns.push(...blank.deletePatterns);
    blocks.push(blank.whereBlock);
  }
  const owned = ownedSubtreeBlocks(shapeId, varTerm(subjectVar), [typeTriple], 'c_');
  deletePatterns.push(...owned.deletePatterns);
  blocks.push(...owned.whereBlocks);
  if (blocks.length === 0) return null;
  return unionOf([{type: 'bgp', triples: [rootWildcard]}, ...blocks]);
}

/**
 * Converts an IRDeleteAllMutation to a SparqlDeleteInsertPlan.
 *
 * Generates DELETE { ?a0 ?p ?o . [blank-node and owned-cleanup wildcards] }
 *          WHERE  { ?a0 a <Shape> . { ?a0 ?p ?o } UNION [one block per blank node,
 *                   owned group] }
 * (see `bulkDeleteUnion`). Unlike a delete by id, incoming references are not deleted.
 */
export function deleteAllToAlgebra(
  query: IRDeleteAllMutation,
  _options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => deleteAllToAlgebra(query, _options));
  }
  const subjectVar = 'a0';

  // DELETE patterns: root wildcard
  const deletePatterns: SparqlTriple[] = [
    tripleOf(varTerm(subjectVar), varTerm('p'), varTerm('o')),
  ];

  // WHERE: type triple, then the root wildcard and the blank-node cleanup
  const typeTriple = tripleOf(varTerm(subjectVar), iriTerm(RDF_TYPE), iriTerm(resolveShapeScanIri(query.shape)));
  const rootWildcard = tripleOf(varTerm(subjectVar), varTerm('p'), varTerm('o'));
  const union = bulkDeleteUnion(query.shape, subjectVar, rootWildcard, typeTriple, deletePatterns);
  const whereAlgebra: SparqlAlgebraNode = union
    ? {type: 'join', left: {type: 'bgp', triples: [typeTriple]}, right: union}
    : {type: 'bgp', triples: [typeTriple, rootWildcard]};

  return inWriteGraph({
    type: 'delete_insert',
    deletePatterns,
    insertPatterns: [],
    whereAlgebra,
  }, query, _options);
}

/**
 * Converts an IRDeleteWhereMutation to a SparqlDeleteInsertPlan.
 *
 * Like deleteAllToAlgebra but adds filter conditions from the where clause. The cleanup
 * UNION (blank nodes, owned subtree) is joined with the filtered match,
 * so only the matched subjects' children are deleted.
 */
export function deleteWhereToAlgebra(
  query: IRDeleteWhereMutation,
  _options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => deleteWhereToAlgebra(query, _options));
  }
  const subjectVar = 'a0';
  const registry = new VariableRegistry(undefined, knownNodesOf(query));

  // DELETE patterns: root wildcard
  const deletePatterns: SparqlTriple[] = [
    tripleOf(varTerm(subjectVar), varTerm('p'), varTerm('o')),
  ];

  // WHERE: type triple + the where clause; the root wildcard and blank-node cleanup follow
  const typeTriple = tripleOf(varTerm(subjectVar), iriTerm(RDF_TYPE), iriTerm(resolveShapeScanIri(query.shape)));
  const rootWildcard = tripleOf(varTerm(subjectVar), varTerm('p'), varTerm('o'));
  const union = bulkDeleteUnion(query.shape, subjectVar, rootWildcard, typeTriple, deletePatterns);
  let whereAlgebra: SparqlAlgebraNode = {
    type: 'bgp',
    triples: union ? [typeTriple] : [typeTriple, rootWildcard],
  };

  whereAlgebra = filterOn(whereAlgebra, query.where, writeTraversals(query), registry);

  if (union) {
    whereAlgebra = {type: 'join', left: whereAlgebra, right: union};
  }

  const plan = inWriteGraph({
    type: 'delete_insert',
    deletePatterns,
    insertPatterns: [],
    whereAlgebra,
  }, query, _options);
  return readLinkedNodesInTheirGraphs(plan, query, [subjectVar], _options);
}

/**
 * Converts an IRUpdateWhereMutation to a SparqlDeleteInsertPlan.
 *
 * Like updateToAlgebra but uses a variable subject (?a0) instead of a
 * hardcoded entity IRI, adds a type triple, and optionally includes
 * filter conditions from the where clause.
 */
export function updateWhereToAlgebra(
  query: IRUpdateWhereMutation,
  options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => updateWhereToAlgebra(query, options));
  }
  const subjectTerm = varTerm('a0');
  const placement = nestedPlacement(options, knownPlanGraph(query));
  // The condition and each computed value bind what they read themselves, under one set of names.
  const names = new VariableNames();
  const result = processUpdateFields(query.data, subjectTerm, knownNodesOf(query.traversalPatterns), options, placement, names);

  // WHERE: type triple is always required
  const typeTriple = tripleOf(subjectTerm, iriTerm(RDF_TYPE), iriTerm(resolveShapeScanIri(query.data.shape)));
  let whereAlgebra: SparqlAlgebraNode = {type: 'bgp', triples: [typeTriple]};

  // Process where filter conditions (if any)
  const traversals = writeTraversals(query);
  if (query.where) {
    whereAlgebra = filterOn(whereAlgebra, query.where, traversals, new VariableRegistry(names, knownNodesOf(query)));
  }

  // Old-value triples anchored on a traversal *target* belong INSIDE that
  // traversal's OPTIONAL group, not beside it: beside it, the leaf's subject variable
  // is introduced by an OPTIONAL that shares no variable with anything to its left — a
  // cartesian product over every node carrying that predicate. `buildUpdateWhere` does
  // that split for both update paths.
  whereAlgebra = buildUpdateWhere(whereAlgebra, result, query.traversalPatterns, subjectTerm);

  const insertElsewhere = elsewhereBlocks(placement, options, withGraphOf(query));
  const plan = inWriteGraph({
    type: 'delete_insert',
    deletePatterns: result.deletePatterns,
    insertPatterns: result.insertPatterns,
    whereAlgebra,
    ...(insertElsewhere ? {insertElsewhere} : {}),
  }, query, options);
  return readLinkedNodesInTheirGraphs(
    plan,
    query,
    [COMPUTED_SUBJECT_ALIAS, subjectTerm.kind === 'variable' ? subjectTerm.name : ''],
    options,
  );
}

// ---------------------------------------------------------------------------
// Ask conversion
// ---------------------------------------------------------------------------

/**
 * Converts an {@link IRAskQuery} to a {@link SparqlAskPlan}.
 *
 * Two cases:
 *
 * - **Rootless** (no shape scan) — a bare subject, emitted as `<iri> ?p ?o`. This
 *   is "does a node with this IRI exist at all", with no `rdf:type` constraint.
 * - **Shaped** — the pattern is built by {@link selectToAlgebra}, so shape scans,
 *   traversals, filters and `MINUS` have exactly one implementation. Only the
 *   pattern is kept; the select plan's projection is discarded.
 *
 * `IRAskQuery` has no projection, `orderBy`, `limit` or `offset` to ignore or
 * reject — an `ASK` cannot express them, so the IR cannot carry them.
 */
export function askToAlgebra(
  query: IRAskQuery,
  options?: SparqlCompileOptions,
): SparqlAskPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => askToAlgebra(query, options));
  }
  if (!query.root) {
    if (!query.subjectId) {
      throw new Error(
        'askToAlgebra: a shapeless ask needs a subject — there is no shape to scan ' +
        'and no subject to test, so the query matches every node in the store.',
      );
    }
    // ASK { <iri> ?p ?o } — existence of the node itself, under any type or none.
    const bgp: SparqlBGP = {
      type: 'bgp',
      triples: [
        tripleOf(iriTerm(query.subjectId), varTerm('p'), varTerm('o')),
      ],
    };
    // Under graph routing a node of no shape may be in any graph the routing writes to.
    const scope: ReadGraphScope | undefined =
      query.graphs ??
      (options?.routing
        ? {bySubject: new Map(), otherSubjects: options.routing.allGraphs()}
        : undefined);
    const scoped = scopeAlgebraToGraphs(bgp, scope, options);
    return {
      type: 'ask',
      algebra: scoped.algebra,
      ...(scoped.dataset ? {dataset: scoped.dataset} : {}),
    };
  }
  const inner = selectToAlgebra(
    attachCatalog<IRSelectQuery>(
      {
        kind: 'select',
        root: query.root,
        patterns: query.patterns,
        projection: [],
        where: query.where,
        subjectId: query.subjectId,
        subjectIds: query.subjectIds,
        ...(query.graphs ? {graphs: query.graphs} : {}),
      },
      catalog,
    ),
    options,
  );
  return {
    type: 'ask',
    algebra: inner.algebra,
    ...(inner.dataset ? {dataset: inner.dataset} : {}),
  };
}

/**
 * Converts an {@link IRCountQuery} to a {@link SparqlSelectPlan} shaped as a
 * root-level count:
 *
 * ```sparql
 * SELECT (COUNT(DISTINCT ?a0) AS ?count) WHERE { … }
 * ```
 *
 * The **pattern** is built by {@link selectToAlgebra}, so shape scans, traversals,
 * filters and `MINUS` have exactly one implementation; only the pattern is kept and
 * the select plan's projection is discarded. That discard is load-bearing:
 * `selectToAlgebra` unconditionally projects the root alias as a plain variable, and
 * then makes every plain projected variable a `GROUP BY` target once an aggregate is
 * present — so reusing its projection would yield `SELECT ?a0 (COUNT(…) AS ?count) …
 * GROUP BY ?a0`, one row per entity each counting 1.
 *
 * `DISTINCT` inside the aggregate is likewise load-bearing. A shape scan joined with
 * property triples yields one row per property-value combination (which is why the
 * plain select path emits `SELECT DISTINCT`), so `COUNT(?a0)` would count *rows* and
 * a filter on a multi-valued property would inflate the total. `COUNT(DISTINCT ?a0)`
 * counts subjects, which is what "how many instances match" means.
 *
 * There is no `groupBy`, `orderBy`, `limit` or `offset` on the returned plan — and
 * nothing to guard against, because {@link IRCountQuery} cannot carry them.
 */
export function countToAlgebra(
  query: IRCountQuery,
  options?: SparqlCompileOptions,
): SparqlSelectPlan {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => countToAlgebra(query, options));
  }
  if (!query.root) {
    throw new Error(
      'countToAlgebra: query.root is undefined. A count needs a shape to scan — a ' +
      'shapeless count would count every node in the store.',
    );
  }
  const inner = selectToAlgebra(
    attachCatalog<IRSelectQuery>(
      {
        kind: 'select',
        root: query.root,
        patterns: query.patterns,
        projection: [],
        where: query.where,
        subjectId: query.subjectId,
        subjectIds: query.subjectIds,
        ...(query.graphs ? {graphs: query.graphs} : {}),
      },
      catalog,
    ),
    options,
  );
  const aggregate: SparqlAggregateExpr = {
    kind: 'aggregate_expr',
    name: 'count',
    args: [{kind: 'variable_expr', name: query.root.alias}],
    distinct: true,
  };
  return {
    type: 'select',
    algebra: inner.algebra,
    projection: [{kind: 'aggregate', expression: aggregate, alias: query.alias}],
    aggregates: [{variable: query.alias, aggregate}],
    ...(inner.dataset ? {dataset: inner.dataset} : {}),
  };
}

// ---------------------------------------------------------------------------
// Convenience wrappers: IR → algebra → SPARQL string in one call
// ---------------------------------------------------------------------------

/**
 * Converts an IRSelectQuery to a SPARQL string.
 */
export function selectToSparql(
  query: IRSelectQuery,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => selectToSparql(query, options));
  }
  const plan = selectToAlgebra(query, options);
  return selectPlanToSparql(plan, options);
}

/**
 * Converts an {@link IRAskQuery} to a SPARQL `ASK` string.
 */
export function askToSparql(
  query: IRAskQuery,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => askToSparql(query, options));
  }
  const plan = askToAlgebra(query, options);
  return askPlanToSparql(plan, options);
}

/**
 * Converts an {@link IRCountQuery} to a SPARQL `SELECT (COUNT(DISTINCT …) AS …)`
 * string, through the same {@link selectPlanToSparql} every select uses.
 */
export function countToSparql(
  query: IRCountQuery,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => countToSparql(query, options));
  }
  const plan = countToAlgebra(query, options);
  return selectPlanToSparql(plan, options);
}

/**
 * Converts an IRCreateMutation to a SPARQL string.
 * Stub: will be implemented when algebraToString is available.
 */
export function createToSparql(
  query: IRCreateMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => createToSparql(query, options));
  }
  const plan = createToAlgebra(query, options);
  return insertDataPlanToSparql(plan, options);
}

/**
 * Converts an IRUpdateMutation to a SPARQL string.
 * Stub: will be implemented when algebraToString is available.
 */
export function updateToSparql(
  query: IRUpdateMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => updateToSparql(query, options));
  }
  const plan = updateToAlgebra(query, options);
  return deleteInsertPlanToSparql(plan, options);
}

/** Lowers an IRUpsertMutation all the way to a SPARQL update string. */
export function upsertToSparql(
  query: IRUpsertMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => upsertToSparql(query, options));
  }
  const plan = upsertToAlgebra(query, options);
  return deleteInsertPlanToSparql(plan, options);
}

/**
 * `ASK` whether the subject of an update by id has an `rdf:type` (any type) where the update
 * looks for it: its `WITH` graph, every graph of its `writeGraphs`, or the default graph. The
 * update's WHERE requires exactly that, so a `false` answer after the update means it matched no
 * node and wrote nothing (see `SparqlDataset.updateQuery`). `null` for a shape without a
 * targetClass: its update writes whatever node it names, typed or not.
 */
export function updateSubjectTypedAsk(
  query: IRUpdateMutation,
  options?: SparqlCompileOptions,
): string | null {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => updateSubjectTypedAsk(query, options));
  }
  if (!getTargetClassId(query.shape)) return null;
  const iri = (value: string): string => {
    assertSafeIri(value);
    return `<${value}>`;
  };
  const typed = `${iri(query.id)} ${iri(RDF_TYPE)} ?t`;
  if (query.writeGraphs && query.writeGraphs.length > 0) {
    const values = query.writeGraphs
      .map((graph) => iri(graph === graphs.default ? defaultGraphStoreName(options) : graph))
      .join(' ');
    return `ASK { VALUES ?g { ${values} } GRAPH ?g { ${typed} } }`;
  }
  return query.graph === undefined ? `ASK { ${typed} }` : `ASK { GRAPH ${iri(query.graph)} { ${typed} } }`;
}

/**
 * Converts an IRDeleteMutation to a SPARQL string.
 */
export function deleteToSparql(
  query: IRDeleteMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => deleteToSparql(query, options));
  }
  if (query.writeGraphs && query.ids.length > 1) {
    // Each subject may live in another graph of the read set: one operation per id, in one
    // update request (one transaction).
    return query.ids
      .map((id) => deleteToSparql(attachCatalog({...query, ids: [id]}, catalog), options))
      .join(' ;\n');
  }
  const plan = deleteToAlgebra(query, options);
  return deleteInsertPlanToSparql(plan, options);
}

/**
 * Converts an IRDeleteAllMutation to a SPARQL string.
 */
export function deleteAllToSparql(
  query: IRDeleteAllMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => deleteAllToSparql(query, options));
  }
  const plan = deleteAllToAlgebra(query, options);
  return deleteInsertPlanToSparql(plan, options);
}

/**
 * Converts an IRDeleteWhereMutation to a SPARQL string.
 */
export function deleteWhereToSparql(
  query: IRDeleteWhereMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => deleteWhereToSparql(query, options));
  }
  const plan = deleteWhereToAlgebra(query, options);
  return deleteInsertPlanToSparql(plan, options);
}

/**
 * Converts an IRDeleteShapelessMutation to a SparqlDeleteInsertPlan: in every graph of the
 * dataset (each named graph and the default graph), every triple of each id and, unless
 * `keepIncoming`, every triple that links to one. One operation for all ids and graphs:
 *
 * ```sparql
 * DELETE {
 *   ?x_del ?pd_del ?od_del . ?sd_del ?p2d_del ?x_del .
 *   GRAPH ?g_del { ?x_del ?p_del ?o_del . ?s_del ?p2_del ?x_del }
 * }
 * WHERE {
 *   VALUES ?x_del { <a> <b> }
 *   {
 *     { { ?x_del ?pd_del ?od_del } UNION { ?sd_del ?p2d_del ?x_del } }
 *   } UNION {
 *     GRAPH ?g_del { { ?x_del ?p_del ?o_del } UNION { ?s_del ?p2_del ?x_del } }
 *   }
 * }
 * ```
 *
 * The default-graph side and the named-graph side bind their own variables, so a solution of one
 * leaves the other's template triples unbound, and a DELETE template triple a solution leaves
 * unbound is skipped. The sides of each are a UNION, so their matches add up instead of
 * multiplying. `GRAPH ?g` never binds `graphs.union` or a store's own name for the default graph.
 *
 * Structure is never touched: the named-graph side skips the graph registry (`graphs.registry`)
 * and every graph the registry records as a shapes or an ontology graph (`core:ShapesGraph`,
 * `core:OntologyGraph`), which only graph queries write.
 */
export function deleteShapelessToAlgebra(
  query: IRDeleteShapelessMutation,
  _options?: SparqlCompileOptions,
): SparqlDeleteInsertPlan {
  if (!query.ids?.length) throw new Error('deleteShapelessToAlgebra: a shapeless delete needs at least one id.');
  const ids = query.ids.map(({id}) => {
    assertSafeIri(id);
    return id;
  });
  const node = varTerm('x_del');
  const sidesOf = (own: SparqlTriple, incoming: SparqlTriple): {triples: SparqlTriple[]; where: SparqlAlgebraNode} => ({
    triples: query.keepIncoming ? [own] : [own, incoming],
    where: query.keepIncoming
      ? {type: 'bgp', triples: [own]}
      : unionOf([{type: 'bgp', triples: [own]}, {type: 'bgp', triples: [incoming]}]),
  });
  const inDefault = sidesOf(
    tripleOf(node, varTerm('pd_del'), varTerm('od_del')),
    tripleOf(varTerm('sd_del'), varTerm('p2d_del'), node),
  );
  const inNamed = sidesOf(
    tripleOf(node, varTerm('p_del'), varTerm('o_del')),
    tripleOf(varTerm('s_del'), varTerm('p2_del'), node),
  );
  return {
    type: 'delete_insert',
    deletePatterns: inDefault.triples,
    deleteInGraphs: [{variable: 'g_del', triples: inNamed.triples}],
    insertPatterns: [],
    whereAlgebra: {
      type: 'join',
      left: {type: 'values', variable: 'x_del', iris: ids},
      right: unionOf([inDefault.where, dataGraphsOnly({type: 'graph', variable: 'g_del', inner: inNamed.where})]),
    },
  };
}

/**
 * `inner` (a `GRAPH ?g_del` pattern) kept to data graphs: `?g_del` is not the registry, and the
 * registry records it as no shapes or ontology graph.
 */
function dataGraphsOnly(inner: SparqlAlgebraNode): SparqlAlgebraNode {
  const g = varTerm('g_del');
  const structureRecord: SparqlAlgebraNode = {
    type: 'join',
    left: {type: 'values', variable: 'structure_del', iris: [coreOntology.ShapesGraph.id, coreOntology.OntologyGraph.id]},
    right: {
      type: 'graph',
      iri: graphs.registry,
      inner: {type: 'bgp', triples: [tripleOf(g, iriTerm(RDF_TYPE), varTerm('structure_del'))]},
    },
  };
  return {
    type: 'filter',
    expression: {kind: 'exists_expr', negated: true, pattern: structureRecord},
    inner: {
      type: 'filter',
      expression: {kind: 'in_expr', negated: true, value: {kind: 'variable_expr', name: 'g_del'}, list: [{kind: 'iri_expr', value: graphs.registry}]},
      inner,
    },
  };
}

/** Converts an IRDeleteShapelessMutation to a SPARQL string (see {@link deleteShapelessToAlgebra}). */
export function deleteShapelessToSparql(
  query: IRDeleteShapelessMutation,
  options?: SparqlCompileOptions,
): string {
  return deleteInsertPlanToSparql(deleteShapelessToAlgebra(query, options), options);
}

/**
 * Converts an IRUpdateWhereMutation to a SPARQL string.
 */
export function updateWhereToSparql(
  query: IRUpdateWhereMutation,
  options?: SparqlCompileOptions,
): string {
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => updateWhereToSparql(query, options));
  }
  const plan = updateWhereToAlgebra(query, options);
  return deleteInsertPlanToSparql(plan, options);
}
