import {beforeEach, describe, expect, test} from '@jest/globals';
import {literal, namedNode, quad} from 'oxigraph';
import {Employee, Metric, Person} from '../test-helpers/query-fixtures';
import {Person as LivePerson} from '../test-helpers/live-fixtures';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {mapSparqlSelectResult} from '../sparql/resultMapping';
import {linkedPackage} from '../utils/Package';
import {OxigraphStore, type Value} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {fromJSON} from '../queries/fromJSON';
import {Expr} from '../expressions/Expr';
import {lower} from '../queries/lower';
import {deleteWhereToSparql, selectToSparql, updateWhereToSparql} from '../sparql/irToAlgebra';
import {setShapeGraphs} from '../utils/graphRouting';
import {graphs} from '../ontologies/graphs';

const {linkedShape} = linkedPackage('several-values-test');

/** Its labels are the names the lowering gives to computed fields. */
@linkedShape
class ThingWithExpr extends Shape {
  static targetClass = {id: 'https://example.org/expr/Thing'};
  @literalProperty({path: {id: 'https://example.org/expr/expr'}, maxCount: 1}) get expr(): string { return ''; }
  @literalProperty({path: {id: 'https://example.org/expr/agg'}, maxCount: 1}) get agg(): string { return ''; }
  @literalProperty({path: {id: 'https://example.org/expr/tag'}}) get tags(): string[] { return []; }
  @objectProperty({path: {id: 'https://example.org/expr/part'}, shape: ThingWithExpr}) get parts(): ThingWithExpr[] { return []; }
}

@linkedShape
class OtherThing extends Shape {
  static targetClass = {id: 'https://example.org/expr/Thing'};
  @literalProperty({path: {id: 'https://example.org/expr/otherTag'}}) get tags(): string[] { return []; }
}

const P = Person as any;
const LIVE_PERSON = (LivePerson as any).targetClass.id;
const livePath = (label: string) => (LivePerson.shape.propertyShapes.find((s: any) => s.label === label) as any).path.id as string;
const LIVE_AGE = livePath('age');
const LIVE_FRIEND = livePath('friends');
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

describe('a condition compared with a boolean or another condition', () => {
  const go = (p: any) => p.hobby.equals('Chess');
  const nick = (p: any) => p.nickNames.equals('n1');
  test.each<[string, (p: any) => any, string[]]>([
    ['equals(true)', (p) => go(p).equals(true), ['moa']],
    ['equals(false), also without a value', (p) => go(p).equals(false), ['ann', 'bob', 'cid']],
    ['neq(true)', (p) => go(p).neq(true), ['ann', 'bob', 'cid']],
    ['a negation, equals(true)', (p) => go(p).not().equals(true), ['ann', 'bob', 'cid']],
    ['equals(false), negated', (p) => go(p).equals(false).not(), ['moa']],
    ['with several values, equals(false)', (p) => nick(p).equals(false), ['bob', 'cid']],
    ['with several values, equals(true)', (p) => nick(p).equals(true), ['ann', 'moa']],
    ['two conditions', (p) => go(p).equals(nick(p)), ['bob', 'cid', 'moa']],
    ['two conditions, neq', (p) => go(p).neq(nick(p)), ['ann']],
    ['behind a missing relation', (p) => p.bestFriend.name.equals('Bob').equals(false), ['bob', 'cid', 'moa']],
  ])('%s', async (_name, where, want) => {
    expect(await found(where)).toEqual(want);
    const decoded = fromJSON(JSON.parse(JSON.stringify(P.select().where(where)))) as any;
    expect((await decoded.exec(store)).map((row: {id: string}) => short(row.id)).sort()).toEqual(want);
  });
});

