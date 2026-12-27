import {afterAll, beforeEach, describe, expect, test} from '@jest/globals';
import {literal, namedNode, quad} from 'oxigraph';
import {Expr} from '../expressions/Expr';
import {fillQueryContexts} from '../queries/ContextRef';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {inTransaction} from '../queries/transactionQuery';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {graphs} from '../ontologies/graphs';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {deleteWhereToSparql, selectToSparql} from '../sparql/irToAlgebra';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {setShapeGraphs} from '../utils/graphRouting';
import {linkedPackage} from '../utils/Package';

/** What the review of paths of a query context found, and what it did not look at. */
const {linkedShape} = linkedPackage('context-paths-reviewed-test');
const NS = 'http://example.org/cr/';
const ex = (term: string) => ({id: `${NS}${term}`});

@linkedShape
class Fan extends Shape {
  static targetClass = ex('Fan');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('note'), maxCount: 1}) get note(): string { return ''; }
  @literalProperty({path: ex('tag')}) get tags(): string[] { return []; }
  @objectProperty({path: ex('best'), shape: Fan, maxCount: 1}) get best(): Fan { return null; }
  @objectProperty({path: ex('friend'), shape: Fan}) get friends(): Fan[] { return []; }
  @objectProperty({path: {seq: [ex('friend'), ex('friend')]}, shape: Fan}) get second(): Fan[] { return []; }
}

@linkedShape
class Star extends Shape {
  static targetClass = ex('Star');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @objectProperty({path: {inv: ex('likes')}, shape: Fan}) get fans(): Fan[] { return []; }
}

const F = Fan as any;
const me = () => getQueryContext('cr', Fan) as any;
const you = () => getQueryContext('cr2', Fan) as any;
const star = () => getQueryContext('cr-star', Star) as any;
let store: OxigraphStore;

const FANS = ex('graph/fans').id;
const STARS = ex('graph/stars').id;
const seed = (routed = false) => {
  store = new OxigraphStore({mapGraphName: (iri: string) => (iri === graphs.default ? 'urn:none' : null)} as never);
  const graph = (iri: string) => (routed ? [namedNode(iri)] : []) as [any];
  const add = (id: string, type: string, values: Record<string, any>, iri = FANS) => {
    store.store.add(quad(namedNode(ex(id).id), namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode(ex(type).id), ...graph(iri)));
    for (const [key, value] of Object.entries(values)) for (const one of [value].flat()) {
      store.store.add(quad(namedNode(ex(id).id), namedNode(ex(key).id), typeof one === 'object' ? namedNode(one.id) : literal(one), ...graph(iri)));
    }
  };
  add('ann', 'Fan', {name: 'ann', tag: ['x', 'y'], best: ex('bob'), friend: [ex('bob'), ex('cat')], likes: ex('star')});
  add('bob', 'Fan', {name: 'bob', tag: 'y', friend: ex('dan'), likes: ex('star')});
  add('cat', 'Fan', {name: 'cat', best: ex('dan'), friend: ex('ann')});
  add('dan', 'Fan', {tag: 'x'});
  add('star', 'Star', {name: 'star'}, STARS);
  if (routed) setShapeGraphs(store as never, {[Fan.shape.id]: FANS, [Star.shape.id]: STARS});
};
beforeEach(() => {
  seed();
  setQueryContext('cr', ex('ann'), Fan);
  setQueryContext('cr2', ex('bob'), Fan);
  setQueryContext('cr-star', ex('star'), Star);
});
afterAll(() => ['cr', 'cr2', 'cr-star'].forEach((name) => setQueryContext(name, null)));

const all = ['ann', 'bob', 'cat', 'dan'];
const short = (rows: {id: string}[]) => rows.map(({id}) => id.slice(NS.length)).sort();
const left = async () => short(await F.select().exec(store));
const sent = (query: any) => fromJSON(fillQueryContexts(JSON.parse(JSON.stringify(query)))) as any;

