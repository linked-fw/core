import {afterAll, beforeEach, describe, expect, test} from '@jest/globals';
import {namedNode} from 'oxigraph';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';

/**
 * A SPARQL variable is named after a node and a label. Two reads must not share one: two shapes can give one
 * label to different predicates, and ids or labels can differ only in characters a variable cannot hold.
 */
const {linkedShape} = linkedPackage('variable-names-test');
const NS = 'http://example.org/vn/';
const ex = (term: string) => ({id: `${NS}${term}`});

/** Another view of the same nodes: its `name` is another predicate. */
@linkedShape
class Alias extends Shape {
  static targetClass = ex('Alias');
  @literalProperty({path: ex('aliasName'), maxCount: 1}) get name(): string { return ''; }
}

@linkedShape
class Member extends Shape {
  static targetClass = ex('Member');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('dash'), maxCount: 1}) get 'a-b'(): string { return ''; }
  @literalProperty({path: ex('line'), maxCount: 1}) get a_b(): string { return ''; }
  @literalProperty({path: ex('expr1'), maxCount: 1}) get expr(): string { return ''; }
  @literalProperty({path: ex('expr2'), maxCount: 1}) get 'expr-'(): string { return ''; }
  @literalProperty({path: ex('steps'), list: true}) get steps(): string[] { return []; }
  @literalProperty({path: ex('cell'), maxCount: 1}) get steps__cell(): string { return ''; }
  @literalProperty({path: ex('one'), maxCount: 1}) get one(): string { return ''; }
  @literalProperty({path: ex('tag')}) get tags(): string[] { return []; }
  @literalProperty({path: ex('two'), maxCount: 1}) get two(): string { return ''; }
  @objectProperty({path: ex('friend'), shape: Member, maxCount: 1}) get friend(): Member { return null; }
  @objectProperty({path: ex('friend'), shape: Member}) get friends(): Member[] { return []; }
}

/** Redeclares properties over the same predicates. */
@linkedShape
class Sub extends Member {
  static targetClass = ex('Sub');
  @literalProperty({path: ex('name'), maxCount: 1, minLength: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('tag'), maxCount: 1}) get tags(): any { return ''; }
}

/** What a context is read as: a node of another class, so that the reads of members do not find it. */
@linkedShape
class Reader extends Shape {
  static targetClass = ex('Other');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
}

const M = Member as any;
let store: OxigraphStore;
beforeEach(() => {
  store = new OxigraphStore();
  store.add(ex('x').id, ex('Member').id, {
    [ex('name').id]: 'xn', [ex('aliasName').id]: 'xa', [ex('dash').id]: 'dash', [ex('line').id]: 'line', [ex('one').id]: 'old', [ex('friend').id]: ex('y'),
  });
  for (const id of ['y', 'c-1', 'c_1']) {
    store.add(ex(id).id, ex('Other').id, {[ex('name').id]: `${id} name`, [ex('aliasName').id]: `${id} alias`});
    store.add(ex(id).id, ex('Alias').id, {});
  }
  setQueryContext('vn1', ex('c-1'), Reader);
  setQueryContext('vn2', ex('c_1'), Reader);
});
afterAll(() => { setQueryContext('vn1', null); setQueryContext('vn2', null); });
const held = (label: string) => store.store.match(namedNode(ex('x').id), namedNode(ex(label).id)).map((q) => q.object.value);
const first = () => getQueryContext('vn1') as any;
const second = () => getQueryContext('vn2') as any;

type Read = (p: any) => any;
const pairs: [string, Read, string, Read, string][] = [
  ['two contexts whose ids differ in one replaced character', () => first().name, 'c-1 name', () => second().name, 'c_1 name'],
  ['one label of a context over two predicates', () => first().name, 'c-1 name', () => first().as(Alias).name, 'c-1 alias'],
  ['one label of the node over two predicates', (p) => p.name, 'xn', (p) => p.as(Alias).name, 'xa'],
  ['one label of a linked node over two predicates', (p) => p.friend.name, 'y name', (p) => p.friend.as(Alias).name, 'y alias'],
  ['two labels that differ in one replaced character', (p) => p['a-b'], 'dash', (p) => p.a_b, 'line'],
];
const cases = pairs.flatMap(([name, a, va, b, vb]) => [[name, a, va, b, vb], [`${name}, the other way round`, b, vb, a, va]] as typeof pairs);

describe.each(cases)('%s', (_name, a, va, b, vb) => {
  const both = (p: any) => ({one: a(p).concat('!'), two: b(p).concat('!')});
  const targets: [string, (update: any) => any][] = [
    ['an id', (u) => u.for(ex('x'))], ['a condition', (u) => u.where((p: any) => p.one.equals('old'))], ['all', (u) => u.forAll()],
  ];

  test.each(targets)('two computed fields of an update of %s', async (_target, on) => {
    await on(M.update(both)).exec(store);
    expect([held('one'), held('two')]).toEqual([[`${va}!`], [`${vb}!`]]);
  });

  test('a computed field beside the condition of the update', async () => {
    await M.update((p: any) => ({two: b(p).concat('!')})).where((p: any) => a(p).equals(va)).exec(store);
    expect(held('two')).toEqual([`${vb}!`]);
  });

  test('both in one computed field, and in the condition of a delete', async () => {
    await M.update((p: any) => ({two: a(p).concat(b(p).concat(''))})).for(ex('x')).exec(store);
    expect(held('two')).toEqual([`${va}${vb}`]);
    await M.delete().where((p: any) => a(p).equals(va).and(b(p).equals(va))).exec(store);
    expect(held('one')).toEqual(['old']);
    await M.delete().where((p: any) => a(p).equals(va).and(b(p).equals(vb))).exec(store);
    expect(held('one')).toEqual([]);
  });

  test('a select, its condition and a minus', async () => {
    const rows = await M.select(both).where((p: any) => a(p).equals(va).and(b(p).equals(vb))).exec(store);
    expect(rows).toEqual([{id: ex('x').id, one: `${va}!`, two: `${vb}!`}]);
    expect(await M.select().minus((p: any) => a(p).equals(va).and(b(p).equals(vb))).exec(store)).toEqual([]);
  });
});

