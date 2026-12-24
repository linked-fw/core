/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import {type NodeReferenceValue, toNodeReference} from '../utils/NodeReference.js';
import {Shape, type ShapeConstructor} from './Shape.js';
import {shacl} from '../ontologies/shacl.js';
import {graphs} from '../ontologies/graphs.js';
import type {ReadGraphsInput} from '../queries/readGraphs.js';
import {DSL_JSON_COMBINATOR_NAMES, warnOnReservedPropertyLabel} from '../queries/reservedQueryNames.js';
import {getShapeClass, getSuperShapes} from '../utils/ShapeClass.js';
import {sharedState} from '../utils/sharedState.js';
import {childIri} from '../utils/childIri.js';
import type {PathExpr} from '../paths/PropertyPathExpr.js';
import type {ShapeSet} from '../collections/ShapeSet.js';
import type {List} from './List.class.js';
import type {PropertyGroup} from './PropertyGroup.class.js';
import {normalizePropertyPath, type PropertyPathDecoratorInput} from '../paths/normalizePropertyPath.js';
import {
  createPropertyShapeData,
  getPropertyShape as getPropertyShapeData,
  addPropertyShape as addPropertyShapeData,
  clonePropertyShape,
  type NodeShapeData,
  type PropertyShapeData,
} from './nodeShapeData.js';
import {
  inheritedSamePath,
  nearestInherited,
  overrideWidenings,
  samePathReason,
  valueShapeNarrows,
} from './tightenOnly.js';

// Metadata types now live in nodeShapeData.js (plain objects); re-exported here for
// existing importers of `NodeShape`/`PropertyShape`-adjacent types.
export type {NodeShapeData, PropertyShapeData, PropertyShapeResult} from './nodeShapeData.js';
// Metadata operations (formerly NodeShape/PropertyShape instance methods).
export {
  getPropertyShapes,
  getUniquePropertyShapes,
  getPropertyShape,
  addPropertyShape,
  clonePropertyShape,
  propertyShapeToResult,
  nodeShapeEquals,
  createNodeShapeData,
  createPropertyShapeData,
} from './nodeShapeData.js';

/**
 * Default identity root for shape & package IRIs. Public/first-party packages
 * publish under `linked.cm`. Packages may override per-package
 * via `linkedPackage(name, { baseUri })` — a host app may inject a workspace-scoped root
 * (`{workspaceSlug}.id.example.org`) for private packages; first-party packages
 * keep this default.
 */
export const LINKED_DATA_ROOT: string = 'https://linked.cm/';

/**
 * Derive the public package slug — the npm package **basename** with the
 * `@scope/` dropped, kebab-cased (the slug rule: `^[a-z0-9]+(?:-[a-z0-9]+)*$`).
 * The package name is the single source of truth; there is no separate slug.
 *   `@_linked/core` → `core`, `@linked.cm/blog` → `blog`, `mypkg` → `mypkg`.
 *
 * Both first-party (`@_linked`) and community (`@linked.cm`) packages publish into
 * the one `linked.cm/{shape,pkg}` space, so the basename must be globally unique —
 * enforced by the registry, which reserves the (handful of) first-party names.
 */
