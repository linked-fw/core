/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Tighten-only: a property a sub-shape redeclares (same label as an inherited one) may only
 * narrow what the inherited property allows. An instance of the sub-shape is an instance of the
 * super-shape, so a value the override admits must be one the base admits.
 *
 * This module holds the comparison. Its callers decide what a widening costs:
 * `registerPropertyShape` throws for every case (a decorated shape is code, so the author hears it
 * at load and `linked build` fails); a shape that exists only as data is warned for every case
 * (it is registered from store data at runtime, which must never stop a running app); the shape
 * check (`checkShapeHierarchy`) reports them as `override-not-tightened` and adds the class
 * comparison, which needs the class hierarchy: an error for a decorated shape, a warning for a
 * data-only one.
 *
 * @internal
 */

import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {shacl} from '../ontologies/shacl.js';
import {getAllNodeShapes, isSubShapeOf} from '../utils/ShapeClass.js';
import {canonicalPathKey} from '../paths/pathExprToSparql.js';
import {
  getPropertyShapes,
  type InheritedField,
  type NodeShapeData,
  type PropertyShapeData,
} from './nodeShapeData.js';
import {shaclPatternFlags} from './patternFlags.js';

/** The constraint an override widened. */
export type OverrideField =
  | 'minCount'
  | 'maxCount'
  | 'nodeKind'
  | 'datatype'
  | 'valueShape'
  | 'contains'
  | 'list'
  | 'deactivated'
  | 'path'
  | 'pattern'
  | 'minLength'
  | 'maxLength'
  | 'minInclusive'
  | 'maxInclusive'
  | 'minExclusive'
  | 'maxExclusive'
  | 'in'
  | 'languageIn'
  | 'uniqueLang'
  | 'hasValue'
  | 'equals'
  | 'disjoint'
  | 'lessThan'
  | 'lessThanOrEquals';

export interface OverrideWidening {
  field: OverrideField;
  reason: string;
}

const ATOMIC_NODE_KINDS = [shacl.BlankNode.id, shacl.IRI.id, shacl.Literal.id];

/** The atomic node kinds (BlankNode, IRI, Literal) a `sh:nodeKind` value admits. */
export const nodeKindToAtomics = (nodeKind?: NodeReferenceValue): Set<string> => {
  if (!nodeKind?.id) {
    return new Set();
  }
  switch (nodeKind.id) {
    case shacl.BlankNode.id:
    case shacl.IRI.id:
    case shacl.Literal.id:
      return new Set([nodeKind.id]);
    case shacl.BlankNodeOrIRI.id:
      return new Set([shacl.BlankNode.id, shacl.IRI.id]);
    case shacl.IRIOrLiteral.id:
      return new Set([shacl.IRI.id, shacl.Literal.id]);
    case shacl.BlankNodeOrLiteral.id:
      return new Set([shacl.BlankNode.id, shacl.Literal.id]);
    default:
      return new Set(ATOMIC_NODE_KINDS);
  }
};

const pathKey = (ps: PropertyShapeData): string | undefined => {
  if (!ps.path) return undefined;
  try {
    return canonicalPathKey(ps.path);
  } catch {
    return undefined;
  }
};

/**
 * A value shape the override names is narrower than the base's when it is the same shape or a
 * sub-shape of it. `undefined` when that cannot be decided yet: the override's value shape is not
 * registered (a `[package, name]` reference, or a class still being set up).
 */
export function valueShapeNarrows(
  base: NodeReferenceValue,
  override: NodeReferenceValue,
): boolean | undefined {
  if (base.id === override.id) return true;
  if (!getAllNodeShapes().has(override.id)) return undefined;
  return isSubShapeOf(override.id, base.id);
}

/** `sh:pattern` with its SHACL flags (from the RegExp and `sh:flags`), as one comparable key. */
const patternKey = (ps: PropertyShapeData): string | undefined =>
  ps.pattern
    ? `/${ps.pattern.source}/${shaclPatternFlags(`${ps.pattern.flags}${ps.flags ?? ''}`)}`
    : undefined;

/** A comparable key of an `sh:in` / `sh:hasValue` member: an IRI by its id, a literal by type and value. */
const valueKey = (value: unknown): string =>
  typeof value === 'object' && value !== null && 'id' in value
    ? `iri:${(value as NodeReferenceValue).id}`
    : `${typeof value}:${String(value)}`;

