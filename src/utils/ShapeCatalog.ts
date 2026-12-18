/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * A set of shapes a query resolves against without registering them.
 *
 * The global registry is process-wide and last-wins: two projects (or two branches of
 * one) that hold the same shape IRI with different properties cannot both be registered.
 * A `ShapeCatalog` is an immutable object holding one such set; `withShapeCatalog(catalog,
 * fn)` makes it the shapes every registry accessor reads while `fn` runs. Builders, field
 * sets and IRs capture the catalog they were made in and re-enter it wherever they are
 * picked up later, so a query built in a scope lowers, compiles and live-tracks against
 * that catalog after the scope has closed.
 *
 * The catalog is never serialized: DSL-JSON carries IRIs only, and each side of a wire
 * supplies its own catalog (`fromJSON(json, {catalog})`).
 *
 * See docs/architecture/runtime-instances.md.
 */

import type {Shape} from '../shapes/Shape.js';
import type {NodeShapeData} from '../shapes/nodeShapeData.js';
import {fromWire, isNodeShapeWire, type NodeShapeWire} from '../shapes/nodeShapeWire.js';
import {getNodeShapeUri} from '../shapes/SHACL.js';
import {warnOnReservedPropertyLabel} from '../queries/reservedQueryNames.js';
import {getRegisteredShapeClass} from './ShapeClass.js';
import {inheritDataOnlyConstraints} from '../shapes/tightenOnly.js';
// Registers PathNode and PathList (PathNode imports PathList), OntologySync and the graph-record
// shapes, built-ins that are not part of the metamodel Package.ts registers.
import '../shapes/PathNode.js';
import '../shapes/OntologySync.js';
import '../shapes/NamedGraph.js';
import {assertSafeShapePaths} from '../paths/propertyPathSafety.js';

export {
  withShapeCatalog,
  getActiveShapeCatalog,
  catalogOf,
  shapeCatalogKey,
} from './ShapeClass.js';

/**
 * Core's own shapes, which every catalog holds from core's code, with their classes.
 *
 * `syncShapes` writes them into a dataset like any package's shapes, but a catalog ignores
 * those rows: inside a catalog the built-ins resolve from code. Data-only shapes depend
 * on them: a property shape's `type` points at `Shape`, and the shape metamodel itself
 * (`NodeShape`, `PropertyShape`, their `sh:in` lists and complex paths) is how a shape
 * sync reads and writes shapes.
 */
const BUILT_IN_NAMES = [
  'Shape',
  'NodeShape',
  'PropertyShape',
  'List',
  'PathNode',
  'PathList',
  'PropertyGroup',
  'OntologySync',
  'NamedGraph',
  'OntologyGraph',
  'ShapesGraph',
  'ComponentsGraph',
  'DraftGraph',
];

/** The IRIs of core's built-in shapes, which every catalog holds. */
export function builtInShapeIris(): string[] {
  return BUILT_IN_NAMES.map((name) => getNodeShapeUri('@_linked/core', name));
}

export class ShapeCatalog {
  /** For log lines only, e.g. `"<projectId>#<branch>"`. */
  readonly name?: string;
  /**
   * Every shape the catalog holds, its own and core's built-ins, by IRI. Read by the
   * registry accessors. A plain field rather than a private one, so a catalog built by
   * one copy of core is readable by another.
   * @internal
   */
  readonly nodeShapes: ReadonlyMap<string, NodeShapeData>;
  /** Core's built-in classes by IRI — the only classes a catalog holds. @internal */
  readonly shapeClasses: ReadonlyMap<string, typeof Shape>;

  private constructor(
    nodeShapes: Map<string, NodeShapeData>,
    shapeClasses: Map<string, typeof Shape>,
    name?: string,
  ) {
    this.nodeShapes = nodeShapes;
    this.shapeClasses = shapeClasses;
    if (name !== undefined) this.name = name;
    Object.freeze(this);
  }

