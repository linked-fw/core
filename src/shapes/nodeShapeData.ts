/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import type {NodeReferenceValue} from '../utils/NodeReference.js';
import {RegistryCache} from '../utils/registryCache.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';
import {getAllNodeShapes, getSuperShapes} from '../utils/ShapeClass.js';
import {childIri} from '../utils/childIri.js';

/**
 * Plain-object SHACL metadata — the QResult-like shape of a `sh:PropertyShape`.
 *
 * Shapes are metadata, not data: a shape class's `.shape` and its property shapes
 * are plain objects (no class instance, no methods). Operations that used to be
 * instance methods now live as free functions in this module.
 */
export interface PropertyShapeData {
  id: string;
  label: string;
  path: PathExpr;
  nodeKind?: NodeReferenceValue;
  datatype?: NodeReferenceValue;
  minCount?: number;
  maxCount?: number;
  name?: string;
  description?: string;
  order?: number;
  /** `sh:group` — the `PropertyGroup` node the property is shown in. */
  group?: NodeReferenceValue;
  /**
   * `core:displayRank` — a single linear importance rank, lower = more
   * important. Truncated display contexts ("the top 3 properties") derive from it.
   * Distinct from `order`, which is arrangement rather than importance.
   */
  displayRank?: number;
  /** `core:displayHidden` — omit from generic rendering. */
  displayHidden?: boolean;
  class?: NodeReferenceValue;
  in?: (NodeReferenceValue | string | number | boolean)[];
  equalsConstraint?: NodeReferenceValue;
  disjoint?: NodeReferenceValue;
  lessThan?: NodeReferenceValue;
  lessThanOrEquals?: NodeReferenceValue;
  /** Value-range constraints (sh:minInclusive / sh:maxInclusive / sh:minExclusive / sh:maxExclusive). */
  minInclusive?: number;
  maxInclusive?: number;
  minExclusive?: number | string;
  maxExclusive?: number;
  /** String-length constraints (sh:minLength / sh:maxLength). */
  minLength?: number;
  maxLength?: number;
  /** Regex constraint (sh:pattern); serialized as its source string. */
  pattern?: RegExp;
  hasValueConstraint?: NodeReferenceValue | string | number | boolean;
  defaultValue?: unknown;
  sortBy?: PathExpr;
  valueShape?: NodeReferenceValue;
  /** Composition marker: the value(s) of this property are owned by the subject. */
  contains?: boolean;
  /**
   * The value is an ordered `rdf:List` (`list: true`), read and written as its members. Its
   * cells are core's `List` shape (`valueShape`), owned (`contains`), one list (`maxCount 1`).
   */
  list?: boolean;
  /**
   * The kind of a list property's members: `sh:Literal` (declared with `@literalProperty`) or
   * `sh:IRI` (`@objectProperty`); unset, a member may be either.
   */
  listMemberKind?: NodeReferenceValue;
  /** `sh:flags` — the regular-expression flags of `sh:pattern`. */
  flags?: string;
  /** `sh:languageIn` — the language tags a literal value may carry. */
  languageIn?: string[];
  /** `sh:uniqueLang` — at most one value per language tag. */
  uniqueLang?: boolean;
  /** `sh:qualifiedMinCount` — the minimum number of values conforming to `sh:qualifiedValueShape`. */
  qualifiedMinCount?: number;
  /** `sh:deactivated` — the constraint is switched off. */
  deactivated?: boolean;
  /** `sh:message` — the validation message(s), one per language. */
  message?: string[];
  /** `sh:severity` — `sh:Violation`, `sh:Warning` or `sh:Info`. */
  severity?: NodeReferenceValue;
  /** `sh:property` — property shapes nested under this one, by IRI. */
  properties?: NodeReferenceValue[];
  parentNodeShape?: NodeShapeData;
}

/**
 * Plain-object SHACL metadata — the QResult-like shape of a `sh:NodeShape`.
 */
