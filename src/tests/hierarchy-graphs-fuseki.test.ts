/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Class checks against a store that infers nothing (`STOCK_FUSEKI`, on a `mem` dataset, which does
 * not infer on any image): over a hierarchy in two graphs, over one that does not name the class,
 * and next to reads of what is stored.
 */
import {afterAll, beforeAll, expect, test} from '@jest/globals';
import {describeFuseki} from '../test-helpers/fuseki-live';
import {createDataset, deleteDataset, TEST_DATASET_PREFIX, FUSEKI_BASE_URL} from '../test-helpers/fuseki-test-store';
import {FusekiStore, STOCK_FUSEKI} from '../test-helpers/FusekiStore';
import {Person} from '../test-helpers/query-fixtures';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {objectProperty} from '../shapes/SHACL';
import {TriplesBuilder} from '../queries/TriplesBuilder';
import {coreOntology} from '../ontologies/linked-core';
import {graphs} from '../ontologies/graphs';

const HG = 'https://example.org/hierarchy-graphs/';
const T = 'https://example.org/types/';
const SUB = '<http://www.w3.org/2000/01/rdf-schema#subClassOf>';
const NAME = '<http://www.w3.org/ns/sparql-service-description#name>';
const {linkedShape} = linkedPackage('hierarchy-graphs-test');

/** Without a class of its own: a walk through it checks for `PartA` or `PartB`. */
@linkedShape
class HGPart extends Shape {
  @objectProperty({path: {id: `${HG}box`}, shape: ['hierarchy-graphs-test', 'HGBox'], contains: true})
  get boxes(): Shape[] {
    return [];
  }
}

@linkedShape
class HGBox extends Shape {
  static targetClass = {id: `${HG}Box`};

  @objectProperty({path: {id: `${HG}part`}, shape: HGPart, contains: true})
  get parts(): HGPart[] {
    return [];
  }
}

@linkedShape
class HGPartA extends HGPart {
  static targetClass = {id: `${HG}PartA`};
}

@linkedShape
class HGPartB extends HGPart {
  static targetClass = {id: `${HG}PartB`};
}