describe('a node that is lost', () => {
  const shape = Fan.shape.id;
  const lost: Record<string, object> = {
    'a value of the condition': {op: 'delete', mode: 'where', where: {name: {'@id': '', '@path': 'name'}}},
    'a relation of its own': {op: 'delete', mode: 'where', where: ['some', {'@id': '', '@path': 'friends'}, {name: 'bob'}]},
    'a context without a name': {op: 'delete', mode: 'where', where: {name: {'@ctx': '', '@path': 'name'}}},
    'the data of an update': {op: 'update', mode: 'forAll', data: {note: {'@id': '', '@path': 'name'}}},
    'a node of the data': {op: 'update', mode: 'forAll', data: {best: {'@id': ''}}},
    'a node to remove': {op: 'update', mode: 'forAll', data: {friends: {'@remove': ['']}}},
    'the target of an update': {op: 'update', mode: 'for', targetId: '', data: {note: 'x'}},
    'one of the ids': {op: 'delete', mode: 'ids', ids: ['']},
    'no text': {op: 'delete', mode: 'where', where: {name: {'@id': 5, '@path': 'name'}}},
    'the subject of a read': {op: 'select', fields: ['name'], subject: ''},
    'one of its subjects': {op: 'select', fields: ['name'], subjects: ['', ex('ann').id]},
    'the subject of a count': {op: 'count', subject: ''},
    'the subject of an ask': {op: 'ask', subject: null},
  };
  test.each(Object.entries(lost))('is refused where it is read: %s', (_name, json) => {
    const read = () => lower(fromJSON({shape, ...json} as any) as any);
    expect(read).toThrow(/^Invalid .*(not empty|a node is)/);
  });

  test('is refused in a lowered query, never a variable', () => {
    const lowered = (node: unknown) => {
      const ir = JSON.parse(JSON.stringify(lower(F.delete().where((p: any) => p.name.equals(me().name)))));
      for (const pattern of ir.wherePatterns) if (pattern.node) pattern.node = node;
      return ir;
    };
    expect(deleteWhereToSparql(lowered(ex('ann').id))).toContain(`<${ex('ann').id}> <${ex('name').id}>`);
    for (const node of ['', undefined, null, 5]) expect(() => deleteWhereToSparql(lowered(node))).toThrow(/has no node/);
    // A place of the plan that names the node of a context by its alias.
    const ir: any = lower(F.select((p: any) => p.name).where((p: any) => p.name.equals(me().name)));
    const {to} = ir.patterns.find((pattern: any) => pattern.node);
    expect(() => selectToSparql({...ir, groupBy: [{kind: 'alias_expr', alias: to}]})).toThrow(/would match every node/);
  });
});

describe('an inverse relation of a context, stored with its members in another graph', () => {
  const cases: [string, () => any, string[]][] = [
    ['size', () => star().fans.size().equals(0), []],
    ['size, two', () => star().fans.size().equals(2), all],
    ['some', () => star().fans.some((f: any) => f.name.equals('bob')), all],
    ['none', () => star().fans.none((f: any) => f.name.equals('bob')), []],
    ['a value', () => star().fans.name.equals('ann'), all],
  ];
  test.each(cases)('%s', async (_name, condition, reached) => {
    for (const routed of [false, true]) {
      for (const form of [(query: any) => query, sent]) {
        seed(routed);
        expect(short(await form(F.select().where(condition)).exec(store))).toEqual(reached);
        await form(F.delete().where(condition)).exec(store);
        expect(await left()).toEqual(all.filter((id) => !reached.includes(id)));
      }
    }
  });

  test('in a condition on groups', async () => {
    seed(true);
    const by = (condition: (n: any) => any) => F.select((p: any) => ({name: p.name, n: Expr.count()})).groupBy('name').having('n', condition).exec(store);
    expect((await by((n) => n.lt(star().fans.size()))).length).toBe(4);
    expect((await by((n) => n.gte(star().fans.size()))).length).toBe(0);
    expect((await by(() => star().fans.name.equals('bob'))).length).toBe(4);
  });
});

