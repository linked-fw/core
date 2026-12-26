import type {DesugaredPropertyStep, DesugaredSelectionPath} from './IRDesugar.js';
import {IRAliasScope} from './IRAliasScope.js';
import type {IRExpression, IRProjectionItem, IRPropertyExpression, IRResultMapEntry} from './IntermediateRepresentation.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';

export type ProjectionPathLoweringOptions = {
  rootAlias: string;
  resolveTraversal: (fromAlias: string, propertyShapeId: string, pathExpr?: PathExpr, maxCount?: number) => string;
  /**
   * The traversal of step `index` of a path, given the aliases of the steps before it (the path's
   * start first). A select passes one, which tells apart the traversals of one relation that carry
   * a filter or a key of their own; without it `resolveTraversal` makes every traversal.
   */
  enterStep?: (step: DesugaredPropertyStep, index: number, aliases: readonly string[]) => string;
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
 * A step with a `.where()`, or one the select named, is a traversal also at the end of the path:
 * its result is the node reached (an `alias_expr`), not a value read (a `property_expr`).
 */
export const lowerSelectionPathExpression = (
  path: DesugaredSelectionPath,
  options: ProjectionPathLoweringOptions,
): IRExpression => {
  const aliases = [options.rootAlias];
  const enter = (step: DesugaredPropertyStep, index: number): void => {
    aliases[index + 1] = options.enterStep
      ? options.enterStep(step, index, aliases)
      : options.resolveTraversal(aliases[index], step.propertyShapeId, step.pathExpr, step.maxCount);
  };

  for (let i = 0; i < path.steps.length; i++) {
    const step = path.steps[i];
    const currentAlias = aliases[i];

    if (step.kind === 'property_step') {
      if (i < path.steps.length - 1 || (options.enterStep && (step.where || step.resultKey))) {
        enter(step, i);
        continue;
      }
      const expr: IRPropertyExpression = {
        kind: 'property_expr',
        sourceAlias: currentAlias,
        property: step.propertyShapeId,
      };
      if (step.pathExpr) expr.pathExpr = step.pathExpr;
      if (typeof step.maxCount === 'number') expr.maxCount = step.maxCount;
      if (step.list) expr.list = true;
      return expr;
    }

    if (step.kind === 'count_step') {
      return {
        kind: 'aggregate_expr',
        name: 'count',
        // No path: the count of the nodes the steps before it reach (a filtered set's members).
        args: step.path.length === 0
          ? [{kind: 'alias_expr', alias: currentAlias}]
          : step.path.map((propertyStep) => ({
              kind: 'property_expr' as const,
              sourceAlias: currentAlias,
              property: propertyStep.propertyShapeId,
            })),
      };
    }
    aliases[i + 1] = currentAlias;
  }

  return {kind: 'alias_expr', alias: aliases[path.steps.length]};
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
