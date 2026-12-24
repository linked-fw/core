/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * The last step before a plan becomes text: write it the way a store that declares
 * `defaultGraphName`, `typeChecks: 'hierarchy'` or `unionGraph` (`SparqlOptions`) reads it.
 * Everything before this step means the default graph by a pattern outside `GRAPH`, and the
 * instances of a class by `?x a <C>`; here both are written out. A plan for a store that declares
 * none of them is not touched.
 *
 * **The default graph.** A pattern outside `GRAPH` goes in `GRAPH <defaultGraphName> { … }`, whole
 * when it can. A pattern that may match nothing and still give a solution (the bare OPTIONALs of an
 * upsert) gets its `GRAPH` inside, since `GRAPH <g> { OPTIONAL { … } }` gives none while `<g>` does
 * not exist. `WITH` is not written: it would also scope what is outside `GRAPH`.
 *
 * **The union.** `GRAPH <graphs.union> { … }` loses its `GRAPH`.
 *
 * **Type checks.** A triple marked `instanceOf` in graph `g` is the stored type in `g`, and the
 * hierarchy outside every `GRAPH`: `GRAPH g { ?x a ?t } ?t rdfs:subClassOf* <C>` (zero steps give `C`
 * itself). Any other `rdf:type` triple reads what is stored and stays as it is. A node with two
 * matching types would be two solutions, so the check is written as one of:
 *
 * - `FILTER(EXISTS { … })`, where the patterns of the same group bind `?x` (and the graph variable);
 * - the same after `VALUES ?x { … }`, where the group's filter names the nodes (`?x = <id>`);
 * - `{ SELECT DISTINCT ?x WHERE { … } }`, where the check is what finds `?x`;
 * - the two patterns as they are inside EXISTS and MINUS, where a repeated solution changes nothing.
 *
 * **Graph variables.** With `graphVariables: 'named-graphs'`, a `GRAPH ?g { … }` that may range over
 * the default graph becomes `{ GRAPH ?g { … } FILTER(?g != <default>) } UNION { VALUES ?g { <default> }
 * GRAPH <default> { … } }`. The filter is for a store that does match it when the variable is bound.
 *
 * With `hierarchyGraphs`, or without `defaultGraphName`, the hierarchy is read in parts: `{ VALUES
 * ?t { <C> } } UNION { GRAPH <a> { ?t rdfs:subClassOf+ <C> } } UNION { GRAPH <b> { … } }` (without
 * `hierarchyGraphs` the second part is the pattern outside `GRAPH`, and there is no third). The class
 * itself has its own part, since zero steps in `GRAPH <a>` match only what `<a>` names, and a class
 * without subclasses or superclasses need not be in the hierarchy at all.
 *
 * A check for several classes has these parts for each of them, not a variable for the class: the
 * filter or `VALUES` that limits the plan's own variable is left out. Where a chain below `<C>` goes
 * from one of the graphs into another (`chainClasses`), there may be many classes to lead to, and the
 * path leads to `?in` with `FILTER(!(?in NOT IN (<C>, …)))` instead. Written that way so a store follows
 * the hierarchy up from each stored type, a few steps, and then compares: Jena takes `VALUES` and a
 * plain `IN` apart into one path per class.
 */
import type {
  SparqlAlgebraNode,
  SparqlAskPlan,
  SparqlBGP,
  SparqlDeleteInsertPlan,
  SparqlDeleteWherePlan,
  SparqlExpression,
  SparqlGraphTriples,
  SparqlInsertDataPlan,
  SparqlSelectPlan,
  SparqlTerm,
  SparqlTriple,
} from './SparqlAlgebra.js';
import type {SparqlOptions} from './sparqlUtils.js';
import {assertSafeIri} from './sparqlUtils.js';
import {graphs} from '../ontologies/graphs.js';
import {rdfs} from '../ontologies/rdfs.js';
import {pathExprToSparql} from '../paths/pathExprToSparql.js';

/** Whether the store of `options` needs its plans rewritten (see the module comment). */
export function hasStoreForm(options: SparqlOptions | undefined): options is SparqlOptions {
  return !!options && (!!options.defaultGraphName || options.typeChecks === 'hierarchy' || !!options.unionGraph);
}