test.each(['x', null, {}, {'@id': ex('ann').id}].map((argument) => [JSON.stringify(argument), argument]))('a count of %s is refused', (_name, argument) => {
  expect(() => fromJSON({op: 'delete', mode: 'where', shape: Fan.shape.id, where: ['=', ['count', argument], 1]} as any)).toThrow(/counts the values of one path/);
});

test('a selected property without a name is `expr`, beside one of the node with that label', async () => {
  const rows = await F.select((p: any) => [p.name, me().name]).exec(store);
  expect(rows.find((row: any) => row.id === ex('bob').id)).toEqual({id: ex('bob').id, name: 'bob', expr: 'ann'});
  expect((await F.select(() => me().best.name).for(ex('cat')).exec(store))).toEqual({id: ex('cat').id, expr: 'bob'});
  expect((await F.select((p: any) => [p.best.name, me().best]).for(ex('cat')).exec(store))).toMatchObject({expr: ex('bob')});
});

test('a condition on groups that is negated holds when none of several values fits, as in `where`', async () => {
  // The names: ann, bob, cat and one without. The friends of ann: bob and cat.
  const conditions: [(name: any) => any, (string | null)[]][] = [
    [(n) => n.equals(me().friends.name), ['bob', 'cat']],
    [(n) => n.equals(me().friends.name).not(), [null, 'ann']],
    [(n) => n.neq(me().friends.name), ['ann', 'bob', 'cat']],
    [(n) => n.equals(me().friends.name).not().not(), ['bob', 'cat']],
    [(n) => n.equals(me().friends.name).not().and(n.equals('ann')), ['ann']],
    [(n) => n.equals(me().friends.name).and(n.equals(me().best.name).not()), ['cat']],
    [(n) => n.equals(me().friends.name).not().or(n.equals('cat')), [null, 'ann', 'cat']],
    [(n) => n.equals(me().friends.name).or(n.equals('ann')).not(), [null]],
    [(n) => n.equals(me().friends.name).and(n.equals('bob').or(n.equals(me().friends.best.name).not())).not(), [null, 'ann']],
  ];
  const names = (rows: any[]) => rows.map((row) => row.name ?? null).sort((a, b) => (a === null ? -1 : b === null ? 1 : a.localeCompare(b)));
  for (const [condition, expected] of conditions) {
    for (const form of [(query: any) => query, sent]) {
      expect(names(await form(F.select((p: any) => p.name).where((p: any) => condition(p.name))).exec(store))).toEqual(expected);
      expect(names(await form(F.select((p: any) => ({name: p.name, n: Expr.count()})).groupBy('name').having('name', condition)).exec(store))).toEqual(expected);
    }
  }
});

