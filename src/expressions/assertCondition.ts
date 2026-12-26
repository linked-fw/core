import type {IRExpression} from '../queries/IntermediateRepresentation.js';
import {findPropertyShapeById} from '../shapes/nodeShapeData.js';

const XSD_BOOLEAN = 'http://www.w3.org/2001/XMLSchema#boolean';

const SHACL_LITERAL = 'http://www.w3.org/ns/shacl#Literal';

/**
 * Refuse a path or a value that is no condition, where one stands alone: the whole of a `where`, or a
 * part of `and`, `or` and `not`. Of the paths only a boolean property is one (its datatype says so).
 * What a function answers is left to the function.
 */
export function assertCondition(ir: IRExpression): void {
  let what: string;
  switch (ir.kind) {
    case 'property_expr':
    case 'context_property_expr': {
      const property = findPropertyShapeById(ir.property);
      // Not known here (IR written by hand): nothing to check it against.
      if (!property || property.datatype?.id === XSD_BOOLEAN) return;
      const datatype = property.datatype?.id;
      const literal = datatype || !(property.valueShape || property.class || (property.nodeKind && property.nodeKind.id !== SHACL_LITERAL));
      what = `\`${property.label}\` ${datatype ? `has the datatype <${datatype}>` : literal ? 'states no datatype' : 'is a relation'}`;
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
      '(`.some(…)`, `.exists()`) or a property with the datatype `xsd:boolean`.',
  );
}
