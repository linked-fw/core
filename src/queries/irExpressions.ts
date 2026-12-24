import type {IRExpression} from './IntermediateRepresentation.js';

/** Whether an expression holds an aggregate over the rows of the query, or of a group, anywhere in its tree. */
export function containsAggregate(ir: IRExpression | undefined): boolean {
  if (!ir || typeof ir !== 'object') return false;
  if (ir.kind === 'aggregate_expr') return true;
  if (ir.kind === 'entity_aggregate_expr') return false;
  return Object.values(ir).some((v) =>
    Array.isArray(v)
      ? v.some((x) => containsAggregate(x as IRExpression))
      : v && typeof v === 'object' && 'kind' in v && containsAggregate(v as IRExpression),
  );
}