describe('two conditions on one path with several values', () => {
  const has = (value: string) => (p: any) => p.nickNames.equals(value);
  const same = (p: any) => has('n1')(p).equals(has('n2')(p));
  const JUST = ['bob', 'moa'];
  const BOTH_OR_NONE = ['ann', 'cid'];
  const ids = (rows: unknown) => (rows as {id: string}[]).map((row) => short(row.id)).sort();

  test('are compared by whether each holds, not for one value', async () => {
    expect(await found(same)).toEqual(BOTH_OR_NONE);
    expect(await found((p) => same(p).not())).toEqual(JUST);
    expect(await found((p) => has('n1')(p).neq(has('n2')(p)))).toEqual(JUST);
    expect(await found((p) => same(p).equals(false))).toEqual(JUST);
    expect(await found((p) => p.name.equals('Ann').or(same(p)).equals(has('n2')(p)))).toEqual(['ann', 'moa']);
    expect(ids(await P.select().minus(same).exec(store))).toEqual(JUST);
    expect(await found((p) => p.friends.some(same))).toEqual(['ann', 'cid']);
    expect(await found((p) => p.friends.some((f: any) => same(f).not()))).toEqual(['ann', 'cid']);
    expect(await found((p) => p.friends.every(same))).toEqual(['bob', 'moa']);
    const decoded = fromJSON(JSON.parse(JSON.stringify(P.select().where(same)))) as any;
    expect(ids(await decoded.exec(store))).toEqual(BOTH_OR_NONE);
  });

  test('in a delete', async () => {
    await P.delete().where(same).exec(store);
    expect(await found((p) => p.name.isDefined())).toEqual(JUST);
  });

  test('make SPARQL that grows with their number, not with its power', () => {
    const chain = (length: number) => {
      const where = (p: any) => Array.from({length}, (_, i) => (i % 2 ? has('n1')(p) : p.hobby.equals('Chess'))).reduce((a, b) => a.equals(b));
      return selectToSparql(lower(fromJSON(JSON.parse(JSON.stringify(P.select().where(where)))) as any) as any).length;
    };
    expect(chain(40) - chain(20)).toBeLessThan(1.2 * (chain(20) - chain(2)));
    expect(chain(40)).toBeLessThan(6000);
  });
});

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
    expect(deeper.s.find((f: any) => f.id === 'cid').n).toBe(2);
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

test('counts inside a quantifier are those of the member (live: sparql-fuseki.test.ts)', async () => {
  store = new OxigraphStore();
  add('p1', {hasFriend: [node('p2'), node('p3')]});
  add('p2', {hasFriend: [node('p3'), node('p4')]});
  add('p3', {});
  add('p4', {});
  expect(await found((p) => p.friends.some((f: any) => f.friends.size().gt(1)))).toEqual(['p1']);
  expect(await found((p) => p.friends.some((f: any) => f.friends.size().equals(0)))).toEqual(['p1', 'p2']);
  expect(await found((p) => p.friends.every((f: any) => f.friends.size().equals(0)))).toEqual(['p2', 'p3', 'p4']);
  expect(await found((p) => p.friends.none((f: any) => f.friends.size().gte(1)))).toEqual(['p2', 'p3', 'p4']);
});

describe('a filter on a member limits the members, not what is counted of them', () => {
  const byNickName = (p: any) => p.friends.where((f: any) => f.nickNames.equals('n1'));
  beforeEach(() => add('dan', {hasFriend: [node('ann'), node('bob')]}));
  test.each([
    ['in a sub-select', (p: any) => byNickName(p).select((f: any) => ({n: f.nickNames.size()})), {friends: [{id: node('ann').id, n: 2}]}],
    ['beside a computed field', (p: any) => byNickName(p).select((f: any) => ({n: f.nickNames.size(), l: f.name.strlen()})), {friends: [{id: node('ann').id, n: 2, l: 3}]}],
    ['through the relation', (p: any) => byNickName(p).nickNames.size(), {nickNames: 2}],
    ['of the relation itself', (p: any) => byNickName(p).size(), {friends: 1}],
  ] as [string, (p: any) => any, object][])('%s', async (_name, fields, answer) => {
    expect(await P.select(fields).for(node('dan')).exec(store)).toEqual({id: node('dan').id, ...answer});
  });
});