export interface NodeShapeData {
  id: string;
  label?: string;
  description?: string;
  targetClass?: NodeReferenceValue;
  extends?: NodeReferenceValue;
  /**
   * @deprecated No effect: every node a `contains` property reaches is deleted with its owner.
   * Kept for shapes that declare it and persisted as `core:dependent`.
   */
  dependent?: boolean;
  /** sh:closed — target nodes with undeclared properties are invalid. */
  closed?: boolean;
  /** sh:ignoredProperties — extra properties permitted when the shape is closed. */
  ignoredProperties?: NodeReferenceValue[];
  /** `sh:name` — a display name for the shape. */
  name?: string;
  /** `sh:targetSubjectsOf` — the shape targets every subject of these predicates. */
  targetSubjectsOf?: NodeReferenceValue[];
  /** `sh:deactivated` — the shape is switched off. */
  deactivated?: boolean;
  /** `sh:message` — the validation message(s), one per language. */
  message?: string[];
  /** `sh:severity` — `sh:Violation`, `sh:Warning` or `sh:Info`. */
  severity?: NodeReferenceValue;
  /** `sh:and` — every one of these shapes must hold. */
  andShapes?: NodeReferenceValue[];
  /** `sh:xone` — exactly one of these shapes must hold. */
  xoneShapes?: NodeReferenceValue[];
  /** `sh:not` — this shape must not hold. */
  notShape?: NodeReferenceValue;
  /**
   * `core:sharedTargetClass` — the shape shares its targetClass on purpose
   * (`@linkedShape({sharedTargetClass: true})`); the shape check does not report it as borrowed.
   */
  sharedTargetClass?: boolean;
  /**
   * `core:generated` — a shape core generated at sync time (a single-owner constraint), present
   * on such a shape when it is read back from a store. The shape check skips it.
   */
  generated?: boolean;
  propertyShapes: PropertyShapeData[];
}

/**
 * Result object produced by `propertyShapeToResult()` (SHACL projection).
 * @deprecated No production callers remain (the `NodeShape.properties` getter and
 * `PropertyShape.getResult()` were removed with the plain-object conversion). Read
 * the plain `PropertyShapeData` fields directly. Scheduled for removal.
 */
export interface PropertyShapeResult {
  id: string;
  label: string;
  path: PathExpr;
  nodeKind?: NodeReferenceValue;
  datatype?: NodeReferenceValue;
  minCount?: number;
  maxCount?: number;
  name?: string;
  description?: string;
  order?: number;
  group?: NodeReferenceValue;
  class?: NodeReferenceValue;
  in?: (NodeReferenceValue | string | number | boolean)[];
  equals?: NodeReferenceValue;
  disjoint?: NodeReferenceValue;
  lessThan?: NodeReferenceValue;
  lessThanOrEquals?: NodeReferenceValue;
  hasValue?: NodeReferenceValue | string | number | boolean;
  defaultValue?: unknown;
  sortBy?: PathExpr;
  valueShape?: NodeReferenceValue;
}

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

/** Create an empty NodeShape metadata object for the given shape IRI. */
export function createNodeShapeData(id: string): NodeShapeData {
  return {id, propertyShapes: []};
}

/** Create a blank PropertyShape metadata object (fields filled in by the caller). */
export function createPropertyShapeData(): PropertyShapeData {
  return {id: '', label: '', path: null as unknown as PathExpr};
}

// ---------------------------------------------------------------------------
// Free functions (formerly NodeShape/PropertyShape instance methods)
// ---------------------------------------------------------------------------

/** One-time warning keys for shapes whose `propertyShapes` is missing/invalid. */
const warnedMissingPropertyShapes = new Set<string>();

/**
 * Read a node shape's own property shapes, tolerating a missing/invalid array.
 *
 * A non-array `propertyShapes` almost always means a duplicate `@_linked/core`
 * install or a non-normalized static shape on a superclass; warn once per shape id
 * (diagnostic parity with the former `NodeShape.listPropertyShapesSafe`) and treat
 * it as empty.
 */
function ownPropertyShapes(nodeShape: NodeShapeData): PropertyShapeData[] {
  const own = (nodeShape as {propertyShapes?: PropertyShapeData[]}).propertyShapes;
  if (Array.isArray(own)) {
    return own;
  }
  const id = (nodeShape as {id?: string}).id ?? '';
  if (!warnedMissingPropertyShapes.has(id)) {
    warnedMissingPropertyShapes.add(id);
    console.warn(
      `[@_linked/core] static shape ${id ? `'${id}'` : '(unknown id)'} has missing ` +
        `or invalid propertyShapes. Treating as []. Often caused by duplicate ` +
        `@_linked/core installs or a non-normalized static shape on a superclass.`,
    );
  }
  return [];
}

