import {afterAll, beforeAll, beforeEach, describe, expect, test} from '@jest/globals';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {shacl} from '../ontologies/shacl';
import {graphs} from '../ontologies/graphs';
import {xsd} from '../ontologies/xsd';
import {linkedPackage} from '../utils/Package';
import {setQueryContext, getQueryContext} from '../queries/QueryContext';
import {Expr} from '../expressions/Expr';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {setShapeGraphs} from '../utils/graphRouting';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {FusekiStore} from '../test-helpers/FusekiStore';
import {DATASET_NAME, FUSEKI_BASE_URL, createTestDataset, executeSparqlQuery, executeSparqlUpdate} from '../test-helpers/fuseki-test-store';
import {lower} from '../queries/lower';
import {updateToSparql} from '../sparql/irToAlgebra';
import {describeFuseki} from '../test-helpers/fuseki-live';

/**
 * A computed update without a result (a value it reads is missing, or a function fails) keeps the old
 * value, and what that owns. It deleted the old value and wrote nothing.
 */
const {linkedShape} = linkedPackage('computed-no-result-test');
const X = 'https://example.org/cnr/';
const at = (name: string) => ({id: `${X}${name}`});

@linkedShape
class Place extends Shape {
  static targetClass = at('Place');
  @literalProperty({path: at('street'), maxCount: 1}) get street(): string { return ''; }
}
@linkedShape
class Address extends Shape {
  static targetClass = at('Address');
  @literalProperty({path: at('street'), maxCount: 1}) get street(): string { return ''; }
  @objectProperty({path: at('place'), shape: Place, contains: true, maxCount: 1}) get place(): Place { return null as any; }
}
@linkedShape
class Human extends Shape {
  static targetClass = at('Human');
  @literalProperty({path: at('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: at('hobby'), maxCount: 1}) get hobby(): string { return ''; }
  @literalProperty({path: at('age'), maxCount: 1, datatype: xsd.integer}) get age(): number { return 0; }
  @literalProperty({path: at('tag')}) get tag(): string[] { return []; }
  @objectProperty({path: at('friend'), shape: Human, maxCount: 1}) get friend(): Human { return null as any; }
  @objectProperty({path: at('knows'), shape: Human}) get knows(): Human[] { return []; }
  @objectProperty({path: at('home'), shape: Address, contains: true, maxCount: 1}) get home(): Address { return null as any; }
  @objectProperty({path: at('blank'), shape: Address, nodeKind: shacl.BlankNodeOrIRI, maxCount: 1}) get blank(): Address { return null as any; }
}
const H = Human as any;

// `a` has an age, no hobby, and a friend without one; `b` has a hobby and no friend.
const DATA = `
<${X}a> a <${X}Human> ; <${X}name> "A" ; <${X}age> 5 ; <${X}tag> "7", "x" ; <${X}friend> <${X}f> ; <${X}knows> <${X}f>, <${X}b> ;
  <${X}home> <${X}h> ; <${X}blank> [ a <${X}Address> ; <${X}street> "bs" ] .
<${X}h> a <${X}Address> ; <${X}street> "hs" ; <${X}place> <${X}p> . <${X}p> a <${X}Place> ; <${X}street> "ps" .
<${X}b> a <${X}Human> ; <${X}name> "B" ; <${X}hobby> "go" ; <${X}age> 1 .
<${X}f> a <${X}Human> ; <${X}name> "F" .
<${X}ctx> a <${X}Human> ; <${X}name> "Ctx" .`;
const OWNED = ['blank street bs', 'h place p', 'h street hs', 'p street ps'];

type Case = [name: string, run: (u: any) => any, a: Record<string, string>];
const update = (fields: (p: any) => object) => H.update(fields);
const CASES: Case[] = [
  ['a property of its own', () => update((p) => ({name: p.hobby.ucase()})), {name: 'A'}],
  ['a property of a linked node', () => update((p) => ({name: p.friend.hobby.ucase()})), {name: 'A'}],
  ['a property of a context', () => update(() => ({name: (getQueryContext('cnr') as any).hobby.ucase()})), {name: 'A'}],
  ['a function that fails', () => update((p) => ({name: Expr.ifThen(p.age.divide(0).gt(1), 'x', 'y')})), {name: 'A'}],
  ['beside other fields', () => update((p) => ({name: p.hobby.ucase(), hobby: 'new', age: null})), {name: 'A', hobby: 'new', age: ''}],
  ['beside one with a result', () => update((p) => ({name: p.hobby.ucase(), age: p.age.plus(1)})), {name: 'A', age: '6'}],
  ['one of several linked nodes has it', () => update((p) => ({name: Expr.concat(p.knows.hobby, '!')})), {name: 'go!'}],
  ['a default gives a result', () => update((p) => ({name: p.hobby.defaultTo('none')})), {name: 'none'}],
  ['null clears', () => update(() => ({name: null})), {name: ''}],
  ['undefined clears', () => update(() => ({name: undefined})), {name: ''}],
];
const BEFORE: Record<string, string> = {name: 'A', hobby: '', age: '5', tag: '7,x'};
const TARGETS: [string, (u: any) => any][] = [
  ['for(id)', (u) => u.for(at('a'))],
  ['where', (u) => u.where((p: any) => p.home.street.equals('hs'))],
  ['forAll()', (u) => u.forAll()],
];

type Engine = {store: any; load(graph?: string): Promise<void>; rows(): Promise<string[]>};
const short = (term: string) => term.replace(X, '');
const READ = `SELECT ?s ?p ?o { { ?s ?p ?o } UNION { GRAPH ?g { ?s ?p ?o } } FILTER(!CONTAINS(STR(?p), "#type")) }`;
const insert = (graph?: string) => {
  // Turtle's `a` and `[ ]` are SPARQL's too.
  return `INSERT DATA { ${graph ? `GRAPH <${graph}> { ${DATA} }` : DATA} }`;
};

function suite(engine: () => Engine) {
  setQueryContext('cnr', at('ctx'), Human as any);
  const valuesOf = async (node: string) => {
    const out: Record<string, string[]> = {name: [], hobby: [], age: [], tag: []};
    for (const row of await engine().rows()) {
      const [s, p, ...o] = row.split(' ');
      if (s === node && out[p]) out[p].push(o.join(' '));
    }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...new Set(v)].sort().join(',')]));
  };
  const owned = async () => (await engine().rows()).filter((row) => /^(blank|h|p) (street|place) /.test(row)).sort();

  describe.each<[string, string | undefined]>([['the default graph', undefined], ['a routed graph', `${X}graph/people`]])('in %s', (_where, graph) => {
    beforeEach(async () => {
      await engine().load(graph);
      setShapeGraphs(engine().store, graph ? {[H.shape.id]: graph, [(Address as any).shape.id]: graph, [(Place as any).shape.id]: graph} : {});
    });

    describe.each(TARGETS)('%s', (_target, target) => {
      test.each(CASES)('%s', async (_name, build, changed) => {
        await target((build as any)()).exec(engine().store);
        expect(await valuesOf('a')).toEqual({...BEFORE, ...changed});
        expect(await owned()).toEqual(OWNED);
      });
    });

    test('several values: each goes by its own result', async () => {
      // There is no hobby, so only `7` has a result.
      await update((p) => ({tag: Expr.ifThen(p.tag.equals('7'), 'seven', p.hobby.ucase())})).for(at('a')).exec(engine().store);
      expect((await valuesOf('a')).tag).toBe('seven,x');
    });

    test('several values computed from themselves, beside a field with one that owns something', async () => {
      await update((p) => ({tag: Expr.concat(p.tag, '!'), hobby: 'new', home: null})).for(at('a')).exec(engine().store);
      expect(await valuesOf('a')).toEqual({...BEFORE, tag: '7!,x!', hobby: 'new'});
      expect(await owned()).toEqual(OWNED.filter((row) => row.startsWith('blank')));
    });

    test('an owned value and a blank value stay with all they hold, and go when there is a result', async () => {
      const compute = (value: (p: any, field: string) => unknown) => update((p) => Object.fromEntries(['home', 'blank'].map((field) =>
        [field, Expr.ifThen(p.name.equals('A'), value(p, field) as any, value(p, field) as any)]))).for(at('a')).exec(engine().store);
      await compute((p, field) => p.friend[field]); // the friend has neither
      expect(await owned()).toEqual(OWNED);
      const links = (rows: string[]) => rows.filter((row) => /^a (home|blank) /.test(row)).map((row) => row.split(' ')[1]).sort();
      expect(links(await engine().rows())).toEqual(['blank', 'home']);
      // Computed as what it already is: nothing changes either.
      await compute((p, field) => p[field]);
      expect(await owned()).toEqual(OWNED);
      await compute((p) => p.friend);
      expect(await owned()).toEqual([]);
      expect((await engine().rows()).filter((row) => /^a (home|blank) /.test(row)).sort()).toEqual(['a blank f', 'a home f']);
    });
  });
}