test('a negated comparison with several values of a query context holds when none of them fits', async () => {
  setQueryContext('reader126', node('ann'), Person);
  add('n1', {name: 'n1'});
  add('n2', {name: 'n2'});
  const reader = getQueryContext('reader126') as any;
  const where = (p: any) => p.name.equals(reader.nickNames).not();
  expect(await found(where)).toEqual(['ann', 'bob', 'cid', 'moa']);
  await P.delete().where(where).exec(store);
  // Ann is gone from here on, with her nicknames; the people named like one stay.
  expect(await found((p) => p.name.isDefined())).toEqual(['n1', 'n2']);
});

describe('what stands beside each other is read apart', () => {
  test('MINUS reads its own values of a property that is also selected', async () => {
    const left = async (fields: (p: any) => any) =>
      (await P.select(fields).minus((p: any) => p.hobby.equals('Chess').not()).exec(store)).map((row: any) => short(row.id));
    expect(await left((p) => [p.name, p.hobby])).toEqual(['moa']);
    expect(await left((p) => [p.name])).toEqual(['moa']);
  });

  test('two filters that differ in a text like a placeholder are two filters', () => {
    const filtered = (p: any, name: string) => p.friends.where((f: any) => f.name.equals(name));
    const compiled = (a: string, b: string) =>
      () => mapSparqlSelectResult({head: {vars: []}, results: {bindings: []}}, lower(P.select((p: any) => [filtered(p, a).name, filtered(p, b).hobby])) as any);
    expect(compiled('__ref_500__', '__ref_501__')).toThrow(/two different filters/);
    expect(compiled('__ref_500__', '__ref_500__')).not.toThrow();
    // A date and the text it is written as are two values.
    const day = new Date(0);
    const born = (p: any, value: unknown) => p.friends.where((f: any) => f.birthDate.equals(value));
    expect(() => mapSparqlSelectResult({head: {vars: []}, results: {bindings: []}},
      lower(P.select((p: any) => [born(p, day).name, born(p, day.toISOString()).hobby])) as any)).toThrow(/two different filters/);
  });

  test('a computed field and a property called expr', async () => {
    const x = (id: string) => ({id: `https://example.org/expr/${id}`});
    const things = new OxigraphStore();
    things.add(x('a').id, x('Thing').id, {[x('part').id]: x('b')});
    things.add(x('b').id, x('Thing').id, {[x('expr').id]: 'one', [x('agg').id]: 'two'});
    const rows = await (ThingWithExpr as any).select((t: any) => t.parts.select((m: any) => [m.expr.strlen(), m.agg])).for(x('a')).exec(things);
    expect(rows.parts).toEqual([{id: x('b').id, expr: 3, agg: 'two'}]);
    const both = await (ThingWithExpr as any).select((t: any) => t.parts.select((m: any) => ({long: m.expr.strlen(), expr: m.expr}))).for(x('a')).exec(things);
    expect(both.parts).toEqual([{id: x('b').id, long: 3, expr: 'one'}]);
  });

  test('a computed field or count twice is one field, two different ones are refused', async () => {
    const ann = (fields: (p: any) => any) => P.select(fields).for(node('ann')).exec(store);
    expect(await ann((p) => [p.friends.size(), p.friends.size()])).toEqual({id: node('ann').id, friends: 2});
    expect(await ann((p) => [p.name.strlen(), p.name.strlen()])).toEqual({id: node('ann').id, expr: 3});
    expect((await ann((p) => p.friends.select((f: any) => [f.nickNames.size(), f.nickNames.size()]))).friends).toHaveLength(2);
    await expect(ann((p) => [p.name.strlen(), p.hobby.strlen()])).rejects.toThrow(/Duplicate result key/);
  });
});

