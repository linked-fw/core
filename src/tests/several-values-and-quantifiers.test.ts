import {beforeEach, describe, expect, test} from '@jest/globals';
import {literal, namedNode, quad} from 'oxigraph';
import {Employee, Person} from '../test-helpers/query-fixtures';
import {OxigraphStore, type Value} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {deleteWhereToSparql, selectToSparql, updateWhereToSparql} from '../sparql/irToAlgebra';
import {setShapeGraphs} from '../utils/graphRouting';
import {graphs} from '../ontologies/graphs';

const P = Person as any;
const PROP = 'https://example.org/props/';
const PERSON = 'https://example.org/types/Person';
const node = (name: string) => ({id: `linked://tmp/entities/${name}`});
const short = (id: string) => id.split('/').pop()!;

let store: OxigraphStore;
beforeEach(() => {
  store = new OxigraphStore();
  add('ann', {name: 'Ann', nickName: ['n1', 'n2'], hasFriend: [node('bob'), node('cid')], bestFriend: node('bob')});
  add('bob', {name: 'Bob', nickName: ['n2'], bestFriend: node('moa')});
  add('cid', {name: 'Cid', hasFriend: [node('ann'), node('moa')]});
  add('moa', {name: 'Moa', nickName: ['n1'], hobby: 'Chess'});
});
const add = (id: string, values: Record<string, Value>) =>
  store.add(node(id).id, PERSON, Object.fromEntries(Object.entries(values).map(([key, value]) => [PROP + key, value])));
const found = async (where: (p: any) => any) =>
  ((await P.select().where(where).exec(store)) as {id: string}[]).map((row) => short(row.id)).sort();

describe('a condition on a path with several values', () => {
  test('negated, holds when none of them fits', async () => {
    expect(await found((p) => p.nickNames.equals('n1').not())).toEqual(['bob', 'cid']);
    expect(await found((p) => p.friends.name.equals('Moa').not())).toEqual(['ann', 'bob', 'moa']);
    expect(await found((p) => p.nickNames.equals('n1').not().not())).toEqual(['ann', 'moa']);
    expect(await found((p) => p.nickNames.equals('n1').or(p.name.equals('Bob')).not())).toEqual(['cid']);
  });

  test('is read the same way for the members of a quantifier', async () => {
    expect(await found((p) => p.friends.every((f: any) => f.nickNames.equals('n2')))).toEqual(['bob', 'moa']);
    expect(await found((p) => p.friends.some((f: any) => f.nickNames.equals('n1').not()))).toEqual(['ann']);
    expect(await found((p) => p.friends.none((f: any) => f.nickNames.equals('n1').not()))).toEqual(['bob', 'cid', 'moa']);
  });

  test('does not limit a field of the same path', async () => {
    const rows = await P.select((p: any) => p.nickNames).where((p: any) => p.nickNames.equals('n3').not()).exec(store);
    expect(rows.find((row: any) => row.id === node('ann').id).nickNames.sort()).toEqual(['n1', 'n2']);
  });

  test('selects the same nodes for an update and a delete', async () => {
    await P.update({hobby: 'Go'}).where((p: any) => p.nickNames.equals('n1').not()).exec(store);
    expect(await found((p) => p.hobby.equals('Go'))).toEqual(['bob', 'cid']);
    await P.delete().where((p: any) => p.nickNames.equals('n1').not()).exec(store);
    expect(await found((p) => p.name.isDefined())).toEqual(['ann', 'moa']);
  });

  test('is read the same way in memory', async () => {
    const memory = new InMemoryDataset();
    await memory.createQuery(P.create({name: 'Ann', nickNames: ['n1', 'n2']}));
    await memory.createQuery(P.create({name: 'Bob', nickNames: ['n2']}));
    const rows = await memory.readQuery(P.select((p: any) => p.name).where((p: any) => p.nickNames.equals('n1').not()));
    expect((rows as any[]).map((row) => row.name)).toEqual(['Bob']);
  });
});

