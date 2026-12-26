/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import type {IRFieldUpdate, IRFieldValue, IRNodeData} from './IntermediateRepresentation.js';
import {findPropertyShapeById, getPropertyShapes, type PropertyShapeData} from '../shapes/nodeShapeData.js';
import {getNodeShape} from '../utils/ShapeClass.js';
import {childIri} from '../utils/childIri.js';
import {rdf} from '../ontologies/rdf.js';
import {shacl} from '../ontologies/shacl.js';
import {isLiteralObject} from '../extensions/TypedLiteral.js';

/** Whether a value is a nested create (`IRNodeData`), not a literal or an `{id}` reference. */
const isNodeData = (value: unknown): value is IRNodeData =>
  !!value && typeof value === 'object' && 'shape' in value && 'fields' in value;

const describe = (ps: PropertyShapeData): string => `"${ps.label}" (${ps.id})`;

/**
 * Why `member` cannot be a member of the list property `ps`, as the rest of a sentence starting
 * "A member of the list …", or undefined when it can. A member is a literal or an `{id}`
 * reference; a list declared with `@literalProperty` takes literals only, one declared with
 * `@objectProperty` references only.
 */
export function listMemberProblem(ps: PropertyShapeData, member: unknown): string | undefined {
  const isReference = !!member && typeof member === 'object' && !Array.isArray(member) && !isNodeData(member) &&
    'id' in member && Object.keys(member).length === 1;
  const isLiteral = ['string', 'number', 'boolean'].includes(typeof member) || isLiteralObject(member);
  const got = `got ${JSON.stringify(member)}`;
  if (!isReference && !isLiteral) return `must be a literal or an {id} reference, ${got}`;
  if (ps.listMemberKind?.id === shacl.Literal.id && !isLiteral) return `must be a literal, ${got}`;
  if (ps.listMemberKind?.id === shacl.IRI.id && !isReference) return `must be an {id} reference, ${got}`;
  return undefined;
}

/**
 * The value a field writes. For a list property (`list: true`) given an array of members, that is
 * the chain of its `List` cells: cell `i` is minted at `{subject}.{label}.{i}`, holds member `i`
 * as `rdf:first` and the next cell as `rdf:rest`, and the last cell's `rdf:rest` is `rdf:nil`. An
 * empty array is `rdf:nil` itself. Any other field's value, and an unset list, is returned as is.
 *
 * The members are literals or `{id}` references; a nested create, a set modification
 * (`{add, remove}`) or a computed value is refused, as is a subject that is not a known IRI (the
 * cells are minted under it).
 */
export function listFieldValue(field: IRFieldUpdate, subjectId: string | undefined): IRFieldValue {
  const ps = findPropertyShapeById(field.property);
  if (!ps?.list || field.value === undefined || field.value === null) return field.value;
  if (!Array.isArray(field.value)) {
    throw new Error(
      `The list property ${describe(ps)} is written as an array of its members, in order (an ` +
        `empty array for an empty list): it is replaced as a whole.`,
    );
  }
  if (subjectId === undefined) {
    throw new Error(
      `The list property ${describe(ps)} can only be written on a subject with an id (a create, ` +
        `or an update or upsert of one subject): its cells are minted under the subject's IRI.`,
    );
  }
  const members = field.value;
  for (const member of members) {
    const problem = listMemberProblem(ps, member);
    if (problem) throw new Error(`A member of the list property ${describe(ps)} ${problem}.`);
  }
  const cellShape = ps.valueShape && getNodeShape(ps.valueShape);
  const cellProps = cellShape ? getPropertyShapes(cellShape) : [];
  const first = cellProps.find((p) => p.label === 'first');
  const rest = cellProps.find((p) => p.label === 'rest');
  if (!cellShape || !first || !rest) {
    throw new Error(`The list property ${describe(ps)} has no List shape to write its cells with.`);
  }
  const base = childIri(subjectId, ps.label);
  let tail: IRFieldValue = {id: rdf.nil.id};
  for (let i = members.length - 1; i >= 0; i--) {
    tail = {
      shape: cellShape.id,
      id: childIri(base, i),
      fields: [
        {property: first.id, value: members[i]},
        {property: rest.id, value: tail},
      ],
    };
  }
  return tail;
}