describeFuseki('class checks over hierarchyGraphs', () => {
  const dataset = `${TEST_DATASET_PREFIX}hierarchy-graphs-mem`;
  const inBoth = new FusekiStore(FUSEKI_BASE_URL, dataset, STOCK_FUSEKI);
  /** Reads the hierarchy from one graph, which need not name a class that is stored. */
  const inOne = new FusekiStore(FUSEKI_BASE_URL, dataset, {...STOCK_FUSEKI, hierarchyGraphs: [`${HG}ontology`]});

  const seed = async (data: string) => {
    await inBoth.rawQuery('DROP ALL', 'update');
    await inBoth.rawQuery(`INSERT DATA { ${data} }`, 'update');
  };
  const has = async (store: FusekiStore, pattern: string) => ((await store.rawQuery(`ASK { ${pattern} }`)) as {boolean: boolean}).boolean;

  /** Who `store` finds as a person. */
  const people = async (store: FusekiStore, from?: string) => {
    const query = Person.select((p) => p.name);
    const rows = (await store.readQuery(from ? query.from(from) : query)) as {id: string}[];
    return rows.map((row) => row.id).sort();
  };

  beforeAll(() => createDataset(dataset, {dbType: 'mem'}));
  afterAll(() => deleteDataset(dataset));

  const record = (type: string) =>
    `GRAPH <${graphs.registry}> { <${HG}onto> ${NAME} <${HG}onto> ; a <${type}> } ` +
    `GRAPH <${HG}onto> { <${HG}term> <${HG}label> "structure" } <${HG}term> <${HG}label> "data" .`;
  const keepsStructure = async (store: FusekiStore) => {
    await store.deleteQuery(Shape.delete({id: `${HG}term`}));
    expect(await has(store, `GRAPH <${HG}onto> { <${HG}term> ?p ?o }`)).toBe(true);
    expect(await has(store, `GRAPH <urn:x-arq:DefaultGraph> { <${HG}term> ?p ?o }`)).toBe(false);
  };

  test('a shapeless delete leaves a structure graph whose record class is below by a chain over two graphs', async () => {
    await seed(
      `<${HG}Draft> ${SUB} <${HG}Mid> . GRAPH <${HG}ontology> { <${HG}Mid> ${SUB} <${coreOntology.OntologyGraph.id}> } ${record(`${HG}Draft`)}`,
    );
    await keepsStructure(inBoth);
  });

  test('and one whose record class the hierarchy does not name', async () => {
    await seed(`GRAPH <${HG}ontology> { <${HG}X> ${SUB} <${HG}Y> } ${record(coreOntology.OntologyGraph.id)}`);
    await keepsStructure(inOne);
  });

  const boxes = (partType: string) =>
    `<${HG}b1> a <${HG}Box> ; <${HG}part> <${HG}p1> . <${HG}p1> a <${partType}> ; <${HG}box> <${HG}b2> . <${HG}b2> a <${HG}Box> .`;

  test('a delete reaches what is owned through a node whose class is below one of two by such a chain', async () => {
    await seed(`<${HG}Sub> ${SUB} <${HG}Mid> . GRAPH <${HG}ontology> { <${HG}Mid> ${SUB} <${HG}PartA> } ${boxes(`${HG}Sub`)}`);
    await inBoth.deleteQuery(HGBox.delete({id: `${HG}b1`}));
    expect(await has(inBoth, `<${HG}b2> ?p ?o`)).toBe(false);
  });

  test('and through classes the hierarchy does not name', async () => {
    await seed(`GRAPH <${HG}ontology> { <${HG}X> ${SUB} <${HG}Y> } ${boxes(`${HG}PartB`)}`);
    await inOne.deleteQuery(HGBox.delete({id: `${HG}b1`}));
    expect(await has(inOne, `<${HG}b1> ?p ?o`)).toBe(false);
    expect(await has(inOne, `<${HG}b2> ?p ?o`)).toBe(false);
  });

  test('a select finds instances of the class itself and below it, once each', async () => {
    await seed(
      `<${HG}p> a <${T}Person> . <${HG}m> a <${HG}Manager>, <${T}Person> . GRAPH <${HG}ontology> { <${HG}Manager> ${SUB} <${T}Person> }`,
    );
    for (const store of [inBoth, inOne]) {
      expect(await people(store)).toEqual([`${HG}m`, `${HG}p`]);
    }
    await seed(`<${HG}p> a <${T}Person> .`);
    expect(await people(inOne)).toEqual([`${HG}p`]);
  });

  test('the registry lists a record of a class the hierarchy does not name', async () => {
    await seed(
      `GRAPH <${graphs.registry}> { <${HG}onto> ${NAME} <${HG}onto> ; a <${coreOntology.OntologyGraph.id}> } ` +
        `GRAPH <${HG}onto> { <${HG}p> a <${T}Person> }`,
    );
    const store = new FusekiStore(FUSEKI_BASE_URL, dataset, {...STOCK_FUSEKI, hierarchyGraphs: [`${HG}ontology`]});
    expect(await people(store, graphs.allOntologies)).toEqual([`${HG}p`]);
  });

  test('a triples read of rdf:type gives the stored triples only', async () => {
    await seed(`<${HG}m> a <${HG}Manager> . <${HG}p> a <${T}Person> . <${HG}Manager> ${SUB} <${T}Person> .`);
    const type = {id: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'};
    const triples = await inBoth.readQuery(TriplesBuilder.toNode({id: `${T}Person`}).withPredicate(type).toTriplesQuery());
    expect(triples.map((t) => t.subject.id)).toEqual([`${HG}p`]);
    expect(await people(inBoth)).toEqual([`${HG}m`, `${HG}p`]);
  });
});