export function packageNameToSlug(packageName: string): string {
  return packageName
    .replace(/^@[^/]+\//, '') // drop the npm scope (@scope/), keep the basename
    .replace(/[^a-zA-Z0-9]+/g, '-') // any run of non-alphanumerics → single hyphen
    .replace(/^-+|-+$/g, '') // trim stray hyphens
    .toLowerCase();
}

/**
 * Where each package publishes its IRIs (the identity root). The slug is always
 * derived from the package name; only the root is configurable — `linkedPackage`
 * defaults it to `LINKED_DATA_ROOT` (linked.cm), and a host app may inject a workspace-scoped
 * root (`{workspaceSlug}.id.example.org`) for private packages. Shared by every copy of core,
 * so a private package's root holds whichever copy derives its IRIs.
 */
const packageBaseUri = sharedState('@_linked/core', 'SHACL.packageBaseUri', () => new Map<string, string>());

/** Record a package's publish root. Called by `linkedPackage()`. */
export function setPackagePublishConfig(
  packageName: string,
  config?: {baseUri?: string},
): void {
  packageBaseUri.set(packageName, config?.baseUri ?? LINKED_DATA_ROOT);
}

/** Resolve a package's publish root, defaulting to linked.cm if undeclared. */
function resolveBaseUri(packageName: string): string {
  return packageBaseUri.get(packageName) ?? LINKED_DATA_ROOT;
}

/** Public/first-party package IRI: `{baseUri}pkg/{slug}`. */
export function getPackageUri(packageName: string): string {
  return `${resolveBaseUri(packageName)}pkg/${packageNameToSlug(packageName)}`;
}

type NodeKindConfig = NodeReferenceValue | NodeReferenceValue[];

export type PropertyPathInput = PropertyPathDecoratorInput;
export type PropertyPathInputList = PropertyPathDecoratorInput;

const normalizeNodeKind = (
  nodeKind?: NodeKindConfig,
  defaultNodeKind?: NodeReferenceValue,
): NodeReferenceValue | undefined => {
  if (!nodeKind) {
    return defaultNodeKind;
  }
  if (Array.isArray(nodeKind)) {
    const ids = nodeKind.map((entry) => entry?.id);
    const includesBlank = ids.includes(shacl.BlankNode.id);
    const includesNamed = ids.includes(shacl.IRI.id);
    const includesLiteral = ids.includes(shacl.Literal.id);
    if (includesBlank && includesNamed) {
      return shacl.BlankNodeOrIRI;
    }
    if (includesLiteral && includesNamed) {
      return shacl.IRIOrLiteral;
    }
    if (includesLiteral && includesBlank) {
      return shacl.BlankNodeOrLiteral;
    }
    return nodeKind[0];
  }
  return nodeKind;
};

export interface NodeShapeConfig {
  /**
   * Set to true to close the shape. This means any target node of this shape
   * that has properties outside the defined properties of this shape is invalid.
   */
  closed?: boolean;
  /**
   * Optional list of properties that are also permitted in addition to those explicitly listed by this shape.
   */
  ignoredProperties?: NodeReferenceValue[];
}

export interface LiteralPropertyShapeConfig extends PropertyShapeConfig {
  nodeKind?: NodeReferenceValue;
  /**
   * Values of the configured property must be less than the values of this 'lessThan' property.
   * Value is always a property IRI (pair constraint).
   */
  lessThan?: NodeReferenceValue;
  /**
   * Values of the configured property must be less than or equal the values of this 'lessThanOrEquals' property.
   * Value is always a property IRI (pair constraint).
   */
  lessThanOrEquals?: NodeReferenceValue;
  /**
   * All values of this property must be higher than this number
   */
  minExclusive?: number | string;
  /**
   * All values of this property must be higher than or equal this number
   */
  minInclusive?: number;
  /**
   * All values of this property must be lower than this number
   */
  maxExclusive?: number;
  /**
   * All values of this property must be lower than or equal this number
   */
  maxInclusive?: number;
  /**
   * All literal values of this property must at least be this long
   */
  minLength?: number;
  /**
   * All literal values of this property must at most be this long
   */
  maxLength?: number;
  /**
   * All literal values of this property must match this regular expression
   */
  pattern?: RegExp;
  /**
   * All literal values of this property must have one of these languages as their language tag
   */
  languageIn?: string[];
  /**
   * No pair of values may use the same language tag.
   */
  uniqueLang?: boolean;
  /**
   * Each literal value of this property must use this datatype
   */
  datatype?: NodeReferenceValue;
  /**
   * Each value of the property must occur in this set.
   * Use {id: '...'} for IRI nodes, or plain strings/numbers/booleans for literal values.
   */
  in?: (NodeReferenceValue | string | number | boolean)[];
}

export interface ObjectPropertyShapeConfig extends PropertyShapeConfig {
  nodeKind?: NodeReferenceValue;
  /**
   * Each value of this property must have this class as its rdf:type
   */
  class?: NodeReferenceValue;
  /**
   * The shape that values of this property path need to confirm to.
   * You need to provide a class that extends Shape.
   */
  shape?: typeof Shape | [string, string];
  /**
   * Marks this property as *containment* (composition): the value(s) are owned by the subject
   * through this property. Ownership is per property: a plain property of another shape on the
   * same predicate is a reference and owns nothing. Requires `shape` (throws otherwise).
   *
   * - Replacing, unsetting or set-removing a value deletes the old node's own triples and blank
   *   values, and its owned subtree; re-sent `{id}`s are kept.
   * - Deleting the subject (by id or in bulk) deletes its owned subtree (recursion other than a
   *   shape owning its own kind stops after `MAX_OWNED_RECURSION` re-entries): the values
   *   of its `contains` properties, the values their shapes own in turn, and the extra `contains`
   *   values of registered sub-shapes (followed only from nodes of the sub-shape's class, read
   *   through the store's inferred types).
   * - Linking an existing node by `{id}` is class-checked: it is refused when the node is typed
   *   and none of its types (the store infers the superclasses of its asserted ones) is the
   *   value shape's `targetClass` or `sh:class`.
   *
   * Shape sync also persists a generated SHACL shape for this property (at its property shape's
   * IRI plus `.singleOwner`, written by the declaring class only) that limits each value of the
   * predicate to one owner of the declaring class (`sh:class`, so subclass instances count). It is
   * not enforced on write.
   */
  contains?: boolean;
}

export interface PropertyShapeConfig {
  /**
   * The property path of this property shape.
   *
   * Four accepted forms, all equivalent where they overlap:
   *
   * - **An ontology term** — `documents.confidence`. The idiom for real shapes: it reuses the
   *   ontology, so a namespace changes in one place. `createNameSpace` returns a `{id}` ref, so
   *   the term IS the second form and is passed DIRECTLY — never `documents.confidence.id`,
   *   which unwraps it back to a bare string.
   * - **A node reference** — `{id: 'https://example.org/vocab#startsAt'}`. What the first form
   *   produces. Convenient in tests, or wherever an ontology module would be overkill.
   * - **A bare IRI or prefixed name** — `'https://example.org/vocab#startsAt'`, `'ex:startsAt'`.
   * - **A path expression** — `'ex:a/ex:b'`, `{seq: [...]}`, `{inv: ...}`, and the other
   *   operators. An array is read as a sequence.
   *
   * A string is parsed as an expression only when it is not a bare absolute IRI: `ex:a/ex:b` is
   * a sequence, while the `/` inside `https://example.org/vocab#x` belongs to the IRI.
   */
  path: PropertyPathInputList;
  /**
   * Indicates that this property must exist.
   * Shorthand for minCount=1
   */
  required?: boolean;
  /**
   * Each value must be of this node type.
   */
  nodeKind?: NodeKindConfig;
  /**
   * Minimum number of values required
   */
  minCount?: number;
  /**
   * Maximum number of values allowed
   */
  maxCount?: number;
  /**
   * Values of the configured property must equal the values of this 'equals' property.
   * Value is always a property IRI (pair constraint).
   */
  equals?: NodeReferenceValue;
  /**
   * Values of the configured property must differ from the values of this 'disjoint' property.
   * Value is always a property IRI (pair constraint).
   */
  disjoint?: NodeReferenceValue;
  /**
   * At least one value of this property must equal the given value.
   * Use {id: '...'} for IRI nodes, or a plain string for literal values.
   */
  hasValue?: NodeReferenceValue | string | number | boolean;
  name?: string;
  description?: string;
  order?: number;
  /** `sh:group` — the `PropertyGroup` node (or its IRI) the property is shown in. */
  group?: NodeReferenceValue | string;
  /**
   * Display importance, lower = more important (`core:displayRank`).
   * A renderer that can show only N properties shows the N lowest ranks.
   */
  displayRank?: number;
  /** Omit this property from generic rendering (`core:displayHidden`). */
  displayHidden?: boolean;
  /**
   * `sh:deactivated` — the property shape is switched off: it stays declared (an accessor, a
   * form field), but a validator checks none of its constraints.
   */
  deactivated?: boolean;
  /**
   * should correlate to the given datatype or class
   */
  defaultValue?: unknown;
  /**
   * Each value of the property must occur in this set.
   * Use {id: '...'} for IRI nodes, or plain strings for literal values.
   *
   * @example
   * in: ['ACTIVE', 'PENDING', 'CLOSED']
   * in: [{id: 'http://example.org/StatusA'}, {id: 'http://example.org/StatusB'}]
   */
  in?: (NodeReferenceValue | string | number | boolean)[];
  /**
   * Values of the configured property path are sorted by the values of this property path.
   */
  sortBy?: PropertyPathInputList;
  /**
   * The value is an ordered `rdf:List`, and the accessor reads and writes its members as an
   * array, in list order: an IRI member as `{id}`, a literal as its string, number or boolean.
   *
   * - A select returns the members in list order (blank-node and IRI cells alike; a cell
   *   without `rdf:first` is skipped and a cyclic list stops, each with a warning).
   * - A create or update with an array writes the list, replacing the old one. Its cells are IRIs
   *   minted under the subject: `{subject}.{accessor}.0`, `{subject}.{accessor}.1`, …, ending in
   *   `rdf:nil`; an empty array writes `rdf:nil`.
   * - The cells are owned by the subject (as `contains`): deleting the subject deletes them, the
   *   members themselves are kept.
   *
   * A list property holds one list (`sh:maxCount 1`) of members that are literals or `{id}`
   * references, so it takes no `shape`, `class`, `datatype`, `nodeKind`, `contains` or
   * `maxCount`. The decorator states the members' kind: `@literalProperty` takes literals only,
   * `@objectProperty` `{id}` references only, `@linkedProperty` either.
   *
   * @example
   * \@literalProperty({path: ex.tags, list: true})
   * get tags(): string[] { return null; }
   */
  list?: boolean;
}

const EXPLICIT_NODE_KIND_SYMBOL = Symbol('explicitNodeKind');
const EXPLICIT_MIN_COUNT_SYMBOL = Symbol('explicitMinCount');
const EXPLICIT_MAX_COUNT_SYMBOL = Symbol('explicitMaxCount');
const EXPLICIT_VALUE_SHAPE_SYMBOL = Symbol('explicitValueShape');
const EXPLICIT_NO_CONTAINS_SYMBOL = Symbol('explicitNoContains');
const DEFERRED_BASE_SYMBOL = Symbol('deferredOverrideBase');

/** Internal symbol-keyed flags on a PropertyShapeData object to track which fields were explicitly configured. */
interface ExplicitFlags {
  [EXPLICIT_NODE_KIND_SYMBOL]?: boolean;
  [EXPLICIT_MIN_COUNT_SYMBOL]?: boolean;
  [EXPLICIT_MAX_COUNT_SYMBOL]?: boolean;
  /** The config named a value shape (`shape`), which may be connected after registration. */
  [EXPLICIT_VALUE_SHAPE_SYMBOL]?: boolean;
  /** The config said `contains: false`. */
  [EXPLICIT_NO_CONTAINS_SYMBOL]?: boolean;
  /**
   * The inherited property this override's value shape is compared with once the value shape
   * is connected (it was not set up yet when the override registered).
   */
  [DEFERRED_BASE_SYMBOL]?: {shape: NodeShapeData; base: PropertyShapeData};
}

export interface ParameterConfig {
  optional?: number;
}

/**
 * Static-only DSL handle for the SHACL `sh:NodeShape` meta-shape.
 *
 * Never instantiated — a shape's metadata is a plain {@link NodeShapeData} object
 * (see nodeShapeData.js), and the instance methods that used to live here are now
 * free functions in that module. This class exists only to carry the meta-shape's
 * static `.shape` self-description and to serve as the DSL entry point for reading
 * and writing node-shape SHACL data (`NodeShape.create/select/delete`).
 */
export class NodeShape extends Shape {
  static targetClass = shacl.NodeShape;
  /** Shape graphs hold the shape shapes: a read without `.from()` reads every one of them. */
  static defaultReadGraphs: ReadGraphsInput = graphs.allShapes;

  // Typed accessors for the metamodel's property shapes (registered in `utils/Package.ts`), so a
  // select or a subclass reads them typed. Never called: a NodeShape is never instantiated.
  /** `rdfs:label` — the shape's name in code. */
  get label(): string {
    return null;
  }

  /** `rdfs:comment` — what the shape describes (SHACL's `sh:description` is for property shapes). */
  get description(): string {
    return null;
  }

  /** `sh:name` — a human-readable name. */
  get name(): string {
    return null;
  }

  /** `sh:property` — the property shapes. */
  get properties(): ShapeSet<PropertyShape> {
    return null;
  }

  /** `sh:targetClass`. */
  get targetClass(): NodeReferenceValue {
    return null;
  }

  /** `sh:targetNode`. */
  get targetNode(): ShapeSet<Shape> {
    return null;
  }

  /** `sh:targetObjectsOf`. */
  get targetObjectsOf(): ShapeSet<Shape> {
    return null;
  }

  /** `sh:targetSubjectsOf`. */
  get targetSubjectsOf(): ShapeSet<Shape> {
    return null;
  }

  /** `core:isExtending` — the shape this one extends. */
  get extends(): ShapeSet<NodeShape> {
    return null;
  }

  /** `sh:closed`. */
  get closed(): boolean {
    return null;
  }

  /** `sh:ignoredProperties` — an `rdf:List` of the properties, read and written as its members. */
  get ignoredProperties(): NodeReferenceValue[] {
    return null;
  }

  /** `sh:deactivated`. */
  get deactivated(): boolean {
    return null;
  }

  /** `sh:message` — one per language. */
  get message(): string[] {
    return null;
  }

  /** `sh:severity`. */
  get severity(): NodeReferenceValue {
    return null;
  }

  /** `sh:class` (a node shape used as a value or qualified shape). */
  get class(): NodeReferenceValue {
    return null;
  }

  /** `sh:or` — an `rdf:List` of shapes. */
  get orShapes(): NodeReferenceValue {
    return null;
  }

  /** `sh:and` — an `rdf:List` of shapes. */
  get andShapes(): NodeReferenceValue {
    return null;
  }

  /** `sh:xone` — an `rdf:List` of shapes. */
  get xoneShapes(): NodeReferenceValue {
    return null;
  }

  /** `sh:not`. */
  get notShape(): NodeShape {
    return null;
  }

  /** `core:dependent` (deprecated, no effect). */
  get dependent(): boolean {
    return null;
  }

  /** `core:sharedTargetClass` — exempt from the borrowed-target-class check. */
  get sharedTargetClass(): boolean {
    return null;
  }

  /** `core:generated` — a shape core generates at sync time. */
  get generated(): boolean {
    return null;
  }

  /** `core:generatedShape` — the generated shapes this shape owns. */
  get generatedShapes(): ShapeSet<NodeShape> {
    return null;
  }

  /** `core:shapeHash` — the content hash shape sync stored. */
  get shapeHash(): string {
    return null;
  }
}

/**
 * Static-only DSL handle for the SHACL `sh:PropertyShape` meta-shape.
 *
 * Never instantiated — property-shape metadata is a plain {@link PropertyShapeData}
 * object (see nodeShapeData.js). Exists only for its static `.shape` self-description
 * and as a DSL entry point (`PropertyShape.create/select`).
 */
export class PropertyShape extends Shape {
  static targetClass = shacl.PropertyShape;
  /** Shape graphs hold the shape shapes: a read without `.from()` reads every one of them. */
  static defaultReadGraphs: ReadGraphsInput = graphs.allShapes;

  // Typed accessors for the metamodel's property shapes (registered in `utils/Package.ts`).
  // Never called: a PropertyShape is never instantiated.
  /** `rdfs:label` — the accessor name. */
  get label(): string {
    return null;
  }

  /** `sh:path` — a predicate IRI, or a blank path node. */
  get path(): NodeReferenceValue {
    return null;
  }

  /** `sh:name`. */
  get name(): string {
    return null;
  }

  /** `sh:description`. */
  get description(): string {
    return null;
  }

  /** `sh:node` — the value shape. */
  get valueShape(): NodeShape {
    return null;
  }

  /** `sh:nodeKind`. */
  get nodeKind(): NodeReferenceValue {
    return null;
  }

  /** `sh:datatype`. */
  get datatype(): NodeReferenceValue {
    return null;
  }

  /** `sh:class`. */
  get class(): NodeReferenceValue {
    return null;
  }

  /** `sh:minCount`. */
  get minCount(): number {
    return null;
  }

  /** `sh:maxCount`. */
  get maxCount(): number {
    return null;
  }

  /** `sh:in` — an `rdf:List` of the allowed values, read and written as its members in order. */
  get in(): (NodeReferenceValue | string | number | boolean)[] {
    return null;
  }

  /** `sh:equals`. */
  get equalsConstraint(): NodeReferenceValue {
    return null;
  }

  /** `sh:disjoint`. */
  get disjoint(): NodeReferenceValue {
    return null;
  }

  /** `sh:lessThan`. */
  get lessThan(): NodeReferenceValue {
    return null;
  }

  /** `sh:lessThanOrEquals`. */
  get lessThanOrEquals(): NodeReferenceValue {
    return null;
  }

  /** `sh:hasValue` (a literal; an IRI value reads as its IRI). */
  get hasValue(): string {
    return null;
  }

  /** `sh:defaultValue`. */
  get defaultValue(): string {
    return null;
  }

  /** `sh:minInclusive`. */
  get minInclusive(): number {
    return null;
  }

  /** `sh:maxInclusive`. */
  get maxInclusive(): number {
    return null;
  }

  /** `sh:minExclusive`. */
  get minExclusive(): number {
    return null;
  }

  /** `sh:maxExclusive`. */
  get maxExclusive(): number {
    return null;
  }

  /** `sh:minLength`. */
  get minLength(): number {
    return null;
  }

  /** `sh:maxLength`. */
  get maxLength(): number {
    return null;
  }

  /** `sh:pattern`. */
  get pattern(): string {
    return null;
  }

  /** `sh:flags` — the `sh:pattern` flags. */
  get flags(): string {
    return null;
  }

  /** `sh:languageIn` — an `rdf:List` of language tags. */
  get languageIn(): List {
    return null;
  }

  /** `sh:uniqueLang`. */
  get uniqueLang(): boolean {
    return null;
  }

  /** `sh:order`. */
  get order(): number {
    return null;
  }

  /** `sh:group`. */
  get group(): PropertyGroup {
    return null;
  }

  /** `sh:qualifiedValueShape`. */
  get qualifiedValueShape(): NodeShape {
    return null;
  }

  /** `sh:qualifiedMinCount`. */
  get qualifiedMinCount(): number {
    return null;
  }

  /** `sh:qualifiedMaxCount`. */
  get qualifiedMaxCount(): number {
    return null;
  }

  /** `sh:property` — nested property shapes. */
  get properties(): ShapeSet<PropertyShape> {
    return null;
  }

  /** `sh:deactivated`. */
  get deactivated(): boolean {
    return null;
  }

  /** `sh:message` — one per language. */
  get message(): string[] {
    return null;
  }

  /** `sh:severity`. */
  get severity(): NodeReferenceValue {
    return null;
  }

  /** `core:displayRank`. */
  get displayRank(): number {
    return null;
  }

  /** `core:displayHidden`. */
  get displayHidden(): boolean {
    return null;
  }

  /** `core:contains` — the subject owns the value. */
  get contains(): boolean {
    return null;
  }
}

const connectValueShape = <
  Config extends LiteralPropertyShapeConfig | ObjectPropertyShapeConfig,
>(
  config: Config,
  propertyKey: string,
  property: PropertyShapeData,
) => {
  if ((config as ObjectPropertyShapeConfig).shape) {
    const shapeConfig = (config as ObjectPropertyShapeConfig).shape;

    if (Array.isArray(shapeConfig)) {
      const [packageName, shapeName] = shapeConfig;
      const nodeShapeUri = getNodeShapeUri(packageName, shapeName);
      property.valueShape = {id: nodeShapeUri};
    } else {
      const shapeClass = shapeConfig as typeof Shape;
      if (shapeClass.shape) {
        property.valueShape = {id: shapeClass.shape.id};
      } else {
        onShapeSetup(
          shapeConfig,
          (nodeShape: NodeShapeData) => {
            property.valueShape = {id: nodeShape.id};
            checkDeferredValueShape(property);
          },
          propertyKey,
        );
      }
    }
  }
};

/**
 * `$`-prefixed names and `and`/`or`/`not` throw; the other reserved names warn (see
 * `warnOnReservedPropertyLabel`). In queries `$` names are facts about the node (`$type()`, and
 * `$graph()` reserved), in the DSL, a label select and a DSL-JSON path alike, so such a property
 * has no way in; no RDF label starts with `$` in practice. `and`/`or`/`not` are the DSL-JSON
 * condition combinators. A shape loaded as data is not refused, only reported.
 */
export function registerPropertyShape(
  shape: NodeShapeData,
  propertyShape: PropertyShapeData,
) {
  if (propertyShape.label?.startsWith('$')) {
    throw new Error(
      `Property label '${propertyShape.label}' is reserved: \`$\`-prefixed names are node metadata ` +
        `in queries (facts about the node, not shape fields). Rename the property; its RDF ` +
        `predicate can stay the same.`,
    );
  }
  if (propertyShape.label && DSL_JSON_COMBINATOR_NAMES.has(propertyShape.label)) {
    throw new Error(
      `Property label '${propertyShape.label}' is reserved: \`and\`, \`or\` and \`not\` are the ` +
        `DSL-JSON condition combinators. Rename the property; its RDF predicate can stay the same.`,
    );
  }
  // Not fatal, but the author needs to hear it here rather than from the field tracer.
  warnOnReservedPropertyLabel(propertyShape.label, shape.label, shape.id);
  const existing = getPropertyShapeData(shape, propertyShape.label, false);
  // A second declaration on one accessor is merged into the first. The merged copy is checked, so
  // one that is refused leaves the registered property as it was.
  const declared = existing ? mergeDeclarations(existing, propertyShape) : propertyShape;
  const ancestors = getSuperShapes(shape);
  const inherited = nearestInherited(ancestors, propertyShape.label);
  if (inherited) {
    const listProblem = listOverrideProblem(inherited, declared);
    if (listProblem) throwOverrideError(shape, declared, listProblem);
    inheritOmittedConstraints(inherited, declared);
    validateOverrideTightening(shape, inherited, declared);
  } else {
    const other = inheritedSamePath(ancestors, declared);
    if (other) throwOverrideError(shape, declared, samePathReason(other));
  }
  if (existing) return Object.assign(existing, declared);
  propertyShape.id = childIri(shape.id, propertyShape.label);
  addPropertyShapeData(shape, propertyShape);
  return propertyShape;
}

/** `later` on top of `first`, with the identity of `first` and what either of them stated. */
const mergeDeclarations = (first: PropertyShapeData, later: PropertyShapeData): PropertyShapeData => {
  const merged = {...first, ...later, id: first.id, parentNodeShape: first.parentNodeShape};
  for (const flag of [EXPLICIT_MIN_COUNT_SYMBOL, EXPLICIT_MAX_COUNT_SYMBOL, EXPLICIT_NODE_KIND_SYMBOL, EXPLICIT_VALUE_SHAPE_SYMBOL] as const) {
    if ((first as unknown as ExplicitFlags)[flag]) (merged as unknown as ExplicitFlags)[flag] = true;
  }
  // The kind a decorator defaults to does not replace one that `first` stated, and a list has none of its own.
  if (!(later as unknown as ExplicitFlags)[EXPLICIT_NODE_KIND_SYMBOL] &&
    (first.list || (first as unknown as ExplicitFlags)[EXPLICIT_NODE_KIND_SYMBOL])) {
    merged.nodeKind = first.nodeKind;
  }
  return merged;
};

/**
 * An override inherits every constraint it does not restate: the cardinality and node kind, the
 * datatype, class, value shape and `contains`, and `deactivated`. An override that restates only
 * its cardinality must not widen the rest. A constraint of the other kind blocks the inheritance (an override
 * naming a `class` does not inherit a `datatype`), so the override's own declaration decides.
 */
const inheritOmittedConstraints = (inherited: PropertyShapeData, override: PropertyShapeData) => {
  const flags = override as unknown as ExplicitFlags;
  if (inherited.list) {
    // An override of a list is the list: without `list: true` its decorator's kind (the node kind
    // it defaulted to) is its members'. `@linkedProperty` keeps the inherited members' kind.
    if (!override.list) {
      override.list = true;
      if (override.nodeKind) override.listMemberKind = override.nodeKind;
    }
    if (!override.listMemberKind && inherited.listMemberKind) {
      override.listMemberKind = inherited.listMemberKind;
    }
  }
  if (!flags[EXPLICIT_MIN_COUNT_SYMBOL]) {
    override.minCount = inherited.minCount;
  }
  if (!flags[EXPLICIT_MAX_COUNT_SYMBOL]) {
    override.maxCount = inherited.maxCount;
  }
  if (!flags[EXPLICIT_NODE_KIND_SYMBOL]) {
    override.nodeKind = inherited.nodeKind;
  }
  const namesValueShape = !!flags[EXPLICIT_VALUE_SHAPE_SYMBOL] || !!override.valueShape;
  if (!override.datatype && !override.class && !namesValueShape && inherited.datatype) {
    override.datatype = inherited.datatype;
  }
  if (!override.class && !override.datatype && inherited.class) {
    override.class = inherited.class;
  }
  if (!namesValueShape && !override.datatype && inherited.valueShape) {
    override.valueShape = inherited.valueShape;
  }
  if (!override.contains && !flags[EXPLICIT_NO_CONTAINS_SYMBOL] && inherited.contains) {
    override.contains = true;
  }
  // A deactivated property stays deactivated unless the override says otherwise.
  if (override.deactivated === undefined && inherited.deactivated !== undefined) {
    override.deactivated = inherited.deactivated;
  }
};

/**
 * Why `override` cannot redeclare `inherited` as far as lists go, or undefined. A property that is
 * not a list cannot become one, and an override of a list (with or without `list: true`) states
 * none of what a list property cannot (see {@link declareListProperty}).
 */
const listOverrideProblem = (inherited: PropertyShapeData, override: PropertyShapeData): string | undefined => {
  if (!inherited.list) {
    return override.list ? 'a property that is not a list cannot become one (`list: true`).' : undefined;
  }
  if (override.list) return undefined;
  const flags = override as unknown as ExplicitFlags;
  const stated = [
    flags[EXPLICIT_VALUE_SHAPE_SYMBOL] && 'shape',
    override.class && 'class',
    override.datatype && 'datatype',
    flags[EXPLICIT_NODE_KIND_SYMBOL] && 'nodeKind',
    (override.contains || flags[EXPLICIT_NO_CONTAINS_SYMBOL]) && 'contains',
    flags[EXPLICIT_MAX_COUNT_SYMBOL] && 'maxCount',
  ].filter((key): key is string => !!key);
  return stated.length
    ? `the inherited property is a list (one rdf:List it owns), so an override cannot declare ` +
        `${stated.map((k) => `\`${k}\``).join(', ')}.`
    : undefined;
};

/**
 * Tighten-only: an override (a property redeclared under an inherited label) may only narrow the
 * inherited property, and a new label may not redeclare an inherited path. Every widening is
 * refused at registration (see `tightenOnly.ts` for the cases).
 */
function throwOverrideError(
  shape: NodeShapeData,
  propertyShape: PropertyShapeData,
  message: string,
): never {
  throw new Error(
    `Invalid override for ${shape.label}.${propertyShape.label}: ${message}`,
  );
}

const validateOverrideTightening = (
  shape: NodeShapeData,
  base: PropertyShapeData,
  override: PropertyShapeData,
  ancestors: NodeShapeData[] = getSuperShapes(shape),
) => {
  const widening = overrideWidenings(base, override, ancestors)[0];
  if (widening) {
    throwOverrideError(shape, override, widening.reason);
  }
  // A value shape still being set up is compared once it is connected (connectValueShape).
  const flags = override as unknown as ExplicitFlags;
  if (
    base.valueShape?.id &&
    (flags[EXPLICIT_VALUE_SHAPE_SYMBOL] && !override.valueShape
      || (override.valueShape && valueShapeNarrows(base.valueShape, override.valueShape) === undefined))
  ) {
    flags[DEFERRED_BASE_SYMBOL] = {shape, base};
    // A `[package, name]` value shape not registered yet: compare when it registers.
    if (override.valueShape?.id) {
      addNodeShapeCallback(override.valueShape.id, () => checkDeferredValueShape(override));
    }
  }
};

/** The deferred value-shape comparison of an override, run once its value shape is set up. */
const checkDeferredValueShape = (override: PropertyShapeData) => {
  const flags = override as unknown as ExplicitFlags;
  const deferred = flags[DEFERRED_BASE_SYMBOL];
  if (!deferred) return;
  delete flags[DEFERRED_BASE_SYMBOL];
  const widening = overrideWidenings(deferred.base, override, [], new Set(['valueShape']))[0];
  if (widening) {
    throwOverrideError(deferred.shape, override, widening.reason);
  }
};

/**
 * A `list: true` property: one owned `rdf:List` whose cells are core's `List` shape. Its value
 * shape, ownership and node kind are the list's (the list node is a cell or `rdf:nil`), so the
 * config may not state them. The decorator's kind applies to the members instead:
 * `@literalProperty` takes literal members, `@objectProperty` `{id}` references, and
 * `@linkedProperty` either.
 */
function declareListProperty(
  config: LiteralPropertyShapeConfig | ObjectPropertyShapeConfig,
  propertyKey: string,
  propertyShape: PropertyShapeData,
  memberKind: NodeReferenceValue | null,
): void {
  const stated = (['shape', 'class', 'datatype', 'nodeKind', 'contains', 'maxCount'] as const).filter(
    (key) => (config as LiteralPropertyShapeConfig & ObjectPropertyShapeConfig)[key] !== undefined,
  );
  if (stated.length) {
    throw new Error(
      `The list property "${propertyKey}" cannot also declare ${stated.map((k) => `\`${k}\``).join(', ')}: ` +
        `its value is one rdf:List it owns, and its members are literals or {id} references.`,
    );
  }
  propertyShape.list = true;
  if (memberKind) propertyShape.listMemberKind = memberKind;
  propertyShape.maxCount = 1;
  propertyShape.contains = true;
  propertyShape.valueShape = {id: getNodeShapeUri('@_linked/core', 'List')};
}

export function createPropertyShape<
  Config extends LiteralPropertyShapeConfig | ObjectPropertyShapeConfig,
>(
  config: Config,
  propertyKey: string,
  defaultNodeKind: NodeReferenceValue = null,
  shapeClass: typeof Shape | [string, string] = null,
) {
  const propertyShape = createPropertyShapeData();
  propertyShape.path = normalizePropertyPath(config.path);
  propertyShape.label = propertyKey;

  if (config.name) {
    propertyShape.name = config.name;
  }
  if (config.description) {
    propertyShape.description = config.description;
  }

  if (config.required) {
    propertyShape.minCount = 1;
  } else if (config.minCount !== undefined) {
    propertyShape.minCount = config.minCount;
  }
  (propertyShape as unknown as ExplicitFlags)[EXPLICIT_MIN_COUNT_SYMBOL] =
    config.required === true || config.minCount !== undefined;

  if (config.maxCount !== undefined) {
    propertyShape.maxCount = config.maxCount;
  }
  (propertyShape as unknown as ExplicitFlags)[EXPLICIT_MAX_COUNT_SYMBOL] =
    config.maxCount !== undefined;
  if ((config as LiteralPropertyShapeConfig).datatype) {
    propertyShape.datatype = toNodeReference(
      (config as LiteralPropertyShapeConfig).datatype,
    );
  }

  if ((config as ObjectPropertyShapeConfig).class) {
    propertyShape.class = toNodeReference(
      (config as ObjectPropertyShapeConfig).class,
    );
  }

  if ((config as ObjectPropertyShapeConfig).contains) {
    // Ownership is walked shape by shape, so an owned value needs a shape to walk into. A
    // polymorphic slot holding blank structure needs no `contains`: blank values are deleted
    // through their blank-capable `nodeKind`.
    if (!(config as ObjectPropertyShapeConfig).shape) {
      throw new Error(
        `The contains property "${propertyKey}" needs a \`shape\`: ownership follows the value ` +
          `shape to what it owns in turn. Declare the value's shape, or drop \`contains\` (a blank ` +
          `value is deleted through a blank-capable \`nodeKind\` without it).`,
      );
    }
    propertyShape.contains = true;
  } else if ((config as ObjectPropertyShapeConfig).contains === false) {
    (propertyShape as unknown as ExplicitFlags)[EXPLICIT_NO_CONTAINS_SYMBOL] = true;
  }
  (propertyShape as unknown as ExplicitFlags)[EXPLICIT_VALUE_SHAPE_SYMBOL] =
    !!(config as ObjectPropertyShapeConfig).shape;

  if (config.equals) {
    propertyShape.equalsConstraint = toNodeReference(config.equals);
  }
  if (config.disjoint) {
    propertyShape.disjoint = toNodeReference(config.disjoint);
  }
  if ((config as LiteralPropertyShapeConfig).lessThan) {
    propertyShape.lessThan = toNodeReference((config as LiteralPropertyShapeConfig).lessThan);
  }
  if ((config as LiteralPropertyShapeConfig).lessThanOrEquals) {
    propertyShape.lessThanOrEquals = toNodeReference((config as LiteralPropertyShapeConfig).lessThanOrEquals);
  }
  // Value-range / string-length / pattern constraints (report 021 §3, G5). These are
  // recorded on the shape and serialized to SHACL; there is no DSL-side runtime
  // enforcement — they describe the shape for validators / introspection.
  {
    const lit = config as LiteralPropertyShapeConfig;
    if (lit.minInclusive !== undefined) propertyShape.minInclusive = lit.minInclusive;
    if (lit.maxInclusive !== undefined) propertyShape.maxInclusive = lit.maxInclusive;
    if (lit.minExclusive !== undefined) propertyShape.minExclusive = lit.minExclusive;
    if (lit.maxExclusive !== undefined) propertyShape.maxExclusive = lit.maxExclusive;
    if (lit.minLength !== undefined) propertyShape.minLength = lit.minLength;
    if (lit.maxLength !== undefined) propertyShape.maxLength = lit.maxLength;
    if (lit.pattern !== undefined) propertyShape.pattern = lit.pattern;
    if (lit.languageIn !== undefined) propertyShape.languageIn = [...lit.languageIn];
    if (lit.uniqueLang !== undefined) propertyShape.uniqueLang = lit.uniqueLang;
  }
  if (config.hasValue !== undefined) {
    const v = config.hasValue;
    propertyShape.hasValueConstraint = typeof v === 'object' && v !== null ? toNodeReference(v) : v;
  }
  if (config.defaultValue !== undefined) {
    propertyShape.defaultValue = config.defaultValue;
  }
  if (config.in) {
    propertyShape.in = config.in.map((entry) =>
      typeof entry === 'object' && entry !== null ? toNodeReference(entry) : entry,
    );
  }
  if (config.sortBy) {
    propertyShape.sortBy = normalizePropertyPath(config.sortBy);
  }
  if (config.list) {
    declareListProperty(config, propertyKey, propertyShape, defaultNodeKind);
  }
  // Arrangement + display metadata. `order` and `group` were declared on the config
  // but never copied onto the property shape, so a declared `sh:order` was silently
  // dropped and every renderer fell back to array position. Carried now, alongside
  // the two display terms.
  if (config.order !== undefined) propertyShape.order = config.order;
  if (config.group !== undefined) propertyShape.group = toNodeReference(config.group);
  if (config.displayRank !== undefined) propertyShape.displayRank = config.displayRank;
  if (config.displayHidden !== undefined)
    propertyShape.displayHidden = config.displayHidden;
  if (config.deactivated !== undefined) propertyShape.deactivated = config.deactivated;

  // A list's node kind is left unset: the decorator's kind is its members' (`listMemberKind`).
  if (!config.list) propertyShape.nodeKind = normalizeNodeKind(config.nodeKind, defaultNodeKind);
  (propertyShape as unknown as ExplicitFlags)[EXPLICIT_NODE_KIND_SYMBOL] =
    config.nodeKind !== undefined;

  if (shapeClass) {
    onShapeSetup(shapeClass, (shape: NodeShapeData) => {
      connectValueShape(config, propertyKey, propertyShape);
      registerPropertyShape(shape, propertyShape);
    });
  }

  return propertyShape;
}