test('a member read as two shapes: a count of each of two properties with one label', async () => {
  const x = (id: string) => ({id: `https://example.org/expr/${id}`});
  const things = new OxigraphStore();
  things.add(x('a').id, x('Thing').id, {[x('part').id]: x('b')});
  things.add(x('b').id, x('Thing').id, {[x('tag').id]: ['1', '2'], [x('otherTag').id]: ['2', '3', '4']});
  const owners = async (where: (m: any) => any) =>
    ((await (ThingWithExpr as any).select().where((t: any) => t.parts.some(where)).exec(things)) as any[]).map((row) => row.id);
  const other = (m: any) => m.as(OtherThing).tags;
  expect(await owners((m) => m.tags.size().equals(2).and(other(m).size().equals(3)))).toEqual([x('a').id]);
  expect(await owners((m) => other(m).size().equals(3).and(m.tags.size().equals(2)))).toEqual([x('a').id]);
  expect(await owners((m) => other(m).size().equals(1))).toEqual([]);
});

test('isDefined() is false, not missing, behind a missing relation', async () => {
  const unset = await found((p) => p.bestFriend.hobby.isNotDefined());
  expect(unset).toContain('ann');
  expect(await found((p) => p.bestFriend.hobby.isDefined().equals(false))).toEqual(unset);
  expect(await found((p) => p.bestFriend.hobby.isDefined().oneOf([false]))).toEqual(unset);
  expect(await found((p) => p.bestFriend.hobby.isDefined().equals(true))).toEqual(await found((p) => p.bestFriend.hobby.isDefined()));
});

test('a node named twice is read once: an aggregate does not repeat its values', async () => {
  const metric = 'https://example.org/metric/1';
  const scores = (Metric.shape.propertyShapes.find((s: any) => s.label === 'scores') as any).path.id;
  store.add(metric, (Metric as any).targetClass.id, {});
  for (const score of [1, 2, 3]) store.store.add(quad(namedNode(metric), namedNode(scores), literal(String(score), namedNode('http://www.w3.org/2001/XMLSchema#decimal'))));
  const read = async (value: unknown, ids: string[]) =>
    store.readQuery(fromJSON({v: '1.10', shape: Metric.shape.id, fields: [{value, customKey: 'n'}], subjects: ids} as any) as any);
  expect(await read(['sum', {'@path': 'scores'}], [metric, metric])).toMatchObject([{id: metric, n: 6}]);
  // A count of a constant reads nothing, and has one row.
  const constant = {v: '1.10', shape: Metric.shape.id, fields: [{value: ['count', 1], customKey: 'n'}]};
  expect(await store.readQuery(fromJSON(constant as any) as any)).toMatchObject([{id: metric, n: 1}]);
});

test('a value in a list of oneOf can be a count of the node', async () => {
  const live = new OxigraphStore();
  const people: [string, number, string[]][] = [['a', 2, ['b', 'c']], ['b', 1, []], ['c', 7, []], ['d', 0, []]];
  for (const [id, age, friends] of people) {
    live.add(node(id).id, LIVE_PERSON, {[LIVE_AGE]: age, [LIVE_FRIEND]: friends.map(node)});
  }
  const ids = async (where: (p: any) => any) => {
    const decoded = fromJSON(JSON.parse(JSON.stringify((LivePerson as any).select().where(where)))) as any;
    return ((await live.readQuery(decoded)) as any[]).map((row) => short(row.id)).sort();
  };
  expect(await ids((p) => p.age.oneOf([p.friends.size(), 7]))).toEqual(['a', 'c', 'd']);
  expect(await ids((p) => p.age.notOneOf([p.friends.size(), 7]))).toEqual(['b']);
  // A value that is missing from the list does not stop another from matching.
  expect(await ids((p) => p.age.oneOf([p.bestFriend.age.plus(1), 7]))).toEqual(['c']);
});