const subClassPath = (steps: 'zeroOrMore' | 'oneOrMore'): SparqlTerm => ({
  kind: 'path',
  value: pathExprToSparql(steps === 'oneOrMore' ? {oneOrMore: {id: rdfs.subClassOf.id}} : {zeroOrMore: {id: rdfs.subClassOf.id}}),
  uris: [rdfs.subClassOf.id],
});

/**
 * The graphs the hierarchy is read from, each on its own: `hierarchyGraphs`, or the default graph
 * (`undefined`) where a pattern outside `GRAPH` reads only that. `null`: one pattern outside `GRAPH`
 * reads every graph, the stored types with them.
 */
const hierarchyParts = (options: SparqlOptions | undefined): readonly (string | undefined)[] | null =>
  options?.hierarchyGraphs?.length ? options.hierarchyGraphs : options?.defaultGraphName ? null : [undefined];

/**
 * The text of `typed` (a pattern binding `?<stored>` to stored types, its `GRAPH` included) with the
 * classes above them as `target`, for the queries written as text. `target` is a variable or `<C>`.
 * With several `SparqlOptions.hierarchyGraphs` a class found in two of them is two solutions; a variable
 * `target` is bound to the stored type and the classes a chain within one of them reaches
 * (`withChainedClasses` adds the rest).
 */
export function throughHierarchy(typed: string, stored: string, target: string, options?: SparqlOptions): string {
  const chained = target.startsWith('<') ? (options?.chainClasses?.(target.slice(1, -1)) ?? []) : [];
  const above = (steps: '*' | '+') => `?${stored} <${rdfs.subClassOf.id}>${steps} ${chained.length ? `?${stored}_in` : target}`;
  const parts = hierarchyParts(options);
  if (!parts) return `${typed} ${above('*')}`;
  parts.forEach((name) => name !== undefined && assertSafeIri(name));
  chained.forEach(assertSafeIri);
  const targets = chained.length ? ` FILTER(!(?${stored}_in NOT IN (${[target, ...chained.map((c) => `<${c}>`)].join(', ')})))` : '';
  const higher = parts.map((name) => `{ ${name === undefined ? above('+') : `GRAPH <${name}> { ${above('+')} }`} }`).join(' UNION ');
  return target.startsWith('<')
    ? `${typed} { VALUES ?${stored} { ${target} } } UNION ${targets ? `{ ${higher}${targets} }` : higher}`
    : `{ ${typed} BIND(?${stored} AS ${target}) } UNION { ${typed} ${higher} }`;
}

/**
 * `found`, the classes above a node's stored types as {@link throughHierarchy} answers them, with
 * those of `classes` that only a chain through several graphs reaches.
 */
export function withChainedClasses(found: ReadonlySet<string>, classes: Iterable<string>, options: SparqlOptions | undefined): Set<string> {
  const out = new Set(found);
  for (const c of classes) if (options?.chainClasses?.(c).some((chained) => found.has(chained))) out.add(c);
  return out;
}

const EMPTY: SparqlBGP = {type: 'bgp', triples: []};

/** The graph a pattern is matched in; `null`: outside `GRAPH`. */
type GraphRef = {iri: string} | {variable: string} | null;

/** One group graph pattern (`{ … }`), in which a FILTER sees every pattern beside it. */
type Group = {
  /** Variables every solution of the group binds, a type check not counted until it is written. */
  bound: Set<string>;
  /** The IRIs the group's filters allow for a variable. */
  pins: Map<string, string[]>;
  /** The graphs a graph variable ranges over (`VALUES`). */
  values: Map<string, string[]>;
  /** Whether a repeated solution changes nothing (inside EXISTS and MINUS). */
  repeats: boolean;
};

class StoreForm {
  private readonly used: Set<string>;
  /** The variables that stand for one of several classes in a type check. */
  private readonly classVariables = new Set<string>();
  readonly defaultRef: GraphRef;

  constructor(plan: unknown, private readonly options: SparqlOptions) {
    this.used = variableNames(plan);
    some(plan, (v) => {
      if (isTriple(v) && this.isTypeCheck(v) && v.object.kind === 'variable') this.classVariables.add(v.object.name);
      return false;
    });
    this.defaultRef = options.defaultGraphName ? {iri: options.defaultGraphName} : null;
  }

  /** `node`, a whole group, matched in `ref`. `graphIn`: a graph variable bound beside it. */
  group(node: SparqlAlgebraNode, ref: GraphRef, graphIn?: {variable: string; graphs: string[]}): SparqlAlgebraNode {
    const group = this.open(node, ref, {
      pins: new Map(),
      values: new Map(graphIn ? [[graphIn.variable, graphIn.graphs]] : []),
      repeats: false,
    });
    if (graphIn) group.bound.add(graphIn.variable);
    return this.place(node, ref, group);
  }