export function onShapeSetup(
  shapeClass: typeof Shape | [string, string],
  callback: (shape: NodeShapeData) => void,
  propertyName?: string,
  waitForSuperShapes?: boolean,
) {
  const cb = waitForSuperShapes
    ? (shape: NodeShapeData) => {
        const superClass = Object.getPrototypeOf(shapeClass) as typeof Shape;
        if (superClass.name === 'Shape') {
          callback(shape);
          return;
        }
        if (superClass.name === '') {
          console.error(
            `Shape ${shape.label} does not extend base class lincd/shapes/Shape. Make sure it extends Shape.`,
          );
          return;
        }
        onShapeSetup(
          superClass,
          () => {
            callback(shape);
          },
          propertyName,
          waitForSuperShapes,
        );
      }
    : callback;

  const safeCallback = (
    targetShapeClass: typeof Shape,
    innerCallback: (shape: NodeShapeData) => void,
  ) => {
    if (targetShapeClass.hasOwnProperty('shape')) {
      innerCallback((targetShapeClass as typeof Shape).shape);
    } else {
      if (!targetShapeClass['shapeCallbacks']) {
        targetShapeClass['shapeCallbacks'] = [];
      }
      targetShapeClass['shapeCallbacks'].push(innerCallback);
    }
  };

  if (Array.isArray(shapeClass)) {
    const [packageName, shapeName] = shapeClass;
    const nodeShapeId = getNodeShapeUri(packageName, shapeName);
    if (typeof document !== 'undefined') {
      window.addEventListener('load', () => {
        const resolved = getShapeClass(nodeShapeId);
        if (!resolved) {
          console.warn(
            `Could not find value shape (${packageName}/${shapeName}) for accessor get ${propertyName}(). Likely because it is not bundled.`,
          );
          return;
        }
        safeCallback(resolved as unknown as typeof Shape, cb);
      });
    } else {
      addNodeShapeCallback(nodeShapeId, cb);
    }
  } else {
    safeCallback(shapeClass, cb);
  }
}