describe('the fields of a select', () => {
  const x = ex('x');
  test('named fields over two predicates with one label', async () => {
    expect(await M.select((p: any) => ({a: p.name, b: p.as(Alias).name})).for(x).exec(store)).toEqual({id: x.id, a: 'xn', b: 'xa'});
    expect(await M.select((p: any) => [p['a-b'], p.a_b]).for(x).exec(store)).toEqual({id: x.id, 'a-b': 'dash', a_b: 'line'});
  });

  test('beside a condition, an inline filter or a sort by the other predicate', async () => {
    expect(await M.select((p: any) => [p.name]).where((p: any) => p.as(Alias).name.equals('xa')).orderBy((p: any) => p.as(Alias).name).exec(store))
      .toEqual([{id: x.id, name: 'xn'}]);
    const field = (p: any) => p.friends.where((f: any) => f.as(Alias).name.equals('y alias')).select((f: any) => [f.name]);
    expect(await M.select((p: any) => [field(p)]).for(x).exec(store)).toEqual({id: x.id, friends: [{id: ex('y').id, name: 'y name'}]});
  });

  test('the keys of a grouped select, in another order than the fields', async () => {
    const fields = (p: any) => ({a: p.name, b: p.as(Alias).name, last: p.one.max()});
    expect(await M.select(fields).groupBy('b', 'a').exec(store)).toEqual([{a: 'xn', b: 'xa', last: 'old'}]);
  });

  test('beside a computed field whose name a label becomes', async () => {
    store.add(ex('y').id, ex('Other').id, {[ex('expr1').id]: 'e1', [ex('expr2').id]: 'e2'});
    const row = {id: ex('y').id, c: 'y name!', p: 'e2', q: 'e1'};
    const fields = [(f: any) => ({c: f.name.concat('!'), p: f['expr-'], q: f.expr}), (f: any) => ({p: f['expr-'], q: f.expr, c: f.name.concat('!')})];
    for (const read of fields) expect(await M.select((p: any) => [p.friends.select(read)]).for(x).exec(store)).toEqual({id: x.id, friends: [row]});
  });

  test('beside a list whose cells a label becomes', async () => {
    const [first, second] = [ex('l1'), ex('l2')];
    const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
    store.add(x.id, ex('Member').id, {[ex('steps').id]: first, [ex('cell').id]: 'c'});
    store.add(first.id, `${RDF}List`, {[`${RDF}first`]: 's1', [`${RDF}rest`]: second});
    store.add(second.id, `${RDF}List`, {[`${RDF}first`]: 's2', [`${RDF}rest`]: {id: `${RDF}nil`}});
    const want = {id: x.id, steps: ['s1', 's2'], steps__cell: 'c'};
    expect(await M.select((p: any) => [p.steps, p.steps__cell]).for(x).exec(store)).toEqual(want);
    expect(await M.select((p: any) => [p.steps__cell, p.steps]).for(x).exec(store)).toEqual(want);
  });

  test('under one key, are refused', async () => {
    await expect(M.select((p: any) => [p.name, p.as(Alias).name]).for(x).exec(store)).rejects
      .toThrow(/Duplicate result key "name".*\{a: p\.name, b: p\.as\(Sub\)\.name\}/);
  });

  test('under one key over one predicate, are one field', async () => {
    store.add(x.id, ex('Member').id, {[ex('tag').id]: ['t1', 't2']});
    const read = (fields: Read) => M.select(fields).for(x).exec(store);
    expect(await read((p) => [p.name, p.as(Sub).name])).toEqual({id: x.id, name: 'xn'});
    for (const fields of [(p: any) => [p.tags, p.as(Sub).tags], (p: any) => [p.as(Sub).tags, p.tags]]) {
      expect([...(await read(fields)).tags].sort()).toEqual(['t1', 't2']);
    }
    const friends = [{id: ex('y').id, name: 'y name'}];
    expect(await read((p) => [p.friends.name, p.friends.as(Sub).name])).toEqual({id: x.id, friends});
    expect(await read((p) => [p.friends.select((f: any) => [f.name, f.as(Sub).name])])).toEqual({id: x.id, friends});
    expect(await read((p) => ({a: p.name, b: p.as(Sub).name, c: p.as(Alias).name}))).toEqual({id: x.id, a: 'xn', b: 'xn', c: 'xa'});
  });
});

test('two updated properties whose labels differ in one replaced character', async () => {
  await M.update((p: any) => ({'a-b': p['a-b'].concat('1'), a_b: p.a_b.concat('2')})).for(ex('x')).exec(store);
  expect([held('dash'), held('line')]).toEqual([['dash1'], ['line2']]);
  await M.update({'a-b': 'new', a_b: null}).for(ex('x')).exec(store);
  expect([held('dash'), held('line')]).toEqual([['new'], []]);
});