  expression(expr: SparqlExpression, ref: GraphRef): SparqlExpression {
    return this.placeExpression(expr, ref, {bound: new Set(), pins: new Map(), values: new Map(), repeats: false});
  }

  hasTypeCheck(value: unknown): boolean {
    return some(value, (v) => isTriple(v) && this.isTypeCheck(v));
  }

  private isTypeCheck(triple: SparqlTriple): triple is SparqlTriple & {instanceOf: readonly string[]} {
    return this.options.typeChecks === 'hierarchy' && !!triple.instanceOf;
  }

  /** `expr` without the lists of a check for several classes, which the check itself compares with. */
  private withoutClassLists(expr: SparqlExpression): SparqlExpression | undefined {
    if (expr.kind === 'in_expr' && expr.value.kind === 'variable_expr' && this.classVariables.has(expr.value.name)) return undefined;
    if (expr.kind !== 'logical_expr' || expr.op !== 'and') return expr;
    const exprs = expr.exprs.flatMap((e) => this.withoutClassLists(e) ?? []);
    return exprs.length > 1 ? {...expr, exprs} : exprs[0];
  }

  private open(node: SparqlAlgebraNode, ref: GraphRef, from: Omit<Group, 'bound'>): Group {
    return {bound: this.boundBy(node, ref), pins: new Map(from.pins), values: new Map(from.values), repeats: from.repeats};
  }

  private place(node: SparqlAlgebraNode, ref: GraphRef, group: Group): SparqlAlgebraNode {
    if (!this.hasTypeCheck(node) && !some(node, isGraphNode) && !matchesEmpty(node)) return inRef(ref, node);
    switch (node.type) {
      case 'bgp':
        return this.placeBgp(node, ref, group);
      case 'join': {
        const left = this.place(node.left, ref, group);
        return join(left, this.place(node.right, ref, group));
      }
      case 'left_join': {
        const left = this.place(node.left, ref, group);
        const inner = this.open(node.right, ref, {pins: new Map(), values: group.values, repeats: group.repeats});
        const right = this.place(node.right, ref, inner);
        return {
          ...node,
          left,
          right,
          ...(node.condition ? {condition: this.placeExpression(node.condition, ref, inner)} : {}),
        };
      }
      case 'filter': {
        for (const [variable, iris] of pinnedBy(node.expression)) group.pins.set(variable, iris);
        const inner = this.place(node.inner, ref, group);
        const expression = this.withoutClassLists(node.expression);
        return expression ? {...node, expression: this.placeExpression(expression, ref, group), inner} : inner;
      }
      case 'extend': {
        const inner = this.place(node.inner, ref, group);
        return {...node, expression: this.placeExpression(node.expression, ref, group), inner};
      }
      case 'union':
        return {
          ...node,
          left: this.place(node.left, ref, this.open(node.left, ref, group)),
          right: this.place(node.right, ref, this.open(node.right, ref, group)),
        };
      case 'minus': {
        const left = this.place(node.left, ref, group);
        const inner = this.open(node.right, ref, {pins: new Map(), values: group.values, repeats: true});
        return {...node, left, right: this.place(node.right, ref, inner)};
      }
      case 'graph': {
        const own: GraphRef =
          node.variable !== undefined
            ? {variable: node.variable}
            : node.iri === graphs.union && this.options.unionGraph
              ? null
              : {iri: node.iri === graphs.default ? (this.options.defaultGraphName ?? node.iri) : node.iri};
        return this.place(node.inner, own, group);
      }
      case 'values':
        if (this.classVariables.has(node.variable)) return EMPTY;
        group.values.set(node.variable, node.iris);
        return node;
      case 'subselect': {
        if (ref && 'variable' in ref) {
          // Its graph variable would have to be projected, which changes what it groups and limits.
          throw new Error('A sub-SELECT with a type check cannot be read in a graph bound to a variable.');
        }
        const inner = this.group(node.inner, ref);
        return {
          ...node,
          inner,
          ...(node.expressions
            ? {expressions: node.expressions.map((e) => ({...e, expression: this.expression(e.expression, ref)}))}
            : {}),
          ...(node.having ? {having: this.expression(node.having, ref)} : {}),
          ...(node.orderBy
            ? {orderBy: node.orderBy.map((o) => ({...o, expression: this.expression(o.expression, ref)}))}
            : {}),
        };
      }
    }
  }

