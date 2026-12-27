import type {
  CanonicalDesugaredSelectQuery,
  CanonicalWhereExpression,
} from './IRCanonicalize.js';
import type {
  DesugaredExpressionSelect,
  DesugaredExpressionWhere,
  DesugaredPropertyStep,
  DesugaredExistsWhere,
  DesugaredSelection,
  DesugaredSelectionPath,
  DesugaredStep,
  DesugaredWhere,
} from './IRDesugar.js';
import {enterOuterScope, resolveExpressionRefs, ExistsCondition, type PropertyRefMap} from '../expressions/ExpressionNode.js';
import {resolveContextId} from './ContextRef.js';
import type {
  IRAggregateExpression,
  IRAliasExpression,
  IREntityAggregateExpression,
  IRExpression,
  IRGraphPattern,
  IROrderByItem,
  IRProjectionItem,
  IRPropertyExpression,
  IRResultMapEntry,
  IRSelectQuery,
  IRShapeScanPattern,
  IRTraversePattern,
} from './IntermediateRepresentation.js';
import {comparesConditions, isCondition, lowerSelectionPathExpression, projectionKeyFromPath} from './IRProjection.js';
import {IRAliasScope} from './IRAliasScope.js';
import {OUTER} from './queryScopes.js';
import {findPropertyShapeById, knownNodeStepOf, matchedShapeOf, propertyLabelOf} from '../shapes/nodeShapeData.js';
import {attachCatalog} from '../utils/ShapeClass.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';
import {canonicalPathKey} from '../paths/pathExprToSparql.js';
import {isLinkedInstance} from '../utils/linkedError.js';
import {extensionFeaturesOf, featuresOfExpressions, mergeFeatures, type QueryFeature} from './queryFeatures.js';

/**
 * What a step's pattern says beside its aliases. The step to a node known by itself gets that node:
 * a query context is resolved here, and an unset one throws `UnresolvedContextError`.
 */
const stepOf = (propertyShapeId: string): Pick<IRTraversePattern, 'property' | 'node' | 'shape'> => {
  const known = knownNodeStepOf(propertyShapeId);
  if (!known?.node) return {property: propertyShapeId};
  const node = '@ctx' in known.node ? resolveContextId(known.node['@ctx'], true)! : known.node['@id'];
  return {property: known.property, node, shape: known.shape};
};

/** A step from a node as a key. That of a query context is of its node: filled in for a server, the query has no more. */
const stepKey = (from: string, propertyShapeId: string): string => {
  const {property, node} = stepOf(propertyShapeId);
  return `${from}:${property}${node === undefined ? '' : ` ${node}`}`;
};

/**
 * Creates a memoized traversal resolver that deduplicates (fromAlias, propertyShapeId)
 * pairs, generates unique aliases, and accumulates the resulting patterns.
 * Used by both select-query lowering and mutation expression resolution.
 */
export function createTraversalResolver<P>(
  generateAlias: () => string,
  createPattern: (from: string, to: string, step: ReturnType<typeof stepOf>) => P,
): {resolve: (fromAlias: string, propertyShapeId: string) => string; patterns: P[]} {
  const patterns: P[] = [];
  const seen = new Map<string, string>();

  const resolve = (fromAlias: string, propertyShapeId: string): string => {
    const key = stepKey(fromAlias, propertyShapeId);
    if (seen.has(key)) return seen.get(key)!;
    const toAlias = generateAlias();
    seen.set(key, toAlias);
    patterns.push(createPattern(fromAlias, toAlias, stepOf(propertyShapeId)));
    return toAlias;
  };

  return {resolve, patterns};
}

/**
 * What an inline filter or a selected field says, the same for two written alike: its expressions and
 * paths, with the unique placeholders of traced paths numbered by first use, and a query context as its node.
 */
function writtenKey(what: DesugaredWhere | DesugaredSelection): string {
  const seen = new Map<string, number>();
  const numbered = (placeholder: string) => {
    if (!seen.has(placeholder)) seen.set(placeholder, seen.size);
    return `#${seen.get(placeholder)}`;
  };
  // Only where a placeholder stands, never in a value that looks like one.
  return JSON.stringify(what, function (this: Record<string, unknown>, key, value) {
    // A date is another value than the text it is written as, which `value` already is.
    if (this[key] instanceof Date) return {date: value};
    return value instanceof Map ? [...value].map(([placeholder, path]) => [numbered(placeholder), path])
      : key === 'contextName' ? undefined
      : value?.kind === 'reference_expr' && value.contextName !== undefined ? {...value, value: resolveContextId(value.contextName, true)}
      : typeof value === 'string' && key !== 'value' && knownNodeStepOf(value) ? stepKey('', value)
      : (key === 'sourceAlias' || key === 'alias') && typeof value === 'string' ? numbered(value)
      : value;
  });
}

class LoweringContext {
  private counter = 0;
  private patterns: IRGraphPattern[] = [];
  private traverseMap = new Map<string, string>();
  private filterMap = new Map<string, {filter: IRExpression; patterns: IRTraversePattern[]}>();
  /** By traversal: the key the projection gives its members, or null when it uses the relation's own. */
  private resultKeys = new Map<string, string | null>();
  private innerPaginationMap = new Map<
    string,
    {limit?: number; offset?: number; orderBy?: import('./IntermediateRepresentation.js').IRInnerOrderBy[]}
  >();
  readonly rootAlias: string;

  constructor() {
    this.rootAlias = this.nextAlias();
  }

  private nextAlias(): string {
    return `a${this.counter++}`;
  }

  /** The traversal of an unfiltered step, shared by every path that takes it. */
  getOrCreateTraversal(fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number): string {
    const key = stepKey(fromAlias, propertyShapeId);
    const existing = this.traverseMap.get(key);
    if (existing) return existing;
    const toAlias = this.createTraversal(fromAlias, propertyShapeId, pathExpr, maxCount);
    this.traverseMap.set(key, toAlias);
    return toAlias;
  }

  /** Whether an inline filter is attached to the traversal reaching `toAlias`. */
  hasFilter(toAlias: string): boolean {
    return this.filterMap.has(toAlias);
  }