/** `[s, p, o]` as one row; a blank node is written `blank`. */
const rowOf = (terms: {type: string; value: string}[]) => terms.map((t) => (t.type === 'bnode' ? 'blank' : short(t.value))).join(' ');

describe('a computed update without a result keeps the old value (oxigraph)', () => {
  const run = {store: undefined as unknown as OxigraphStore};
  suite(() => ({
    get store() { return run.store; },
    load: async (graph) => {
      run.store = new OxigraphStore({mapGraphName: (iri) => (iri === graphs.default ? 'urn:x-arq:DefaultGraph' : null)});
      run.store.store.update(insert(graph));
    },
    rows: async () => (run.store.store.query(READ) as Map<string, any>[]).map((row) =>
      rowOf(['s', 'p', 'o'].map((v) => ({type: row.get(v).termType === 'BlankNode' ? 'bnode' : '', value: row.get(v).value})))),
  }));
});

describeFuseki('a computed update without a result keeps the old value', () => {
  const store = new FusekiStore(FUSEKI_BASE_URL, DATASET_NAME);
  beforeAll(async () => { await createTestDataset(); });
  afterAll(async () => { await executeSparqlUpdate('DROP ALL'); });
  suite(() => ({
    store,
    load: async (graph) => {
      // `clearAllData` empties the default graph only.
      await executeSparqlUpdate('DROP ALL');
      await executeSparqlUpdate(insert(graph));
    },
    rows: async () => (await executeSparqlQuery(READ)).results.bindings.map((row: any) => rowOf([row.s, row.p, row.o])),
  }));
});

test('a property computed from itself is matched once: a second match costs the square of its values', () => {
  const sparql = (query: any) => updateToSparql(lower(query) as any);
  const matches = (text: string, path: string) => text.split('WHERE')[1].split(`<${X}${path}>`).length - 1;
  const own = sparql(update((p) => ({tag: Expr.concat(p.tag, '!')})).for(at('a')));
  expect(matches(own, 'tag')).toBe(1);
  expect(own).toContain('BIND(IF(BOUND(?computed_tag), ?old_tag, ?computed_tag) AS ?drop_tag)');
  expect(matches(sparql(update((p) => ({name: Expr.concat(p.tag, '!')})).for(at('a'))), 'name')).toBe(1);
});

test('InMemoryDataset refuses a computed value before it writes the other fields', async () => {
  const store = new InMemoryDataset();
  await H.create({name: 'A', hobby: 'go'}).withId(at('m').id).exec(store);
  await expect(update((p) => ({hobby: 'new', name: p.age.str()})).for(at('m')).exec(store)).rejects.toThrow(/computed value/);
  expect(await H.select((p: any) => [p.name, p.hobby]).exec(store)).toEqual([expect.objectContaining({name: 'A', hobby: 'go'})]);
});