  private placeBgp(bgp: SparqlBGP, ref: GraphRef, group: Group): SparqlAlgebraNode {
    const inline = (t: SparqlTriple) => group.repeats || t.object.kind === 'variable';
    const checks: SparqlTriple[] = bgp.triples.filter((t) => this.isTypeCheck(t));
    const alone = checks.filter((t) => !inline(t));
    let out = this.storedTypes(bgp.triples.filter((t) => !alone.includes(t)), ref);
    const filters: SparqlExpression[] = [];
    for (const check of alone) {
      const node = check.subject.kind === 'variable' ? check.subject.name : undefined;
      const graph = ref && 'variable' in ref ? ref.variable : undefined;
      const free = (variable: string | undefined): variable is string =>
        variable !== undefined && !group.bound.has(variable);
      const pattern = this.storedTypes([check], ref);
      const pins = node !== undefined ? group.pins.get(node) : undefined;
      const pinned: SparqlAlgebraNode[] =
        free(node) && pins ? [{type: 'values', variable: node, iris: pins}] : [];
      if ((!free(node) || pins) && !free(graph)) {
        out = [...pinned, out].reduce(join);
        filters.push({kind: 'exists_expr', negated: false, pattern});
      } else {
        const among = graph !== undefined ? group.values.get(graph) : undefined;
        const ranged: SparqlAlgebraNode[] =
          graph !== undefined && among ? [{type: 'values', variable: graph, iris: among}] : [];
        // First in its group: it finds the nodes the other patterns read.
        out = join(
          {
            type: 'subselect',
            distinct: true,
            projection: [node, graph].filter((v) => v !== undefined),
            inner: [...ranged, ...pinned, pattern].reduce(join),
          },
          out,
        );
      }
      if (node !== undefined) group.bound.add(node);
      if (graph !== undefined) group.bound.add(graph);
    }
    return filters.reduce((inner, expression) => ({type: 'filter', expression, inner}), out);
  }

  /** `triples` in `ref`, each type check as the stored type there and the hierarchy outside. */
  private storedTypes(triples: SparqlTriple[], ref: GraphRef): SparqlAlgebraNode {
    if (triples.length === 0) return EMPTY;
    const above: {type: string; classes: readonly string[]}[] = [];
    const stored = triples.map((triple) => {
      if (!this.isTypeCheck(triple)) return triple;
      const type = this.typeVariable(triple.subject);
      above.push({type, classes: triple.instanceOf});
      return {subject: triple.subject, predicate: triple.predicate, object: {kind: 'variable' as const, name: type}};
    });
    return above.map((check) => this.hierarchy(check)).reduce(join, inRef(ref, {type: 'bgp', triples: stored}));
  }

  /** That `?type` is one of `classes` or below one, where the store holds the hierarchy (`SparqlOptions.hierarchyGraphs`). */
  private hierarchy({type, classes}: {type: string; classes: readonly string[]}): SparqlAlgebraNode {
    const parts = hierarchyParts(this.options);
    const path = (steps: 'zeroOrMore' | 'oneOrMore', object: SparqlTerm): SparqlBGP => ({
      type: 'bgp',
      triples: [{subject: {kind: 'variable', name: type}, predicate: subClassPath(steps), object}],
    });
    const iriOf = (value: string): SparqlTerm => ({kind: 'iri', value});
    if (!parts) return classes.map((c): SparqlAlgebraNode => path('zeroOrMore', iriOf(c))).reduce(union);
    const inEach = (object: SparqlTerm) => parts.map((iri) => inRef(iri === undefined ? null : {iri}, path('oneOrMore', object)));
    const itself: SparqlAlgebraNode = {type: 'values', variable: type, iris: [...classes]};
    const chained = classes.flatMap((c) => this.options.chainClasses?.(c) ?? []);
    if (!chained.length) return [itself, ...classes.flatMap((c) => inEach(iriOf(c)))].reduce(union);
    const variable = this.freeName(`${type}_in`);
    const compared: SparqlExpression = {
      kind: 'not_expr',
      inner: {
        kind: 'in_expr',
        negated: true,
        value: {kind: 'variable_expr', name: variable},
        list: [...new Set([...classes, ...chained])].map((value) => ({kind: 'iri_expr' as const, value})),
      },
    };
    // One filter for all graphs: its list may be long.
    return union(itself, {type: 'filter', expression: compared, inner: inEach({kind: 'variable', name: variable}).reduce(union)});
  }

