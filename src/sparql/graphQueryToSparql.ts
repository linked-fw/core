/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Graph queries as SPARQL: one update request per graph query, so the graph's body and its
 * registry record change in one transaction.
 *
 * Bodies are parsed with N3.js and re-serialised as N-Triples before they enter the request, so
 * no text a caller sent reaches the update unparsed. N3.js is imported on demand (server only),
 * so a browser bundle that reaches this module never loads it.
 *
 * A patch's delete body may hold blank nodes (a shape's complex `sh:path`): each blank-node
 * structure, with the IRI subject it hangs off, is deleted as a pattern, and the insert body adds
 * the new one (the patch unit is the subject's concise bounded description).
 */
import type {GraphContent, GraphQuery} from '../queries/IntermediateRepresentation.js';
import {
  dcterms,
  getGraphRecordClass,
  graphContentHash,
  graphRecordFieldValues,
  isGraphRecordNode,
  type GraphRecordValue,
} from '../queries/graphRecords.js';
import {graphs} from '../ontologies/graphs.js';
import {coreOntology} from '../ontologies/linked-core.js';
import {sd} from '../ontologies/sd.js';
import {xsd} from '../ontologies/xsd.js';
import {assertSafeIri, escapeSparqlString, type SparqlOptions} from './sparqlUtils.js';
import {throughHierarchy} from './storeForm.js';

type N3Term = {termType: string; value: string; datatype?: N3Term; language?: string};
type N3Quad = {subject: N3Term; predicate: N3Term; object: N3Term; graph: N3Term};
type N3Module = {
  Parser: new (options: {format: string}) => {parse(text: string): N3Quad[]};
  Writer: new (options: {format: string}) => {quadsToString(quads: N3Quad[]): string};
};

let n3Module: Promise<N3Module> | undefined;
function loadN3(): Promise<N3Module> {
  n3Module ??= import('n3').then(
    (mod) => ((mod as unknown as {default?: N3Module}).default ?? mod) as unknown as N3Module,
  );
  return n3Module;
}

/** A scheme, then anything: N3.js leaves a relative IRI relative when there is no base. */
const ABSOLUTE_IRI = /^[A-Za-z][A-Za-z0-9+.-]*:/;

const PARSER_FORMATS: Record<GraphContent['mediaType'], string> = {
  'text/turtle': 'Turtle',
  'application/n-triples': 'N-Triples',
};

/** Parse a graph body and check every term: no graph names, no relative IRIs. */
async function parseGraphContent(content: GraphContent): Promise<{n3: N3Module; quads: N3Quad[]}> {
  const format = PARSER_FORMATS[content.mediaType];
  if (!format) throw new Error(`Unsupported graph content type ${JSON.stringify(content.mediaType)}.`);
  const n3 = await loadN3();
  let quads: N3Quad[];
  try {
    quads = new n3.Parser({format}).parse(content.text);
  } catch (err) {
    throw new Error(`The graph content is not valid ${format}: ${(err as Error).message}`);
  }
  for (const quad of quads) {
    if (quad.graph.termType !== 'DefaultGraph') {
      throw new Error('Graph content holds triples, not quads: it names no graph.');
    }
    for (const term of [quad.subject, quad.predicate, quad.object, quad.object.datatype]) {
      if (term?.termType === 'NamedNode') {
        assertSafeIri(term.value);
        if (!ABSOLUTE_IRI.test(term.value)) {
          throw new Error(`The graph content has a relative IRI <${term.value}>; use absolute IRIs.`);
        }
      }
    }
  }
  return {n3, quads};
}

/**
 * A graph body as N-Triples lines, ready to sit inside `INSERT DATA { GRAPH <g> { … } }`.
 * Refuses a body that names a graph, has a relative IRI, or (with `noBlankNodes`) a blank node.
 */
export async function graphContentToNTriples(
  content: GraphContent,
  options: {noBlankNodes?: string} = {},
): Promise<string> {
  const {n3, quads} = await parseGraphContent(content);
  if (options.noBlankNodes) {
    for (const quad of quads) {
      if (quad.subject.termType === 'BlankNode' || quad.object.termType === 'BlankNode') {
        throw new Error(options.noBlankNodes);
      }
    }
  }
  return quads.length ? new n3.Writer({format: 'N-Triples'}).quadsToString(quads) : '';
}

/** A term of a delete pattern: blank nodes become the pattern's variables. */
function patternTerm(term: N3Term, variables: Map<string, string>): string {
  switch (term.termType) {
    case 'NamedNode':
      return `<${term.value}>`;
    case 'BlankNode': {
      let name = variables.get(term.value);
      if (!name) variables.set(term.value, (name = `?b${variables.size}`));
      return name;
    }
    case 'Literal': {
      const text = `"${escapeSparqlString(term.value)}"`;
      if (term.language) return `${text}@${term.language}`;
      return term.datatype ? `${text}^^<${term.datatype.value}>` : text;
    }
    default:
      throw new Error(`A graph patch cannot hold a ${term.termType} term.`);
  }
}

/** One blank-node structure to delete: its triples with blank nodes as variables. */
export type GraphDeletePattern = {triples: string; variables: string[]};

/**
 * Split a patch's delete body into its ground triples (N-Triples, for `DELETE DATA`) and one
 * pattern per blank-node structure. A structure is a triple `<s> <p> _:b` with an IRI subject,
 * plus the statements of `_:b` and, recursively, of every blank node under it (the subject's
 * concise bounded description below that triple). SPARQL's `DELETE DATA` cannot name a blank
 * node, so a store deletes each structure as a pattern through its IRI subject.
 *
 * Refused: a blank node that is the object of more than one triple, and a blank node no IRI
 * subject reaches (every blank-node structure hangs off exactly one IRI subject).
 */
async function deleteBodies(content: GraphContent): Promise<{ground: string; patterns: GraphDeletePattern[]}> {
  const {n3, quads} = await parseGraphContent(content);
  const parents = new Map<string, number>();
  const bySubject = new Map<string, N3Quad[]>();
  for (const quad of quads) {
    if (quad.object.termType === 'BlankNode') {
      parents.set(quad.object.value, (parents.get(quad.object.value) ?? 0) + 1);
    }
    if (quad.subject.termType === 'BlankNode') {
      const list = bySubject.get(quad.subject.value) ?? [];
      list.push(quad);
      bySubject.set(quad.subject.value, list);
    }
  }
  for (const count of parents.values()) {
    if (count > 1) {
      throw new Error(
        'A patch cannot delete a blank node that is the object of more than one triple: each ' +
          'blank-node structure hangs off exactly one IRI subject.',
      );
    }
  }
  const ground: N3Quad[] = [];
  const patterns: GraphDeletePattern[] = [];
  const reached = new Set<string>();
  for (const quad of quads) {
    if (quad.subject.termType === 'BlankNode') continue;
    if (quad.object.termType !== 'BlankNode') {
      ground.push(quad);
      continue;
    }
    const variables = new Map<string, string>();
    const lines: string[] = [];
    const add = (q: N3Quad) =>
      lines.push(
        `${patternTerm(q.subject, variables)} ${patternTerm(q.predicate, variables)} ${patternTerm(q.object, variables)} .`,
      );
    add(quad);
    const queue = [quad.object.value];
    while (queue.length) {
      const label = queue.shift()!;
      reached.add(label);
      for (const q of bySubject.get(label) ?? []) {
        add(q);
        if (q.object.termType === 'BlankNode') queue.push(q.object.value);
      }
    }
    patterns.push({triples: lines.join(' '), variables: [...variables.values()]});
  }
  for (const label of bySubject.keys()) {
    if (!reached.has(label)) {
      throw new Error(
        'A patch cannot delete a blank node that no IRI subject reaches: send the statements ' +
          'that link it to its IRI subject too.',
      );
    }
  }
  return {
    ground: ground.length ? new n3.Writer({format: 'N-Triples'}).quadsToString(ground) : '',
    patterns,
  };
}

/** The parsed bodies a graph query's update needs, as N-Triples (and delete patterns). */
export type GraphQueryBodies = {
  content?: string;
  insert?: string;
  delete?: string;
  /** The blank-node structures of the patch's delete body, deleted as patterns. */
  deletePatterns?: GraphDeletePattern[];
};

/** Parse and re-serialise every body `query` carries. */
export async function graphQueryBodies(query: GraphQuery): Promise<GraphQueryBodies> {
  const bodies: GraphQueryBodies = {};
  if (query.content) bodies.content = await graphContentToNTriples(query.content);
  if (query.patch?.insert) bodies.insert = await graphContentToNTriples(query.patch.insert);
  if (query.patch?.delete) {
    const {ground, patterns} = await deleteBodies(query.patch.delete);
    if (ground) bodies.delete = ground;
    if (patterns.length) bodies.deletePatterns = patterns;
  }
  return bodies;
}

const iri = (value: string): string => {
  assertSafeIri(value);
  return `<${value}>`;
};
/** A record value as a SPARQL term: `<iri>` for a node, a typed literal otherwise. */
const recordTerm = (v: GraphRecordValue): string =>
  isGraphRecordNode(v) ? iri(v.id) : `"${escapeSparqlString(v.value)}"^^${iri(v.datatype)}`;

/**
 * The predicate of the claim a `graph_create` writes on the record it creates, so the store can
 * tell afterwards whether its own create wrote the record (see {@link graphCreateOutcomeQuery});
 * removed again right after (internal, never part of a record).
 */
export const GRAPH_CREATE_CLAIM = 'https://linked.cm/ont/core/graphCreateClaim';

/**
 * The one SPARQL update for `query`, or `undefined` when there is nothing to write (a record-only
 * update with no fields). `now` is the record's load time (ISO `xsd:dateTime`).
 *
 * Every operation carries its condition, so the update decides in the store's own transaction:
 * - `graph_create` writes only while the graph has no record and holds no triples, and marks the
 *   record it writes with `claim` (a value unique to this request; see
 *   {@link graphCreateOutcomeQuery}). A record left without its `sd:name` is cleared first, under
 *   the same condition.
 * - `graph_replace` and `graph_patch` write only while the record exists (of `recordClass`, unless
 *   that is `sd:NamedGraph`): one that loses a race with a drop writes nothing, so no record is
 *   left half written.
 */
export function graphQueryToSparql(
  query: GraphQuery,
  bodies: GraphQueryBodies,
  now: string,
  claim?: string,
  options?: SparqlOptions,
): string | undefined {
  const g = iri(query.graph);
  const registry = iri(graphs.registry);
  const recordClass = getGraphRecordClass(query.recordClass);
  const own = graphRecordFieldValues(query);
  const ops: string[] = [];
  const inRegistry = (triples: string) => `GRAPH ${registry} { ${triples} }`;
  // A field set to an empty list has no triple to write (an update still deletes its old
  // values); writing `<p> ;` would be a SPARQL parse error.
  const recordFields = (fields: Map<string, GraphRecordValue[]>) =>
    [...fields]
      .filter(([, values]) => values.length > 0)
      .map(([p, values]) => `${iri(p)} ${values.map(recordTerm).join(', ')}`);

  const hash = graphContentHash(query);
  const automatic = new Map<string, GraphRecordValue[]>();
  if (hash !== undefined) {
    automatic.set(coreOntology.contentHash.id, [{value: hash, datatype: xsd.string.id}]);
    automatic.set(dcterms.modified, [{value: now, datatype: xsd.dateTime.id}]);
  }
  const named = `${g} ${iri(sd.name.id)} ${g}`;

  switch (query.kind) {
    case 'graph_create': {
      const fields = new Map(own);
      if (!fields.has(coreOntology.feedsHierarchy.id)) {
        fields.set(coreOntology.feedsHierarchy.id, [
          {value: String(recordClass.feedsHierarchy), datatype: xsd.boolean.id},
        ]);
      }
      const free =
        `FILTER NOT EXISTS { ${inRegistry(named)} } ` +
        `FILTER NOT EXISTS { GRAPH ${g} { ?s_c ?p_c ?o_c } }`;
      ops.push(
        `DELETE { ${inRegistry(`${g} ?p_r ?o_r`)} } WHERE { ${inRegistry(`${g} ?p_r ?o_r`)} ${free} }`,
      );
      const triples = [
        `a ${iri(query.recordClass)}`,
        `${iri(sd.name.id)} ${g}`,
        ...recordFields(automatic),
        ...recordFields(fields),
        ...(claim ? [`${iri(GRAPH_CREATE_CLAIM)} "${escapeSparqlString(claim)}"`] : []),
      ];
      const body = bodies.content ? `GRAPH ${g} {\n${bodies.content}} ` : '';
      ops.push(
        `INSERT { ${body}${inRegistry(`${g} ${triples.join(' ; ')} .`)} } WHERE { ${free} }`,
      );
      break;
    }
    case 'graph_replace':
    case 'graph_patch': {
      const recorded = recordPattern(
        query.graph,
        query.recordClass === sd.NamedGraph.id ? undefined : query.recordClass,
        options,
      );
      // An insert's WHERE gives at most one solution, so a body's blank nodes are written once
      // even by a store that derives the record pattern more than one way.
      const onlyIfRecorded = `FILTER EXISTS { ${recorded} }`;
      const clearGraph = () =>
        ops.push(
          `DELETE { GRAPH ${g} { ?s_c ?p_c ?o_c } } WHERE { ${recorded} GRAPH ${g} { ?s_c ?p_c ?o_c } }`,
        );
      const insertBody = (body: string | undefined) => {
        if (body) ops.push(`INSERT { GRAPH ${g} {\n${body}} } WHERE { ${onlyIfRecorded} }`);
      };
      if (query.kind === 'graph_replace') {
        clearGraph();
        insertBody(bodies.content);
      } else if (query.patch) {
        if (bodies.delete) {
          ops.push(`DELETE { GRAPH ${g} {\n${bodies.delete}} } WHERE { ${recorded} }`);
        }
        for (const {triples, variables} of bodies.deletePatterns ?? []) {
          const blank = variables.map((v) => `isBlank(${v})`).join(' && ');
          ops.push(
            `DELETE { GRAPH ${g} { ${triples} } } WHERE { ${recorded} GRAPH ${g} { ${triples} } FILTER(${blank}) }`,
          );
        }
        insertBody(bodies.insert);
      }
      const changed = new Map([...automatic, ...own]);
      let n = 0;
      for (const predicate of changed.keys()) {
        const field = inRegistry(`${g} ${iri(predicate)} ?v${n++}`);
        ops.push(`DELETE { ${field} } WHERE { ${recorded} ${field} }`);
      }
      const changedTriples = recordFields(changed);
      if (changedTriples.length) {
        ops.push(
          `INSERT { ${inRegistry(`${g} ${changedTriples.join(' ; ')} .`)} } WHERE { ${onlyIfRecorded} }`,
        );
      }
      break;
    }
    case 'graph_drop':
      ops.push(`DROP SILENT GRAPH ${g}`);
      ops.push(`DELETE WHERE { ${inRegistry(`${g} ?p ?o`)} }`);
      break;
  }
  return ops.length ? ops.join(' ;\n') : undefined;
}

/**
 * After a `graph_create` update: whether it wrote the record (`?claimed`: the record carries this
 * request's `claim`), and if not, whether the graph has a record (`?registered`) or holds triples
 * (`?populated`), which is why the create wrote nothing.
 */
export function graphCreateOutcomeQuery(graph: string, claim: string): string {
  const g = iri(graph);
  const registry = iri(graphs.registry);
  return (
    'SELECT ?claimed ?registered ?populated WHERE { ' +
    `BIND(EXISTS { GRAPH ${registry} { ${g} ${iri(GRAPH_CREATE_CLAIM)} "${escapeSparqlString(claim)}" } } AS ?claimed) ` +
    `BIND(EXISTS { GRAPH ${registry} { ${g} ${iri(sd.name.id)} ${g} } } AS ?registered) ` +
    `BIND(EXISTS { GRAPH ${g} { ?s ?p ?o } } AS ?populated) }`
  );
}

/** Remove the claim a `graph_create` wrote on its record (see {@link GRAPH_CREATE_CLAIM}). */
export function graphCreateClaimRemoval(graph: string, claim: string): string {
  return `DELETE DATA { GRAPH ${iri(graphs.registry)} { ${iri(graph)} ${iri(GRAPH_CREATE_CLAIM)} "${escapeSparqlString(claim)}" } }`;
}

/**
 * The registry's record of `graph`, with `recordClass` of that class or one below it: the store
 * infers it, or the pattern follows the hierarchy (`SparqlOptions.typeChecks`).
 */
function recordPattern(graph: string, recordClass: string | undefined, options: SparqlOptions | undefined): string {
  const registry = iri(graphs.registry);
  const g = iri(graph);
  const named = `${g} ${iri(sd.name.id)} ${g}`;
  if (!recordClass) return `GRAPH ${registry} { ${named} }`;
  if (options?.typeChecks !== 'hierarchy') return `GRAPH ${registry} { ${named} ; a ${iri(recordClass)} }`;
  const typed = throughHierarchy(`GRAPH ${registry} { ${g} a ?type_r }`, 'type_r', iri(recordClass), options);
  return `GRAPH ${registry} { ${named} } FILTER EXISTS { ${typed} }`;
}

/**
 * `ASK` whether `graph` has a record in the registry, and with `recordClass` whether that record
 * is of the class (a subclass record answers for a superclass, see {@link recordPattern}).
 */
export function graphRegisteredAsk(graph: string, recordClass?: string, options?: SparqlOptions): string {
  return `ASK { ${recordPattern(graph, recordClass, options)} }`;
}
