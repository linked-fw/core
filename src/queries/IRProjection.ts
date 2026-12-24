import type {DesugaredSelectionPath, DesugaredWhere} from './IRDesugar.js';
import {IRAliasScope} from './IRAliasScope.js';
import type {IRExpression, IRProjectionItem, IRResultMapEntry} from './IntermediateRepresentation.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';

/**
 * Callback invoked when a property step with an inline `.where()` is encountered
 * during path lowering. The callback receives the traversal alias (target entity)
 * and the desugared where predicate so the caller can canonicalize and lower it.
 */
export type InlineFilterCallback = (
  traverseAlias: string,
  where: DesugaredWhere,
) => void;

export type ProjectionPathLoweringOptions = {
  rootAlias: string;
  /** The traversal of a step; `where` is the step's own inline filter, which only the same filter shares. */
  resolveTraversal: (fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number, where?: DesugaredWhere) => string;
  /** A traversal of its own, never shared with another path: what a filtered count reads. */
  createTraversal?: (fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number) => string;
};

export type CanonicalProjectionResult = {
  projection: IRProjectionItem[];
  resultMap?: IRResultMapEntry[];
};

export type ProjectionPathInput =
  | DesugaredSelectionPath
  | {
      path: DesugaredSelectionPath;
      key?: string;
    };

/** Derives a result key name from the last step of a selection path. */
export const projectionKeyFromPath = (path: DesugaredSelectionPath): string => {
  if (!path.steps.length) return 'value';
  const lastStep = path.steps[path.steps.length - 1];
  if (lastStep.kind === 'property_step') return lastStep.propertyShapeId;
  if (lastStep.kind === 'count_step') return lastStep.label || 'count';
  if (lastStep.kind === 'type_cast_step') return lastStep.shapeId;
  return 'value';
};

/**
 * Lowers a single desugared selection path into an IR expression,
 * creating traversal aliases for intermediate property steps.
 *
 * When `onInlineFilter` is provided, property steps with `.where()` will
 * force a traversal creation and invoke the callback with the traversal
 * alias and the where predicate. For last steps with `.where()`, an
 * `alias_expr` is returned instead of a `property_expr`.
 */
export const lowerSelectionPathExpression = (
  path: DesugaredSelectionPath,
  options: ProjectionPathLoweringOptions,
  onInlineFilter?: InlineFilterCallback,
): IRExpression => {
  if (path.steps.length === 0) {
    return {kind: 'alias_expr', alias: options.rootAlias};
  }

  let currentAlias = options.rootAlias;

  for (let i = 0; i < path.steps.length; i++) {
    const step = path.steps[i];
    const isLast = i === path.steps.length - 1;

    if (step.kind === 'property_step') {
      if (step.where && onInlineFilter) {
        // Force traversal creation for step with inline where
        currentAlias = options.resolveTraversal(currentAlias, step.propertyShapeId, step.pathExpr, step.maxCount, step.where);
        onInlineFilter(currentAlias, step.where);
        if (isLast) {
          return {kind: 'alias_expr', alias: currentAlias};
        }
        continue;
      }

      if (isLast) {
        const expr: IRExpression = {
          kind: 'property_expr',
          sourceAlias: currentAlias,
          property: step.propertyShapeId,
        };
        if (step.pathExpr) {
          (expr as import('./IntermediateRepresentation.js').IRPropertyExpression).pathExpr = step.pathExpr;
        }
        if (typeof step.maxCount === 'number') {
          (expr as import('./IntermediateRepresentation.js').IRPropertyExpression).maxCount = step.maxCount;
        }
        if (step.list) {
          (expr as import('./IntermediateRepresentation.js').IRPropertyExpression).list = true;
        }
        return expr;
      }

      currentAlias = options.resolveTraversal(currentAlias, step.propertyShapeId, step.pathExpr, step.maxCount);
      continue;
    }

    if (step.kind === 'count_step') {
      return {
        kind: 'aggregate_expr',
        name: 'count',
        args: step.path.map((propertyStep): IRExpression => {
          if (propertyStep.where && onInlineFilter) {
            // Counted over a filtered traversal that no other field reads, so its filter does not
            // reach them.
            const alias = (options.createTraversal ?? options.resolveTraversal)(
              currentAlias, propertyStep.propertyShapeId, propertyStep.pathExpr, propertyStep.maxCount,
            );
            onInlineFilter(alias, propertyStep.where);
            return {kind: 'alias_expr', alias};
          }
          return {kind: 'property_expr', sourceAlias: currentAlias, property: propertyStep.propertyShapeId};
        }),
      };
    }
  }

  return {kind: 'alias_expr', alias: currentAlias};
};