describe('two contexts that are the same node are that node, in every form of the query', () => {
  beforeEach(() => setQueryContext('cr2', ex('ann'), Fan));
  const forms: ((query: any) => any)[] = [(query) => query, (query) => fromJSON(JSON.parse(JSON.stringify(query))), sent];
  /** What each form does, on a store of its own, or how it fails. */
  const each = async (run: (form: (query: any) => any) => Promise<unknown>) => {
    const answers = [];
    for (const form of forms) {
      seed();
      answers.push(await run(form).catch((error) => String(error)));
    }
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
    return answers[0];
  };
  const conditions: [string, (p: any) => any, string[]][] = [
    // One value has to fit both, as for `p.tags` used twice.
    ['and', () => me().tags.equals('x').and(you().tags.equals('y')), []],
    ['and, the same value', () => me().tags.equals('x').and(you().tags.equals('x')), all],
    ['or', () => me().tags.equals('q').or(you().tags.equals('y')), all],
    ['further on', () => me().friends.name.equals('bob').and(you().friends.best.name.equals('dan')), []],
    ['one side negated', () => me().tags.equals('x').and(you().tags.equals('y').not()), []],
    ['against the node', (p) => p.name.equals(me().friends.name).and(p.tags.equals(you().friends.tags)), ['bob']],
    ['beside quantifiers', (p) => p.friends.some((f: any) => f.tags.equals(me().tags).and(f.name.equals(you().friends.name))), ['ann']],
    ['two quantifiers', () => me().friends.some((f: any) => f.name.equals('bob')).and(you().friends.some((f: any) => f.name.equals('cat'))), all],
  ];
  test.each(conditions)('%s', async (_name, condition, expected) => {
    for (const [test, reached] of [[condition, expected], [(p: any) => condition(p).not(), all.filter((id) => !expected.includes(id))]] as const) {
      expect(await each(async (form) => short(await form(F.select().where(test)).exec(store)))).toEqual(reached);
      expect(await each((form) => form(F.select().where(test).toCount()).exec(store))).toBe(reached.length);
      expect(await each(async (form) => {
        await form(F.update({note: 'x'}).where(test)).exec(store);
        return store.store.match(null, namedNode(ex('note').id), null, null).map((q) => q.subject.value.slice(NS.length)).sort();
      })).toEqual(reached);
      expect(await each(async (form) => {
        await form(F.delete().where(test)).exec(store);
        return left();
      })).toEqual(all.filter((id) => !reached.includes(id)));
    }
  });

  test('fields, filters on a relation, values of an update, and groups', async () => {
    const queries = [
      () => F.select((p: any) => ({name: p.name, a: me().best.name, b: you().best.name, n: me().friends.size(), m: you().friends.size()})),
      () => F.select((p: any) => [p.friends.where((f: any) => f.name.equals(me().best.name)).name, p.friends.where((f: any) => f.name.equals(you().best.name)).tags]),
      () => F.select((p: any) => [p.friends.where((f: any) => f.equals(me().best)).name, p.friends.where((f: any) => f.equals(you().best)).tags]),
      () => F.select((p: any) => [p.friends.where((f: any) => f.equals(me())).name, p.friends.where((f: any) => f.equals(you())).tags]),
      () => F.select((p: any) => ({name: p.name, n: Expr.count()})).groupBy('name').having('name', (n: any) => n.equals(me().friends.name).and(n.equals(you().friends.best.name).not())),
    ];
    for (const query of queries) expect(typeof await each((form) => form(query()).exec(store))).toBe('object');
    expect(await each(async (form) => {
      await form(F.update(() => ({note: me().best.name.concat(you().best.name)})).forAll()).exec(store);
      return store.store.match(null, namedNode(ex('note').id), null, null).map((q) => q.object.value);
    })).toEqual(Array(4).fill('bobbob'));
  });
});

test('a missing aggregate passes the negation of a condition, also beside a context', async () => {
  // The first tag of a group: cat has none.
  const by = async (condition: (tag: any) => any) =>
    (await F.select((p: any) => ({name: p.name, tag: p.tags.min()})).groupBy('name').having('tag', condition).exec(store)).map((row: any) => row.name).sort();
  expect(await by((tag) => tag.equals('x').not())).toEqual(['bob', 'cat']);
  expect(await by((tag) => tag.equals(me().tags).not())).toEqual(['cat']);
  expect(await by((tag) => tag.equals('x').and(tag.equals(you().friends.name).not()).not())).toEqual(['bob', 'cat']);
});

