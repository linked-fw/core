/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Cast-aware DSL-JSON paths: a `.as(Shape)` narrowing rides inline as an `as(<ShapeLabel>)` path
 * segment (`pets.as(Dog).guardDogLevel`, documentation/dsl-json.md "Paths"). Used by fields,
 * conditions and sort keys alike.
 */
import type {NodeShapeData, PropertyShapeData} from '../shapes/SHACL.js';
import {findPropertyShapeById, getQueryPropertyShape, propertyLabelOf} from '../shapes/nodeShapeData.js';
import {parentIriOf} from '../utils/childIri.js';
import {PropertyPath, walkPropertyPath} from './PropertyPath.js';
import {OUTER, splitOuterPath} from './queryScopes.js';
import {getActiveShapeCatalog, getAllNodeShapes, getAllShapeClasses, getNodeShape, getShapeClass} from '../utils/ShapeClass.js';

const CAST_SEGMENT = /^as\((.+)\)$/;

function shapeById(id: string): NodeShapeData | undefined {
  return getShapeClass(id)?.shape ?? getNodeShape(id);
}

/** The name of a shape IRI: its last path segment. */
function shapeNameOf(id: string): string {
  return id.slice(id.lastIndexOf('/') + 1);
}

/** The label a cast to `shape` is written with. */
export function castLabelOf(shape: NodeShapeData): string {
  return shape.label ?? shapeNameOf(shape.id);
}

/** The shape a cast label names. An unknown label is refused, never read as the current shape. */
export function shapeByCastLabel(label: string, path: string): NodeShapeData {
  // Inside a catalog every shape is data (core's built-ins aside), so scan its shapes;
  // the global registry keeps scanning authored classes.
  const matches = (shape?: NodeShapeData): shape is NodeShapeData =>
    !!shape && (shape.label === label || shapeNameOf(shape.id) === label);
  if (getActiveShapeCatalog() !== undefined) {
    for (const shape of getAllNodeShapes().values()) if (matches(shape)) return shape;
  } else {
    for (const cls of getAllShapeClasses().values()) {
      const shape = (cls as unknown as {shape?: NodeShapeData}).shape;
      if (matches(shape)) return shape;
    }
  }
  throw new Error(`Unknown shape '${label}' in the cast as(${label}) of path '${path}'.`);
}

/**
 * Render a segment chain as a dotted label path, inserting `as(<ShapeLabel>)` wherever a segment
 * is not resolvable by label from the natural (walked) shape — i.e. a `.as(Shape)` narrowing
 * happened before it.
 */
export function pathToStringWithCasts(rootShape: NodeShapeData, segments: readonly PropertyShapeData[]): string {
  const parts: string[] = [];
  let current: NodeShapeData | undefined = rootShape;
  for (const seg of segments) {
    const label = seg.label;
    const natural = current ? getQueryPropertyShape(current, label) : undefined;
    if (!natural || natural.id !== seg.id) {
      // A cast narrowed the context to the segment's owner shape.
      const ownerId = parentIriOf(seg.id);
      const owner = shapeById(ownerId);
      parts.push(`as(${owner ? castLabelOf(owner) : shapeNameOf(ownerId)})`);
      current = owner ?? current;
    }
    parts.push(label);
    const vs = seg.valueShape;
    current = vs ? shapeById(vs.id) ?? current : current;
  }
  return parts.join('.');
}

/** {@link pathToStringWithCasts} over property-shape IRIs (a condition's path refs). */
export function segmentIdsToStringWithCasts(rootShape: NodeShapeData, segmentIds: readonly string[]): string {
  const segments = segmentIds.map((id) => findPropertyShapeById(id));
  if (segments.some((s) => !s)) return segmentIds.map(propertyLabelOf).join('.');
  return pathToStringWithCasts(rootShape, segments as PropertyShapeData[]);
}

// ---------------------------------------------------------------------------
// Paths of the scopes around a condition or a nested select (`^.boundary`)
// ---------------------------------------------------------------------------

/** The shapes of the scopes around the one being written or read, outermost first. */
const enclosing: NodeShapeData[] = [];

/** Write or read the inside of a quantifier, a filter or a nested select that is in a scope of `outerShape`. */
export function inInnerScope<T>(outerShape: NodeShapeData, work: () => T): T {
  enclosing.push(outerShape);
  try {
    return work();
  } finally {
    enclosing.pop();
  }
}

/** A path in the scope of `shape` as text: an outer one starts with one `^` per scope it leaves. */
export function scopedPathToString(shape: NodeShapeData | undefined, segmentIds: readonly string[]): string {
  const {steps, path} = splitOuterPath(segmentIds);
  const root = steps === 0 ? shape : enclosing[enclosing.length - steps];
  const text = root ? segmentIdsToStringWithCasts(root, path) : path.map(propertyLabelOf).join('.');
  return steps === 0 ? text : [...Array<string>(steps).fill(OUTER), ...(text ? [text] : [])].join('.');
}

/** Split the `^`s off a path text: their number, the shape they lead to, and the path from there. */
export function enterScopedPath(shape: NodeShapeData, text: string): {steps: string[]; shape: NodeShapeData; path: string} {
  const steps: string[] = [];
  let path = text;
  while (path === OUTER || path.startsWith(`${OUTER}.`)) {
    steps.push(OUTER);
    path = path.slice(OUTER.length + 1);
  }
  if (steps.length === 0) return {steps, shape, path};
  const outerShape = enclosing[enclosing.length - steps.length];
  if (!outerShape) {
    throw new Error(
      `The path '${text}' leaves ${steps.length} scope(s), but only ${enclosing.length} surround(s) it: each '^' ` +
        'leaves one quantifier, relation filter or nested select.',
    );
  }
  return {steps, shape: outerShape, path};
}

/** Inverse of {@link pathToStringWithCasts}: resolve a dotted path with `as(X)` casts. */
export function walkPathWithCasts(rootShape: NodeShapeData, path: string): PropertyPath {
  if (!path.includes('as(')) return walkPropertyPath(rootShape, path);
  const segments: PropertyShapeData[] = [];
  let current: NodeShapeData | undefined = rootShape;
  for (const token of path.split('.')) {
    const cast = CAST_SEGMENT.exec(token);
    if (cast) {
      current = shapeByCastLabel(cast[1], path);
      continue;
    }
    const ps = current ? getQueryPropertyShape(current, token) : undefined;
    if (!ps) {
      throw new Error(
        `Property '${token}' not found on shape '${current?.label || current?.id}' while resolving path '${path}'`,
      );
    }
    segments.push(ps);
    const vs = ps.valueShape;
    current = vs ? shapeById(vs.id) ?? current : current;
  }
  return new PropertyPath(rootShape, segments);
}

/**
 * A relation path that may end in a cast (`pets.as(Dog)`, a quantifier's key): the relation, and
 * the cast shape when there is one.
 */
export function walkRelationWithCast(
  rootShape: NodeShapeData,
  path: string,
): {relation: PropertyPath; cast?: NodeShapeData} {
  const tokens = path.split('.');
  const last = CAST_SEGMENT.exec(tokens[tokens.length - 1] ?? '');
  if (!last) return {relation: walkPathWithCasts(rootShape, path)};
  const relation = walkPathWithCasts(rootShape, tokens.slice(0, -1).join('.'));
  return {relation, cast: shapeByCastLabel(last[1], path)};
}