/**
 * Builds projection items and a result map from an array of selection paths.
 * Each path gets a unique alias and is lowered into an IR expression.
 */
export const buildCanonicalProjection = (
  selections: ProjectionPathInput[],
  options: ProjectionPathLoweringOptions,
  scope = new IRAliasScope('projection'),
): CanonicalProjectionResult => {
  const projection: IRProjectionItem[] = [];
  const entries: IRResultMapEntry[] = [];

  selections.forEach((selection) => {
    const path = 'path' in selection ? selection.path : selection;
    const key = 'path' in selection ? selection.key : undefined;
    const resultKey = key || projectionKeyFromPath(path);
    const binding = scope.generateAlias(resultKey);
    projection.push({
      alias: binding.alias,
      expression: lowerSelectionPathExpression(path, options),
    });
    entries.push({
      key: resultKey,
      alias: binding.alias,
    });
  });

  return {
    projection,
    resultMap: entries,
  };
};

/** The entity a projected field belongs to: the one its path reads (`a1` for `?a1_name` and for `?a1`), or the one it names. */
export function fieldEntityAlias({expression, entity}: IRProjectionItem): string | undefined {
  if (entity !== undefined) return entity;
  if (expression.kind === 'property_expr') return expression.sourceAlias;
  return expression.kind === 'alias_expr' ? expression.alias : undefined;
}

/** The entities an ungrouped select's rows are nested by: those its fields belong to, and those above them. */
export function projectedEntityAliases(
  projection: readonly IRProjectionItem[],
  traverses: ReadonlyMap<string, {from: string}>,
): Set<string> {
  const aliases = new Set<string>();
  for (const item of projection) {
    const path = new Set<string>();
    for (let alias = fieldEntityAlias(item); alias; alias = traverses.get(alias)?.from) {
      if (path.has(alias)) throw new Error(`The traverse patterns of this query lead from "${alias}" back to itself.`);
      path.add(alias);
      aliases.add(alias);
    }
  }
  return aliases;
}

const COMPARISONS = new Set(['=', '!=', '>', '<', '>=', '<=']);
const TESTS = new Set(['BOUND', 'CONTAINS', 'STRSTARTS', 'STRENDS', 'REGEX', 'LANGMATCHES', 'SAMETERM', 'ISIRI', 'ISURI', 'ISBLANK', 'ISLITERAL', 'ISNUMERIC']);
/** Whether an expression says yes or no: a comparison, a combination of them, or a test. */
export const isCondition = (expr: IRExpression): boolean =>
  ['not_expr', 'logical_expr', 'in_expr', 'exists_expr'].includes(expr.kind) ||
  (expr.kind === 'binary_expr' && COMPARISONS.has(expr.operator)) ||
  (expr.kind === 'function_expr' && TESTS.has(expr.name.toUpperCase()));

/** `A = B` or `A != B` of two conditions, which compares their truth. */
export const comparesConditions = (expr: IRExpression): boolean =>
  expr.kind === 'binary_expr' && (expr.operator === '=' || expr.operator === '!=') && isCondition(expr.left) && isCondition(expr.right);
