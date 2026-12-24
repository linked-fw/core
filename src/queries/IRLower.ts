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
import {enterOuterScope, resolveExpressionRefs, ExistsCondition, type ExpressionNode} from '../expressions/ExpressionNode.js';
import {resolveContextId} from './ContextRef.js';
import type {
  IRExpression,
  IRGraphPattern,
  IROrderByItem,
  IRProjectionItem,
  IRResultMapEntry,
  IRSelectQuery,
  IRShapeScanPattern,
  IRTraversePattern,
} from './IntermediateRepresentation.js';
import {lowerSelectionPathExpression, projectionKeyFromPath} from './IRProjection.js';
import {IRAliasScope} from './IRAliasScope.js';
import {findPropertyShapeById, propertyLabelOf} from '../shapes/nodeShapeData.js';
import {attachCatalog} from '../utils/ShapeClass.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';
import {isLinkedInstance} from '../utils/linkedError.js';
import {extensionFeaturesOf, featuresOfExpressions, mergeFeatures, type QueryFeature} from './queryFeatures.js';

/**
 * Creates a memoized traversal resolver that deduplicates (fromAlias, propertyShapeId)
 * pairs, generates unique aliases, and accumulates the resulting patterns.
 * Used by both select-query lowering and mutation expression resolution.
 */