/** A bound value as text for a reason. */
const show = (value: unknown): string =>
  typeof value === 'object' && value !== null && 'id' in value
    ? (value as NodeReferenceValue).id
    : JSON.stringify(value);

/**
 * The value constraints an override inherits when it does not restate them, with the
 * `PropertyShapeData` key each is held under. `flags` travels with `pattern`.
 */
const VALUE_CONSTRAINTS = [
  ['pattern', 'pattern'],
  ['minLength', 'minLength'],
  ['maxLength', 'maxLength'],
  ['minInclusive', 'minInclusive'],
  ['maxInclusive', 'maxInclusive'],
  ['minExclusive', 'minExclusive'],
  ['maxExclusive', 'maxExclusive'],
  ['in', 'in'],
  ['languageIn', 'languageIn'],
  ['uniqueLang', 'uniqueLang'],
  ['hasValue', 'hasValueConstraint'],
  ['equals', 'equalsConstraint'],
  ['disjoint', 'disjoint'],
  ['lessThan', 'lessThan'],
  ['lessThanOrEquals', 'lessThanOrEquals'],
] as const satisfies ReadonlyArray<readonly [OverrideField, InheritedField]>;

/** Record that `override` holds `field` because it inherited it. */
function markInherited(override: PropertyShapeData, field: InheritedField): void {
  const fields = (override.inheritedFields ??= []);
  if (!fields.includes(field)) fields.push(field);
}

/**
 * Copy every value constraint `override` does not restate from `inherited`: the pattern (with its
 * flags), the length and range bounds, `in`, `languageIn`, `uniqueLang`, `hasValue` and the pair
 * constraints (`equals`, `disjoint`, `lessThan`, `lessThanOrEquals`). A sub-shape's node is a node
 * of the super-shape, so the inherited constraints still hold for it; restating one only tightens
 * it (see {@link overrideWidenings}). Every copied field is marked in `inheritedFields`.
 */
export function inheritValueConstraints(
  inherited: PropertyShapeData,
  override: PropertyShapeData,
): void {
  const target = override as unknown as Record<string, unknown>;
  const source = inherited as unknown as Record<string, unknown>;
  for (const [field, key] of VALUE_CONSTRAINTS) {
    if (target[key] !== undefined || source[key] === undefined) continue;
    const value = source[key];
    target[key] = Array.isArray(value) ? [...value] : value;
    markInherited(override, key);
    if (field === 'pattern' && inherited.flags !== undefined && override.flags === undefined) {
      override.flags = inherited.flags;
      markInherited(override, 'flags');
    }
  }
}

/** Which of the constraints whose absence is ambiguous an override stated. */
export interface StatedConstraints {
  minCount?: boolean;
  maxCount?: boolean;
  nodeKind?: boolean;
  valueShape?: boolean;
  /** `contains: false`: the override says it does not own its values (a widening). */
  noContains?: boolean;
}

/**
 * An override inherits every constraint it does not restate: the cardinality and node kind, the
 * datatype, class, value shape and `contains`, its `group`, and the value constraints
 * ({@link inheritValueConstraints}). An override that restates only its cardinality must not
 * widen the rest. A constraint of the other kind blocks the inheritance (an override naming a
 * `class` does not inherit a `datatype`), so the override's own declaration decides.
 *
 * `stated` says which of the cardinality, node kind and value shape the override stated (a
 * decorator may fill in a node kind it was not given); the others count as stated when present.
 * Every inherited field is marked in `inheritedFields`, so a writer can leave it out.
 */