  /**
   * The traversal of a projected step. A step with a filter has one of its own per filter, never
   * shared with an unfiltered use of the relation. So has one whose members the select gives
   * another key than an earlier field did (`{a: p.friends.select(…), b: p.friends.select(…)}`).
   */
  getOrCreateProjected(
    fromAlias: string,
    step: DesugaredPropertyStep,
    filterKey: string | undefined,
    lowerFilter: (toAlias: string) => {filter: IRExpression; patterns: IRTraversePattern[]},
  ): string {
    const key = `${fromAlias}:${step.propertyShapeId}${filterKey === undefined ? '' : `:where:${filterKey}`}`;
    const name = step.resultKey ?? null;
    let slot = key;
    let alias = this.traverseMap.get(slot);
    // `null` is a key too: the relation's own, which an earlier field already answers under.
    if (alias !== undefined && this.resultKeys.has(alias) && this.resultKeys.get(alias) !== name) {
      slot = `${key}:as:${name ?? ''}`;
      alias = this.traverseMap.get(slot);
    }
    if (alias === undefined) {
      alias = this.createTraversal(fromAlias, step.propertyShapeId, step.pathExpr, step.maxCount);
      this.traverseMap.set(slot, alias);
      if (filterKey !== undefined) this.filterMap.set(alias, lowerFilter(alias));
    }
    this.resultKeys.set(alias, name);
    return alias;
  }

  /** A traversal of its own for a filtered step. */
  createFiltered(
    fromAlias: string,
    step: DesugaredPropertyStep,
    lowerFilter: (toAlias: string) => {filter: IRExpression; patterns: IRTraversePattern[]},
  ): string {
    const alias = this.createTraversal(fromAlias, step.propertyShapeId, step.pathExpr, step.maxCount);
    this.filterMap.set(alias, lowerFilter(alias));
    return alias;
  }

  /** A traversal of its own, never shared through `getOrCreateTraversal`. */
  createTraversal(fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number): string {
    const toAlias = this.nextAlias();
    const pattern: IRTraversePattern = {
      kind: 'traverse',
      from: fromAlias,
      to: toAlias,
      ...stepOf(propertyShapeId),
    };
    if (pathExpr) {
      pattern.pathExpr = pathExpr;
    }
    // A computed field's step names its property only.
    maxCount ??= findPropertyShapeById(propertyShapeId)?.maxCount;
    if (typeof maxCount === 'number') {
      pattern.maxCount = maxCount;
    }
    this.patterns.push(pattern);
    return toAlias;
  }

  generateAlias(): string {
    return this.nextAlias();
  }

  /** Whether `alias` has been given to a node of the query. */
  generated(alias: string): boolean {
    return Number(alias.slice(1)) < this.counter;
  }

  /** The traversals from `from` (or the root) to `alias`, the last first. */
  traversalsUpTo(alias: string, from?: string): IRTraversePattern[] {
    const out: IRTraversePattern[] = [];
    for (let t = alias === from ? undefined : this.traversalTo(alias); t; t = t.from === from ? undefined : this.traversalTo(t.from)) out.push(t);
    return out;
  }

  dropTraversal(toAlias: string): void {
    this.patterns = this.patterns.filter((p) => !(p.kind === 'traverse' && p.to === toAlias));
  }

  /** Whether `alias` is the node of a query context, or reached from one. */
  isOfContext(alias: string): boolean {
    return this.traversalsUpTo(alias).some((step) => step.node !== undefined);
  }

  /** The traversal that reaches `alias`; none for the root. */
  traversalTo(alias: string): IRTraversePattern | undefined {
    return this.patterns.find((p): p is IRTraversePattern => p.kind === 'traverse' && p.to === alias);
  }

  /**
   * Attaches inner LIMIT/OFFSET/ORDER BY (from a nested select) to the traverse
   * pattern targeting `toAlias`. Merged into the pattern in `getPatterns()`.
   */
  attachInnerPagination(
    toAlias: string,
    pagination: {limit?: number; offset?: number; orderBy?: import('./IntermediateRepresentation.js').IRInnerOrderBy[]},
  ): void {
    this.innerPaginationMap.set(toAlias, pagination);
  }

  getPatterns(): IRGraphPattern[] {
    return this.patterns.map((p) => {
      if (p.kind !== 'traverse') return p;
      let pattern = p;
      const filtered = this.filterMap.get(p.to);
      if (filtered) {
        pattern = {
          ...pattern,
          filter: filtered.filter,
          ...(filtered.patterns.length > 0 ? {filterPatterns: filtered.patterns} : {}),
        };
      }
      const resultKey = this.resultKeys.get(p.to);
      if (resultKey) pattern = {...pattern, resultKey};
      const pagination = this.innerPaginationMap.get(p.to);
      if (pagination) {
        pattern = {
          ...pattern,
          ...(typeof pagination.limit === 'number' ? {innerLimit: pagination.limit} : {}),
          ...(typeof pagination.offset === 'number' ? {innerOffset: pagination.offset} : {}),
          ...(pagination.orderBy ? {innerOrderBy: pagination.orderBy} : {}),
        };
      }
      return pattern;
    });
  }
}

/** Minimal interface for alias generation used by lowerWhere and traversal resolvers. */
type AliasGenerator = {
  generateAlias(): string;
};

type PathLoweringOptions = {
  rootAlias: string;
  resolveTraversal: (fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number) => string;
  /** The nodes of the scopes around this one, innermost first: what an outer path (`^.name`) starts at. */
  outerAliases?: readonly string[];
};

/** A condition's paths, and the pattern that binds the node they start from. */
type ConditionOptions = PathLoweringOptions & {root: IRShapeScanPattern | IRTraversePattern};

/**
 * Resolve any `{@ctx}` context references carried in a lowered expression tree —
 * whether it came from a where-clause filter OR a projected (expression-select)
 * value.
 *
 * A context reference (`.equals(getQueryContext('user'))`) is carried through build +
 * the wire as a *name* (`reference_expr.contextName`), never a baked id. (A property of a context
 * is a path, whose first step resolves it: `stepOf`.) Here — at lowering — it is resolved against the live context map into
 * the concrete IRI; an unresolved one throws `UnresolvedContextError` (SELECT callers
 * short-circuit to null before lowering, so a query is never lowered with an unresolved
 * context in practice). This must be applied to every expression that can reach the SPARQL
 * algebra, not just where-filters.
 */