  private typeVariable(subject: SparqlTerm): string {
    return this.freeName(`type_${subject.kind === 'variable' ? subject.name : 's'}`);
  }

  /** `base`, or it with a number: a name no other pattern uses, since inside EXISTS a shared name would be a constraint. */
  private freeName(base: string): string {
    let name = base;
    for (let n = 2; this.used.has(name); n++) name = `${base}_${n}`;
    this.used.add(name);
    return name;
  }

  private placeExpression(expr: SparqlExpression, ref: GraphRef, group: Group): SparqlExpression {
    const each = (e: SparqlExpression) => this.placeExpression(e, ref, group);
    switch (expr.kind) {
      case 'exists_expr': {
        const inner = this.open(expr.pattern, ref, {pins: new Map(), values: group.values, repeats: true});
        return {...expr, pattern: this.place(expr.pattern, ref, inner)};
      }
      case 'binary_expr':
        return {...expr, left: each(expr.left), right: each(expr.right)};
      case 'logical_expr':
        return {...expr, exprs: expr.exprs.map(each)};
      case 'not_expr':
        return {...expr, inner: each(expr.inner)};
      case 'function_expr':
      case 'aggregate_expr':
        return {...expr, args: expr.args.map(each)};
      case 'in_expr':
        return {...expr, value: each(expr.value), list: expr.list.map(each)};
      default:
        return expr;
    }
  }

  /**
   * The variables every solution of `node` binds, by a pattern worth starting from: a type check
   * does not count (its own form depends on the answer), nor does a pattern that matches every node
   * of a graph (`?s ?p ?o`, a path of zero or more steps).
   */
  private boundBy(node: SparqlAlgebraNode, ref: GraphRef): Set<string> {
    switch (node.type) {
      case 'bgp': {
        const out = new Set<string>();
        for (const triple of node.triples) {
          if (this.isTypeCheck(triple) && triple.object.kind === 'iri') continue;
          if (triple.predicate.kind === 'path' && /[*?]/.test(triple.predicate.value)) continue;
          if (ref && 'variable' in ref) out.add(ref.variable);
          if (triple.predicate.kind === 'variable' && triple.subject.kind !== 'iri' && triple.object.kind !== 'iri') continue;
          for (const term of [triple.subject, triple.object]) if (term.kind === 'variable') out.add(term.name);
        }
        return out;
      }
      case 'join':
        return new Set([...this.boundBy(node.left, ref), ...this.boundBy(node.right, ref)]);
      case 'left_join':
      case 'minus':
        return this.boundBy(node.left, ref);
      case 'filter':
      case 'extend':
        return this.boundBy(node.inner, ref);
      case 'union': {
        const right = this.boundBy(node.right, ref);
        return new Set([...this.boundBy(node.left, ref)].filter((v) => right.has(v)));
      }
      case 'graph':
        return this.boundBy(node.inner, node.variable !== undefined ? {variable: node.variable} : null);
      case 'values':
        return new Set([node.variable]);
      case 'subselect': {
        // A type check in it binds its subject too: the sub-SELECT is written on its own.
        const inner = variablesOfRequired(node.inner);
        return new Set(node.projection.filter((v) => inner.has(v)));
      }
    }
  }
}

/** The default graph's name when a graph variable never binds it (`SparqlOptions.graphVariables`). */
const unboundDefault = (options: SparqlOptions): string | undefined =>
  options.graphVariables === 'named-graphs' ? options.defaultGraphName : undefined;