export function inheritOmittedConstraints(
  inherited: PropertyShapeData,
  override: PropertyShapeData,
  stated: StatedConstraints,
): void {
  const take = <K extends 'minCount' | 'maxCount' | 'nodeKind'>(key: K) => {
    override[key] = inherited[key];
    if (inherited[key] !== undefined) markInherited(override, key);
  };
  if (!stated.minCount) take('minCount');
  if (!stated.maxCount) take('maxCount');
  if (!stated.nodeKind) take('nodeKind');
  const namesValueShape = !!stated.valueShape || !!override.valueShape;
  if (!override.datatype && !override.class && !namesValueShape && inherited.datatype) {
    override.datatype = inherited.datatype;
    markInherited(override, 'datatype');
  }
  if (!override.class && !override.datatype && inherited.class) {
    override.class = inherited.class;
    markInherited(override, 'class');
  }
  if (!namesValueShape && !override.datatype && inherited.valueShape) {
    override.valueShape = inherited.valueShape;
    markInherited(override, 'valueShape');
  }
  if (!override.contains && !stated.noContains && inherited.contains) {
    override.contains = true;
    markInherited(override, 'contains');
  }
  // An override stays in the inherited property's group unless it names one.
  if (!override.group && inherited.group) {
    override.group = inherited.group;
    markInherited(override, 'group');
  }
  inheritValueConstraints(inherited, override);
}

/** Is the override's bound `o` at least as tight as the base's `b`? Numbers compare, anything else must be equal. */
const boundTightens = (b: unknown, o: unknown, tighter: (b: number, o: number) => boolean): boolean =>
  typeof b === 'number' && typeof o === 'number' ? tighter(b, o) : valueKey(b) === valueKey(o);

/** Every way `override` widens the value constraints of `base`. Only constraints both state are compared. */
function valueConstraintWidenings(
  base: PropertyShapeData,
  override: PropertyShapeData,
  wants: (field: OverrideField) => boolean,
): OverrideWidening[] {
  const out: OverrideWidening[] = [];
  const basePattern = patternKey(base);
  const overridePattern = patternKey(override);
  if (wants('pattern') && basePattern && overridePattern && basePattern !== overridePattern) {
    out.push({
      field: 'pattern',
      reason:
        `pattern cannot change (${basePattern} -> ${overridePattern}): only the same pattern ` +
        `and flags are known not to widen it.`,
    });
  }
  const lengths: [OverrideField, 'minLength' | 'maxLength', (b: number, o: number) => boolean, string][] = [
    ['minLength', 'minLength', (b, o) => o >= b, 'lowered'],
    ['maxLength', 'maxLength', (b, o) => o <= b, 'increased'],
  ];
  for (const [field, key, ok, verb] of lengths) {
    const b = base[key];
    const o = override[key];
    if (wants(field) && typeof b === 'number' && typeof o === 'number' && !ok(b, o)) {
      out.push({field, reason: `${field} cannot be ${verb} (${b} -> ${o}).`});
    }
  }
  const bounds: [OverrideField, (b: number, o: number) => boolean, string][] = [
    ['minInclusive', (b, o) => o >= b, 'lowered'],
    ['minExclusive', (b, o) => o >= b, 'lowered'],
    ['maxInclusive', (b, o) => o <= b, 'raised'],
    ['maxExclusive', (b, o) => o <= b, 'raised'],
  ];
  for (const [field, ok, verb] of bounds) {
    const b = base[field as 'minInclusive'];
    const o = override[field as 'minInclusive'];
    if (wants(field) && b !== undefined && o !== undefined && !boundTightens(b, o, ok)) {
      out.push({field, reason: `${field} cannot be ${verb} (${show(b)} -> ${show(o)}).`});
    }
  }
  if (wants('in') && base.in && override.in) {
    const allowed = new Set(base.in.map(valueKey));
    const extra = override.in.filter((v) => !allowed.has(valueKey(v)));
    if (extra.length) {
      out.push({
        field: 'in',
        reason: `in may only keep inherited values (${extra.map(show).join(', ')} added).`,
      });
    }
  }
  if (wants('languageIn') && base.languageIn && override.languageIn) {
    const allowed = new Set(base.languageIn.map((tag) => tag.toLowerCase()));
    const extra = override.languageIn.filter((tag) => !allowed.has(tag.toLowerCase()));
    if (extra.length) {
      out.push({
        field: 'languageIn',
        reason: `languageIn may only keep inherited tags (${extra.join(', ')} added).`,
      });
    }
  }
  if (wants('uniqueLang') && base.uniqueLang === true && override.uniqueLang === false) {
    out.push({field: 'uniqueLang', reason: 'uniqueLang cannot be switched off (true -> false).'});
  }
  const equal: [OverrideField, 'hasValueConstraint' | 'equalsConstraint' | 'disjoint' | 'lessThan' | 'lessThanOrEquals'][] = [
    ['hasValue', 'hasValueConstraint'],
    ['equals', 'equalsConstraint'],
    ['disjoint', 'disjoint'],
    ['lessThan', 'lessThan'],
    ['lessThanOrEquals', 'lessThanOrEquals'],
  ];
  for (const [field, key] of equal) {
    const b = base[key];
    const o = override[key];
    if (wants(field) && b !== undefined && o !== undefined && valueKey(b) !== valueKey(o)) {
      out.push({field, reason: `${field} cannot change (${show(b)} -> ${show(o)}).`});
    }
  }
  return out;
}