export const resolveContextRefs = (expr: IRExpression): IRExpression => {
  switch (expr.kind) {
    case 'reference_expr':
      if (expr.contextName) {
        return {kind: 'reference_expr', value: resolveContextId(expr.contextName, true)!};
      }
      return expr;
    case 'binary_expr':
      return {...expr, left: resolveContextRefs(expr.left), right: resolveContextRefs(expr.right)};
    case 'in_expr':
      return {
        ...expr,
        value: resolveContextRefs(expr.value),
        source: {list: expr.source.list.map(resolveContextRefs)},
      };
    case 'logical_expr':
      return {...expr, expressions: expr.expressions.map(resolveContextRefs)};
    case 'not_expr':
      return {...expr, expression: resolveContextRefs(expr.expression)};
    case 'function_expr':
    case 'aggregate_expr':
      return {...expr, args: expr.args.map(resolveContextRefs)};
    case 'entity_aggregate_expr':
      return {...expr, aggregate: resolveContextRefs(expr.aggregate) as IRAggregateExpression};
    case 'exists_expr':
      return expr.filter ? {...expr, filter: resolveContextRefs(expr.filter)} : expr;
    default:
      return expr;
  }
};

/** `expr` with every aggregate in it replaced by what `map` makes of it. */
const mapAggregates = (expr: IRExpression, map: (aggregate: IRAggregateExpression) => IRExpression): IRExpression =>
  expr.kind === 'aggregate_expr' ? map(expr) : mapOperands(expr, (e) => mapAggregates(e, map));

/** `expr` with `inside` applied to each expression it is made of. */
const mapOperands = (expr: IRExpression, inside: (e: IRExpression) => IRExpression): IRExpression => {
  switch (expr.kind) {
    case 'aggregate_expr':
      return {...expr, args: expr.args.map(inside)};
    case 'binary_expr':
      return {...expr, left: inside(expr.left), right: inside(expr.right)};
    case 'logical_expr':
      return {...expr, expressions: expr.expressions.map(inside)};
    case 'not_expr':
      return {...expr, expression: inside(expr.expression)};
    case 'function_expr':
      return {...expr, args: expr.args.map(inside)};
    case 'in_expr':
      return {...expr, value: inside(expr.value), source: {list: expr.source.list.map(inside)}};
    default:
      return expr;
  }
};

/**
 * Resolve an expression's paths from `rootAlias`, each aggregate in it (`p.friends.size()`) as a
 * value of the root entity, computed over traversals of its own.
 */
const resolveValue = (node: {ir: IRExpression; _refs: PropertyRefMap}, ctx: AliasGenerator, options: PathLoweringOptions): IRExpression =>
  resolveContextRefs(resolveExpressionRefs(
    mapAggregates(node.ir, (aggregate) => {
      const {resolve, patterns} = ownTraversals(ctx);
      const entity = startOf(aggregate, node._refs, options);
      const resolved = resolveExpressionRefs(aggregate, node._refs, options.rootAlias, resolve, options.outerAliases) as IRAggregateExpression;
      const [arg] = resolved.args;
      // The entity itself is one.
      if (resolved.name === 'count' && arg.kind === 'alias_expr' && arg.alias === entity) return {kind: 'literal_expr', value: 1};
      return {kind: 'entity_aggregate_expr', entity, alias: valueAlias(ctx), aggregate: resolved, patterns};
    }),
    node._refs,
    options.rootAlias,
    options.resolveTraversal,
    options.outerAliases,
  ));

/** The node whose values an aggregate reads: the one its callback is given, or one of a callback around it. */
const startOf = (aggregate: IRAggregateExpression, refs: PropertyRefMap, options: PathLoweringOptions): string => {
  const starts = new Set<string>();
  const visit = (e: IRExpression): IRExpression => {
    const path = e.kind === 'property_expr' ? refs.get(e.sourceAlias) : e.kind === 'alias_expr' ? refs.get(e.alias) : undefined;
    if (path) starts.add(enterOuterScope(path, options.rootAlias, options.outerAliases ?? []).alias);
    return mapOperands(e, visit);
  };
  visit(aggregate);
  if (starts.size > 1) {
    throw new Error(
      'An aggregate reads the values of one node, and this one reads paths of its own callback and of one around it. ' +
        'Combine the aggregate with the outer value instead: `s.scores.max().times(d.factor)`.',
    );
  }
  return [...starts][0] ?? options.rootAlias;
};

/** Whether a path in `expr` can have several values for one node. An aggregate makes one of them. */
const readsManyValues = (expr: IRExpression, refs: PropertyRefMap): boolean => {
  if (expr.kind === 'aggregate_expr') return false;
  if (expr.kind === 'property_expr' || expr.kind === 'alias_expr') {
    const path = refs.get(expr.kind === 'property_expr' ? expr.sourceAlias : expr.alias);
    return !!path?.some((segment) => segment !== OUTER && findPropertyShapeById(segment)?.maxCount !== 1);
  }
  let many = false;
  mapOperands(expr, (e) => {
    many ||= readsManyValues(e, refs);
    return e;
  });
  return many;
};

/** `p.hobby.equals('Go').equals(false)`, a condition compared with a boolean, as that condition or its negation. */
const withoutBoolean = (expr: IRExpression): IRExpression => {
  if (expr.kind !== 'binary_expr' || (expr.operator !== '=' && expr.operator !== '!=')) return expr;
  const [condition, other] = isCondition(expr.left) ? [expr.left, expr.right] : [expr.right, expr.left];
  if (!isCondition(condition) || other.kind !== 'literal_expr' || typeof other.value !== 'boolean') return expr;
  return other.value === (expr.operator === '=') ? withoutBoolean(condition) : {kind: 'not_expr', expression: condition};
};

/**
 * Resolve a condition. A path with several values asks whether some value fits, so its negation is
 * that none does: `p.friends.name.equals('Moa').not()` is `none`, a NOT EXISTS with paths of its own.
 * So is each side of a comparison of two conditions: they need not hold for one value.
 */
const resolveCondition = (node: {ir: IRExpression; _refs: PropertyRefMap}, ctx: AliasGenerator, options: ConditionOptions): IRExpression => {
  const {_refs} = node;
  const ir = withoutBoolean(node.ir);
  const resolve = (e: IRExpression, scope = options) => resolveCondition({ir: e, _refs}, ctx, scope);
  /** Whether `e` holds for the node, over whatever values it reads. */
  const truthOf = (e: IRExpression): IRExpression => {
    if (e.kind === 'not_expr' || comparesConditions(e) || !readsManyValues(e, _refs)) return resolve(e);
    const {resolve: resolveTraversal, patterns} = ownTraversals(ctx);
    const filter = resolve(e, {...options, resolveTraversal});
    return {kind: 'exists_expr', pattern: {kind: 'join', patterns: [options.root, ...patterns]}, member: options.rootAlias, filter};
  };
  if (ir.kind === 'logical_expr') return {...ir, expressions: ir.expressions.map((e) => resolve(e))};
  if (ir.kind === 'not_expr') return {...ir, expression: truthOf(withoutBoolean(ir.expression))};
  if (ir.kind === 'binary_expr' && (ir.operator === '=' || ir.operator === '!=') && (isCondition(ir.left) || isCondition(ir.right))) {
    const side = (e: IRExpression) => (isCondition(e) ? truthOf(withoutBoolean(e)) : resolve(e));
    return {...ir, left: side(ir.left), right: side(ir.right)};
  }
  return resolveValue({ir, _refs}, ctx, options);
};

