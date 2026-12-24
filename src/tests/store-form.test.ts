/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * What core sends a quad store whose default graph is a named graph and whose plain patterns read
 * every graph together (`defaultGraphName`, `typeChecks: 'hierarchy'`, `unionGraph`,
 * `derivedGraphs`, `reservedGraphPrefixes`): one golden query per form. The other golden tests hold
 * the text for a store that declares none of them.
 */
import {afterAll, describe, expect, test} from '@jest/globals';
import {Employee, Person} from '../test-helpers/query-fixtures';
import {GRAlbum, GRPanorama, GRPhoto} from '../test-helpers/graph-routing-fixtures';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {objectProperty} from '../shapes/SHACL';
import {OntologyGraph} from '../shapes/NamedGraph';
import {SparqlDataset} from '../sparql/SparqlDataset';
import {TriplesBuilder} from '../queries/TriplesBuilder';
import type {SparqlOptions} from '../sparql/sparqlUtils';
import type {SparqlQueryResults} from '../sparql/resultMapping';
import {graphRegisteredAsk, graphQueryToSparql} from '../sparql/graphQueryToSparql';
import {defaultGraphTermsToSparql} from '../sparql/defaultGraphTerms';
import {deleteWherePlanToSparql} from '../sparql/algebraToString';
import {setShapeGraphs} from '../utils/graphRouting';
import {getGraphTargets, setGraphTargets} from '../utils/graphTargets';
import {coreOntology} from '../ontologies/linked-core';
import {graphs} from '../ontologies/graphs';

const G1 = 'https://example.org/g/one';
const G2 = 'https://example.org/g/two';
const DEFAULT = 'urn:store:default';
const DERIVED = 'urn:store:derived';
const e = (name: string) => ({id: `https://example.org/data/${name}`});
const SF = 'https://example.org/store-form/';

const {linkedShape} = linkedPackage('store-form-test');

@linkedShape
class SFPart extends Shape {
  static targetClass = {id: `${SF}Part`};
}

@linkedShape
class SFItem extends Shape {
  static targetClass = {id: `${SF}Item`};
}

/** Only this sub-shape owns parts, so an owner's delete reaches them behind a type check. */
@linkedShape
class SFSpecialItem extends SFItem {
  static targetClass = {id: `${SF}SpecialItem`};

  @objectProperty({path: {id: `${SF}part`}, shape: SFPart, contains: true})
  get parts(): SFPart[] {
    return [];
  }
}

@linkedShape
class SFBox extends Shape {
  static targetClass = {id: `${SF}Box`};

  @objectProperty({path: {id: `${SF}item`}, shape: SFItem, contains: true})
  get items(): SFItem[] {
    return [];
  }
}

/** Its sub-shapes have two classes, so a walk through it checks for either. */
@linkedShape
class SFUnclassed extends Shape {
  @objectProperty({path: {id: `${SF}crate`}, shape: ['store-form-test', 'SFCrate'], contains: true})
  get crates(): Shape[] {
    return [];
  }
}

@linkedShape
class SFCrate extends Shape {
  static targetClass = {id: `${SF}Crate`};

  @objectProperty({path: {id: `${SF}part`}, shape: SFUnclassed, contains: true})
  get parts(): SFUnclassed[] {
    return [];
  }
}

@linkedShape
class SFPartA extends SFUnclassed {
  static targetClass = {id: `${SF}PartA`};
}

@linkedShape
class SFPartB extends SFUnclassed {
  static targetClass = {id: `${SF}PartB`};
}

const ALL: SparqlOptions = {
  defaultGraphName: DEFAULT,
  typeChecks: 'hierarchy',
  unionGraph: 'default-dataset',
  derivedGraphs: [DERIVED],
  reservedGraphPrefixes: ['urn:store:'],
};

type Rows = Record<string, {type: 'uri'; value: string}>[];

