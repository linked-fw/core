/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Property groups declared on a shape: the sections of its form.
 *
 * ```ts
 * const groups = shapeGroups({
 *   basics: {label: 'Basics', order: 1},
 *   provenance: {label: 'Provenance', order: 2, displayHidden: true},
 * });
 *
 * @linkedShape({groups})
 * export class Article extends Shape {
 *   @literalProperty({path: ex.title, group: groups.basics})
 *   get title(): string { return null; }
 * }
 * ```
 *
 * Each group gets a minted IRI under its shape's IRI, `{shape IRI}.{key}`, and shape sync
 * writes it as a `sh:PropertyGroup` (`rdfs:label`, `sh:order`, `rdfs:comment`,
 * `core:displayHidden`) the shape owns through `core:propertyGroup`; a property names it as its
 * `sh:group`. A misspelled key is a type error, and a group the property's shape does not declare
 * is refused when the shape registers and again when it is written. A group key may not be an
 * accessor of the same shape: the property shape is minted at `{shape IRI}.{accessor}` too.
 *
 * @module @_linked/core/shapes/shapeGroups
 */
import type {NodeShapeData, PropertyGroupData} from './nodeShapeData.js';
import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {childIri} from '../utils/childIri.js';

/** One group as a shape declares it. */
export interface ShapeGroupConfig {
  /** `rdfs:label` — the section's heading. */
  label: string;
  /** `sh:order` — the group's position among the shape's groups (written as `xsd:decimal`). */
  order: number;
  /** `rdfs:comment` — what the group holds. */
  description?: string;
  /**
   * `core:displayHidden` — the properties are grouped, but a renderer shows the group as no
   * section (no heading, no frame).
   */
  displayHidden?: boolean;
}

/** A declared group, as `shapeGroups()` returns it: its config plus its key. */
export interface ShapeGroup<K extends string = string> extends Readonly<ShapeGroupConfig> {
  /** The group's key in its declaration, the last segment of its IRI. */
  readonly key: K;
}

/** The groups of one shape, by key, as `shapeGroups()` returns them. */
export type ShapeGroups<T extends Record<string, ShapeGroupConfig> = Record<string, ShapeGroupConfig>> = {
  readonly [K in keyof T & string]: ShapeGroup<K>;
};

/** A key is the last segment of the group's IRI, so it is kept to IRI-safe characters. */
const GROUP_KEY = /^[A-Za-z][A-Za-z0-9_-]*$/;

/**
 * Declare the property groups of a shape. Pass the result to `@linkedShape({groups})`, and name a
 * group on a property as `group: groups.<key>`.
 *
 * @throws when a key is not a letter followed by letters, digits, `_` or `-`, a label is empty,
 *   or an order is not a finite number.
 */
export function shapeGroups<const T extends Record<string, ShapeGroupConfig>>(groups: T): ShapeGroups<T> {
  const out: Record<string, ShapeGroup> = {};
  for (const [key, config] of Object.entries(groups)) {
    if (!GROUP_KEY.test(key)) {
      throw new Error(
        `shapeGroups: "${key}" is not a valid group key (a letter, then letters, digits, _ or -); ` +
          `it is the last segment of the group's IRI.`,
      );
    }
    if (typeof config?.label !== 'string' || config.label.trim() === '') {
      throw new Error(`shapeGroups: the group "${key}" needs a label.`);
    }
    if (typeof config.order !== 'number' || !Number.isFinite(config.order)) {
      throw new Error(`shapeGroups: the order of the group "${key}" is not a finite number.`);
    }
    const group: ShapeGroup = {key, label: config.label, order: config.order};
    if (config.description !== undefined) (group as {description?: string}).description = config.description;
    if (config.displayHidden !== undefined) (group as {displayHidden?: boolean}).displayHidden = config.displayHidden;
    out[key] = Object.freeze(group);
  }
  return Object.freeze(out) as ShapeGroups<T>;
}

/** The IRI of the group `key` of the shape `shapeIri`. */
export function shapeGroupIri(shapeIri: string, key: string): string {
  return childIri(shapeIri, key);
}

/**
 * Throw when a group of `nodeShape` has the name of one of the property `labels`: the group and
 * the property shape would share the IRI `{shape IRI}.{name}`.
 *
 * @internal Exported for core's shape registration and writers only — not part of the public API.
 */