/**
 * Property shapes declared on this NodeShape. With `includeSuperClasses`, walks the
 * inheritance chain via `getSuperShapes` and concatenates each ancestor's own property
 * shapes — the prototype chain for a class-backed shape, `extends` for one known only
 * as data.
 */
export function getPropertyShapes(
  nodeShape: NodeShapeData,
  includeSuperClasses: boolean = false,
): PropertyShapeData[] {
  if (!includeSuperClasses) {
    return [...ownPropertyShapes(nodeShape)];
  }
  // One inheritance walk, shared with getSuperShapes: the prototype chain for a
  // class-backed shape (which includes the framework `Shape` root and its `label` /
  // `type` properties), or `extends` through the registry for a shape that exists only
  // as data. Previously this walked the prototype chain directly and returned ONLY own
  // properties when no class existed — so a project-authored shape silently lost
  // everything it inherited.
  const res: PropertyShapeData[] = [...ownPropertyShapes(nodeShape)];
  for (const superShape of inheritedShapes(nodeShape)) {
    res.push(...ownPropertyShapes(superShape));
  }
  return res;
}

/** Core's root `Shape` (core's shapes are always under `https://linked.cm/`). */
export const ROOT_SHAPE_IRI = 'https://linked.cm/shape/core/Shape';

/**
 * The shapes whose property shapes `nodeShape` inherits: {@link getSuperShapes}, ending at the
 * root `Shape`. A class-backed chain already ends there; a shape known only as data (one a catalog
 * read from a store) names no root in its `extends`, and since stored shapes are written as
 * declared, the root's `label` and `type` reach it only here.
 */
function inheritedShapes(nodeShape: NodeShapeData): NodeShapeData[] {
  const chain = getSuperShapes(nodeShape);
  if (nodeShape.id === ROOT_SHAPE_IRI || chain.some((shape) => shape.id === ROOT_SHAPE_IRI)) {
    return chain;
  }
  const root = getAllNodeShapes().get(ROOT_SHAPE_IRI);
  return root ? [...chain, root] : chain;
}

// ---------------------------------------------------------------------------
// Property-shape lookup by id
// ---------------------------------------------------------------------------

// The registry scan behind predicate, datatype and dependency resolution, cached on
// successful lookups only and invalidated by the registry version.
// One map per catalog, as every registry-derived cache.
const propertyShapeCache = new RegistryCache<string, PropertyShapeData>();

/**
 * Find the property shape declared under a property-shape IRI, across every
 * registered node shape.
 *
 * Scans the METAMODEL registry, which holds every shape — authored or data-only.
 * Scanning the class registry meant a data-only property was never found, and the
 * caller then fell through to emitting the PROPERTY SHAPE's IRI as the SPARQL
 * predicate: a silently wrong query that matched nothing, with no error.
 *
 * Cache keyed on the registration version rather than the registry SIZE. Size does not
 * change when a shape is re-registered in place, which is exactly what happens when a
 * shape is edited and its metadata replaced. Only successful resolutions are cached — a
 * not-found is never stored, so a property resolved before its shape registers can
 * still resolve correctly afterwards.
 */
export function findPropertyShapeById(propertyId: string): PropertyShapeData | undefined {
  if (propertyId === NODE_TYPE_PROPERTY_ID) return nodeTypePropertyShape();
  const matched = matchedShapeOf(propertyId);
  if (matched !== undefined) return matchPropertyShape(matched);
  const known = knownNodeStepOf(propertyId);
  if (known !== undefined) return knownNodePropertyShape(known.shape);
  const cache = propertyShapeCache.get();
  const cached = cache.get(propertyId);
  if (cached) return cached;

  for (const nodeShape of getAllNodeShapes().values()) {
    const propertyShape = getPropertyShapes(nodeShape, true).find(
      (prop: {id?: string}) => prop.id === propertyId,
    );
    if (propertyShape) {
      cache.set(propertyId, propertyShape);
      return propertyShape;
    }
  }
  return undefined;
}