export function createTraversalResolver<P>(
  generateAlias: () => string,
  createPattern: (from: string, to: string, property: string) => P,
): {resolve: (fromAlias: string, propertyShapeId: string) => string; patterns: P[]} {
  const patterns: P[] = [];
  const seen = new Map<string, string>();

  const resolve = (fromAlias: string, propertyShapeId: string): string => {
    const key = `${fromAlias}:${propertyShapeId}`;
    if (seen.has(key)) return seen.get(key)!;
    const toAlias = generateAlias();
    seen.set(key, toAlias);
    patterns.push(createPattern(fromAlias, toAlias, propertyShapeId));
    return toAlias;
  };

  return {resolve, patterns};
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

  getOrCreateTraversal(fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number): string {
    const key = `${fromAlias}:${propertyShapeId}`;
    const existing = this.traverseMap.get(key);
    if (existing) return existing;
    const toAlias = this.createTraversal(fromAlias, propertyShapeId, pathExpr, maxCount);
    this.traverseMap.set(key, toAlias);
    return toAlias;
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
      property: propertyShapeId,
    };
    if (pathExpr) {
      pattern.pathExpr = pathExpr;
    }
    if (typeof maxCount === 'number') {
      pattern.maxCount = maxCount;
    }
    this.patterns.push(pattern);
    return toAlias;
  }

  generateAlias(): string {
    return this.nextAlias();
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

/** The collector of the traversals one filter or quantifier reads. */
const ownTraversals = (ctx: AliasGenerator) =>
  createTraversalResolver(
    () => ctx.generateAlias(),
    (from, to, property): IRTraversePattern => ({kind: 'traverse', from, to, property}),
  );

/**
 * What a condition says, as a key: equal for two conditions built apart from the same paths and
 * values. The expressions' placeholders are replaced by the paths they stand for.
 */
const conditionKey = (condition: ExpressionNode | ExistsCondition): string =>
  isLinkedInstance(condition, ExistsCondition)
    ? JSON.stringify([
        condition.pathSegmentIds,
        condition.negated,
        conditionKey(condition.predicate),
        condition.chain.map(({op, condition: link}) => [op, conditionKey(link)]),
      ])
    : JSON.stringify(condition.ir, (_, value) => (typeof value === 'string' ? (condition._refs.get(value) ?? value) : value));

const conditionOfWhere = (where: DesugaredWhere): ExpressionNode | ExistsCondition =>
  where.kind === 'where_expression' ? where.expressionNode : where.existsCondition;

/**
 * Resolve any `{@ctx}` context references carried in a lowered expression tree —
 * whether it came from a where-clause filter OR a projected (expression-select)
 * value.
 *
 * A context reference (`.equals(getQueryContext('user'))`) is carried through build +
 * the wire as a *name* (`reference_expr.contextName` / `context_property_expr.contextName`),
 * never a baked id. Here — at lowering — it is resolved against the live context map into
 * the concrete IRI; an unresolved one throws `UnresolvedContextError` (SELECT callers
 * short-circuit to null before lowering, so a query is never lowered with an unresolved
 * context in practice). This must be applied to every expression that can reach the SPARQL
 * algebra, not just where-filters.
 */
const resolveContextRefs = (expr: IRExpression): IRExpression => {
  switch (expr.kind) {
    case 'reference_expr':
      if (expr.contextName) {
        return {kind: 'reference_expr', value: resolveContextId(expr.contextName, true)!};
      }
      return expr;
    case 'context_property_expr':
      if (expr.contextName) {
        return {kind: 'context_property_expr', contextIri: resolveContextId(expr.contextName, true)!, property: expr.property};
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
    case 'exists_expr':
      return expr.filter ? {...expr, filter: resolveContextRefs(expr.filter)} : expr;
    default:
      return expr;
  }
};

const lowerWhere = (
  where: CanonicalWhereExpression,
  ctx: AliasGenerator,
  options: PathLoweringOptions,
): IRExpression => {
  switch (where.kind) {
    case 'where_expression': {
      // ExpressionNode-based WHERE — resolve refs and return IRExpression directly
      const exprWhere = where as DesugaredExpressionWhere;
      return resolveContextRefs(resolveExpressionRefs(
        exprWhere.expressionNode.ir,
        exprWhere.expressionNode._refs,
        options.rootAlias,
        options.resolveTraversal,
        options.outerAliases,
      ));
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
  options: PathLoweringOptions,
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
  const filter = isLinkedInstance(condition.predicate, ExistsCondition)
    ? lowerExistsCondition(condition.predicate, ctx, {rootAlias: currentAlias, resolveTraversal: existsResolve, outerAliases})
    : resolveExpressionRefs(
      condition.predicate.ir,
      condition.predicate._refs,
      currentAlias,
      existsResolve,
      outerAliases,
    );

  let existsExpr: IRExpression = {
    kind: 'exists_expr',
    pattern: traversals.length === 1
      ? traversals[0]
      : {kind: 'join', patterns: traversals},
    filter,
    ...(traversals.length > segments.length ? {member: currentAlias} : {}),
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
        rightExpr = resolveExpressionRefs(
          link.condition.ir,
          link.condition._refs,
          options.rootAlias,
          options.resolveTraversal,
          options.outerAliases,
        );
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
    resolveTraversal: (fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number) =>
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
      key: step.where && `${conditionKey(conditionOfWhere(step.where))}:${outerAliases.join()}`,
      lower: (toAlias: string) => {
        const {resolve, patterns} = ownTraversals(ctx);
        return {filter: lowerWhere(step.where!, ctx, {rootAlias: toAlias, resolveTraversal: resolve, outerAliases}), patterns};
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
      return selection.selections.flatMap((nestedSelection) =>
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
      const resolved = resolveContextRefs(resolveExpressionRefs(
        exprSelect.expressionNode.ir,
        exprSelect.expressionNode._refs,
        scope,
        pathOptions.resolveTraversal,
        outerAliases,
      ));
      // A path selected as it is has its property's cardinality, as one that lowers without an expression.
      const property = resolved.kind === 'property_expr' ? findPropertyShapeById(resolved.property) : undefined;
      return [{
        kind: 'expression',
        // An outer path selected as it is (`d.shops.select((s) => [s.name, d.name])`) has its property's name.
        key: key || (resolved.kind === 'property_expr' ? resolved.property : 'expr'),
        expression: resolved.kind === 'property_expr' && property
          ? {
              ...resolved,
              ...(typeof property.maxCount === 'number' ? {maxCount: property.maxCount} : {}),
              ...(property.list ? {list: true} : {}),
            }
          : resolved,
        ...(scope !== ctx.rootAlias ? {scope} : {}),
      }];
    }

    return [];
  };

  const projectionSeeds = canonical.selections.flatMap((selection) =>
    collectProjectionSeeds(selection),
  );

  const projectionScope = new IRAliasScope('projection');
  projectionScope.registerAlias(ctx.rootAlias, 'root');
  const projection: IRProjectionItem[] = [];
  const resultMapEntries: IRResultMapEntry[] = [];

  /** The size of a filtered set is of the select it is written in, however long the path to the set. */
  const countScopeOf = (seed: ProjectionSeed, expression: IRExpression): {scope?: string} => {
    if (seed.kind !== 'path' || expression.kind !== 'aggregate_expr') return {};
    const start = seed.scopes[seed.scopes.length - 1];
    if (start === 0 || !expression.args.some((arg) => arg.kind === 'alias_expr')) return {};
    return {scope: aliasesAlong(seed.path.steps.slice(0, start), seed.scopes)[start]};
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
    projection.push({
      alias,
      expression,
      ...(seed.kind === 'expression' && seed.scope ? {scope: seed.scope} : countScopeOf(seed, expression)),
    });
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

  const where = canonical.where ? lowerWhere(canonical.where, ctx, pathOptions) : undefined;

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
  const having = group?.having ? lowerWhere(group.having, ctx, pathOptions) : undefined;

  // A sort key shares the unfiltered traversals of the projection and the where. A step the key
  // filters (`p.friends.where(…).hobby`) gets a traversal of its own: sharing the projection's
  // would drop what an equal filter there leaves unsorted.
  const lowerSortKey = (key: DesugaredSelectionPath | DesugaredExpressionSelect): IRExpression => {
    if (key.kind === 'expression_select') {
      return resolveContextRefs(resolveExpressionRefs(
        key.expressionNode.ir,
        key.expressionNode._refs,
        ctx.rootAlias,
        pathOptions.resolveTraversal,
      ));
    }
    return lowerSelectionPathExpression(key, {
      ...pathOptions,
      enterStep: (step, index, aliases) =>
        step.where
          ? ctx.createFiltered(aliases[index], step, filterLowering(step, index, aliases, [0]).lower)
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
        const minusOptions: PathLoweringOptions = {
          rootAlias: ctx.rootAlias,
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
  rootAlias: string = 'a0',
): {where: IRExpression; wherePatterns: IRGraphPattern[]} => {
  let counter = 1; // start at 1 since a0 is the root
  const ctx: AliasGenerator = {
    generateAlias: () => `a${counter++}`,
  };

  const {resolve, patterns: traversals} = ownTraversals(ctx);

  const expr = lowerWhere(where, ctx, {rootAlias, resolveTraversal: resolve});
  return {where: expr, wherePatterns: traversals};
};