const _linkedProperty = <
  Config extends ObjectPropertyShapeConfig | LiteralPropertyShapeConfig,
>(
  config: Config,
  defaultNodeKind: NodeReferenceValue = null,
) => {
  return function (
    target: any,
    propertyKey: string,
    _descriptor: PropertyDescriptor,
  ) {
    createPropertyShape(config, propertyKey, defaultNodeKind, target.constructor);
  };
};

export const literalProperty = (config: LiteralPropertyShapeConfig) => {
  return _linkedProperty<LiteralPropertyShapeConfig>(config, shacl.Literal);
};

export const objectProperty = (config: ObjectPropertyShapeConfig) => {
  return _linkedProperty<ObjectPropertyShapeConfig>(config, shacl.IRI);
};

export const linkedProperty = (
  config: ObjectPropertyShapeConfig | LiteralPropertyShapeConfig,
) => {
  return _linkedProperty(config);
};

export function disallowProperty(
  target: any,
  propertyKey: string,
  _descriptor: PropertyDescriptor,
) {
  onShapeSetup(
    target.constructor,
    (setUp: NodeShapeData) => {
      // Pending decorators are kept on the class, and found through a super class that is set up later.
      const shape = Object.prototype.hasOwnProperty.call(target.constructor, 'shape') ? (target.constructor as typeof Shape).shape : setUp;
      const superClass = Object.getPrototypeOf(target.constructor) as typeof Shape;
      const superNodeShape = superClass.shape;
      const superPropertyShape = getPropertyShapeData(
        superNodeShape,
        propertyKey,
        true,
      );
      if (!superPropertyShape) {
        console.warn(
          `Property ${propertyKey} not found in super class ${superClass.name} or any of its super classes. Does it have a property decorator? Cannot disallow property ${target.constructor.name}.${propertyKey}`,
        );
        return;
      }
      const clonedPropertyShape = clonePropertyShape(superPropertyShape);
      clonedPropertyShape.maxCount = 0;
      // Stated here: without the mark the inherited `maxCount` would be put back.
      (clonedPropertyShape as unknown as ExplicitFlags)[EXPLICIT_MAX_COUNT_SYMBOL] = true;
      if (clonedPropertyShape.deactivated) {
        // The prohibition is active, and what the inactive property asks for is not: that would need a value.
        clonedPropertyShape.deactivated = false;
        delete clonedPropertyShape.minCount;
        delete clonedPropertyShape.hasValueConstraint;
        delete clonedPropertyShape.equalsConstraint;
        (clonedPropertyShape as unknown as ExplicitFlags)[EXPLICIT_MIN_COUNT_SYMBOL] = true;
      }
      // Checked against the super class: a sub-shape set up before it does not know it as its super-shape.
      validateOverrideTightening(shape, superPropertyShape, clonedPropertyShape, [superNodeShape, ...getSuperShapes(superNodeShape)]);
      registerPropertyShape(shape, clonedPropertyShape);
    },
    '',
    true,
  );
}