/**
 * The label (accessor) of a property id: the registered property shape's own label. An id no
 * registered shape in scope declares answers with the last name in its last path segment (after
 * its last `/` or `#`, then after its last `.`): `…/Archive.title` → `title`, `…/schema/name` →
 * `name`.
 */
export function propertyLabelOf(propertyId: string): string {
  const label = findPropertyShapeById(propertyId)?.label;
  if (label) return label;
  const segment = propertyId.slice(Math.max(propertyId.lastIndexOf('/'), propertyId.lastIndexOf('#')) + 1);
  return segment.slice(segment.lastIndexOf('.') + 1);
}

/** Property shapes across the inheritance chain, deduped by label (most specific wins). */
export function getUniquePropertyShapes(
  nodeShape: NodeShapeData,
): PropertyShapeData[] {
  const unique: PropertyShapeData[] = [];
  const seen = new Set<string>();
  for (const ps of getPropertyShapes(nodeShape, true)) {
    if (!seen.has(ps.label)) {
      seen.add(ps.label);
      unique.push(ps);
    }
  }
  return unique;
}

/**
 * Find a property shape by label. With `checkSubShapes` (default true), ascends the
 * inheritance chain if the label isn't found locally.
 *
 * Shares `getSuperShapes` with {@link getPropertyShapes}, so the singular and plural
 * lookups can never disagree about what a shape inherits — and so a shape registered
 * from data resolves inherited properties through `extends` rather than stopping at its
 * own. This is what `getPropertyShapeByLabel` delegates to (PR #211), so closing the gap
 * here closes it for the query proxies too. See docs/backlog/040.
 */