/** Resolve an expression over the members of a group: its aggregates are over the group's rows. */
const resolveGroupValue = (node: {ir: IRExpression; _refs: PropertyRefMap}, options: PathLoweringOptions): IRExpression =>
  resolveContextRefs(resolveExpressionRefs(node.ir, node._refs, options.rootAlias, options.resolveTraversal, options.outerAliases));

/** A name no projection item, traversal or property of the query has. */
const valueAlias = (ctx: AliasGenerator): string => `${ctx.generateAlias()}_value`;

const ownTraversals = (ctx: AliasGenerator) => createTraversalResolver(
  () => ctx.generateAlias(),
  (from, to, step): IRTraversePattern => ({kind: 'traverse', from, to, ...step}),
);

const lowerWhere = (
  where: CanonicalWhereExpression,
  ctx: AliasGenerator,
  options: ConditionOptions,
): IRExpression => {
  switch (where.kind) {
    case 'where_expression': {
      // ExpressionNode-based WHERE — resolve refs and return IRExpression directly
      const exprWhere = where as DesugaredExpressionWhere;
      return resolveCondition(exprWhere.expressionNode, ctx, options);
    }
    case 'where_exists_condition': {
      // ExistsCondition-based WHERE (from .some()/.every()/.none())
      const existsWhere = where as DesugaredExistsWhere;
      return resolveContextRefs(lowerExistsCondition(existsWhere.existsCondition, ctx, options));
    }
    default:
      const _exhaustive: never = where;
      throw new Error(`Unknown canonical where kind: ${(_exhaustive as {kind: string}).kind}`);
  }
};

/**
 * Lower an ExistsCondition to IRExistsExpression with proper traversal patterns.
 */
const lowerExistsCondition = (
  condition: ExistsCondition,
  ctx: AliasGenerator,
  options: ConditionOptions,
): IRExpression => {
  // Build traversal patterns for the collection path
  const {resolve: existsResolve, patterns: traversals} = ownTraversals(ctx);

  // Walk the path segments to create traversal patterns
  const {alias, segments} = enterOuterScope(condition.pathSegmentIds, options.rootAlias, options.outerAliases ?? []);
  let currentAlias = alias;
  for (const segmentId of segments) {
    currentAlias = existsResolve(currentAlias, segmentId);
  }
  const outerAliases = [options.rootAlias, ...(options.outerAliases ?? [])];

  // Resolve the inner predicate's property refs against the EXISTS scope; an inner quantifier
  // is an EXISTS of its own, rooted at the member.
  const member: ConditionOptions = {
    rootAlias: currentAlias, resolveTraversal: existsResolve, outerAliases, root: traversals.find((t) => t.to === currentAlias)!,
  };
  const filter = isLinkedInstance(condition.predicate, ExistsCondition)
    ? lowerExistsCondition(condition.predicate, ctx, member)
    : resolveCondition(condition.predicate, ctx, member);

  let existsExpr: IRExpression = {
    kind: 'exists_expr',
    pattern: traversals.length === 1
      ? traversals[0]
      : {kind: 'join', patterns: traversals},
    member: currentAlias,
    filter,
  };

  // Wrap in NOT if negated (.none() or outer NOT of .every())
  if (condition.negated) {
    existsExpr = {kind: 'not_expr', expression: existsExpr};
  }

  // Handle .and()/.or() chaining
  if (condition.chain.length > 0) {
    let result: IRExpression = existsExpr;
    for (const link of condition.chain) {
      let rightExpr: IRExpression;
      if (isLinkedInstance(link.condition, ExistsCondition)) {
        rightExpr = lowerExistsCondition(link.condition, ctx, options);
      } else {
        rightExpr = resolveCondition(link.condition, ctx, options);
      }
      result = {
        kind: 'logical_expr',
        operator: link.op,
        expressions: [result, rightExpr],
      };
    }
    return result;
  }

  return existsExpr;
};

/** Adds each property `expr` reads, as `entity:property`. An EXISTS binds its own. */
const propertiesRead = (expr: IRExpression, read: Set<string>): IRExpression => {
  if (expr.kind === 'property_expr') read.add(`${expr.sourceAlias}:${expr.property}`);
  return mapOperands(expr, (operand) => propertiesRead(operand, read));
};

/** Every step, as `entity:property`, that the rows of these fields and conditions are read through. */
const readSteps = (fields: readonly Partial<Pick<IRProjectionItem, 'expression' | 'scope'>>[], ctx: LoweringContext): Set<string> => {
  const read = new Set<string>();
  const reach = (alias?: string) => {
    for (const t of alias ? ctx.traversalsUpTo(alias) : []) read.add(`${t.from}:${t.property}`);
  };
  const visit = (expr: IRExpression): IRExpression => {
    if (expr.kind === 'property_expr') {
      read.add(`${expr.sourceAlias}:${expr.property}`);
      reach(expr.sourceAlias);
    } else if (expr.kind === 'alias_expr') reach(expr.alias);
    return mapOperands(expr, visit);
  };
  for (const {expression, scope} of fields) {
    if (expression) visit(expression);
    reach(scope);
  }
  return read;
};

const traversalOf = ({propertyShapeId, pathExpr, maxCount}: DesugaredPropertyStep, from: string, to: string): IRTraversePattern => ({
  kind: 'traverse', from, to, property: propertyShapeId,
  ...(pathExpr ? {pathExpr} : {}),
  ...(typeof maxCount === 'number' ? {maxCount} : {}),
});

/**
 * The count of the values these steps reach, as a value of `entity`, whose select is in those of
 * `outerAliases` (innermost first). A filter that reads one of these makes it a value of that node too.
 */