/**
 * Every way `override` widens `base`, in a fixed order. `fields` limits the comparison (every
 * field by default). The class (`sh:class`) is not compared here: deciding whether one class is
 * narrower than another needs the class hierarchy, so the shape check compares it.
 */
export function overrideWidenings(
  base: PropertyShapeData,
  override: PropertyShapeData,
  fields?: ReadonlySet<OverrideField>,
): OverrideWidening[] {
  const out: OverrideWidening[] = [];
  const wants = (field: OverrideField) => !fields || fields.has(field);
  if (
    wants('minCount') &&
    typeof base.minCount === 'number' &&
    typeof override.minCount === 'number' &&
    override.minCount < base.minCount
  ) {
    out.push({
      field: 'minCount',
      reason: `minCount cannot be lowered (${base.minCount} -> ${override.minCount}).`,
    });
  }
  if (
    wants('maxCount') &&
    typeof base.maxCount === 'number' &&
    typeof override.maxCount === 'number' &&
    override.maxCount > base.maxCount
  ) {
    out.push({
      field: 'maxCount',
      reason: `maxCount cannot be increased (${base.maxCount} -> ${override.maxCount}).`,
    });
  }
  if (wants('nodeKind') && base.nodeKind && override.nodeKind) {
    const baseKinds = nodeKindToAtomics(base.nodeKind);
    const overrideKinds = nodeKindToAtomics(override.nodeKind);
    if ([...overrideKinds].some((kind) => !baseKinds.has(kind))) {
      out.push({
        field: 'nodeKind',
        reason: `nodeKind cannot be widened (${base.nodeKind.id} -> ${override.nodeKind.id}).`,
      });
    }
  }
  if (
    wants('datatype') &&
    base.datatype?.id &&
    override.datatype?.id &&
    base.datatype.id !== override.datatype.id
  ) {
    out.push({
      field: 'datatype',
      reason: `datatype cannot change (${base.datatype.id} -> ${override.datatype.id}).`,
    });
  }
  if (wants('valueShape') && base.valueShape?.id && override.valueShape?.id) {
    if (valueShapeNarrows(base.valueShape, override.valueShape) === false) {
      out.push({
        field: 'valueShape',
        reason:
          `value shape ${override.valueShape.id} is not ${base.valueShape.id} or a sub-shape of it.`,
      });
    }
  }
  if (wants('contains') && base.contains && !override.contains) {
    out.push({
      field: 'contains',
      reason: `contains cannot be dropped (the inherited property owns its values).`,
    });
  }
  if (wants('list')) {
    if (base.list && !override.list) {
      out.push({field: 'list', reason: 'a list property stays a list (its value is one rdf:List).'});
    } else if (!base.list && override.list) {
      out.push({field: 'list', reason: 'a property that is not a list cannot become one (`list: true`).'});
    } else if (base.listMemberKind?.id && override.listMemberKind?.id !== base.listMemberKind.id) {
      out.push({
        field: 'list',
        reason:
          `the list's members cannot change kind ` +
          `(${base.listMemberKind.id} -> ${override.listMemberKind?.id ?? 'any'}).`,
      });
    }
  }
  if (wants('deactivated') && !base.deactivated && override.deactivated) {
    out.push({
      field: 'deactivated',
      reason: 'an inherited active property cannot be deactivated (its constraints still apply to the sub-shape).',
    });
  }
  if (wants('path')) {
    const baseKey = pathKey(base);
    const overrideKey = pathKey(override);
    if (baseKey && overrideKey && baseKey !== overrideKey) {
      out.push({
        field: 'path',
        reason: `path cannot change (${baseKey} -> ${overrideKey}).`,
      });
    }
  }
  out.push(...valueConstraintWidenings(base, override, wants));
  return out;
}