test('the sort of a nested select refuses a filter it cannot hold', () => {
  const sorted = (key: (f: any) => any) => () => P.select((p: any) => p.friends.select((f: any) => [f.name]).orderBy(key).limit(1)).for(node('ann')).toJSON();
  expect(sorted((f) => f.friends.where((x: any) => x.name.equals('Moa')))).toThrow(/filter on "friends" cannot be used in the orderBy/);
  expect(sorted((f) => f.hobby)).not.toThrow();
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
  ] as [string, (p: any) => any][])('%s reads its values beside the member, without one', (_name, fields) => {
    const sparql = selectToSparql(lower(P.select(fields)) as any);
    expect(existsBodies(sparql)).toEqual([]);
    // What the filter can do without is OPTIONAL there.
    expect(sparql.replace(/\s+/g, ' ')).toMatch(/OPTIONAL \{ \?a\d+ \S+bestFriend> \?a\d+ \. OPTIONAL \{/);
  });

  test('and a filter with a negation over several values has one that does', () => {
    const sparql = selectToSparql(lower(P.select((p: any) => p.friends.where((f: any) => f.friends.name.equals('Moa').not()).name)) as any);
    const bodies = existsBodies(sparql);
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

  describe('whose node is itself written', () => {
    // Moa has a type and a hobby in the graph the write runs in; her name stands in the other one only.
    beforeEach(() => {
      const write = (property: string, object: ReturnType<typeof namedNode> | ReturnType<typeof literal>) =>
        routed.store.add(quad(namedNode(node('moa').id), namedNode(property), object, namedNode(PEOPLE)));
      const type = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
      for (const typed of routed.store.match(namedNode(node('moa').id), namedNode(type), null, null)) routed.store.delete(typed);
      write(type, namedNode(PERSON));
      write(`${PROP}hobby`, literal('Old'));
    });
    const hobbies = (id: string) =>
      routed.store.match(namedNode(node(id).id), namedNode(`${PROP}hobby`), null, null).map((q) => `${short(q.graph.value)}: ${q.object.value}`);
    const loudly = () => P.update(() => ({hobby: reader().name.ucase()}));

    test.each([
      ['by id', () => loudly().for(node('moa')), false],
      ['by a query context', () => loudly().for(reader()), false],
      ['of all', () => loudly().forAll(), true],
      ['by a condition', () => loudly().where((p: any) => p.hobby.equals('Old').or(p.name.equals('Moa'))), true],
      ['by a condition on the context', () => loudly().where((p: any) => p.hobby.equals('Old').and(reader().name.equals('Moa'))), false],
    ] as [string, () => any, boolean][])('an update %s writes the value it reads there', async (_name, update, annToo) => {
      await update().exec(routed);
      expect(hobbies('moa')).toEqual(['people: MOA']);
      expect(hobbies('ann')).toEqual(annToo ? ['people: MOA'] : []);
    });

    test('an update by id of a shape stored in one graph', async () => {
      const employee = (Employee as any).targetClass.id;
      const eve = namedNode(node('eve').id);
      const type = namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
      // Both types, as this store infers none: the context is read as a Person.
      for (const t of [employee, PERSON]) routed.store.add(quad(eve, type, namedNode(t), namedNode(STAFF)));
      routed.store.add(quad(eve, namedNode(`${PROP}hobby`), literal('Old'), namedNode(STAFF)));
      routed.store.add(quad(eve, namedNode(`${PROP}name`), literal('Eve'), namedNode(PEOPLE)));
      setQueryContext('reader126', node('eve'), Person);
      await (Employee as any).update(() => ({hobby: reader().name.ucase()})).for(node('eve')).exec(routed);
      expect(hobbies('eve')).toEqual(['staff: EVE']);
    });

    test('a value read of the target and one of the context, which are one node', async () => {
      await P.update((p: any) => ({hobby: p.hobby.concat(reader().name)})).for(node('moa')).exec(routed);
      expect(hobbies('moa')).toEqual(['people: OldMoa']);
    });

    test('a delete by a condition reads the context there too', async () => {
      await P.delete().where((p: any) => p.hobby.equals('Old').and(reader().name.equals('Other'))).exec(routed);
      expect(hobbies('moa')).toEqual(['people: Old']);
      await P.delete().where((p: any) => p.hobby.equals('Old').and(reader().name.equals('Moa'))).exec(routed);
      expect(hobbies('moa')).toEqual([]);
    });
  });

  describe('whose properties stand in different graphs', () => {
    // Moa: name in staff, hobby in people, nick names in both. Ann has her name and hobby in people.
    const add = (id: string, property: string, value: string, graph: string) =>
      routed.store.add(quad(namedNode(node(id).id), namedNode(`${PROP}${property}`), literal(value), namedNode(graph)));
    beforeEach(() => {
      add('moa', 'hobby', 'Chess', PEOPLE);
      add('ann', 'hobby', 'Chess', PEOPLE);
    });
    const hobby = (id: string) => routed.store.match(namedNode(node(id).id), namedNode(`${PROP}hobby`), null, null).map((q) => q.object.value).sort();
    const likeMoa = (p: any) => p.name.equals(reader().name).and(p.hobby.equals(reader().hobby));
    const both = () => P.update(() => ({hobby: reader().name.concat(reader().hobby.ucase())}));

    test.each([
      ['by id', () => both().for(node('ann'))],
      ['of all', () => both().forAll()],
      ['by a condition on one, computed from the other', () => P.update(() => ({hobby: reader().name.concat('CHESS')})).where((p: any) => p.hobby.equals(reader().hobby))],
    ] as [string, () => any][])('an update %s writes the value of both', async (_name, update) => {
      await update().exec(routed);
      expect(hobby('ann')).toEqual(['MoaCHESS']);
    });

    test('two fields, each from one', async () => {
      await P.update(() => ({hobby: reader().hobby.ucase(), name: reader().name.ucase()})).for(node('ann')).exec(routed);
      expect(hobby('ann')).toEqual(['CHESS']);
      expect(routed.store.match(namedNode(node('ann').id), namedNode(`${PROP}name`), null, null).map((q) => q.object.value)).toEqual(['MOA']);
    });

    test('a select, a minus and a delete by a condition on both', async () => {
      const ids = async (query: any) => (await routed.readQuery(query) as any[]).map((row) => short(row.id)).sort();
      expect(await ids(P.select().where(likeMoa))).toEqual(['ann']);
      expect(await ids(P.select().minus(likeMoa))).toEqual(['bob', 'moa']);
      await P.delete().where(likeMoa).exec(routed);
      expect(['ann', 'bob', 'moa'].map(nameless)).toEqual([true, false, false]);
    });

    test('two contexts', async () => {
      setQueryContext('other126', node('bob'), Person);
      add('bob', 'hobby', 'Go', STAFF);
      const other = getQueryContext('other126') as any;
      await P.update(() => ({hobby: reader().name.concat(other.hobby, reader().hobby, other.name)})).for(node('ann')).exec(routed);
      expect(hobby('ann')).toEqual(['MoaGoChessBob']);
    });

    test('a property read twice is one value, whichever graphs its values stand in', async () => {
      for (const [nick, graph] of [['m1', PEOPLE], ['m2', STAFF], ['m1', STAFF]]) add('moa', 'nickName', nick, graph);
      const nick = {'@ctx': 'reader126', '@path': 'nickNames'};
      const envelope = {...JSON.parse(JSON.stringify(P.update({hobby: 'x'}).for(node('ann')))), data: {hobby: ['CONCAT', nick, nick]}};
      await (fromJSON(envelope) as any).exec(routed);
      expect(hobby('ann')).toEqual(['m1m1', 'm2m2']);
      // Three triples and two graphs still find each node once.
      const named = P.select().where((p: any) => p.name.equals(reader().name).and(reader().nickNames.equals('m1').or(reader().nickNames.equals('m2'))));
      expect((await routed.readQuery(named) as any[]).map((row) => short(row.id)).sort()).toEqual(['ann', 'moa']);
      expect(await P.select().where((p: any) => p.name.equals(reader().name)).count(routed)).toBe(2);
    });

    describe('with two values of one property in two graphs', () => {
      beforeEach(() => {
        add('moa', 'nickName', 'm1', PEOPLE);
        add('moa', 'nickName', 'm2', STAFF);
      });
      const has = (nick: string) => reader().nickNames.equals(nick);
      const oneNotOther = (p: any) => p.name.equals('Bob').and(has('m1')).and(has('m2').not());
      const unlessBoth = (p: any) => p.name.equals('Bob').and(has('m1')).and(has('m2').not().not());
      const ids = async (query: any) => (await routed.readQuery(query) as any[]).map((row) => short(row.id)).sort();

      test('a select and a minus see both, also in a negation', async () => {
        expect(await ids(P.select().where(oneNotOther))).toEqual([]);
        expect(await ids(P.select().where(unlessBoth))).toEqual(['bob']);
        expect(await ids(P.select().minus(oneNotOther))).toEqual(['ann', 'bob', 'moa']);
        expect(await ids(P.select().minus(unlessBoth))).toEqual(['ann', 'moa']);
      });

      test('and in a quantifier', async () => {
        const some = (condition: () => any) => P.select().where((p: any) => p.friends.some((f: any) => f.name.equals('Moa').and(condition())));
        expect(await ids(some(() => has('m1').and(has('m2').not())))).toEqual([]);
        expect(await ids(some(() => has('m1').and(has('m2').not().not())))).toEqual(['ann']);
      });

      test('an update and a delete write only what it holds for', async () => {
        await P.update({hobby: 'Go'}).where(oneNotOther).exec(routed);
        expect(hobby('bob')).toEqual([]);
        await P.update({hobby: 'Go'}).where(unlessBoth).exec(routed);
        expect(hobby('bob')).toEqual(['Go']);
        await P.delete().where(oneNotOther).exec(routed);
        expect(nameless('bob')).toBe(false);
        await P.delete().where(unlessBoth).exec(routed);
        expect(nameless('bob')).toBe(true);
      });
    });

    test('a longer path is read in the graph of each node, and a type or a link in two graphs is one', async () => {
      const link = (from: string, to: string, graph: string) =>
        routed.store.add(quad(namedNode(node(from).id), namedNode(`${PROP}bestFriend`), namedNode(node(to).id), namedNode(graph)));
      const type = namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
      // Bob, in people, is the best friend of Moa, in staff and in people; Moa has her type in both.
      for (const graph of [PEOPLE, STAFF]) link('moa', 'bob', graph);
      routed.store.add(quad(namedNode(node('moa').id), type, namedNode(PERSON), namedNode(PEOPLE)));
      link('bob', 'moa', PEOPLE);
      const best = () => reader().bestFriend;
      const ids = async (query: any) => (await routed.readQuery(query) as any[]).map((row) => short(row.id)).sort();
      expect(await ids(P.select().where((p: any) => p.name.equals(best().name)))).toEqual(['bob']);
      expect(await ids(P.select().where((p: any) => p.name.equals(best().bestFriend.name)))).toEqual(['ann', 'moa']);
      expect(await P.select().where((p: any) => p.name.equals(best().name).not()).count(routed)).toBe(2);
      expect(await P.select((p: any) => ({name: p.name, best: best().name})).for(node('ann')).exec(routed)).toMatchObject({name: 'Moa', best: 'Bob'});
      const grouped = P.select((p: any) => ({name: p.name, n: Expr.count(), long: p.hobby.strlen().plus(best().name.strlen()).max()})).groupBy('name');
      expect((await routed.readQuery(grouped) as any[]).find((row) => row.name === 'Moa')).toMatchObject({n: 2, long: 8});
      await P.update(() => ({hobby: best().name.ucase()})).for(node('ann')).exec(routed);
      expect(hobby('ann')).toEqual(['BOB']);
      await P.delete().where((p: any) => p.name.equals(best().name)).exec(routed);
      expect(['ann', 'bob', 'moa'].map(nameless)).toEqual([false, true, false]);
    });

    test('one graph variable for the type and one for each property', async () => {
      const graphVariables = async (condition: (p: any) => any) => {
        routed.queries.length = 0;
        await routed.readQuery(P.select().where(condition));
        return [...new Set(routed.queries[0].match(/\?g_s\d/g))];
      };
      expect(await graphVariables((p) => p.name.equals(reader().name).or(p.hobby.equals(reader().name)))).toEqual(['?g_s0', '?g_s1']);
      expect(await graphVariables(likeMoa)).toEqual(['?g_s0', '?g_s1', '?g_s2']);
    });
  });
});