const countOf = (
  steps: DesugaredPropertyStep[], entity: string, outerAliases: readonly string[], ctx: LoweringContext,
): IREntityAggregateExpression => {
  const patterns: IRTraversePattern[] = [];
  let from = entity;
  for (const step of steps) {
    const to = ctx.generateAlias();
    const traversal = traversalOf(step, from, to);
    patterns.push(step.where ? {...traversal, ...memberFilter(step.where, traversal, [entity, ...outerAliases], ctx)} : traversal);
    from = to;
  }
  const filters = JSON.stringify(patterns.map(({filter, filterPatterns}) => [filter, filterPatterns]));
  const around = outerAliases.filter((alias) => alias !== entity && filters.includes(`"${alias}"`));
  // The links from the furthest of them to the entity, which bind them beside it.
  const links = around.length > 0 ? ctx.traversalsUpTo(entity, around[around.length - 1]).reverse() : [];
  if (links.some((link) => matchedShapeOf(link.property) !== undefined)) {
    throw new Error(
      'This size of a filtered set reads a node of a select around `match(…)` in its filter, beside a computed field or ' +
        'another field of the same set. Select it on its own.',
    );
  }
  return {
    kind: 'entity_aggregate_expr', entity, alias: valueAlias(ctx),
    ...(around.length > 0 ? {around} : {}),
    patterns: [...links.map(({filter, filterPatterns, ...link}) => link), ...patterns],
    aggregate: {kind: 'aggregate_expr', name: 'count', args: [{kind: 'alias_expr', alias: from}]},
  };
};

/**
 * A filter on the member a step reaches, as a condition on it alone: what it reads beyond the member is
 * read inside it. One that compares the member with a node around it reads that beside the member: a
 * join of the two, which a store can answer from an index, instead of a condition on every pair.
 */
const memberFilter = (
  where: DesugaredWhere, step: IRTraversePattern, outerAliases: readonly string[], ctx: LoweringContext,
): Pick<IRTraversePattern, 'filter' | 'filterPatterns'> => {
  const {resolve, patterns} = ownTraversals(ctx);
  const filter = lowerWhere(where, ctx, {rootAlias: step.to, resolveTraversal: resolve, outerAliases, root: step});
  if (patterns.length === 0) return {filter};
  const reads = JSON.stringify([filter, patterns]);
  if (outerAliases.some((alias) => reads.includes(`"${alias}"`))) return {filter, filterPatterns: patterns};
  // The step again, though the member is bound: a store may lose the binding of an EXISTS that starts with OPTIONALs.
  return {filter: {kind: 'exists_expr', pattern: {kind: 'join', patterns: [step, ...patterns]}, member: step.to, filter}};
};

/** Whether a part of the query reads the node `alias` names, or goes on from it. */
const readsNode = (alias: string, part: unknown): boolean => {
  if (!part || typeof part !== 'object') return false;
  const {kind, sourceAlias, alias: named, entity, scope, from, member, innerLimit, innerOffset} = part as Record<string, unknown>;
  if (kind === 'traverse' && (part as IRTraversePattern).to === alias && (innerLimit !== undefined || innerOffset !== undefined)) return true;
  return [sourceAlias, kind === 'alias_expr' ? named : undefined, entity, scope, from, member].includes(alias) ||
    Object.values(part).some((value) => readsNode(alias, value));
};

/** The entity whose values a `.size()` counts. */
const countedEntity = ({args: [counted]}: IRAggregateExpression, ctx: LoweringContext): string | undefined =>
  counted.kind === 'property_expr' ? counted.sourceAlias
    : counted.kind === 'alias_expr' ? ctx.traversalTo(counted.alias)?.from
    : undefined;