/** `value` (algebra or expressions of one plan) with its graph variables ranging over the default graph too. */
function overDefaultGraph<T>(value: T, options: SparqlOptions, graphIn?: {variable: string; graphs: string[]}): T {
  const name = unboundDefault(options);
  if (!name) return value;
  // A variable whose graphs are listed, the default graph not among them, needs no second pattern.
  const listed = new Map<string, boolean>(graphIn ? [[graphIn.variable, graphIn.graphs.includes(name)]] : []);
  some(value, (v) => {
    if (isObject(v) && v.type === 'values') {
      const {variable, iris} = v as {variable: string; iris: string[]};
      listed.set(variable, !!listed.get(variable) || iris.includes(name));
    }
    return false;
  });
  const write = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(write);
    if (!isObject(v)) return v;
    const copy = Object.fromEntries(Object.entries(v).map(([key, child]) => [key, write(child)]));
    if (v.type !== 'graph' || typeof v.variable !== 'string' || listed.get(v.variable) === false) return copy;
    const inner = copy.inner as SparqlAlgebraNode;
    const variable = v.variable;
    const differs: SparqlExpression = {
      kind: 'binary_expr',
      op: '!=',
      left: {kind: 'variable_expr', name: variable},
      right: {kind: 'iri_expr', value: name},
    };
    return {
      type: 'union',
      left: {type: 'filter', expression: differs, inner: {type: 'graph', variable, inner}},
      right: join({type: 'values', variable, iris: [name]}, {type: 'graph', iri: name, inner}),
    } satisfies SparqlAlgebraNode;
  };
  return write(value) as T;
}

/** The variables the required triples of `node` name, type checks included. */
function variablesOfRequired(node: SparqlAlgebraNode): Set<string> {
  switch (node.type) {
    case 'bgp':
      return variableNames(node);
    case 'join':
      return new Set([...variablesOfRequired(node.left), ...variablesOfRequired(node.right)]);
    case 'left_join':
    case 'minus':
      return variablesOfRequired(node.left);
    case 'union': {
      const right = variablesOfRequired(node.right);
      return new Set([...variablesOfRequired(node.left)].filter((v) => right.has(v)));
    }
    case 'values':
      return new Set([node.variable]);
    case 'subselect': {
      const inner = variablesOfRequired(node.inner);
      return new Set(node.projection.filter((v) => inner.has(v)));
    }
    default:
      return variablesOfRequired(node.inner);
  }
}

const join = (left: SparqlAlgebraNode, right: SparqlAlgebraNode): SparqlAlgebraNode =>
  left === EMPTY ? right : right === EMPTY ? left : {type: 'join', left, right};

const union = (left: SparqlAlgebraNode, right: SparqlAlgebraNode): SparqlAlgebraNode => ({type: 'union', left, right});

const inRef = (ref: GraphRef, inner: SparqlAlgebraNode): SparqlAlgebraNode =>
  ref ? {type: 'graph', ...ref, inner} : inner;

/** Whether `node` gives a solution when none of its triples match. */
function matchesEmpty(node: SparqlAlgebraNode): boolean {
  switch (node.type) {
    case 'bgp':
      return node.triples.length === 0;
    case 'join':
      return matchesEmpty(node.left) && matchesEmpty(node.right);
    case 'left_join':
    case 'minus':
      return matchesEmpty(node.left);
    case 'union':
      return matchesEmpty(node.left) || matchesEmpty(node.right);
    case 'filter':
    case 'extend':
    case 'graph':
      return matchesEmpty(node.inner);
    case 'values':
    case 'subselect':
      return true;
  }
}

/** The variables a filter allows only listed IRIs for: `?x = <a>`, `?x IN (<a>, <b>)`, under AND. */
function pinnedBy(expr: SparqlExpression): Array<[string, string[]]> {
  if (expr.kind === 'logical_expr') return expr.op === 'and' ? expr.exprs.flatMap(pinnedBy) : [];
  if (expr.kind === 'binary_expr' && expr.op === '=') {
    const [a, b] = expr.left.kind === 'iri_expr' ? [expr.right, expr.left] : [expr.left, expr.right];
    return a.kind === 'variable_expr' && b.kind === 'iri_expr' ? [[a.name, [b.value]]] : [];
  }
  if (expr.kind === 'in_expr' && !expr.negated && expr.value.kind === 'variable_expr' && expr.list.length > 0) {
    const iris = expr.list.flatMap((e) => (e.kind === 'iri_expr' ? [e.value] : []));
    return iris.length === expr.list.length ? [[expr.value.name, [...new Set(iris)]]] : [];
  }
  return [];
}

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';

const isTriple = (value: unknown): value is SparqlTriple =>
  isObject(value) && 'subject' in value && 'predicate' in value && 'object' in value;

const isGraphNode = (value: unknown): boolean => isObject(value) && value.type === 'graph';

/** Whether `test` holds for `value` or anything in it (algebra, expressions, triples). */
function some(value: unknown, test: (value: unknown) => boolean): boolean {
  return isObject(value) && (test(value) || Object.values(value).some((v) => some(v, test)));
}