export function getNodeShapeUri(packageName: string, shapeName: string): string {
  // The shape IRI scheme: `{baseUri}shape/{packageSlug}/{ShapeName}` — ShapeName kept PascalCase
  // (it is a class name, already URI-safe), packageSlug derived from the name.
  return `${resolveBaseUri(packageName)}shape/${packageNameToSlug(packageName)}/${shapeName}`;
}

/** Callbacks waiting for a node shape to register, shared so a registration through any copy of core fires them. */
const nodeShapeCallbacks = sharedState(
  '@_linked/core',
  'SHACL.nodeShapeCallbacks',
  () => new Map<string, ((shape: NodeShapeData) => void)[]>(),
);
export function getAndClearCallbacks(
  nodeShapeId: string,
): ((shape: NodeShapeData) => void)[] {
  const callbacks = nodeShapeCallbacks.get(nodeShapeId);
  nodeShapeCallbacks.delete(nodeShapeId);
  return callbacks;
}
export const addNodeShapeCallback = (
  nodeShapeId: string,
  callback: (shape: NodeShapeData) => void,
) => {
  if (!nodeShapeCallbacks.has(nodeShapeId)) {
    nodeShapeCallbacks.set(nodeShapeId, []);
  }
  nodeShapeCallbacks.get(nodeShapeId).push(callback);
};