describe('beside the rest of a query', () => {
  const named = (p: any) => p.name.equals(me().friends.name);

  test('explicit graphs', async () => {
    seed(true);
    expect(short(await F.select().where(named).from([FANS]).exec(store))).toEqual(['bob', 'cat']);
    expect(await F.select().where(named).from([STARS]).exec(store)).toEqual([]);
    expect(await F.select().where((p: any) => p.name.equals(me().friends.name).not()).from([STARS]).count(store)).toBe(0);
    expect(await F.select().where(() => star().name.equals('star')).from([FANS]).exists(store)).toBe(false);
    expect(await F.select().where(() => star().name.equals('star')).from([FANS, STARS]).exists(store)).toBe(true);
  });

  test('ask', async () => {
    expect(await F.select().where(named).exists(store)).toBe(true);
    expect(await F.select().where(named).for(ex('ann')).exists(store)).toBe(false);
    expect(await F.select().where((p: any) => p.name.equals(me().best.best.name)).exists(store)).toBe(false);
  });

  test('a transaction', () => {
    const view = inTransaction(F.update({note: 'x'}), 't1' as any) as any;
    const json = JSON.parse(JSON.stringify(view.where(named)));
    expect(json).toMatchObject({txId: 't1', where: {name: {'@ctx': 'cr', '@path': 'friends.name'}}});
    expect(fillQueryContexts(json)).toMatchObject({txId: 't1', where: {name: {'@id': ex('ann').id, '@path': 'friends.name'}}});
  });

  test('a preloaded component', async () => {
    const card = {query: F.select((p: any) => ({name: p.name, mine: me().best.name})), fields: undefined as any};
    card.fields = card.query.fields();
    const rows = await F.select((p: any) => p.best.preloadFor(card)).where(named).exec(store);
    expect(rows).toEqual(expect.arrayContaining([{id: ex('cat').id, best: {id: ex('dan').id, name: null, mine: 'bob'}}]));
  });

  test('sorting with missing keys', async () => {
    const order = async (direction: string, ...rest: ((p: any) => any)[]) =>
      (await F.select((p: any) => p.name).orderBy(rest[0] ?? ((p: any) => p.name.concat(me().best.name)), direction).exec(store)).map((row: any) => row.name);
    expect(await order('ASC')).toEqual(['ann', 'bob', 'cat', null]);
    expect(await order('DESC')).toEqual(['cat', 'bob', 'ann', null]);
    // The key is missing for all: nobody is left out.
    expect((await order('ASC', (p) => p.name.concat(me().best.best.name))).length).toBe(4);
  });

  test('a path of several steps', async () => {
    // The friends of ann's friends: dan and ann.
    expect(short(await F.select().where((p: any) => me().second.some((s: any) => s.equals(p))).exec(store))).toEqual(['ann', 'dan']);
    expect(short(await F.select().where((p: any) => p.name.equals(me().second.name)).exec(store))).toEqual(['ann']);
    await F.delete().where(() => me().second.size().equals(3)).exec(store);
    expect(await left()).toEqual(all);
    await F.delete().where((p: any) => me().second.some((s: any) => s.name.equals(p.name))).exec(store);
    expect(await left()).toEqual(['bob', 'cat', 'dan']);
  });

  test('several values where the shape allows one', async () => {
    store.store.add(quad(namedNode(ex('ann').id), namedNode(ex('name').id), literal('cat')));
    const same = (p: any) => p.name.equals(me().name);
    expect(short(await F.select().where(same).exec(store))).toEqual(['ann', 'cat']);
    expect(await F.select().where(same).count(store)).toBe(2);
    // The negation trusts the shape and tests each value, as for the node's own (`dan` has none).
    expect(short(await F.select().where((p: any) => p.name.equals('ann').not()).exec(store))).toEqual(all);
    expect(short(await F.select().where((p: any) => same(p).not()).exec(store))).toEqual(all);
    await F.delete().where(same).exec(store);
    expect(await left()).toEqual(['bob', 'dan']);
  });
});

test('a path as the value of an update says what to write instead', () => {
  for (const value of [() => me().name, (p: any) => p.name]) {
    expect(() => F.update((p: any) => ({note: value(p)})).for(ex('dan')).toJSON()).toThrow(/'note' was given a path.*path\.str\(\)/);
  }
  expect(() => F.update({best: me().best}).for(ex('dan')).toJSON()).toThrow(/'best' was given a path/);
});
