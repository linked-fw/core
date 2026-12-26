import type {IRExpression} from '../queries/IntermediateRepresentation.js';
import {findPropertyShapeById} from '../shapes/nodeShapeData.js';

const XSD_BOOLEAN = 'http://www.w3.org/2001/XMLSchema#boolean';

const SHACL_LITERAL = 'http://www.w3.org/ns/shacl#Literal';

/**
 * Refuse a path or a value that is known to be no condition, where one stands alone: the whole of a
 * `where`, or a part of `and`, `or` and `not`. Of the paths these are a relation and a property with
 * another datatype than `xsd:boolean`. A literal property that states no datatype may hold a boolean,
 * so it is taken as a part; `alone`, as all a callback answers, it is more likely a mistake. What a function answers is left to the function.
 */
export function assertCondition(ir: IRExpression, alone = false): void {
  let what: string;
  switch (ir.kind) {
    case 'property_expr':
    case 'context_property_expr': {
      const property = findPropertyShapeById(ir.property);
      // Not known here (IR written by hand): nothing to check it against.
      if (!property) return;
      const datatype = property.datatype?.id;
      const relation = property.valueShape || property.class || (property.nodeKind && property.nodeKind.id !== SHACL_LITERAL);
      if (datatype ? datatype === XSD_BOOLEAN : !relation && !alone) return;
      what = `\`${property.label}\` ${datatype ? `has the datatype <${datatype}>` : relation ? 'is a relation' : 'states no datatype'}`;
      break;
    }
    case 'alias_expr':
    case 'reference_expr':
      what = 'a node is none';
      break;
    case 'literal_expr':
      if (typeof ir.value === 'boolean' || ir.datatype === XSD_BOOLEAN) return;
      what = `${JSON.stringify(ir.value)} is none`;
      break;
    default:
      return;
  }
  throw new Error(
    `Not a condition: ${what}. A condition is a comparison (\`.equals(…)\`, \`.isDefined()\`), a quantifier ` +
      '(`.some(…)`, `.none(…)`) or a property with the datatype `xsd:boolean`.',
  );
}