export function getPropertyShape(
  nodeShape: NodeShapeData,
  label: string,
  checkSubShapes: boolean = true,
): PropertyShapeData | undefined {
  const own = ownPropertyShapes(nodeShape).find((ps) => ps.label === label);
  if (own || !checkSubShapes) return own;
  for (const superShape of inheritedShapes(nodeShape)) {
    const inherited = ownPropertyShapes(superShape).find(
      (ps) => ps.label === label,
    );
    if (inherited) return inherited;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Node metadata in the select DSL (`$type()`)
// ---------------------------------------------------------------------------

/** The label `$type()` answers to on every shape: `$`-prefixed members are facts about the node. */
export const NODE_TYPE_LABEL = '$type';

/** The IRI of the property shape behind `$type()`, under core's root `Shape`. */
export const NODE_TYPE_PROPERTY_ID = childIri(ROOT_SHAPE_IRI, NODE_TYPE_LABEL);

// Derived from the root `Shape`'s registration, so cached on the same terms as every
// registry-derived lookup (a re-registered root, or a reset registry, gets a fresh copy).
const nodeTypePropertyCache = new RegistryCache<'nodeType', PropertyShapeData>();

/**
 * The property shape behind `$type()`: a node's `rdf:type` values, IRI nodes on the root `Shape`,
 * multi-valued. A copy of the root `Shape`'s own `type` property under its own IRI and label, so
 * no shape can shadow it (`NodeShape.type`, or a domain shape's `type` meaning something else) and
 * DSL-JSON writes it as `$type` on every shape.
 *
 * Deliberately attached to no node shape: it is not one of a shape's properties (`selectAll`, the
 * shape's property list and shape sync never see it). `findPropertyShapeById` and
 * `getQueryPropertyShape` find it.
 */
export function nodeTypePropertyShape(): PropertyShapeData {
  const cache = nodeTypePropertyCache.get();
  const cached = cache.get('nodeType');
  if (cached) return cached;
  const root = getAllNodeShapes().get(ROOT_SHAPE_IRI);
  const rootType = root ? ownPropertyShapes(root).find((ps) => ps.label === 'type') : undefined;
  if (!rootType) {
    throw new Error(`$type(): core's root Shape (${ROOT_SHAPE_IRI}) and its rdf:type property are not registered.`);
  }
  const {id: _id, label: _label, parentNodeShape: _parent, ...rest} = rootType;
  const nodeType: PropertyShapeData = {...rest, id: NODE_TYPE_PROPERTY_ID, label: NODE_TYPE_LABEL};
  cache.set('nodeType', nodeType);
  return nodeType;
}

// ---------------------------------------------------------------------------
// Every node of a shape, as a step of a query path (`Shop.match(…)`)
// ---------------------------------------------------------------------------

const MATCH_PROPERTY_PREFIX = childIri(ROOT_SHAPE_IRI, '$match/');
const MATCH_LABEL = /^match\((.+)\)$/;
const matchPropertyCache = new RegistryCache<string, PropertyShapeData>();

/**
 * The shape whose nodes a match step reaches, by the step's property id; undefined for any other property.
 * Public: the access check of a data server asks it of every property a query reads.
 */
export function matchedShapeOf(propertyId: string): string | undefined {
  return propertyId.startsWith(MATCH_PROPERTY_PREFIX) ? propertyId.slice(MATCH_PROPERTY_PREFIX.length) : undefined;
}

/**
 * The step from any node to every node of a shape, as a property: what makes `Shop.match(…)` a set
 * like a relation, with its filter, its select and its quantifiers. It follows no link, so its path
 * is the one triple that says a node is a Shop, its type. Attached to no node shape, as `$type`.
 */
export function matchPropertyShape(shapeId: string): PropertyShapeData {
  const cache = matchPropertyCache.get();
  const cached = cache.get(shapeId);
  if (cached) return cached;
  const shape = getAllNodeShapes().get(shapeId);
  if (!shape) throw new Error(`match(): the shape <${shapeId}> is not registered.`);
  const {id: _id, label: _label, valueShape: _valueShape, ...type} = nodeTypePropertyShape();
  const match = {
    ...type,
    id: `${MATCH_PROPERTY_PREFIX}${shapeId}`,
    label: `match(${shape.label ?? shapeId.slice(shapeId.lastIndexOf('/') + 1)})`,
    valueShape: {id: shapeId},
  } as PropertyShapeData;
  cache.set(shapeId, match);
  return match;
}

// ---------------------------------------------------------------------------
// A node known by itself, as the first step of a query path (`getQueryContext('user', Person).name`)
// ---------------------------------------------------------------------------

const KNOWN_NODE = '/$node';
const knownNodeCache = new RegistryCache<string, PropertyShapeData>();

/** A node a path starts at, whatever node the query is at: a query context by its name, or an IRI. */
export type KnownNode = {'@ctx': string} | {'@id': string};

/** The step to `node`, read as a node of a shape: a property id under that shape, with the node after it. */
export function knownNodeStep(shapeId: string, node: KnownNode): string {
  return `${shapeId}${KNOWN_NODE}|${'@ctx' in node ? `@ctx:${node['@ctx']}` : `@id:${node['@id']}`}`;
}

/**
 * What a {@link knownNodeStep} says; undefined for any other property. `property` is its id without the node.
 * Public: the access check of a data server asks it of every property a query reads, for the `shape` a context is read as.
 */
export function knownNodeStepOf(propertyId: string): {shape: string; property: string; node?: KnownNode} | undefined {
  const at = propertyId.indexOf(KNOWN_NODE);
  if (at < 0) return undefined;
  const property = propertyId.slice(0, at + KNOWN_NODE.length);
  const [, kind, value] = /^\|@(ctx|id):([^]*)$/.exec(propertyId.slice(property.length)) ?? [];
  if (kind === undefined && property !== propertyId) return undefined;
  return {
    shape: propertyId.slice(0, at), property,
    ...(kind === undefined ? {} : {node: kind === 'ctx' ? {'@ctx': value} : {'@id': value}}),
  };
}

/** That step as a property. Like `match`, its one triple says what the node is: an instance of the shape. */
function knownNodePropertyShape(shapeId: string): PropertyShapeData {
  const cache = knownNodeCache.get();
  const cached = cache.get(shapeId);
  if (cached) return cached;
  const step = {...matchPropertyShape(shapeId), id: `${shapeId}${KNOWN_NODE}`, label: KNOWN_NODE.slice(1), maxCount: 1};
  cache.set(shapeId, step);
  return step;
}

/** The shape a `match(Shop)` path segment names. Nested or repeated steps need no other form. */
function matchSegmentShape(label: string): PropertyShapeData | undefined {
  const name = MATCH_LABEL.exec(label)?.[1];
  if (name === undefined) return undefined;
  const shapes = [...getAllNodeShapes().values()].filter(
    (shape) => (shape.label ?? shape.id.slice(shape.id.lastIndexOf('/') + 1)) === name,
  );
  if (shapes.length === 0) throw new Error(`Unknown shape '${name}' in the path segment ${label}.`);
  if (shapes.length > 1) {
    throw new Error(
      `The path segment ${label} is ambiguous: ${shapes.map((shape) => `<${shape.id}>`).join(' and ')} are both named '${name}'.`,
    );
  }
  return matchPropertyShape(shapes[0].id);
}

/**
 * {@link getPropertyShape} for a query path: `$type` is the node's types on every shape, never a
 * property of the shape. Query-side only (paths, fields, sort keys, where); a mutation never
 * resolves `$type`.
 */
export function getQueryPropertyShape(
  nodeShape: NodeShapeData,
  label: string,
): PropertyShapeData | undefined {
  if (label === NODE_TYPE_LABEL) return nodeTypePropertyShape();
  return matchSegmentShape(label) ?? getPropertyShape(nodeShape, label);
}

/** Two node shapes are equal when they share the same IRI. */
export function nodeShapeEquals(a: NodeShapeData, b?: NodeShapeData): boolean {
  return !!b && a?.id === b.id;
}

/** Append a property shape to a node shape, wiring the back-reference. */
export function addPropertyShape(
  nodeShape: NodeShapeData,
  propertyShape: PropertyShapeData,
): void {
  propertyShape.parentNodeShape = nodeShape;
  if (!Array.isArray(nodeShape.propertyShapes)) {
    nodeShape.propertyShapes = [];
  }
  nodeShape.propertyShapes.push(propertyShape);
}

/** Shallow-clone a property shape (used by property override / disallow). */
export function clonePropertyShape(
  propertyShape: PropertyShapeData,
): PropertyShapeData {
  return {...propertyShape};
}

/**
 * Project a property shape to its SHACL result object.
 * @deprecated No production callers remain. Read the plain `PropertyShapeData`
 * fields directly (note this projection renames `equalsConstraint`→`equals`,
 * `hasValueConstraint`→`hasValue`, and serializes `pattern` to its source string).
 * Scheduled for removal.
 */
export function propertyShapeToResult(ps: PropertyShapeData): PropertyShapeResult {
  const result: Record<string, unknown> & {id: string; label: string; path: PathExpr} = {
    id: ps.id,
    label: ps.label,
    path: ps.path,
  };
  if (ps.nodeKind) result.nodeKind = ps.nodeKind;
  if (ps.datatype) result.datatype = ps.datatype;
  if (typeof ps.minCount === 'number') result.minCount = ps.minCount;
  if (typeof ps.maxCount === 'number') result.maxCount = ps.maxCount;
  if (ps.name) result.name = ps.name;
  if (ps.description) result.description = ps.description;
  if (typeof ps.order === 'number') result.order = ps.order;
  if (ps.group) result.group = ps.group;
  if (ps.class) result.class = ps.class;
  if (ps.in) result.in = ps.in;
  if (ps.equalsConstraint) result.equals = ps.equalsConstraint;
  if (ps.disjoint) result.disjoint = ps.disjoint;
  if (ps.lessThan) result.lessThan = ps.lessThan;
  if (ps.lessThanOrEquals) result.lessThanOrEquals = ps.lessThanOrEquals;
  if (ps.minInclusive !== undefined) result.minInclusive = ps.minInclusive;
  if (ps.maxInclusive !== undefined) result.maxInclusive = ps.maxInclusive;
  if (ps.minExclusive !== undefined) result.minExclusive = ps.minExclusive;
  if (ps.maxExclusive !== undefined) result.maxExclusive = ps.maxExclusive;
  if (typeof ps.minLength === 'number') result.minLength = ps.minLength;
  if (typeof ps.maxLength === 'number') result.maxLength = ps.maxLength;
  if (ps.pattern) result.pattern = ps.pattern.source;
  if (ps.hasValueConstraint !== undefined) result.hasValue = ps.hasValueConstraint;
  if (ps.defaultValue !== undefined) result.defaultValue = ps.defaultValue;
  if (ps.sortBy) result.sortBy = ps.sortBy;
  if (ps.valueShape) result.valueShape = ps.valueShape;
  return result as PropertyShapeResult;
}
