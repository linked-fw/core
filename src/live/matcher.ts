/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */
import type {MutationEffects, QueryDependencies} from '../queries/queryDependencies.js';
import {
  getActiveShapeCatalog,
  getSubShapes,
  getSuperShapes,
  withShapeCatalog,
} from '../utils/ShapeClass.js';
import type {ShapeCatalog} from '../utils/ShapeCatalog.js';
import {serverContextStandIns} from '../queries/QueryContext.js';
import {graphs} from '../ontologies/graphs.js';
import type {Instance, Template} from './LiveQueryStore.js';

/** The indexes the matcher reads. Maintained by the store. */
export type LiveIndexes = {
  templatesByProp: Map<string, Set<Template>>;
  templatesByShape: Map<string, Set<Template>>;
  instancesById: Map<string, Set<Instance>>;
  depsOf(template: Template): QueryDependencies;
};

/**
 * Which live instances a change can have affected.
 *
 * Precise where it is cheap, conservative where it is not:
 * 1. A change with known ids reaches the instances that mention those ids and
 *    read one of the written predicates on a projected node (`narrow`), and those
 *    about a server context whose node the client does not know.
 * 2. A written predicate that a template filters, sorts or reads on hidden
 *    nodes (`filter ∪ hidden`) reaches every instance of that template —
 *    membership or order may have changed for nodes no result mentions.
 * 3. A change with unknown ids (bulk update/delete) reaches every instance of
 *    every template reading a written predicate.
 * 4. A membership change (create/upsert/delete of a shape) reaches the unbound
 *    instances of templates that scan or traverse that shape or a related one
 *    in the class hierarchy; a delete also reaches every instance that mentions
 *    a deleted id and the bound instances of those templates (a traversal into
 *    the deleted shape may hide the id, e.g. `size()`).
 * 5. Templates with `reactive: false` are never selected.
 *
 * Rules 1–3 are scoped by shape: a predicate written on a node of shape S can
 * only change nodes of S or of a related shape in its class hierarchy, so a
 * template that neither scans nor traverses any of those shapes is skipped.
 * This is what keeps a `Team` rename away from a `Person` list sorted by the
 * same `schema:name` predicate.
 *
 * Every rule is also scoped by graph: when the change's graph and the graphs a
 * template reads are both known (`MutationEffects.graph`,
 * `QueryDependencies.graphs`), a template that does not read that graph is
 * skipped. A template reading a name the store resolves (`graphs.union`,
 * `graphs.allOntologies`, `graphs.allShapes`) reads any graph.
 */
export function selectInstances(
  index: LiveIndexes,
  e: MutationEffects,
  within?: {catalog: ShapeCatalog | undefined},
): Set<Instance> {
  // With `within`, only that catalog's templates match, and shapes expand in it.
  if (within && within.catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(within.catalog, () => selectInstances(index, e, within));
  }
  const out = new Set<Instance>();
  const inCatalog = (t: Template) => !within || t.catalog === within.catalog;
  const add = (inst: Instance) => {
    if (inst.template.reactive && inCatalog(inst.template)) out.add(inst);
  };
  const addAll = (t: Template) => {
    if (!t.reactive || !inCatalog(t)) return;
    for (const inst of t.instances.values()) out.add(inst);
  };

  // Shapes whose nodes this change can have touched, in the graph it wrote.
  const scope = expandShapes([e.shape, ...e.membership]);
  const readsGraph = (t: Template) => readsWrittenGraph(index.depsOf(t).graphs, e.graph);
  const inScope = (t: Template) => intersects(index.depsOf(t).shapes, scope) && readsGraph(t);

  // Templates reading any written predicate, within the shape scope.
  const byProp = new Set<Template>();
  for (const p of e.props) {
    for (const t of index.templatesByProp.get(p) ?? []) if (inScope(t)) byProp.add(t);
  }

  // Rule 1 — narrow by id.
  if (e.ids) {
    for (const id of e.ids) {
      for (const inst of index.instancesById.get(id) ?? []) {
        if (!readsGraph(inst.template)) continue;
        if (e.op === 'delete' || (byProp.has(inst.template) && intersects(index.depsOf(inst.template).narrow, e.props))) {
          add(inst);
        }
      }
    }
    // An instance about a server context does not say which node it is about, unless its answer does.
    for (const id of serverContextStandIns()) {
      for (const inst of index.instancesById.get(id) ?? []) {
        const known = inst.params.subject === id && !!(inst.state.data as {id?: string} | null | undefined)?.id;
        if (!known && byProp.has(inst.template) && intersects(index.depsOf(inst.template).narrow, e.props)) add(inst);
      }
    }
  }

  // Rules 2 and 3 — template-wide.
  for (const t of byProp) {
    const deps = index.depsOf(t);
    const wide = intersects(deps.filter, e.props) || intersects(deps.hidden, e.props);
    if (wide || (!e.ids && intersects(deps.narrow, e.props))) addAll(t);
  }

  // Rule 4 — membership.
  if (e.membership.size) {
    for (const shape of expandShapes(e.membership)) {
      for (const t of index.templatesByShape.get(shape) ?? []) {
        if (!readsGraph(t)) continue;
        if (e.op === 'delete') {
          addAll(t);
        } else if (t.reactive && inCatalog(t)) {
          for (const inst of t.instances.values()) if (isUnbound(index, inst)) out.add(inst);
        }
      }
    }
  }

  return out;
}

/**
 * Whether an instance scans its whole shape (so a create can add to it). For a
 * select the subject is an instance param; count and ask builders carry it in
 * their spec, so their template dependencies decide.
 */
export function isUnbound(index: LiveIndexes, inst: Instance): boolean {
  if (inst.template.kind === 'select') {
    return !(inst.params.subject || inst.params.contextName || inst.params.subjects);
  }
  return index.depsOf(inst.template).unbound;
}

/** Names a store resolves to graphs at read time: a template reading one may read any graph. */
const STORE_RESOLVED_GRAPHS: ReadonlySet<string> = new Set([
  graphs.union,
  graphs.allOntologies,
  graphs.allShapes,
]);

/**
 * Whether a template reading `read` can see a change written to `written`: unknown on either side
 * (no routing, no `.into()`, no `.from()`) means yes, as does a name the store resolves.
 */
export function readsWrittenGraph(read: Set<string> | undefined, written: string | undefined): boolean {
  if (!read || written === undefined) return true;
  if (read.has(written)) return true;
  for (const name of read) if (STORE_RESOLVED_GRAPHS.has(name)) return true;
  return false;
}

/** A set of shape IRIs plus every ancestor and descendant shape of each. */
export function expandShapes(shapes: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const s of shapes) {
    out.add(s);
    for (const sup of getSuperShapes(s)) out.add(sup.id);
    for (const sub of getSubShapes(s)) out.add(sub.id);
  }
  return out;
}

export function intersects(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const v of small) if (large.has(v)) return true;
  return false;
}