  /**
   * Build a catalog from shape metadata or its wire form. Wires are converted as
   * `registerRuntimeShape` converts them (`fromWire`, the reserved-label warning). Unlike the
   * global registry, a row for an IRI that has a compiled class elsewhere is kept: inside a
   * catalog the data is the authority.
   *
   * Core's built-in shapes always come from core's code, with their classes. `syncShapes`
   * writes them into datasets too, but a row for one of their IRIs is ignored here: the
   * metamodel (its cascades, its routing pins) must not depend on how faithfully a catalog was
   * read, or on which core version last synced the dataset.
   */
  static from(
    shapes:
      | Iterable<NodeShapeData | NodeShapeWire>
      | Record<string, NodeShapeData | NodeShapeWire>,
    options?: {name?: string},
  ): ShapeCatalog {
    const list: Iterable<NodeShapeData | NodeShapeWire> =
      shapes && typeof (shapes as Iterable<unknown>)[Symbol.iterator] === 'function'
        ? (shapes as Iterable<NodeShapeData | NodeShapeWire>)
        : Object.values(shapes as Record<string, NodeShapeData | NodeShapeWire>);

    const nodeShapes = new Map<string, NodeShapeData>();
    const shapeClasses = new Map<string, typeof Shape>();
    for (const iri of builtInShapeIris()) {
      const shapeClass = getRegisteredShapeClass(iri);
      if (!shapeClass?.shape) continue;
      shapeClasses.set(iri, shapeClass);
      nodeShapes.set(iri, shapeClass.shape);
    }
    for (const shape of list) {
      if (!shape?.id || shapeClasses.has(shape.id)) continue;
      // `fromWire` checks the paths of a wire shape; shape data is checked here.
      const isWire = isNodeShapeWire(shape);
      const data = isWire ? fromWire(shape) : (shape as NodeShapeData);
      if (!isWire) assertSafeShapePaths(data);
      for (const ps of data.propertyShapes ?? []) {
        warnOnReservedPropertyLabel(ps.label, data.label, data.id);
      }
      nodeShapes.set(data.id, data);
    }
    inheritCatalogOverrides(nodeShapes, shapeClasses);
    return new ShapeCatalog(nodeShapes, shapeClasses, options?.name);
  }

  /** How many shapes the catalog holds, core's built-ins included. */
  get size(): number {
    return this.nodeShapes.size;
  }

  get(iri: string): NodeShapeData | undefined {
    return this.nodeShapes.get(iri);
  }

  has(iri: string): boolean {
    return this.nodeShapes.has(iri);
  }

  /** Every shape the catalog holds, core's built-ins included. */
  values(): IterableIterator<NodeShapeData> {
    return this.nodeShapes.values() as IterableIterator<NodeShapeData>;
  }
}

/**
 * Give every override of a catalog's data shapes what it inherits and does not state, as
 * `registerRuntimeShape` does: a shape is stored as declared, so its overrides hold only what they
 * declare. Parents first, so an inherited override already holds what it inherits. The chain is
 * followed through the catalog's own rows (its built-ins included), by `extends`.
 */
function inheritCatalogOverrides(
  nodeShapes: Map<string, NodeShapeData>,
  shapeClasses: Map<string, typeof Shape>,
): void {
  const done = new Set<string>(shapeClasses.keys());
  const chainOf = (shape: NodeShapeData): NodeShapeData[] => {
    const chain: NodeShapeData[] = [];
    const seen = new Set([shape.id]);
    let parentId = shape.extends?.id;
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId);
      const parent = nodeShapes.get(parentId);
      if (!parent) break;
      chain.push(parent);
      parentId = parent.extends?.id;
    }
    return chain;
  };
  const visit = (shape: NodeShapeData): void => {
    if (done.has(shape.id)) return;
    done.add(shape.id);
    const chain = chainOf(shape);
    if (!chain.length) return;
    visit(chain[0]);
    inheritDataOnlyConstraints(shape, chain);
  };
  for (const shape of nodeShapes.values()) visit(shape);
}