/** Every variable name in `value`, however it is written. */
function variableNames(value: unknown, into = new Set<string>()): Set<string> {
  if (!isObject(value)) return into;
  for (const key of ['name', 'variable', 'alias'] as const) {
    const name = value[key];
    if (typeof name === 'string') into.add(name);
  }
  if (Array.isArray(value.projection)) for (const v of value.projection) if (typeof v === 'string') into.add(v);
  for (const child of Object.values(value)) variableNames(child, into);
  return into;
}

/** A select plan as the store of `options` reads it (see the module comment). */
export function selectPlanForStore(plan: SparqlSelectPlan, options: SparqlOptions): SparqlSelectPlan {
  const form = new StoreForm(plan, options);
  const expression = <T extends SparqlExpression>(e: T): T => form.expression(e, form.defaultRef) as T;
  const written = {
    algebra: form.group(plan.algebra, form.defaultRef),
    projection: plan.projection.map((item) => {
      if (item.kind === 'variable') return item;
      return item.kind === 'aggregate'
        ? {...item, expression: expression(item.expression)}
        : {...item, expression: expression(item.expression)};
    }),
    ...(plan.having ? {having: expression(plan.having)} : {}),
    ...(plan.orderBy ? {orderBy: plan.orderBy.map((o) => ({...o, expression: expression(o.expression)}))} : {}),
  };
  // A dataset clause lists named graphs only.
  return {...plan, ...(plan.dataset ? written : overDefaultGraph(written, options))};
}

/** An ask plan as the store of `options` reads it. */
export function askPlanForStore(plan: SparqlAskPlan, options: SparqlOptions): SparqlAskPlan {
  const form = new StoreForm(plan, options);
  const algebra = form.group(plan.algebra, form.defaultRef);
  return {...plan, algebra: plan.dataset ? algebra : overDefaultGraph(algebra, options)};
}

function namedBlocks(blocks: SparqlGraphTriples[] | undefined, options: SparqlOptions): SparqlGraphTriples[] | undefined {
  const name = options.defaultGraphName;
  return name ? blocks?.map((b) => (b.graph === graphs.default ? {...b, graph: name} : b)) : blocks;
}

/** An `INSERT DATA` plan with the default graph named. */
export function insertDataPlanForStore(plan: SparqlInsertDataPlan, options: SparqlOptions): SparqlInsertDataPlan {
  return {...plan, graph: plan.graph ?? options.defaultGraphName, elsewhere: namedBlocks(plan.elsewhere, options)};
}

/** A `DELETE WHERE` plan with the default graph named (its pattern is its template: no type check). */
export function deleteWherePlanForStore(plan: SparqlDeleteWherePlan, options: SparqlOptions): SparqlDeleteWherePlan {
  return {...plan, graph: plan.graph ?? options.defaultGraphName};
}

/**
 * A DELETE/INSERT plan with its graph written as `GRAPH` in the templates (`templateGraph`) and in
 * the WHERE. A plan that runs in the graph holding its subject (`graphIn`) keeps its lookup; with a
 * type check to write outside `GRAPH`, its WHERE names the graph variable itself (`placed`).
 */
export function deleteInsertPlanForStore(plan: SparqlDeleteInsertPlan, options: SparqlOptions): SparqlDeleteInsertPlan {
  const form = new StoreForm(plan, options);
  const {graph, graphIn, ...rest} = plan;
  const insertElsewhere = namedBlocks(plan.insertElsewhere, options);
  if (graphIn) {
    return {
      ...rest,
      insertElsewhere,
      ...(form.hasTypeCheck(plan.whereAlgebra) || unboundDefault(options)
        ? {
            whereAlgebra: overDefaultGraph(form.group(plan.whereAlgebra, {variable: graphIn.variable}, graphIn), options, graphIn),
            graphIn: {...graphIn, placed: true as const, ...(unboundDefault(options) ? {unboundDefault: unboundDefault(options)} : {})},
          }
        : {graphIn}),
    };
  }
  const templateGraph = graph ?? options.defaultGraphName;
  return {
    ...rest,
    insertElsewhere,
    ...(templateGraph ? {templateGraph} : {}),
    whereAlgebra: overDefaultGraph(form.group(plan.whereAlgebra, templateGraph ? {iri: templateGraph} : null), options),
  };
}