describe('counts beside a sub-select that holds only counts', () => {
  const ann = async (fields: (p: any) => any) => {
    const row = await P.select(fields).for(node('ann')).exec(store);
    return JSON.parse(JSON.stringify(row).replace(/linked:\/\/tmp\/entities\//g, ''));
  };
  test('each count has all its values', async () => {
    expect((await ann((p) => ({total: p.friends.size(), of: p.friends.select((f: any) => ({n: f.friends.size()}))}))).total).toBe(2);
    expect((await ann((p) => ({total: p.friends.size(), further: p.friends.friends.size()}))).total).toBe(2);
    const deeper = await ann((p) => ({s: p.friends.select((f: any) => ({n: f.friends.size(), of: f.friends.select((x: any) => ({m: x.nickNames.size()}))}))}));
    expect(deeper.friends.find((f: any) => f.id === 'cid').n).toBe(2);
  });

  test('a sum in a quantifier is not multiplied by a count beside it', async () => {
    // The builders have no sum; an envelope can hold one.
    add('dan', {hasFriend: node('eve')});
    add('eve', {nickName: 5, hasFriend: [node('ann'), node('bob')]});
    const envelope = JSON.stringify(P.select().where((p: any) =>
      p.friends.some((f: any) => f.nickNames.size().equals(5).and(f.friends.size().equals(2)))));
    const rows = await store.readQuery(fromJSON(JSON.parse(envelope.replace('"count"', '"sum"'))) as any);
    expect((rows as any[]).map((row) => short(row.id))).toEqual(['dan']);
  });

  test('a filtered count whose filter reads a further relation', async () => {
    const row = await ann((p) => [p.name, p.friends.where((f: any) => f.name.equals('Moa').or(f.bestFriend.name.equals('Moa'))).size()]);
    expect(row.friends).toBe(1);
  });
});

test('a computed field over a single relation reads one node, not a list', () => {
  const {patterns} = lower(P.select((p: any) => ({length: p.bestFriend.name.strlen()}))) as any;
  expect(patterns.filter((p: any) => p.kind === 'traverse').map((p: any) => p.maxCount)).toEqual([1]);
});

test('isDefined() on a path requires its steps', () => {
  const sparql = selectToSparql(lower(P.select().where((p: any) => p.bestFriend.hobby.isDefined())) as any);
  expect(sparql).toMatch(/type\/?.*\.\n\s*\?a0 <https:\/\/example.org\/props\/bestFriend> \?a1 \./i);
});

/** The body of each EXISTS of a query, from its opening brace. */
const existsBodies = (sparql: string) => sparql.split(/EXISTS\s*\{/).slice(1).map((body) => body.replace(/\s+/g, ' ').trim());

describe('every EXISTS begins with a triple it requires', () => {
  // Jena reads an OPTIONAL at the start of an EXISTS on its own, over the whole store. This engine does
  // not, so the text is what is checked.
  const moa = (f: any) => f.name.equals('Moa');
  const conditions: [string, (p: any) => any][] = [
    ['some', (p) => p.friends.some(moa)],
    ['every', (p) => p.friends.every(moa)],
    ['none with or', (p) => p.friends.none((f: any) => f.name.equals('Moa').or(f.bestFriend.hobby.equals('Chess')))],
    ['every with a missing value', (p) => p.friends.every((f: any) => f.name.equals('Moa').and(f.hobby.equals('Chess')))],
    ['a count', (p) => p.friends.some((f: any) => f.friends.size().gt(1))],
    ['a count or a value', (p) => p.friends.every((f: any) => f.friends.size().gt(1).or(f.hobby.equals('Chess')))],
    ['a quantifier in a quantifier', (p) => p.friends.some((f: any) => f.friends.every(moa))],
    ['several values, negated', (p) => p.nickNames.equals('n1').or(p.friends.name.equals('Moa')).not()],
    ['a filter of its own', (p) => p.friends.where((f: any) => f.hobby.equals('Chess')).some(moa)],
  ];
  test.each(conditions)('%s', (_name, where) => {
    const texts = [
      selectToSparql(lower(P.select().where(where)) as any),
      updateWhereToSparql(lower(P.update({hobby: 'x'}).where(where)) as any),
      deleteWhereToSparql(lower(P.delete().where(where)) as any),
    ];
    for (const sparql of texts) {
      const bodies = existsBodies(sparql);
      expect(bodies.length).toBeGreaterThan(0);
      for (const body of bodies) expect(body).toMatch(/^(\{ SELECT [^{]*WHERE \{ )?\?a\d+ \S+ \S+ \./);
    }
  });

  const byFriend = (f: any) => f.name.equals('Moa').or(f.bestFriend.name.equals('Moa'));
  test.each([
    ['a filtered field', (p: any) => [p.name, p.friends.where(byFriend).name]],
    ['a filtered sub-select', (p: any) => [p.name, p.friends.where(byFriend).select((f: any) => [f.name])]],
    ['a filtered count', (p: any) => [p.name, p.friends.where(byFriend).size()]],
    ['a filtered count over a missing value', (p: any) => [p.friends.where((f: any) => f.bestFriend.name.equals('Moa').not()).size()]],
  ] as [string, (p: any) => any][])('%s', (_name, fields) => {
    const bodies = existsBodies(selectToSparql(lower(P.select(fields)) as any));
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) expect(body).toMatch(/^\?a\d+ \S+ \S+ \./);
  });

  test('a count in it is computed for the members of the row, not of the store', () => {
    const sparql = selectToSparql(lower(P.select().where((p: any) => p.friends.some((f: any) => f.friends.size().gt(1)))) as any);
    expect(existsBodies(sparql)[0]).toMatch(/^\{ SELECT \?a0 \?a1 \(COUNT\(DISTINCT \?\w+\) AS \?\w+\) WHERE \{ \?a0 \S+hasFriend> \?a1 \./);
  });
});

describe('a condition with a property of a query context, on a store with shape graphs', () => {
  const PEOPLE = 'https://acme.example/data/graph/people';
  const STAFF = 'https://acme.example/data/graph/staff';
  let routed: OxigraphStore;
  beforeEach(() => {
    setQueryContext('reader126', node('moa'), Person);
    routed = new OxigraphStore({mapGraphName: (iri: string) => (iri === graphs.default ? 'urn:x-arq:DefaultGraph' : null)} as any);
    setShapeGraphs(routed, {[Person.shape.id]: PEOPLE, [Employee.shape.id]: STAFF});
    // The context's node is described in another graph than the people the write reaches.
    for (const [id, name, graph] of [['ann', 'Moa', PEOPLE], ['bob', 'Bob', PEOPLE], ['moa', 'Moa', STAFF]]) {
      const subject = namedNode(node(id).id);
      routed.store.add(quad(subject, namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode(PERSON), namedNode(graph)));
      routed.store.add(quad(subject, namedNode(`${PROP}name`), literal(name), namedNode(graph)));
    }
    routed.store.add(quad(namedNode(node('ann').id), namedNode(`${PROP}hasFriend`), namedNode(node('moa').id), namedNode(PEOPLE)));
  });
  const nameless = (id: string) => !routed.store.match(namedNode(node(id).id), namedNode(`${PROP}name`), null, null).length;

  const reader = () => getQueryContext('reader126') as any;
  test('a negated comparison deletes only the nodes it holds for', async () => {
    await P.delete().where((p: any) => p.name.equals(reader().name).not()).exec(routed);
    expect(['ann', 'bob'].map(nameless)).toEqual([false, true]);
  });

  test('so does one that is part of a negation, in an update', async () => {
    await P.update({hobby: 'Go'}).where((p: any) => p.name.equals(reader().name).and(p.name.isDefined()).not()).exec(routed);
    const changed = routed.store.match(null, namedNode(`${PROP}hobby`), null, null).map((q) => short(q.subject.value));
    expect(changed).toEqual(['bob']);
  });

  test.each([['none', false], ['every', true]] as const)('and in %s', async (quantifier, annIsDeleted) => {
    await P.delete().where((p: any) => p.friends[quantifier]((f: any) => f.name.equals(reader().name))).exec(routed);
    expect(['ann', 'bob'].map(nameless)).toEqual([annIsDeleted, true]);
  });
});