/**
 * The inherited property shape `label` overrides on `shape`: the nearest ancestor's own property
 * shape of that label. `ancestors` is `getSuperShapes(shape)`, most specific first.
 */
export function nearestInherited(
  ancestors: NodeShapeData[],
  label: string,
): PropertyShapeData | undefined {
  for (const ancestor of ancestors) {
    const found = getPropertyShapes(ancestor).find((ps) => ps.label === label);
    if (found) return found;
  }
  return undefined;
}

/**
 * An inherited property, under another label, with the same path as `property`: the same
 * property declared twice under two names. `undefined` when there is none.
 */
export function inheritedSamePath(
  ancestors: NodeShapeData[],
  property: PropertyShapeData,
): PropertyShapeData | undefined {
  const key = pathKey(property);
  if (!key) return undefined;
  for (const ancestor of ancestors) {
    for (const ps of getPropertyShapes(ancestor)) {
      if (ps.label !== property.label && pathKey(ps) === key) return ps;
    }
  }
  return undefined;
}

const warned = new Set<string>();

/** The warning text of an override of a data-only shape that widens its inherited property. */
export function overrideWarningText(shapeLabel: string, label: string, reason: string): string {
  return (
    `[linked] Override ${shapeLabel}.${label} widens the inherited property: ${reason} ` +
    `The shape exists only as data, so it is registered anyway; fix the stored shape.`
  );
}

/** Warn once per shape, property label and field. */
export function warnOverrideOnce(
  shape: NodeShapeData,
  label: string,
  widening: OverrideWidening,
): void {
  const key = `${shape.id}\u0000${label}\u0000${widening.field}`;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(overrideWarningText(shape.label ?? shape.id, label, widening.reason));
}

/** The reason text of a new label whose path equals an inherited property's. */
export function samePathReason(other: PropertyShapeData): string {
  return (
    `the path ${pathKey(other) ?? '?'} is already declared as the inherited property ` +
    `'${other.label}'; redeclare it under that label.`
  );
}

/**
 * Give every own property of a shape known only as data that overrides an inherited one what it
 * does not state, as a decorated override inherits it ({@link inheritOmittedConstraints}), so a
 * validator and a form reading the shape see the same constraints as for the decorated shape. A
 * shape is stored as declared, so this is what puts the inherited constraints back. A field the
 * data marks as inherited (`inheritedFields`, a wire of a registered shape) is taken from the
 * parent again. `ancestors` is `getSuperShapes(shape)`, most specific first, each already
 * registered (so its own overrides already hold what they inherit).
 */
export function inheritDataOnlyConstraints(
  shape: NodeShapeData,
  ancestors: NodeShapeData[],
): void {
  for (const property of getPropertyShapes(shape)) {
    const base = nearestInherited(ancestors, property.label);
    if (!base) continue;
    const target = property as unknown as Record<string, unknown>;
    for (const field of property.inheritedFields ?? []) delete target[field];
    delete property.inheritedFields;
    inheritOmittedConstraints(base, property, {
      minCount: property.minCount !== undefined,
      maxCount: property.maxCount !== undefined,
      nodeKind: property.nodeKind !== undefined,
      valueShape: property.valueShape !== undefined,
    });
  }
}

/**
 * Compare every own property of a shape known only as data against the property it overrides,
 * every case, and warn. Data-only shapes are registered from store data at runtime and are
 * never refused.
 */
export function warnDataOnlyOverrides(shape: NodeShapeData, ancestors: NodeShapeData[]): void {
  for (const property of getPropertyShapes(shape)) {
    const base = nearestInherited(ancestors, property.label);
    if (base) {
      for (const widening of overrideWidenings(base, property)) {
        warnOverrideOnce(shape, property.label, widening);
      }
      continue;
    }
    const other = inheritedSamePath(ancestors, property);
    if (other) {
      warnOverrideOnce(shape, property.label, {field: 'path', reason: samePathReason(other)});
    }
  }
}