export function assertNoGroupNamedAsProperty(nodeShape: NodeShapeData, labels: Iterable<string>): void {
  const groupIds = new Set((nodeShape.groups ?? []).map((g) => g.id));
  for (const label of labels) {
    if (groupIds.has(shapeGroupIri(nodeShape.id, label))) {
      throw new Error(
        `Shape ${nodeShape.id} has both a group and a property named "${label}". Rename the group: ` +
          `a group key may not be an accessor of its shape.`,
      );
    }
  }
}

/** The declared group objects of each registered shape, to check a property's group by identity. */
const declaredGroups = new WeakMap<NodeShapeData, ReadonlySet<ShapeGroup>>();

/**
 * Record `groups` as the groups of `nodeShape` (`@linkedShape({groups})`): `nodeShape.groups`
 * gets one entry per group with its minted IRI.
 *
 * @internal Called by the shape decorator only — not part of the public API.
 */
export function declareShapeGroups(nodeShape: NodeShapeData, groups: ShapeGroups): void {
  const values = Object.values(groups) as ShapeGroup[];
  for (const group of values) {
    if (!group || typeof group.key !== 'string' || !GROUP_KEY.test(group.key)) {
      throw new Error(
        `Shape ${nodeShape.id}: its groups are not a shapeGroups({...}) result. Declare them with ` +
          `const groups = shapeGroups({...}) and pass @linkedShape({groups}).`,
      );
    }
  }
  nodeShape.groups = values.map((group): PropertyGroupData => {
    const data: PropertyGroupData = {
      id: shapeGroupIri(nodeShape.id, group.key),
      label: group.label,
      order: group.order,
    };
    if (group.description !== undefined) data.description = group.description;
    if (group.displayHidden !== undefined) data.displayHidden = group.displayHidden;
    return data;
  });
  declaredGroups.set(nodeShape, new Set(values));
}

/**
 * The `sh:group` reference of a property of `nodeShape` that names `group`.
 *
 * @throws when `nodeShape` does not declare `group` (another shape's group, or none declared).
 * @internal Called by the property decorators only — not part of the public API.
 */
export function resolvePropertyGroup(
  nodeShape: NodeShapeData,
  group: ShapeGroup,
  propertyKey: string,
  ancestors: readonly NodeShapeData[] = [],
): NodeReferenceValue {
  if (!group || typeof group !== 'object' || typeof group.key !== 'string') {
    throw new Error(
      `The property "${propertyKey}" of shape ${nodeShape.id} names a group that is not one of ` +
        `shapeGroups({...}): pass group: groups.<key>, with the groups its shape declares.`,
    );
  }
  // The shape's own group, or one a super-shape declares (an inherited section of the form).
  const declaring = [nodeShape, ...ancestors].find((shape) => declaredGroups.get(shape)?.has(group));
  if (!declaring) {
    throw new Error(
      `The property "${propertyKey}" of shape ${nodeShape.id} names the group "${group.key}", ` +
        `which neither its shape nor a super-shape declares. Declare the shape's groups with ` +
        `const groups = shapeGroups({...}), pass @linkedShape({groups}), and use one of them.`,
    );
  }
  return {id: shapeGroupIri(declaring.id, group.key)};
}

/**
 * Throw when an own property shape of `nodeShape` names a `sh:group` the shape does not declare
 * in `nodeShape.groups`. Shape sync and the shapes Turtle writer check this before writing, which
 * also covers a shape built from data rather than from a decorated class.
 *
 * @internal Exported for core's shape writers only — not part of the public API.
 */
export function assertDeclaredGroups(
  nodeShape: NodeShapeData,
  properties: ReadonlyArray<{label: string; group?: NodeReferenceValue}>,
  ancestors: readonly NodeShapeData[] = [],
): void {
  assertNoGroupNamedAsProperty(nodeShape, properties.map((p) => p.label));
  const declared = new Set([nodeShape, ...ancestors].flatMap((shape) => (shape.groups ?? []).map((g) => g.id)));
  for (const property of properties) {
    if (property.group && !declared.has(property.group.id)) {
      throw new Error(
        `The property "${property.label}" of shape ${nodeShape.id} names the group ` +
          `<${property.group.id}>, which neither the shape nor a super-shape declares in its groups.`,
      );
    }
  }
}