class CaptureStore extends SparqlDataset {
  sent: string[] = [];
  rows: Rows = [];
  /** The questions about chains of subclasses (`hierarchyGraphs.ts`), apart from what is sent for the query itself. */
  asked: string[] = [];
  /** Per class: where a chain below it enters another graph. */
  chains: Record<string, string[]> = {};
  constructor(options: SparqlOptions = ALL) {
    super(options);
  }
  protected async executeSparqlSelect(sparql: string): Promise<SparqlQueryResults> {
    const above = /^SELECT DISTINCT \?c WHERE \{ VALUES \?above \{ (.*?) \}/.exec(sparql)?.[1];
    if (above) {
      this.asked.push(compact(sparql));
      const found = above.split(' ').flatMap((c) => this.chains[c.slice(1, -1)] ?? []);
      return {head: {vars: ['c']}, results: {bindings: found.map((value) => ({c: {type: 'uri', value}}))}};
    }
    this.sent.push(compact(sparql));
    if (/\bASK\b/.test(sparql)) return {head: {}, boolean: true};
    if (sparql.includes('COUNT(')) return {head: {vars: ['count']}, results: {bindings: [{count: {type: 'literal', value: '0'}}]}};
    return {head: {vars: []}, results: {bindings: this.rows}};
  }
  protected async executeSparqlUpdate(sparql: string): Promise<void> {
    this.sent.push(compact(sparql));
  }
}

const SHORT: [string, string][] = [
  ['https://example.org/data/', 'e:'],
  ['https://example.org/props/', 'p:'],
  ['https://example.org/types/', 't:'],
  ['https://example.org/graph-routing/', 'gr:'],
  [SF, 'sf:'],
  ['https://example.org/g/', 'g:'],
  ['http://www.w3.org/1999/02/22-rdf-syntax-ns#', 'rdf:'],
  ['http://www.w3.org/2000/01/rdf-schema#', 'rdfs:'],
  ['http://www.w3.org/ns/sparql-service-description#', 'sd:'],
  ['https://linked.cm/ont/core/', 'core:'],
];

/** One line, without PREFIX lines, the test IRIs shortened. */
function compact(sparql: string): string {
  let out = sparql.replace(/^PREFIX .*\n/gm, '').replace(/\s+/g, ' ').trim();
  for (const [base, short] of SHORT) out = out.replace(new RegExp(`<${base}([^>]*)>`, 'g'), `${short}$1`);
  return out;
}

/** What `store` is sent for `query`. */
async function sent(query: unknown, store = new CaptureStore(), method: 'readQuery' | 'createQuery' | 'updateQuery' | 'deleteQuery' = 'readQuery'): Promise<string[]> {
  store.sent = [];
  await (store[method] as (q: unknown) => Promise<unknown>).call(store, query);
  return store.sent;
}
const read = async (query: unknown, store?: CaptureStore) => (await sent(query, store))[0];
const update = async (query: unknown, store?: CaptureStore) => (await sent(query, store, 'updateQuery'))[0];
const remove = async (query: unknown, store?: CaptureStore) => (await sent(query, store, 'deleteQuery'))[0];

/** `ALL`, with employees and panoramas in graphs of their own. */
function routedStore(): CaptureStore {
  const store = new CaptureStore();
  setShapeGraphs(store, {[Employee.shape.id]: G1, [GRPanorama.shape.id]: G2});
  return store;
}

const names = Person.select((p) => p.name);

function routedTo(graph: string, options: SparqlOptions): CaptureStore {
  const store = new CaptureStore(options);
  setShapeGraphs(store, {[Person.shape.id]: graph});
  return store;
}

describe('reads', () => {
  test('no .from(): the default graph is named; a node with two matching types is one row', async () => {
    expect(await read(names)).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ' +
        '?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } OPTIONAL { GRAPH ' +
        '<urn:store:default> { ?a0 p:name ?a0_name . } } }',
    );
  });

  test('.from(graphs.default) is the same', async () => {
    expect(await read(names.from(graphs.default))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ' +
        '?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } OPTIONAL { GRAPH ' +
        '<urn:store:default> { ?a0 p:name ?a0_name . } } }',
    );
  });

  test('one node: the filter names it, so the check starts there', async () => {
    expect(await read(names.for(e('p1')))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { VALUES ?a0 { e:p1 } FILTER(EXISTS { GRAPH ' +
        '<urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . }) OPTIONAL ' +
        '{ GRAPH <urn:store:default> { ?a0 p:name ?a0_name . } } FILTER(?a0 = e:p1) }',
    );
  });

  test('one named graph', async () => {
    expect(await read(names.from(G1))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH g:one { ?a0 rdf:type ' +
        '?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } OPTIONAL { GRAPH g:one { ?a0 p:name ' +
        '?a0_name . } } }',
    );
  });

  test('several named graphs: VALUES, since FROM NAMED would hide the hierarchy', async () => {
    expect(await read(names.from([G1, G2]))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { VALUES ?g_a0 { g:one g:two } { SELECT DISTINCT ?a0 ?g_a0 ' +
        'WHERE { VALUES ?g_a0 { g:one g:two } GRAPH ?g_a0 { ?a0 rdf:type ?type_a0 . } ?type_a0 ' +
        'rdfs:subClassOf* t:Person . } } OPTIONAL { GRAPH ?g_a0 { ?a0 p:name ?a0_name . } } }',
    );
  });

  test('the default graph with a named one', async () => {
    expect(await read(names.from([graphs.default, G2]))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { VALUES ?g_a0 { <urn:store:default> g:two } { SELECT ' +
        'DISTINCT ?a0 ?g_a0 WHERE { VALUES ?g_a0 { <urn:store:default> g:two } GRAPH ?g_a0 { ?a0 rdf:type ' +
        '?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } OPTIONAL { GRAPH ?g_a0 { ?a0 p:name ' +
        '?a0_name . } } }',
    );
  });

  test('the union: no GRAPH', async () => {
    expect(await read(names.from(graphs.union))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { ?a0 rdf:type ?type_a0 . ' +
        '?type_a0 rdfs:subClassOf* t:Person . } } OPTIONAL { ?a0 p:name ?a0_name . } }',
    );
  });

  test('routed: each subject in its graphs', async () => {
    expect(await read(Person.select((p) => p.bestFriend.name), routedStore())).toBe(
      'SELECT DISTINCT ?a0 ?a1_name ?a1 WHERE { VALUES ?g_a0 { <urn:store:default> g:one } { SELECT ' +
        'DISTINCT ?a0 ?g_a0 WHERE { VALUES ?g_a0 { <urn:store:default> g:one } GRAPH ?g_a0 { ?a0 rdf:type ' +
        '?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } OPTIONAL { GRAPH ?g_a0 { ?a0 p:bestFriend ' +
        '?a1 . } OPTIONAL { VALUES ?g_a1 { <urn:store:default> g:one } GRAPH ?g_a1 { ?a1 p:name ?a1_name ' +
        '. } } } }',
    );
  });

  test('count: one solution per subject, whatever its types', async () => {
    expect(await read(names.toCount())).toBe(
      'SELECT (COUNT(DISTINCT ?a0) AS ?count) WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH ' +
        '<urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } }',
    );
  });

  test('limit and offset: the page counts subjects', async () => {
    expect(await read(names.limit(2).offset(1))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { { SELECT DISTINCT ?a0 WHERE { ' +
        'GRAPH <urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } } ' +
        'ORDER BY ASC(?a0) LIMIT 2 OFFSET 1 } FILTER(EXISTS { GRAPH <urn:store:default> { ?a0 rdf:type ' +
        '?type_a0_2 . } ?type_a0_2 rdfs:subClassOf* t:Person . }) OPTIONAL { GRAPH <urn:store:default> { ' +
        '?a0 p:name ?a0_name . } } } ORDER BY ASC(?a0)',
    );
  });

  test('a class to leave out (MINUS)', async () => {
    expect(await read(Person.select().minus(Employee))).toBe(
      'SELECT DISTINCT ?a0 WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ?a0 ' +
        'rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } MINUS { GRAPH <urn:store:default> ' +
        '{ ?a0 rdf:type ?type_a0_2 . } ?type_a0_2 rdfs:subClassOf* t:Employee . } }',
    );
  });

  test('a condition on a linked node (EXISTS)', async () => {
    expect(await read(Person.select().where((p) => p.friends.some((f) => f.name.equals('Moa'))))).toBe(
      'SELECT DISTINCT ?a0 WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ?a0 ' +
        'rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } FILTER(EXISTS { GRAPH ' +
        '<urn:store:default> { ?a0 p:hasFriend ?a1 . ?a1 p:name ?a1_name . FILTER(?a1_name = "Moa") } }) ' +
        '}',
    );
  });

  test('a node of no shape', async () => {
    expect(await read(TriplesBuilder.forNode(e('p1')).toTriplesQuery())).toBe(
      'SELECT ?p ?o WHERE { GRAPH <urn:store:default> { e:p1 ?p ?o . } }',
    );
  });

  test('named default graph alone, types inferred: the whole pattern in its graph', async () => {
    expect(await read(names, new CaptureStore({defaultGraphName: DEFAULT}))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { GRAPH <urn:store:default> { ?a0 rdf:type t:Person . ' +
        'OPTIONAL { ?a0 p:name ?a0_name . } } }',
    );
  });

  test('named default graph alone: several graphs keep FROM NAMED', async () => {
    expect(await read(names.from([G1, G2]), new CaptureStore({defaultGraphName: DEFAULT}))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name FROM NAMED g:one FROM NAMED g:two WHERE { GRAPH ?g_a0 { ?a0 ' +
        'rdf:type t:Person . } OPTIONAL { GRAPH ?g_a0 { ?a0 p:name ?a0_name . } } }',
    );
  });

  test('hierarchy alone: the default graph stays outside GRAPH', async () => {
    expect(await read(names, new CaptureStore({typeChecks: 'hierarchy'}))).toBe(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { ?a0 rdf:type ?type_a0 . ' +
        '{ VALUES ?type_a0 { t:Person } } UNION { ?type_a0 rdfs:subClassOf+ t:Person . } } } OPTIONAL { ?a0 p:name ?a0_name . } }',
    );
  });
});

describe('writes', () => {
  test('create', async () => {
    expect(await sent(Person.create({id: e('p1').id, name: 'Moa'} as never), undefined, 'createQuery').then((s) => s[0])).toBe(
      'INSERT DATA { GRAPH <urn:store:default> { e:p1 rdf:type t:Person . e:p1 p:name "Moa" . } }',
    );
  });

  test('update by id: no WITH', async () => {
    expect(await update(Person.update({hobby: 'Chess'}).for(e('p1')))).toBe(
      'DELETE { GRAPH <urn:store:default> { e:p1 p:hobby ?old_hobby . } } INSERT { GRAPH ' +
        '<urn:store:default> { e:p1 p:hobby "Chess" . } } WHERE { OPTIONAL { GRAPH <urn:store:default> { ' +
        'e:p1 p:hobby ?old_hobby . } } FILTER(EXISTS { GRAPH <urn:store:default> { e:p1 rdf:type ?t . } ' +
        '}) }',
    );
  });

  test('update where', async () => {
    expect(await update(Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')))).toBe(
      'DELETE { GRAPH <urn:store:default> { ?a0 p:hobby ?old_hobby . } } INSERT { GRAPH ' +
        '<urn:store:default> { ?a0 p:hobby "Chess" . } } WHERE { FILTER(EXISTS { GRAPH ' +
        '<urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . }) GRAPH ' +
        '<urn:store:default> { ?a0 p:name ?a0_name . } FILTER(?a0_name = "Moa") OPTIONAL { GRAPH ' +
        '<urn:store:default> { ?a0 p:hobby ?old_hobby . } } }',
    );
  });

  test('update for all', async () => {
    expect(await update(Person.update({hobby: 'Chess'}).forAll())).toBe(
      'DELETE { GRAPH <urn:store:default> { ?a0 p:hobby ?old_hobby . } } INSERT { GRAPH ' +
        '<urn:store:default> { ?a0 p:hobby "Chess" . } } WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH ' +
        '<urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } ' +
        'OPTIONAL { GRAPH <urn:store:default> { ?a0 p:hobby ?old_hobby . } } }',
    );
  });

  test('upsert: GRAPH inside the OPTIONAL, so it writes while the graph does not exist', async () => {
    expect(await update(Person.upsert({hobby: 'Chess'}).for(e('p1')))).toBe(
      'DELETE { GRAPH <urn:store:default> { e:p1 p:hobby ?old_hobby . } } INSERT { GRAPH ' +
        '<urn:store:default> { e:p1 rdf:type t:Person . e:p1 p:hobby "Chess" . } } WHERE { OPTIONAL { ' +
        'GRAPH <urn:store:default> { e:p1 p:hobby ?old_hobby . } } }',
    );
  });

  test('upsert that finds its graph at write time', async () => {
    expect(await update(GRPhoto.upsert({caption: 'c'}).for(e('ph')), routedStore())).toBe(
      'DELETE { GRAPH ?g_w { e:ph gr:caption ?old_caption . } } INSERT { GRAPH ?g_w { e:ph rdf:type ' +
        'gr:Photo . e:ph gr:caption "c" . } } WHERE { OPTIONAL { SELECT DISTINCT ?g_w_found WHERE { ' +
        'VALUES ?g_w_found { <urn:store:default> g:two } GRAPH ?g_w_found { e:ph rdf:type ?g_w_o } } } ' +
        'BIND(COALESCE(?g_w_found, <urn:store:default>) AS ?g_w) OPTIONAL { GRAPH ?g_w { OPTIONAL { e:ph ' +
        'gr:caption ?old_caption . } } } }',
    );
  });

  test('update of a graph found at write time', async () => {
    expect(await update(Person.update({hobby: 'Chess'}).where((p) => p.name.equals('Moa')), routedStore())).toBe(
      'DELETE { GRAPH ?g_w { ?a0 p:hobby ?old_hobby . } } INSERT { GRAPH ?g_w { ?a0 p:hobby "Chess" . } ' +
        '} WHERE { VALUES ?g_w { <urn:store:default> g:one } FILTER(EXISTS { GRAPH ?g_w { ?a0 rdf:type ' +
        '?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . }) GRAPH ?g_w { ?a0 p:name ?a0_name . } ' +
        'FILTER(?a0_name = "Moa") OPTIONAL { GRAPH ?g_w { ?a0 p:hobby ?old_hobby . } } }',
    );
  });

  test('delete by id: guarded through the hierarchy', async () => {
    expect(await remove(Person.delete(e('p1')))).toBe(
      'DELETE { GRAPH <urn:store:default> { e:p1 ?p ?o . ?s ?p2 e:p1 . e:p1 rdf:type t:Person . } } ' +
        'WHERE { FILTER(EXISTS { GRAPH <urn:store:default> { e:p1 rdf:type ?type_s . } ?type_s ' +
        'rdfs:subClassOf* t:Person . }) GRAPH <urn:store:default> { { e:p1 ?p ?o . } UNION { ?s ?p2 e:p1 ' +
        '. } } }',
    );
  });

  test('delete by id, routed', async () => {
    expect(await remove(GRPhoto.delete(e('ph')), routedStore())).toBe(
      'DELETE { GRAPH ?g_w { e:ph ?p ?o . e:ph rdf:type gr:Photo . } GRAPH ?g_in { ?s ?p2 e:ph . } } ' +
        'WHERE { { SELECT DISTINCT ?g_w WHERE { VALUES ?g_w { <urn:store:default> g:two } GRAPH ?g_w { ' +
        'e:ph rdf:type ?g_w_o } } } FILTER(EXISTS { GRAPH ?g_w { e:ph rdf:type ?type_s . } ?type_s ' +
        'rdfs:subClassOf* gr:Photo . }) { GRAPH ?g_w { e:ph ?p ?o . } } UNION { VALUES ?g_in { ' +
        '<urn:store:default> g:two } GRAPH ?g_in { ?s ?p2 e:ph . } } }',
    );
  });

  test('delete all, with what it owns', async () => {
    expect(await remove(GRAlbum.deleteAll())).toBe(
      'DELETE { GRAPH <urn:store:default> { ?a0 ?p ?o . ?c_0_0 ?c_0_p ?c_0_o . } } WHERE { { SELECT ' +
        'DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 ' +
        'rdfs:subClassOf* gr:Album . } } { GRAPH <urn:store:default> { ?a0 ?p ?o . } } UNION { GRAPH ' +
        '<urn:store:default> { ?a0 gr:cover ?c_0_0 . ?c_0_0 ?c_0_p ?c_0_o . } FILTER(EXISTS { GRAPH ' +
        '<urn:store:default> { ?a0 rdf:type ?type_a0_2 . } ?type_a0_2 rdfs:subClassOf* gr:Album . }) ' +
        'FILTER(!(sameTerm(?c_0_0, rdf:nil))) } }',
    );
  });

  test('delete all, routed', async () => {
    expect(await remove(Person.deleteAll(), routedStore())).toBe(
      'DELETE { GRAPH ?g_w { ?a0 ?p ?o . } } WHERE { VALUES ?g_w { <urn:store:default> g:one } { SELECT ' +
        'DISTINCT ?a0 ?g_w WHERE { VALUES ?g_w { <urn:store:default> g:one } GRAPH ?g_w { ?a0 rdf:type ' +
        '?type_a0 . } ?type_a0 rdfs:subClassOf* t:Person . } } GRAPH ?g_w { ?a0 ?p ?o . } }',
    );
  });

  test('delete where', async () => {
    expect(await remove(Person.deleteWhere((p) => p.name.equals('Moa')))).toBe(
      'DELETE { GRAPH <urn:store:default> { ?a0 ?p ?o . } } WHERE { GRAPH <urn:store:default> { ?a0 ?p ' +
        '?o . } FILTER(EXISTS { GRAPH <urn:store:default> { ?a0 rdf:type ?type_a0 . } ?type_a0 ' +
        'rdfs:subClassOf* t:Person . }) GRAPH <urn:store:default> { ?a0 p:name ?a0_name . } ' +
        'FILTER(?a0_name = "Moa") }',
    );
  });

  test('delete what a sub-shape owns: a type check inside the walk', async () => {
    expect(await remove(SFBox.delete(e('box')))).toBe(
      'DELETE { GRAPH <urn:store:default> { e:box ?p ?o . ?s ?p2 e:box . e:box rdf:type sf:Box . ?c_0_0 ' +
        '?c_0_p ?c_0_o . ?c_1_1 ?c_1_p ?c_1_o . } } WHERE { FILTER(EXISTS { GRAPH <urn:store:default> { ' +
        'e:box rdf:type ?type_s . } ?type_s rdfs:subClassOf* sf:Box . }) { GRAPH <urn:store:default> { { ' +
        'e:box ?p ?o . } UNION { ?s ?p2 e:box . } UNION { e:box sf:item ?c_0_0 . ?c_0_0 ?c_0_p ?c_0_o . ' +
        'FILTER(!(sameTerm(?c_0_0, rdf:nil))) } } } UNION { GRAPH <urn:store:default> { e:box sf:item ' +
        '?c_1_0 . ?c_1_0 sf:part ?c_1_1 . ?c_1_1 ?c_1_p ?c_1_o . } FILTER(EXISTS { GRAPH ' +
        '<urn:store:default> { ?c_1_0 rdf:type ?type_c_1_0 . } ?type_c_1_0 rdfs:subClassOf* ' +
        'sf:SpecialItem . }) FILTER(!(sameTerm(?c_1_1, rdf:nil))) } }',
    );
  });

  test('shapeless delete: GRAPH ?g alone, without the derived graph', async () => {
    expect(await remove(Shape.delete(e('p1')))).toBe(
      'DELETE { GRAPH ?g_del { ?x_del ?p_del ?o_del . ?s_del ?p2_del ?x_del . } } WHERE { VALUES ?x_del ' +
        '{ e:p1 } GRAPH ?g_del { { ?x_del ?p_del ?o_del . } UNION { ?s_del ?p2_del ?x_del . } } ' +
        'FILTER(?g_del NOT IN (<https://linked.cm/pkg/core/graph/registry>, <urn:store:derived>)) ' +
        'FILTER(NOT EXISTS { GRAPH <https://linked.cm/pkg/core/graph/registry> { ?g_del rdf:type ?type_g_del . } ' +
        '{ ?type_g_del rdfs:subClassOf* core:ShapesGraph . } UNION ' +
        '{ ?type_g_del rdfs:subClassOf* core:OntologyGraph . } }) }',
    );
  });

  test('hierarchy alone, in a named graph: the graph is written out instead of WITH', async () => {
    expect(await update(Person.update({hobby: 'Chess'}).forAll(), routedTo(G1, {typeChecks: 'hierarchy'}))).toBe(
      'DELETE { GRAPH g:one { ?a0 p:hobby ?old_hobby . } } INSERT { GRAPH g:one { ?a0 p:hobby "Chess" . ' +
        '} } WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH g:one { ?a0 rdf:type ?type_a0 . } ' +
        '{ VALUES ?type_a0 { t:Person } } UNION { ?type_a0 rdfs:subClassOf+ t:Person . } } } OPTIONAL { GRAPH g:one { ?a0 p:hobby ?old_hobby . } } }',
    );
  });

  test('named default graph alone, delete by id', async () => {
    expect(await remove(Person.delete(e('p1')), new CaptureStore({defaultGraphName: DEFAULT}))).toBe(
      'DELETE { GRAPH <urn:store:default> { e:p1 ?p ?o . ?s ?p2 e:p1 . e:p1 rdf:type t:Person . } } ' +
        'WHERE { GRAPH <urn:store:default> { e:p1 rdf:type t:Person . { e:p1 ?p ?o . } UNION { ?s ?p2 ' +
        'e:p1 . } } }',
    );
  });
});

describe('queries written as text', () => {
  const HIERARCHY: SparqlOptions = {typeChecks: 'hierarchy'};

  test('owned links: the types of the linked node, and the classes above them', async () => {
    const store = new CaptureStore();
    const [check] = await sent(GRAlbum.update({cover: e('ph')} as never).for(e('al')), store, 'updateQuery');
    expect(check).toBe(
      'SELECT DISTINCT ?id ?type WHERE { VALUES ?id { e:ph } GRAPH <urn:store:default> { ?id rdf:type ?stored } ' +
        '?stored rdfs:subClassOf* ?type }',
    );
  });

  test('owned links, routed: GRAPH ?g alone; the default graph under its own name is the default graph', async () => {
    const store = routedStore();
    const row = (id: string, type: string, g: string) => ({
      id: {type: 'uri' as const, value: e(id).id},
      type: {type: 'uri' as const, value: type},
      g: {type: 'uri' as const, value: g},
    });
    store.rows = [row('ph', GRPhoto.targetClass.id, DEFAULT), row('al', GRAlbum.targetClass.id, DEFAULT)];
    const link = () => sent(GRAlbum.update({cover: e('ph')} as never).for(e('al')), store, 'updateQuery');
    expect((await link())[0]).toBe(
      'SELECT DISTINCT ?id ?type ?g WHERE { VALUES ?id { e:ph e:al } { GRAPH ?g { ?id rdf:type ?stored } ' +
        '?stored rdfs:subClassOf* ?type FILTER(?g NOT IN (<urn:store:derived>)) } }',
    );
    store.rows = [row('ph', GRPhoto.targetClass.id, G2), row('al', GRAlbum.targetClass.id, DEFAULT)];
    await expect(link()).rejects.toThrow(/lives in <https:\/\/example.org\/g\/two>/);
  });

  test('after an update by id, the ASK looks in the default graph', async () => {
    const [, ask] = await sent(Person.update({hobby: 'Chess'}).for(e('p1')), undefined, 'updateQuery');
    expect(ask).toBe('ASK { GRAPH <urn:store:default> { e:p1 rdf:type ?t } }');
  });

  test('the registry lists a record under its class and the classes above it', async () => {
    const store = new CaptureStore();
    expect(await sent(names.from(graphs.allOntologies), store)).toEqual([
      `SELECT DISTINCT ?g ?c WHERE { GRAPH <${graphs.registry}> { ?g sd:name ?g ; a ?stored } ?stored rdfs:subClassOf* ?c }`,
    ]);
  });

  test('a graph query checks the class of a record through the hierarchy', () => {
    const recorded =
      `GRAPH <${graphs.registry}> { g:one sd:name g:one } FILTER EXISTS { GRAPH <${graphs.registry}> ` +
      `{ g:one a ?type_r } { VALUES ?type_r { core:OntologyGraph } } UNION { ?type_r rdfs:subClassOf+ core:OntologyGraph } }`;
    expect(compact(graphRegisteredAsk(G1, coreOntology.OntologyGraph.id, HIERARCHY))).toBe(`ASK { ${recorded} }`);
    const replace = graphQueryToSparql(
      {kind: 'graph_replace', graph: G1, recordClass: OntologyGraph.targetClass.id} as never,
      {content: ''},
      '2020-01-01T00:00:00.000Z',
      undefined,
      HIERARCHY,
    );
    expect(compact(replace!)).toContain(`WHERE { ${recorded} GRAPH g:one { ?s_c ?p_c ?o_c } }`);
  });

  test('the default-graph term replace names the graph in both operations', () => {
    const sparql = compact(
      defaultGraphTermsToSparql({namespaces: [], subjects: [e('p1').id], insert: '<urn:a> <urn:b> <urn:c> .'}, 1, DEFAULT),
    );
    expect(sparql).toContain('DELETE { GRAPH <urn:store:default> { ?r ?p ?o . ?d ?dp ?do } } WHERE { GRAPH <urn:store:default> { ');
    expect(sparql).toContain('INSERT DATA { GRAPH <urn:store:default> { <urn:a> <urn:b> <urn:c> . } }');
  });

  test('DELETE WHERE names the default graph', () => {
    const triple = {subject: {kind: 'iri', value: e('p1').id}, predicate: {kind: 'variable', name: 'p'}, object: {kind: 'variable', name: 'o'}} as const;
    const plan = {type: 'delete_where', patterns: {type: 'bgp', triples: [triple]}} as const;
    expect(compact(deleteWherePlanToSparql({...plan, patterns: {type: 'bgp', triples: [triple]}}, ALL))).toBe(
      'DELETE WHERE { GRAPH <urn:store:default> { e:p1 ?p ?o . } }',
    );
  });
});

describe('a triples read of rdf:type', () => {
  const type = {id: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'};
  const person = {id: 'https://example.org/types/Person'};

  test('reads what is stored: it is no class check', async () => {
    expect(await read(TriplesBuilder.toNode(person).withPredicate(type).toTriplesQuery())).toBe(
      'SELECT ?s WHERE { GRAPH <urn:store:default> { ?s rdf:type t:Person . } }',
    );
    expect(await read(TriplesBuilder.toNode([person]).withPredicate(type).toTriplesTermsQuery())).toBe(
      'SELECT DISTINCT ?t WHERE { VALUES ?t { t:Person } FILTER(EXISTS { GRAPH <urn:store:default> { ?s rdf:type ?t . } }) }',
    );
  });

  test('of one node too', async () => {
    expect(await read(TriplesBuilder.forNode(e('p1')).withPredicate(type).toTriplesQuery())).toBe(
      'SELECT ?o WHERE { GRAPH <urn:store:default> { e:p1 rdf:type ?o . } }',
    );
  });
});

describe('graph names', () => {
  test("a triple's graph under the default graph's own name is the default graph", async () => {
    const store = new CaptureStore();
    const uri = (value: string) => ({type: 'uri' as const, value});
    store.rows = [
      {p: uri('urn:p'), o: uri('urn:o'), g_s0: uri(DEFAULT)},
      {p: uri('urn:p'), o: uri('urn:o'), g_s0: uri(G1)},
    ];
    const triples = await store.readQuery(TriplesBuilder.forNode(e('p1')).from([graphs.default, G1]).toTriplesQuery());
    expect(triples.map((t) => t.graph)).toEqual([undefined, {id: G1}]);
  });

  test('graphs.union without unionGraph or a mapped name is refused, as before', async () => {
    const store = new CaptureStore({defaultGraphName: DEFAULT});
    await expect(store.readQuery(names.from(graphs.union))).rejects.toThrow(/has no name for/);
  });

  test.each(['urn:store:anything', DEFAULT, DERIVED, 'urn:x-arq:DefaultGraph'])('%s is never written', async (graph) => {
    const store = new CaptureStore({defaultGraphName: DEFAULT, derivedGraphs: [DERIVED], reservedGraphPrefixes: ['urn:store:']});
    await expect(store.graphQuery({kind: 'graph_drop', graph, recordClass: OntologyGraph.targetClass.id} as never)).rejects.toThrow(/reserves/);
    expect(store.sent).toEqual([]);
  });

  test('the default and derived graphs are reserved without a prefix', async () => {
    const store = new CaptureStore({defaultGraphName: DEFAULT, derivedGraphs: [DERIVED]});
    for (const graph of [DEFAULT, DERIVED]) {
      await expect(store.graphQuery({kind: 'graph_drop', graph, recordClass: OntologyGraph.targetClass.id} as never)).rejects.toThrow(/reserves/);
    }
  });

  describe('graph targets', () => {
    afterAll(() => setGraphTargets({}));

    test('a reserved prefix is refused as a target, whichever is set first', () => {
      setGraphTargets({ontologyGraph: 'urn:late:ontology'});
      expect(() => new CaptureStore({reservedGraphPrefixes: ['urn:late:']})).toThrow(/Invalid ontologyGraph <urn:late:ontology>/);
      setGraphTargets({});
      expect(() => setGraphTargets({shapeGraph: 'urn:late:shapes'})).toThrow(/Invalid shapeGraph/);
      expect(getGraphTargets().shapeGraph).toBe('package');
    });
  });
});

describe('a store whose graph variables never bind the default graph', () => {
  const UNION = 'urn:store:union';
  const NAMED: SparqlOptions = {
    mapGraphName: (iri) => (iri === graphs.union ? UNION : iri === graphs.default ? DEFAULT : null),
    defaultGraphName: DEFAULT,
    graphVariables: 'named-graphs',
    typeChecks: 'hierarchy',
    hierarchyGraphs: [DEFAULT, UNION],
  };
  const both = () => {
    const store = new CaptureStore(NAMED);
    setShapeGraphs(store, {[Person.shape.id]: G1});
    return store;
  };

  test('a class check reads the hierarchy from each of the graphs', async () => {
    expect(await read(names, new CaptureStore(NAMED))).toEqual(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ?a0 rdf:type ?type_a0 . } { VALUES ?type_a0 { t:Person } } UNION { GRAPH <urn:store:default> { ?type_a0 rdfs:subClassOf+ t:Person . } } UNION { GRAPH <urn:store:union> { ?type_a0 rdfs:subClassOf+ t:Person . } } } } OPTIONAL { GRAPH <urn:store:default> { ?a0 p:name ?a0_name . } } }',
    );
  });

  test('a read over graphs with the default graph among them is written for both', async () => {
    expect(await read(names.from([graphs.default, G1]), new CaptureStore(NAMED))).toEqual(
      'SELECT DISTINCT ?a0 ?a0_name WHERE { VALUES ?g_a0 { <urn:store:default> g:one } { SELECT DISTINCT ?a0 ?g_a0 WHERE { VALUES ?g_a0 { <urn:store:default> g:one } { GRAPH ?g_a0 { ?a0 rdf:type ?type_a0 . } FILTER(?g_a0 != <urn:store:default>) } UNION { VALUES ?g_a0 { <urn:store:default> } GRAPH <urn:store:default> { ?a0 rdf:type ?type_a0 . } } { VALUES ?type_a0 { t:Person } } UNION { GRAPH <urn:store:default> { ?type_a0 rdfs:subClassOf+ t:Person . } } UNION { GRAPH <urn:store:union> { ?type_a0 rdfs:subClassOf+ t:Person . } } } } OPTIONAL { { GRAPH ?g_a0 { ?a0 p:name ?a0_name . } FILTER(?g_a0 != <urn:store:default>) } UNION { VALUES ?g_a0 { <urn:store:default> } GRAPH <urn:store:default> { ?a0 p:name ?a0_name . } } } }',
    );
  });

  test('a read of one named graph is written once', async () => {
    expect(await read(names, both())).not.toContain('FILTER(?g');
  });

  test('an update finds the graph of its node in the default graph too', async () => {
    const store = new CaptureStore(NAMED);
    setShapeGraphs(store, {[Employee.shape.id]: G1});
    expect(await update(Person.update({hobby: 'Chess'}).for(e('p1')), store)).toEqual(
      'DELETE { GRAPH ?g_w { e:p1 p:hobby ?old_hobby . } } INSERT { GRAPH ?g_w { e:p1 p:hobby "Chess" . } } WHERE { { SELECT DISTINCT ?g_w WHERE { { VALUES ?g_w { <urn:store:default> g:one } GRAPH ?g_w { e:p1 rdf:type ?g_w_o } FILTER(?g_w != <urn:store:default>) } UNION { VALUES ?g_w { <urn:store:default> } GRAPH <urn:store:default> { e:p1 rdf:type ?g_w_o } } } } OPTIONAL { { GRAPH ?g_w { e:p1 p:hobby ?old_hobby . } FILTER(?g_w != <urn:store:default>) } UNION { VALUES ?g_w { <urn:store:default> } GRAPH <urn:store:default> { e:p1 p:hobby ?old_hobby . } } } FILTER(EXISTS { { GRAPH ?g_w { e:p1 rdf:type ?t . } FILTER(?g_w != <urn:store:default>) } UNION { VALUES ?g_w { <urn:store:default> } GRAPH <urn:store:default> { e:p1 rdf:type ?t . } } }) }',
    );
  });

  test('the shapeless delete reaches the default graph', async () => {
    expect(await sent(Shape.delete(e('p1')), new CaptureStore(NAMED), 'deleteQuery')).toEqual([
      'DELETE { GRAPH ?g_del { ?x_del ?p_del ?o_del . ?s_del ?p2_del ?x_del . } } WHERE { VALUES ?x_del { e:p1 } { GRAPH ?g_del { { ?x_del ?p_del ?o_del . } UNION { ?s_del ?p2_del ?x_del . } } FILTER(?g_del != <urn:store:default>) } UNION { VALUES ?g_del { <urn:store:default> } GRAPH <urn:store:default> { { ?x_del ?p_del ?o_del . } UNION { ?s_del ?p2_del ?x_del . } } } FILTER(?g_del NOT IN (<https://linked.cm/pkg/core/graph/registry>)) FILTER(NOT EXISTS { GRAPH <https://linked.cm/pkg/core/graph/registry> { ?g_del rdf:type ?type_g_del . } { VALUES ?type_g_del { core:ShapesGraph core:OntologyGraph } } UNION { GRAPH <urn:store:default> { ?type_g_del rdfs:subClassOf+ core:ShapesGraph . } } UNION { GRAPH <urn:store:union> { ?type_g_del rdfs:subClassOf+ core:ShapesGraph . } } UNION { GRAPH <urn:store:default> { ?type_g_del rdfs:subClassOf+ core:OntologyGraph . } } UNION { GRAPH <urn:store:union> { ?type_g_del rdfs:subClassOf+ core:OntologyGraph . } } }) }',
    ]);
  });

  describe('a chain of subclasses that goes on in another of the graphs', () => {
    const B = 'https://example.org/types/B';
    const C = 'https://example.org/types/C';
    const PERSON = 'https://example.org/types/Person';
    const chained = () => {
      const store = new CaptureStore(NAMED);
      store.chains = {[PERSON]: [B], [B]: [C, PERSON]};
      return store;
    };

    test('is asked for step by step, once per class, and the check leads to each class it enters at', async () => {
      const store = chained();
      expect(await read(names, store)).toEqual(
        'SELECT DISTINCT ?a0 ?a0_name WHERE { { SELECT DISTINCT ?a0 WHERE { GRAPH <urn:store:default> { ?a0 rdf:type ?type_a0 . } { VALUES ?type_a0 { t:Person } } UNION { { GRAPH <urn:store:default> { ?type_a0 rdfs:subClassOf+ ?type_a0_in . } } UNION { GRAPH <urn:store:union> { ?type_a0 rdfs:subClassOf+ ?type_a0_in . } } FILTER(!(?type_a0_in NOT IN (t:Person, t:B, t:C))) } } } OPTIONAL { GRAPH <urn:store:default> { ?a0 p:name ?a0_name . } } }',
      );
      expect(store.asked).toHaveLength(3);
      expect(store.asked[0]).toBe(
        'SELECT DISTINCT ?c WHERE { VALUES ?above { t:Person } { GRAPH <urn:store:default> { ?c rdfs:subClassOf+ ?above } GRAPH <urn:store:union> { ?below rdfs:subClassOf ?c } FILTER NOT EXISTS { GRAPH <urn:store:default> { ?below rdfs:subClassOf ?c } } } UNION { GRAPH <urn:store:union> { ?c rdfs:subClassOf+ ?above } GRAPH <urn:store:default> { ?below rdfs:subClassOf ?c } FILTER NOT EXISTS { GRAPH <urn:store:union> { ?below rdfs:subClassOf ?c } } } }',
      );
      await read(names, store);
      expect(store.asked).toHaveLength(3);
    });

      test('the shapeless delete asks for both kinds of structure graph, and looks for records of what it finds', async () => {
      const store = Object.assign(new CaptureStore(NAMED), {chains: {[coreOntology.OntologyGraph.id]: [B]}});
      const [sparql] = await sent(Shape.delete(e('p1')), store, 'deleteQuery');
      expect(sparql).toContain('{ VALUES ?type_g_del { core:ShapesGraph core:OntologyGraph } } UNION {');
      expect(sparql).toContain('FILTER(!(?type_g_del_in NOT IN (core:ShapesGraph, core:OntologyGraph, t:B)))');
    });

    test('the walk over what a node owns does too, where a hop is of several classes', async () => {
      const store = Object.assign(new CaptureStore(NAMED), {chains: {[`${SF}PartB`]: [B]}});
      const sparql = await remove(SFCrate.delete(e('crate')), store);
      expect(sparql).toContain('_in NOT IN (sf:PartA, sf:PartB, t:B)');
      expect(sparql).not.toMatch(/\?c_\w+t\b/);
    });

    test('a write of instances keeps what is known; one that may change the hierarchy asks again', async () => {
      const store = chained();
      await read(names, store);
      await update(Person.update({hobby: 'Chess'}).for(e('p1')), store);
      await read(names, store);
      expect(store.asked).toHaveLength(3);
      await store.rawQuery('INSERT DATA { <urn:a> <urn:b> <urn:c> }', 'update');
      await read(names, store);
      expect(store.asked).toHaveLength(6);
    });

    test('a bulk update and a delete by id check it too', async () => {
      expect(await update(Person.update({hobby: 'Chess'}).forAll(), chained())).toContain('FILTER(!(?type_a0_in NOT IN (t:Person, t:B, t:C)))');
      expect(await remove(SFSpecialItem.delete(e('i1')), Object.assign(new CaptureStore(NAMED), {chains: {[`${SF}SpecialItem`]: [B]}}))).toContain('_in NOT IN (sf:SpecialItem, t:B)');
    });

    test('a node linked into a contains property may be of a class only such a chain reaches', async () => {
      const store = new CaptureStore(NAMED);
      store.rows = [{id: {type: 'uri', value: e('i1').id}, type: {type: 'uri', value: B}}];
      const link = () => store.createQuery(SFBox.create({items: [e('i1')]} as never) as never);
      await expect(link()).rejects.toThrow('only owns instances of');
      const joined = Object.assign(new CaptureStore(NAMED), {rows: store.rows, chains: {[`${SF}Item`]: [B]}});
      await expect(joined.createQuery(SFBox.create({items: [e('i1')]} as never) as never)).resolves.toBeDefined();
    });
  });
});