/** The same field twice is one field, also when it is computed. */
const withoutRepeats = (selections: DesugaredSelection[]): DesugaredSelection[] => {
  const seen = new Set<string>();
  return selections.filter((selection) => {
    const key = writtenKey(selection);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

type ProjectionSeed =
  | {
      kind: 'path';
      path: DesugaredSelectionPath;
      key?: string;
      scopes: readonly number[];
      sharedAs?: string;
    }
  | {
      kind: 'expression';
      expression: IRExpression;
      key: string;
      /** The members of the nested select the value belongs to; the root's values have none. */
      scope?: string;
    };

const combineWithParentPath = (
  parentPath: DesugaredStep[],
  path: DesugaredSelectionPath,
): DesugaredSelectionPath => ({
  kind: 'selection_path',
  steps: [...parentPath, ...path.steps],
});

/**
 * Lowers a canonical desugared select query into the final IRSelectQuery.
 * Introduces aliases, graph patterns (shape scans, traversals), and
 * converts selection paths and where-clauses into IR expressions.
 */
export const lowerSelectQuery = (
  canonical: CanonicalDesugaredSelectQuery,
): IRSelectQuery => {
  const ctx = new LoweringContext();
  const pathOptions: PathLoweringOptions = {
    rootAlias: ctx.rootAlias,
    resolveTraversal: (fromAlias, propertyShapeId, pathExpr, maxCount) =>
      ctx.getOrCreateTraversal(fromAlias, propertyShapeId, pathExpr, maxCount),
  };

  const root: IRShapeScanPattern = {
    kind: 'shape_scan',
    shape: canonical.shapeId || '',
    alias: ctx.rootAlias,
  };

  /**
   * The filter on a step, lowered in the scope of the members `toAlias` reaches. `scopes` are the
   * steps (counted from the root) at which the selects around it start: the filter's outer paths
   * leave to the innermost of those that starts before the step, then to the next.
   */
  const filterLowering = (step: DesugaredPropertyStep, index: number, aliases: readonly string[], scopes: readonly number[]) => {
    const outerAliases = scopes.filter((start) => start <= index).map((start) => aliases[start]).reverse();
    return {
      key: step.where && `${writtenKey(step.where)}:${outerAliases.join()}`,
      lower: (toAlias: string) => {
        const {resolve, patterns} = ownTraversals(ctx);
        const root = traversalOf(step, aliases[index], toAlias);
        return {filter: lowerWhere(step.where!, ctx, {rootAlias: toAlias, resolveTraversal: resolve, outerAliases, root}), patterns};
      },
    };
  };

  /** The traversals of a projected path, whose steps from `scopes` on belong to the selects nested there. */
  const projected = (scopes: readonly number[]) => ({
    ...pathOptions,
    enterStep: (step: DesugaredPropertyStep, index: number, aliases: readonly string[]) => {
      const filter = filterLowering(step, index, aliases, scopes);
      return ctx.getOrCreateProjected(aliases[index], step, filter.key, filter.lower);
    },
    enterCounted: (step: DesugaredPropertyStep, index: number, aliases: readonly string[]) =>
      ctx.createFiltered(aliases[index], step, filterLowering(step, index, aliases, scopes).lower),
  });

  /** The nodes a path of a nested select's parent reaches at each of its steps. */
  const aliasesAlong = (steps: DesugaredStep[], scopes: readonly number[]): string[] => {
    const aliases = [ctx.rootAlias];
    const {enterStep} = projected(scopes);
    steps.forEach((step, i) => {
      aliases.push(step.kind === 'property_step' ? enterStep(step, i, aliases) : aliases[i]);
    });
    return aliases;
  };

  /** `steps` with the key the select gave the members they reach, when it is not the relation's own name. */
  const keyed = (steps: DesugaredStep[], key: string | undefined): DesugaredStep[] => {
    const last = steps[steps.length - 1];
    if (!key || last?.kind !== 'property_step' || propertyLabelOf(last.propertyShapeId) === key) return steps;
    return [...steps.slice(0, -1), {...last, resultKey: key}];
  };

  /** The ends of the paths named alike (`.as('x')`), by name. */
  const shared = new Map<string, IRExpression[]>();
  const share = (name: string, end: IRExpression) => {
    const ends = shared.get(name) ?? [];
    if (!ends.some((other) => JSON.stringify(other) === JSON.stringify(end))) ends.push(end);
    shared.set(name, ends);
  };

  const collectProjectionSeeds = (
    selection: DesugaredSelection,
    key?: string,
    parentPath: DesugaredStep[] = [],
    scopes: readonly number[] = [0],
  ): ProjectionSeed[] => {
    if (selection.kind === 'selection_path') {
      const last = selection.steps[selection.steps.length - 1];
      const steps = last?.kind === 'property_step' && last.where ? keyed(selection.steps, key) : selection.steps;
      return [{
        kind: 'path',
        path: combineWithParentPath(parentPath, {kind: 'selection_path', steps}),
        key,
        scopes,
        ...(selection.sharedAs !== undefined ? {sharedAs: selection.sharedAs} : {}),
      }];
    }

    if (selection.kind === 'sub_select') {
      const combinedParentPath = [...parentPath, ...keyed(selection.parentPath, key)];
      // Nested-select inner LIMIT/OFFSET/ORDER BY → attach to the root→child
      // traverse (the alias reached by walking combinedParentPath). The serializer
      // wraps that traverse in a SPARQL sub-SELECT. Single-subject is enforced in
      // irToAlgebra; here we only record the intent.
      if (selection.sharedAs !== undefined) {
        const alias = aliasesAlong(combinedParentPath, scopes)[combinedParentPath.length];
        share(selection.sharedAs, {kind: 'alias_expr', alias});
      }
      const hasInnerPagination =
        typeof selection.innerLimit === 'number' ||
        typeof selection.innerOffset === 'number' ||
        (selection.innerOrderBy && selection.innerOrderBy.length > 0);
      if (hasInnerPagination) {
        const childAlias = aliasesAlong(combinedParentPath, scopes)[combinedParentPath.length];
        ctx.attachInnerPagination(childAlias, {
          limit: selection.innerLimit,
          offset: selection.innerOffset,
          orderBy: selection.innerOrderBy?.map((o) => ({
            property: o.propertyShapeId,
            direction: o.direction,
          })),
        });
      }
      return collectProjectionSeeds(
        selection.selections,
        // The enclosing key names the sub-select's members (`keyed`), not what is selected of them:
        // those keep their own keys. This also covers one-element array selections, which
        // desugaring collapses to a single selection.
        undefined,
        combinedParentPath,
        [...scopes, combinedParentPath.length],
      );
    }

    if (selection.kind === 'custom_object_select') {
      return selection.entries.flatMap((entry) =>
        collectProjectionSeeds(entry.value, entry.key, parentPath, scopes),
      );
    }

    if (selection.kind === 'multi_selection') {
      return withoutRepeats(selection.selections).flatMap((nestedSelection) =>
        // A key on the enclosing selection names that selection; it must not
        // replace the individual keys of an array/multi-selection. Each child
        // derives its own key from its terminal property (or carries its own
        // explicit custom key).
        collectProjectionSeeds(nestedSelection, undefined, parentPath, scopes),
      );
    }

    if (selection.kind === 'expression_select') {
      const exprSelect = selection as DesugaredExpressionSelect;
      const aliases = aliasesAlong(parentPath, scopes);
      const [scope, ...outerAliases] = scopes.map((start) => aliases[start]).reverse();
      // Resolve property refs AND any {@ctx} context references — a projected
      // expression (e.g. `select(p => ({flag: p.x.equals(getQueryContext('user'))}))`)
      // reaches the SPARQL algebra just like a where-filter, so its context refs
      // must be resolved here too, not only in lowerWhere.
      const options = {...pathOptions, rootAlias: scope, outerAliases};
      const resolved = canonical.group
        ? resolveGroupValue(exprSelect.expressionNode, options)
        : resolveValue(exprSelect.expressionNode, ctx, options);
      // A path selected as it is has its property's cardinality, as one that lowers without an expression.
      const property = resolved.kind === 'property_expr' ? findPropertyShapeById(resolved.property) : undefined;
      return [{
        kind: 'expression',
        // An outer path selected as it is (`d.shops.select((s) => [s.name, d.name])`) has its property's name,
        // one of a query context is computed: a node may have a property of that name itself.
        key: key || (resolved.kind === 'property_expr' && !ctx.isOfContext(resolved.sourceAlias) ? resolved.property : 'expr'),
        expression: resolved.kind === 'property_expr' && property
          ? {
              ...resolved,
              ...(typeof property.maxCount === 'number' ? {maxCount: property.maxCount} : {}),
              ...(property.list ? {list: true} : {}),
            }
          : resolved,
        // What is read of another node (a query context) is a value of the row as well.
        ...(scope !== ctx.rootAlias || (resolved.kind === 'property_expr' && resolved.sourceAlias !== scope) ? {scope} : {}),
      }];
    }

    return [];
  };

  const projectionSeeds = withoutRepeats(canonical.selections).flatMap((selection) =>
    collectProjectionSeeds(selection),
  );

  const projectionScope = new IRAliasScope('projection');
  projectionScope.registerAlias(ctx.rootAlias, 'root');
  const projection: IRProjectionItem[] = [];
  const resultMapEntries: IRResultMapEntry[] = [];

  /**
   * The node a count is a value of. The size of a filtered set is of the select it is written in,
   * however long the path to the set. Another count is one per member it counts from; alone
   * (`p.friends.friends.size()`) it is the root's total.
   */
  const countScopeOf = (seed: ProjectionSeed, expression: IRExpression): string | undefined => {
    if (seed.kind !== 'path' || expression.kind !== 'aggregate_expr') return undefined;
    const start = seed.scopes[seed.scopes.length - 1];
    const filtered = seed.path.steps.slice(start).some((step) =>
      step.kind === 'count_step' ? step.path.some((counted) => counted.where) : step.kind === 'property_step' && step.where);
    if (filtered) return aliasesAlong(seed.path.steps.slice(0, start), seed.scopes)[start];
    return start > 0 || projectionSeeds.length > 1 ? countedEntity(expression, ctx) : undefined;
  };

  for (const seed of projectionSeeds) {
    const key = seed.kind === 'path'
      ? (seed.key || projectionKeyFromPath(seed.path))
      : seed.key;
    const alias = projectionScope.generateAlias(key).alias;
    const expression = seed.kind === 'path'
      ? lowerSelectionPathExpression(seed.path, projected(seed.scopes))
      : seed.expression;
    if (seed.kind === 'path' && seed.sharedAs !== undefined) share(seed.sharedAs, expression);
    const scope = seed.kind === 'expression' ? seed.scope : countScopeOf(seed, expression);
    projection.push({alias, expression, ...(scope !== undefined && (seed.kind === 'expression' || scope !== ctx.rootAlias) ? {scope} : {})});
    resultMapEntries.push({
      key,
      alias,
    });
  }

  const sharedEnds: IRExpression[][] = [];
  for (const [name, ends] of shared) {
    if (ends.length > 1) sharedEnds.push(ends);
    else {
      console.warn(
        `[linked] Only one path of this select is named .as('${name}'), so nothing shares its node. Name the other ` +
          'path alike, or leave the name out.',
      );
    }
  }

  const where = canonical.where ? lowerWhere(canonical.where, ctx, {...pathOptions, root}) : undefined;

  // A grouped select: its keys, group filter and order name result fields; each resolves to
  // the expression that field projects, so GROUP BY, HAVING and ORDER BY bind the same variables.
  const group = canonical.group;
  const projectionOfKey = (key: string, use: string): IRExpression => {
    const entry = resultMapEntries.find((e) => e.key === key);
    const item = entry && projection.find((p) => p.alias === entry.alias);
    if (!item) throw new Error(`${use}: "${key}" is not a field of the select.`);
    return item.expression;
  };
  const groupBy = group ? group.keys.map((key) => projectionOfKey(key, 'groupBy')) : undefined;
  const having = group?.having ? (group.having.kind === 'where_expression'
    ? resolveGroupValue(group.having.expressionNode, pathOptions)
    : lowerWhere(group.having, ctx, {...pathOptions, root})) : undefined;

  // A sort key shares the unfiltered traversals of the projection and the where. A step the key
  // filters (`p.friends.where(…).hobby`) gets a traversal of its own: sharing the projection's
  // would drop what an equal filter there leaves unsorted.
  const lowerSortKey = (key: DesugaredSelectionPath | DesugaredExpressionSelect): IRExpression => {
    if (key.kind === 'expression_select') return resolveValue(key.expressionNode, ctx, pathOptions);
    const entered = projected([0]);
    return lowerSelectionPathExpression(key, {
      ...entered,
      enterStep: (step, index, aliases) =>
        step.where
          ? entered.enterCounted(step, index, aliases)
          : ctx.getOrCreateTraversal(aliases[index], step.propertyShapeId, step.pathExpr, step.maxCount),
    });
  };
  const orderBy: IROrderByItem[] | undefined = group
    ? group.orderBy?.map((o) => ({expression: projectionOfKey(o.key, 'orderBy'), direction: o.direction}))
    : canonical.sortBy
      ? canonical.sortBy.keys.map((key, i) => ({
          expression: lowerSortKey(key),
          direction: canonical.sortBy!.directions[i],
        }))
      : undefined;

  // Counts are over the query's rows (`GROUP BY`) as long as those hold every value: not when the
  // where, the order or another field reads the counted path too (`{n: p.friends.size(), names:
  // p.friends.name}`), or beside a computed field. Then each is computed apart from the rows.
  if (!group) {
    const isCount = ({expression}: IRProjectionItem) => expression.kind === 'aggregate_expr';
    const read = readSteps([
      // A count per member has a row for each member.
      ...projection.map((item) => (isCount(item) ? {scope: item.scope} : item)),
      ...[where, ...(orderBy ?? []).map((o) => o.expression), ...sharedEnds.flat()].flatMap((expression) => expression ? [{expression}] : []),
    ], ctx);
    // An inline filter on a member limits the rows to the values that fit it.
    for (const pattern of ctx.getPatterns()) {
      if (pattern.kind === 'traverse' && pattern.filter) propertiesRead(pattern.filter, read);
    }
    const counts = projectionSeeds.flatMap((seed, i) => {
      const item = projection[i];
      if (seed.kind !== 'path' || item.expression.kind !== 'aggregate_expr') return [];
      const entity = item.scope ?? ctx.rootAlias;
      const [counted] = item.expression.args;
      const own = counted.kind === 'property_expr' ? [`${counted.sourceAlias}:${counted.property}`] : [];
      const above = ctx.traversalsUpTo(counted.kind === 'property_expr' ? counted.sourceAlias : (counted as IRAliasExpression).alias, entity);
      const keys = [...own, ...above.filter((t) => !ctx.hasFilter(t.to)).map((t) => `${t.from}:${t.property}`)];
      const steps = seed.path.steps
        .flatMap((step) => (step.kind === 'count_step' ? step.path : step.kind === 'property_step' ? [step] : []))
        .slice(-keys.length - above.filter((t) => ctx.hasFilter(t.to)).length);
      const outerAliases = aliasesAlong(seed.path.steps.filter((step) => step.kind === 'property_step'), seed.scopes)
        .filter((alias, index) => seed.scopes.includes(index) && alias !== entity).reverse();
      return [{item, entity, steps, outerAliases, shared: keys.some((key) => read.has(key)), traversals: above}];
    });
    const computed = projection.some(({expression: {kind}}) =>
      kind !== 'property_expr' && kind !== 'alias_expr' && kind !== 'aggregate_expr');
    if (computed || counts.some((c) => c.shared)) {
      for (const {item, entity, steps, outerAliases} of counts) item.expression = countOf(steps, entity, outerAliases, ctx);
      // The traversals only these counts read are theirs now.
      for (const {to} of counts.flatMap((count) => count.traversals)) {
        // What its own filter reads of the node does not keep it.
        const others = ctx.getPatterns().map((p) => (p.kind === 'traverse' && p.to === to ? {...p, filter: undefined, filterPatterns: undefined} : p));
        if (!readsNode(to, [projection, where, orderBy, sharedEnds, others])) ctx.dropTraversal(to);
      }
    }
  }

  // Lower MINUS entries → IRMinusPattern objects
  const minusPatterns: IRGraphPattern[] = [];
  if (canonical.minusEntries) {
    for (const entry of canonical.minusEntries) {
      if (entry.shapeId) {
        // Shape exclusion: MINUS { ?a0 a <Shape> }
        minusPatterns.push({
          kind: 'minus',
          pattern: {kind: 'shape_scan', shape: entry.shapeId, alias: ctx.rootAlias},
        });
      } else if (entry.propertyPaths && entry.propertyPaths.length > 0) {
        // Property existence exclusion: MINUS { ?a0 <prop1> ?m0 . ?a0 <prop2> ?m1 . }
        // Supports nested paths: ?a0 <bestFriend> ?m0 . ?m0 <name> ?m1 .
        const traversals: IRTraversePattern[] = [];
        for (const path of entry.propertyPaths) {
          let currentAlias = ctx.rootAlias;
          for (const segment of path) {
            const toAlias = ctx.generateAlias();
            traversals.push({
              kind: 'traverse',
              from: currentAlias,
              to: toAlias,
              property: segment.propertyShapeId,
            });
            currentAlias = toAlias;
          }
        }
        const innerPattern: IRGraphPattern = traversals.length === 1
          ? traversals[0]
          : {kind: 'join', patterns: traversals};
        minusPatterns.push({kind: 'minus', pattern: innerPattern});
      } else if (entry.where) {
        // Condition-based exclusion: MINUS { ?a0 <prop> ?val . FILTER(...) }
        const {resolve: minusResolveTraversal, patterns: minusTraversals} = ownTraversals(ctx);
        const minusOptions: ConditionOptions = {
          rootAlias: ctx.rootAlias,
          root,
          resolveTraversal: minusResolveTraversal,
        };
        const filter = lowerWhere(entry.where, ctx, minusOptions);
        const innerPattern: IRGraphPattern = minusTraversals.length === 1
          ? minusTraversals[0]
          : minusTraversals.length > 1
            ? {kind: 'join', patterns: minusTraversals}
            : {kind: 'shape_scan', shape: canonical.shapeId || '', alias: ctx.rootAlias};
        minusPatterns.push({kind: 'minus', pattern: innerPattern, filter});
      }
    }
  }

  // `[p.name, p.as(Sub).name]`, where `Sub` redeclares `name`, is one field: with all its values, should one of the two allow one only.
  const fields = new Map<string, IRPropertyExpression>();
  const keys = projection.map(({expression}, i) => {
    const path = expression.kind === 'property_expr' ? findPropertyShapeById(expression.property)?.path : undefined;
    return path && JSON.stringify([(expression as IRPropertyExpression).sourceAlias, propertyLabelOf(resultMapEntries[i].key), canonicalPathKey(path)]);
  });
  projection.forEach(({expression}, i) => {
    const first = keys[i] && fields.get(keys[i]);
    if (keys[i] && (!first || (first.maxCount !== undefined && (expression as IRPropertyExpression).maxCount === undefined))) {
      fields.set(keys[i], expression as IRPropertyExpression);
    }
  });
  projection.forEach((item, i) => {
    if (keys[i]) item.expression = fields.get(keys[i])!;
  });

  const propertyVariables = new Set<string>();
  const visit = (part: unknown): void => {
    if (!part || typeof part !== 'object') return;
    const {kind, sourceAlias, property} = part as {kind?: string; sourceAlias?: string; property?: string};
    if (kind === 'property_expr') propertyVariables.add(`${sourceAlias}_${propertyLabelOf(property!)}`);
    Object.values(part).forEach(visit);
  };
  visit([ctx.getPatterns(), minusPatterns, projection, where, orderBy, sharedEnds]);
  // A computed field's alias names its value, so it is never the name of a node, at any depth of the query.
  projection.forEach((item, i) => {
    const {kind} = item.expression;
    if (kind === 'property_expr' || kind === 'alias_expr' || !ctx.generated(item.alias)) return;
    let alias = `${item.alias}_${kind === 'aggregate_expr' ? 'agg' : 'expr'}`;
    // Nor the variable of a property with that label (`a1_expr`).
    while (propertyVariables.has(alias)) alias += '_';
    item.alias = resultMapEntries[i].alias = alias;
  });

  const patterns = [...ctx.getPatterns(), ...minusPatterns];
  return attachCatalog<IRSelectQuery>({
    kind: 'select',
    root,
    patterns,
    projection,
    where,
    orderBy,
    limit: canonical.limit,
    offset: canonical.offset,
    subjectId: canonical.subjectId,
    subjectIds: canonical.subjectIds,
    singleResult: canonical.singleResult,
    resultMap: resultMapEntries,
    ...(groupBy ? {groupBy} : {}),
    ...(having ? {having} : {}),
    ...(sharedEnds.length > 0 ? {shared: sharedEnds} : {}),
    ...requiresOf([...projection.map((p) => p.expression), where, having], {
      grouped: !!groupBy,
      sharing: sharedEnds.length > 0,
      elsewhere: [patterns, orderBy],
    }),
  });
};

/**
 * `requires` for a lowered select: present only when it needs a feature beyond the baseline. The
 * filters inside the patterns and the sort keys (`elsewhere`) count for the extensions they call.
 */
const requiresOf = (
  expressions: (IRExpression | undefined)[],
  {grouped, sharing, elsewhere}: {grouped: boolean; sharing: boolean; elsewhere: unknown[]},
): {requires?: QueryFeature[]} => {
  const requires = mergeFeatures(
    mergeFeatures(featuresOfExpressions(expressions, grouped), extensionFeaturesOf(...elsewhere)),
    sharing ? ['sharedNodes'] : [],
  );
  return requires.length > 0 ? {requires} : {};
};

/**
 * Standalone WHERE lowering — converts a CanonicalWhereExpression to IR expression + patterns.
 * Used by mutation builders (DeleteBuilder, UpdateBuilder) that don't go through the select pipeline.
 */
export const lowerWhereToIR = (
  where: CanonicalWhereExpression,
  shape: string,
): {where: IRExpression; wherePatterns: IRGraphPattern[]} => {
  const rootAlias = 'a0';
  let counter = 1; // start at 1 since a0 is the root
  const ctx: AliasGenerator = {
    generateAlias: () => `a${counter++}`,
  };

  const {resolve, patterns: traversals} = ownTraversals(ctx);

  const expr = lowerWhere(where, ctx, {rootAlias, resolveTraversal: resolve, root: {kind: 'shape_scan', shape, alias: rootAlias}});
  return {where: expr, wherePatterns: traversals};
};
