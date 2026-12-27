import {afterAll, beforeEach, describe, expect, test} from '@jest/globals';
import {namedNode} from 'oxigraph';
import {getQueryContext, setQueryContext, UnresolvedContextError} from '../queries/QueryContext';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {fromJSON} from '../queries/fromJSON';
import {Expr} from '../expressions/Expr';
import {lower} from '../queries/lower';
import {fillQueryContexts, KEEP_CONTEXT} from '../queries/ContextRef';
import {queryDependencies} from '../queries/queryDependencies';
import {splitQuery} from '../live/keys';

/**
 * What is read of a query context: a path of one step or more, from a node that has to be an instance
 * of the shape it is read as. Real answers, of the builder, of its envelope and of the filled in envelope.
 */
const {linkedShape} = linkedPackage('context-paths-test');
const NS = 'http://example.org/cp/';
const ex = (term: string) => ({id: `${NS}${term}`});

@linkedShape
class Thing extends Shape {
  static targetClass = ex('Thing');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
  @literalProperty({path: ex('note'), maxCount: 1}) get note(): string { return ''; }
}

@linkedShape
class Person extends Thing {
  static targetClass = ex('Person');
  @literalProperty({path: ex('level'), maxCount: 1}) get level(): number { return 0; }
  @literalProperty({path: ex('nick')}) get nicks(): string[] { return []; }
  @objectProperty({path: ex('best'), shape: Person, maxCount: 1}) get best(): Person { return null; }
  @objectProperty({path: ex('friend'), shape: Person}) get friends(): Person[] { return []; }
}

/** A `name` of its own, over the same predicate. */
@linkedShape
class Secret extends Thing {
  static targetClass = ex('Secret');
  @literalProperty({path: ex('name'), maxCount: 1, minLength: 1}) get name(): string { return ''; }
}

const P = Person as any;
let store: OxigraphStore;
const me = () => getQueryContext('cp', Person) as any;
const set = (id: string | null, shape: any = Person) => setQueryContext('cp', id && ex(id), shape);
afterAll(() => set(null));

const seed = () => {
  store = new OxigraphStore();
  const person = (id: string, values: Record<string, any>) => store.add(ex(id).id, ex('Person').id, Object.fromEntries(
    Object.entries({name: id, ...values}).map(([key, value]) => [ex(key).id, value])));
  person('ann', {level: 1, nick: ['a1', 'a2'], best: ex('bob'), friend: [ex('bob'), ex('cat')]});
  person('bob', {level: 2, best: ex('cat'), friend: [ex('cat')]});
  person('cat', {level: 3, nick: ['c1']});
  person('dan', {level: 3, note: 'cat'});
  // Everything a person has but the type.
  store.add(ex('ghost').id, ex('Ghost').id, {[ex('name').id]: 'ann', [ex('nick').id]: ['a1'], [ex('best').id]: ex('bob'), [ex('friend').id]: [ex('bob')]});
  set('ann');
};
beforeEach(seed);

/** The answer of a query, the same as built, as read back from its envelope, and with its contexts filled in for a server. */
const answer = async (query: any): Promise<any> => {
  const json = JSON.parse(JSON.stringify(query));
  const built = await query.exec(store);
  expect(await (fromJSON(json) as any).exec(store)).toEqual(built);
  expect(JSON.parse(JSON.stringify(fromJSON(json)))).toEqual(json);
  const filled = fillQueryContexts(json);
  expect(JSON.stringify(filled)).not.toContain('@ctx');
  expect(JSON.parse(JSON.stringify(fromJSON(filled)))).toEqual(filled);
  expect(await (fromJSON(filled) as any).exec(store)).toEqual(built);
  return built;
};
const short = (id: string) => id.slice(NS.length);
const ids = async (query: any) => (await answer(query) as any[]).map((row) => short(row.id)).sort();
const where = (condition: (p: any) => any) => ids(P.select().where(condition));
const all = ['ann', 'bob', 'cat', 'dan'];

describe('a condition', () => {
  const cases: [string, (p: any) => any, string[]][] = [
    ['one step', (p) => p.name.equals(me().name), ['ann']],
    ['two steps', (p) => p.name.equals(me().best.name), ['bob']],
    ['three steps', (p) => p.name.equals(me().best.best.name), ['cat']],
    ['through several values', (p) => p.name.equals(me().friends.name), ['bob', 'cat']],
    ['the node at the end', (p) => p.best.equals(me().best.best), ['bob']],
    ['a missing value', (p) => p.name.equals(me().best.note), []],
    ['a missing value, negated', (p) => p.name.equals(me().best.note).not(), all],
    ['a missing step, negated', (p) => p.name.equals(me().best.best.best.name).not(), all],
    ['an own missing value, negated, is the same', (p) => p.name.equals(p.note).not(), all],
    ['negated', (p) => p.name.equals(me().best.name).not(), ['ann', 'cat', 'dan']],
    ['several values, negated', (p) => p.name.equals(me().friends.name).not(), ['ann', 'dan']],
    ['a count', (p) => p.level.equals(me().friends.size()), ['bob']],
    ['a count further on', (p) => p.level.equals(me().best.friends.size()), ['ann']],
    ['a count of none', (p) => p.level.gt(me().best.best.friends.size()), all],
    ['isDefined', () => me().best.name.isDefined(), all],
    ['isDefined of none', () => me().best.best.best.name.isDefined(), []],
    ['or', (p) => p.name.equals(me().best.note).or(p.level.equals(3)), ['cat', 'dan']],
    ['in a quantifier', (p) => p.friends.some((f: any) => f.name.equals(me().best.best.name)), ['ann', 'bob']],
    ['in none', (p) => p.friends.none((f: any) => f.name.equals(me().best.best.name)), ['cat', 'dan']],
    ['in every', (p) => p.friends.every((f: any) => f.name.equals(me().best.best.name)), ['bob', 'cat', 'dan']],
    ['in a computed operand', (p) => p.level.equals(me().best.level.plus(1)), ['cat', 'dan']],
    ['of its own relation: some', (p) => me().friends.some((f: any) => f.name.equals('cat')), all],
    ['of its own relation: some, none such', () => me().friends.some((f: any) => f.name.equals('dan')), []],
    ['of its own relation: none', () => me().friends.none((f: any) => f.name.equals('dan')), all],
    ['of its own relation: every', () => me().friends.every((f: any) => f.level.gt(2)), []],
    ['of its own relation further on', () => me().best.friends.every((f: any) => f.level.gt(2)), all],
    ['of its own relation, beside another', (p) => me().friends.some((f: any) => f.nicks.equals('c1')).and(p.level.equals(1)), ['ann']],
    ['of its own relation: a node', () => me().friends.equals(ex('cat')), all],
    ['of its own relation, against the queried node', (p) => me().friends.some((f: any) => f.equals(p)), ['bob', 'cat']],
    ['of its own relation, against a value of the queried node', (p) => me().friends.none((f: any) => f.name.equals(p.name)), ['ann', 'dan']],
  ];
  test.each(cases)('%s', async (_name, condition, expected) => {
    expect(await where(condition)).toEqual(expected);
    // The other reads, and a minus, agree.
    expect(await P.select().where(condition).count(store)).toBe(expected.length);
    expect(await ids(P.select().minus(condition))).toEqual(all.filter((id) => !expected.includes(id)));
    // So do the writes: they reach these nodes and no other.
    const update = P.update({note: 'touched'}).where(condition);
    const json = JSON.parse(JSON.stringify(update));
    for (const write of [update, fromJSON(json), fromJSON(fillQueryContexts(json))] as any[]) {
      seed();
      await write.exec(store);
      const touched = store.store.match(null, namedNode(ex('note').id), null, null).filter((q) => q.object.value === 'touched');
      expect(touched.map((q) => short(q.subject.value)).sort()).toEqual(expected);
    }
  });

  test.each(cases)('%s, of a delete', async (_name, condition, expected) => {
    await P.delete().where(condition).exec(store);
    const left = store.store.match(null, namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode(ex('Person').id), null);
    expect(left.map((q) => short(q.subject.value)).sort()).toEqual(all.filter((id) => !expected.includes(id)));
  });
});

describe('a condition on the context alone', () => {
  test.each([
    ['equals', () => me().name.equals('ann'), true],
    ['equals, further on', () => me().best.name.equals('bob'), true],
    ['equals another', () => me().best.name.equals('cat'), false],
    ['of two contexts', () => me().best.name.equals(me().friends.name), true],
  ] as [string, () => any, boolean][])('%s', async (_name, condition, holds) => {
    expect(await where(condition)).toEqual(holds ? all : []);
    expect(await ids(P.select().minus(condition))).toEqual(holds ? [] : all);
  });
});

describe('a field', () => {
  test('is a value of the row, whatever its path', async () => {
    const fields = (p: any) => ({
      name: p.name, mine: me().name, best: me().best.best.name, sum: p.level.plus(me().best.level), many: me().friends.size(), none: me().best.note,
    });
    const rows = await answer(P.select(fields).where((p: any) => p.level.lt(3)).orderBy((p: any) => p.name));
    expect(rows).toEqual([
      {id: ex('ann').id, name: 'ann', mine: 'ann', best: 'cat', sum: 3, many: 2, none: null},
      {id: ex('bob').id, name: 'bob', mine: 'ann', best: 'cat', sum: 4, many: 2, none: null},
    ]);
  });

  test('beside a filtered relation, a count and a page', async () => {
    const fields = (p: any) => ({
      best: me().best.name, n: p.friends.size(), friends: p.friends.where((f: any) => f.name.equals(me().best.best.name)).select((f: any) => [f.name]),
    });
    const rows = await answer(P.select(fields).orderBy((p: any) => p.name).limit(2));
    expect(rows).toEqual(['ann', 'bob'].map((id) => (
      {id: ex(id).id, best: 'bob', n: id === 'ann' ? 2 : 1, friends: [{id: ex('cat').id, name: 'cat'}]})));
  });

  test('sorts by one', async () => {
    const rows = await answer(P.select((p: any) => p.name).orderBy((p: any) => p.level.minus(me().best.level).times(-1)).limit(2));
    expect(rows.map((row: any) => row.name).sort()).toEqual(['cat', 'dan']);
  });

  test('in a sub-select', async () => {
    const rows = await answer(P.select((p: any) => p.friends.select((f: any) => ({name: f.name, mine: me().best.name}))).for(ex('ann')));
    expect([...rows.friends].sort((a: any, b: any) => a.name.localeCompare(b.name))).toEqual([
      {id: ex('bob').id, name: 'bob', mine: 'bob'}, {id: ex('cat').id, name: 'cat', mine: 'bob'}]);
  });

  test('of a grouped select, in its condition and in an aggregate', async () => {
    const by = P.select((p: any) => ({level: p.level, n: Expr.count(), top: p.level.plus(me().best.level).max()}))
      .where((p: any) => p.name.equals(me().name).not())
      .groupBy('level');
    const rows = await answer(by);
    expect([...rows].sort((a: any, b: any) => a.level - b.level)).toEqual([{level: 2, n: 1, top: 4}, {level: 3, n: 2, top: 5}]);
  });

  test('of a grouped select, in the condition on the groups', async () => {
    const by = (condition: (field: any) => any, name = 'level', fields: (p: any) => object = () => ({})) =>
      answer(P.select((p: any) => ({level: p.level, n: Expr.count(), ...fields(p)})).groupBy('level').having(name, condition));
    const levels = async (...args: Parameters<typeof by>) => (await by(...args)).map((row: any) => row.level).sort();
    const top = (p: any) => ({top: p.name.max()});
    for (const fields of [undefined, top]) {
      expect(await levels((l) => l.equals(me().level), 'level', fields)).toEqual([1]);
      expect(await levels((l) => l.equals(me().best.best.level), 'level', fields)).toEqual([3]);
      expect(await levels((n) => n.gt(me().level), 'n', fields)).toEqual([3]);
      // Of several values, one is enough, and the group is answered once.
      expect(await levels((l) => l.gte(me().friends.level), 'level', fields)).toEqual([2, 3]);
      expect(await levels((l) => l.neq(me().friends.level), 'level', fields)).toEqual([1, 2, 3]);
      // Beside a count of the same values, and a condition that needs none.
      expect(await levels((n) => n.equals(me().nicks.size()), 'n', fields)).toEqual([3]);
      expect(await levels((l) => l.equals(2).or(l.equals(me().level)), 'level', fields)).toEqual([1, 2]);
    }
    expect((await by((l) => l.gte(me().friends.level), 'level', top)).find((row: any) => row.level === 3)).toMatchObject({n: 2, top: 'dan'});
    const best = P.select((p: any) => ({best: p.best, n: Expr.count()})).groupBy('best').having('best', (b: any) => b.equals(me().best));
    expect(await answer(best)).toEqual([{best: ex('bob'), n: 1}]);
    const sorted = P.select((p: any) => ({level: p.level, far: p.level.minus(me().best.level).max()})).groupBy('level')
      .having('level', (l: any) => l.gte(me().friends.level)).orderBy('far', 'DESC').limit(1);
    expect(await answer(sorted)).toEqual([{level: 3, far: 1}]);

    set('ghost'); // no value: only what needs none
    expect(await levels((l) => l.equals(2).or(l.equals(me().level)))).toEqual([2]);
    expect(await levels((n) => n.gt(me().nicks.size()), 'n')).toEqual([1, 2, 3]);
    const where = await answer(P.select((p: any) => p.level).where((p: any) => p.level.equals(me().level).not()));
    expect(await levels((l) => l.equals(me().level).not())).toEqual([...new Set(where.map((row: any) => row.level))].sort());
  });

  test('of a grouped select is no key, and its field is an aggregate', () => {
    const grouped = (field: any, ...keys: string[]) => P.select((p: any) => ({level: p.level, mine: field(), n: Expr.count()})).groupBy('level', ...keys);
    expect(() => grouped(() => me().level, 'mine')).toThrow(/computed expression; group keys are paths/);
    expect(() => grouped(() => me().level)).toThrow(/neither a group key nor an aggregate/);
    expect(() => grouped(() => Expr.count().plus(me().level))).toThrow(/combines an aggregate/);
  });

  test('of several values has no place in a row', () => {
    for (const field of [() => me().friends.name, () => me().nicks, () => me().friends.best.name]) {
      expect(() => P.select(field).toJSON()).toThrow(/can hold several values/);
    }
  });
});

describe('the value of a write', () => {
  const note = (id: string) => store.store.match(namedNode(ex(id).id), namedNode(ex('note').id), null, null).map((q) => q.object.value);
  const link = (id: string) => store.store.match(namedNode(ex(id).id), namedNode(ex('best').id), null, null).map((q) => short(q.object.value));
  const run = async (query: any, check: () => void) => {
    const json = JSON.parse(JSON.stringify(query));
    for (const write of [query, fromJSON(json), fromJSON(fillQueryContexts(json))] as any[]) {
      seed();
      await write.exec(store);
      check();
    }
  };

  /** A bare path is a value in an envelope; the builder computes one, as of the queried node. */
  const copy = (property: string, path: string, start: object = {'@ctx': 'cp'}) =>
    fromJSON({...JSON.parse(JSON.stringify(P.update({name: 'x'}).for(ex('dan')))), data: {[property]: {...start, '@path': path}}} as any);

  test('by id, by a condition and of all', async () => {
    await run(P.update(() => ({note: me().best.best.name.concat('!')})).for(ex('dan')), () => expect(note('dan')).toEqual(['cat!']));
    await run(copy('note', 'best.best.name'), () => expect(note('dan')).toEqual(['cat']));
    await run(P.update(() => ({note: me().best.name.ucase()})).where((p: any) => p.name.equals(me().best.best.name)), () => {
      expect(note('cat')).toEqual(['BOB']);
      expect(note('ann')).toEqual([]);
    });
    await run(P.update(() => ({note: me().best.name.ucase()})).forAll(), () => expect(all.map(note)).toEqual(all.map(() => ['BOB'])));
    await run(copy('best', 'best.best'), () => expect(link('dan')).toEqual(['cat']));
  });

  // The step after a missing one starts at no node, and must not match every such link in the store.
  // Without a value to write, the old one stays, as for a path of the written node.
  test('of a path that misses a step is no value', async () => {
    await run(copy('note', 'best.best.best.name'), () => expect(note('dan')).toEqual(['cat']));
    const missing = P.update(() => ({note: me().best.best.best.name.ucase()}));
    for (const update of [missing.forAll(), missing.where((p: any) => p.level.gt(0))]) {
      await run(update, () => expect(all.map(note)).toEqual([[], [], [], ['cat']]));
    }
    await run(copy('best', 'best.best.best.best'), () => expect(link('dan')).toEqual([]));
    // The same path of the written node.
    await run(P.update((p: any) => ({note: p.best.best.best.name.ucase()})).for(ex('dan')), () => expect(note('dan')).toEqual(['cat']));
    await run(P.update((p: any) => ({note: p.best.best.best.name.ucase()})).for(ex('ann')), () => expect(note('ann')).toEqual([]));
  });
});

describe('a node that is not an instance of the shape', () => {
  const values: [string, any, (c: any) => any][] = [
    ['its own value', Person, (c) => c.name],
    ['one of a linked node', Person, (c) => c.best.name],
    ['several values', Person, (c) => c.friends.name],
    ['a cast', Thing, (c) => c.as(Person).nicks],
    ['an inherited property of a cast', Thing, (c) => c.as(Person).name],
    ['the same label on both shapes', Thing, (c) => c.as(Secret).name],
  ];
  const ctx = (shape: any) => getQueryContext('cp', shape) as any;

  test.each(values)('gives no value: %s', async (_name, shape, value) => {
    set('ghost', shape);
    const read = () => value(ctx(shape));
    const same = (p: any) => p.name.equals(read()).or(p.nicks.equals(read()));
    expect(await where(same)).toEqual([]);
    // As a property that is missing, also in a negation.
    expect(await where((p) => same(p).not())).toEqual(all);
    if (read().isDefined) expect(await where(() => read().isDefined())).toEqual([]);
    await P.delete().where(same).exec(store);
    await P.update(() => ({note: 'x'})).where(same).exec(store);
    expect(await ids(P.select())).toEqual(all);
    expect(store.store.match(null, namedNode(ex('note').id), null, null).map((q) => q.object.value)).toEqual(['cat']);
  });

  test('counts none, has no members and writes no value', async () => {
    set('ghost');
    expect(await where((p) => p.level.gt(me().friends.size()))).toEqual(all);
    expect(await where(() => me().friends.some((f: any) => f.name.equals('bob')))).toEqual([]);
    expect(await where(() => me().friends.none((f: any) => f.name.equals('bob')))).toEqual(all);
    await P.update(() => ({note: me().name.ucase()})).for(ex('dan')).exec(store);
    expect(store.store.match(namedNode(ex('dan').id), namedNode(ex('note').id), null, null).map((q) => q.object.value)).toEqual(['cat']);
    expect(await answer(P.select(() => ({mine: me().name, many: me().friends.size()})).for(ex('bob')))).toEqual({id: ex('bob').id, mine: null, many: 0});
  });

  test('a node with the type of the cast has them', async () => {
    store.add(ex('ghost').id, ex('Secret').id, {});
    set('ghost', Thing);
    const secret = () => ctx(Thing).as(Secret).name;
    expect(await where((p) => p.name.equals(secret()))).toEqual(['ann']);
    expect(await where((p) => p.name.equals(ctx(Thing).name))).toEqual([]);
  });

  test('says in the lowered query which shape is read, at every step', () => {
    const shapesOf = (condition: (p: any) => any) => {
      const found = new Set<string>();
      JSON.stringify(lower(P.select().where(condition) as any), (key, value) => {
        if (key === 'shape' && typeof value === 'string') found.add(value);
        return value;
      });
      return found;
    };
    set('ann', Thing);
    expect(shapesOf((p) => p.name.equals(ctx(Thing).as(Secret).note))).toContain((Secret as any).shape.id);
    expect(shapesOf((p) => p.level.equals(ctx(Thing).as(Person).friends.size()))).toContain((Person as any).shape.id);
    expect(shapesOf((p) => p.name.equals(ctx(Thing).name))).toContain((Thing as any).shape.id);
  });
});

describe('the in-memory store', () => {
  let memory: InMemoryDataset;
  beforeEach(async () => {
    memory = new InMemoryDataset();
    await P.create({__id: ex('ann').id, name: 'ann', nicks: ['a1', 'a2']}).exec(memory);
    await P.create({__id: ex('bob').id, name: 'bob', nicks: ['a1']}).exec(memory);
    await (Secret as any).create({__id: ex('ghost').id, name: 'ann'}).exec(memory);
  });
  const names = async (condition: (p: any) => any) =>
    (await P.select((p: any) => p.name).where(condition).exec(memory)).map((row: any) => row.name).sort();

  test('reads a property of a context, and none of a node without the type', async () => {
    expect(await names((p) => p.name.equals(me().name))).toEqual(['ann']);
    expect(await names((p) => p.name.equals(me().name).not())).toEqual(['bob']);
    expect(await names((p) => p.nicks.equals(me().nicks))).toEqual(['ann', 'bob']);
    expect(await names((p) => p.nicks.equals(me().nicks).not())).toEqual([]);
    expect(await P.select(() => ({mine: me().name})).for(ex('bob')).exec(memory)).toEqual({id: ex('bob').id, mine: 'ann'});
    set('ghost');
    expect(await names((p) => p.name.equals(me().name))).toEqual([]);
    expect(await names((p) => p.name.equals(me().name).not())).toEqual(['ann', 'bob']);
    expect(await names((p) => p.name.equals((getQueryContext('cp', Secret) as any).name))).toEqual(['ann']);
    expect(await P.select(() => ({mine: me().name})).for(ex('bob')).exec(memory)).toEqual({id: ex('bob').id, mine: null});
  });

  test('refuses a longer path, as it does of the queried node', async () => {
    await expect(P.select().where((p: any) => p.name.equals(me().best.name)).exec(memory)).rejects.toThrow(/does not answer/);
    await expect(P.update(() => ({note: me().name.ucase()})).for(ex('bob')).exec(memory)).rejects.toThrow(/does not answer/);
  });
});

describe('getQueryContext with a shape', () => {
  test('is the same query before the context is set, while it is, and after', async () => {
    const all: any[] = [
      (user: any) => P.select((p: any) => p.name).where((p: any) => p.name.equals(user.best.name)),
      (user: any) => P.select((p: any) => p.name).where(() => user.friends.some((f: any) => f.name.equals('cat'))),
      (user: any) => P.select((p: any) => ({name: p.name, theirs: user.best.name, n: user.friends.size()})),
      (user: any) => P.update({name: 'x'}).where((p: any) => p.name.equals(user.best.name)),
      (user: any) => P.update(() => ({note: user.best.name.ucase()})).for(ex('dan')),
    ];
    for (const build of all) {
      set(null);
      const before = build(me());
      const json = JSON.stringify(before);
      expect(json).toContain('"@ctx":"cp"');
      set('ann');
      expect(JSON.stringify(before)).toBe(json);
      expect(JSON.stringify(build(me()))).toBe(json);
      await before.exec(store);
    }
  });

  test('a query built before runs with the value of the moment, and gives nothing without one', async () => {
    set(null);
    const query = P.select((p: any) => p.name).where((p: any) => p.name.equals(me().best.name));
    expect(await query.exec(store)).toBeNull();
    set('ann');
    expect((await query.exec(store)).map((r: any) => r.name)).toEqual(['bob']);
    set('bob');
    expect((await query.exec(store)).map((r: any) => r.name)).toEqual(['cat']);
    set(null);
    expect(await query.exec(store)).toBeNull();
    await expect(P.update({name: 'x'}).where((p: any) => p.name.equals(me().best.name)).exec(store)).rejects.toThrow(UnresolvedContextError);
  });

  test('without a shape, reading a property names the argument that is missing', () => {
    set(null);
    expect(() => (getQueryContext('cp') as any).best).toThrow("`getQueryContext('cp').best`: the query context \"cp\" has no value yet, so its shape is not known. Give the shape as the second argument: `getQueryContext('cp', Person).best`.");
  });

  test('a property the shape does not have is refused, with and without a value', () => {
    for (const id of [null, 'ann']) {
      set(id);
      expect(() => P.select((p: any) => p.name).where((p: any) => p.name.equals(me().nope)).toJSON()).toThrow(/Person\.nope/);
    }
  });

  test('can be looked at by whatever looks at a value', async () => {
    set(null);
    for (const context of [getQueryContext('cp') as any, me()]) {
      expect(await context).toBe(context);
      expect(JSON.stringify({context})).toContain('"context"');
      expect(() => `${Object.prototype.toString.call(context)}`).not.toThrow();
      expect(context[Symbol.iterator]).toBeUndefined();
      expect(context.id).toBeUndefined();
    }
    const context = me();
    set('ann');
    expect(context.id).toBe(ex('ann').id);
  });

  test('the shape of the call is read, not the one it was set with', () => {
    set('ann', Secret);
    const read = (query: any) => JSON.parse(JSON.stringify(query)).where;
    expect(read(P.select().where((p: any) => p.level.equals(me().best.level)))).toEqual({level: {'@ctx': 'cp', '@path': expect.stringMatching(/best\.level$/)}});
  });
});

describe('filling in the contexts of a query', () => {
  const id = ex('ann').id;
  const other = getQueryContext('cp2') as any;

  test('a target is text, any other place a node, and a path stays', () => {
    expect(fillQueryContexts({subject: {'@ctx': 'cp'}, where: {best: {'@ctx': 'cp'}, name: {'@ctx': 'cp', '@path': 'best.name'}}} as any))
      .toEqual({subject: id, where: {best: {'@id': id}, name: {'@id': id, '@path': 'best.name'}}});
    expect(fillQueryContexts({subjects: [{'@ctx': 'cp'}, 'x']} as any)).toEqual({subjects: [id, 'x']});
    expect(fillQueryContexts({targetId: {'@ctx': 'cp'}, data: {targetId: {'@ctx': 'cp'}}} as any)).toEqual({targetId: id, data: {targetId: {'@id': id}}});
    expect(fillQueryContexts({ids: [{'@ctx': 'cp'}]} as any)).toEqual({ids: [id]});
  });

  test('every kind of target of a real query', async () => {
    set(null);
    const queries = [P.select().for(me()), P.select().for(me()).toCount(), P.update({name: 'x'}).for(me()), P.delete(me())];
    set('ann');
    for (const query of queries) {
      const json = query.toJSON();
      expect(JSON.stringify(json)).toContain('@ctx');
      const filled = fillQueryContexts(json) as any;
      expect(filled.subject ?? filled.targetId ?? filled.ids[0]).toBe(id);
      expect(JSON.parse(JSON.stringify(fromJSON(filled)))).toEqual(JSON.parse(JSON.stringify(filled)));
    }
  });

  test('some stay for whoever reads the query', () => {
    const query = P.select().where((p: any) => p.name.equals(me().best.name).and(p.best.equals(other)));
    const filled = fillQueryContexts(query.toJSON(), (name) => (name === 'cp' ? id : KEEP_CONTEXT));
    expect((filled as any).where).toEqual({name: {'@id': id, '@path': 'best.name'}, best: {'@ctx': 'cp2'}});
    expect((fromJSON(filled as any) as any).toJSON().where).toEqual((filled as any).where);
  });

  test('one without a value is an error, never null', () => {
    const json = P.select().where((p: any) => p.best.equals(other)).toJSON();
    for (const nothing of [undefined, null, '']) expect(() => fillQueryContexts(json, () => nothing)).toThrow(UnresolvedContextError);
    expect(() => fillQueryContexts(json)).toThrow(UnresolvedContextError);
  });

  test('leaves the query it is given, and a text that looks like one, alone', () => {
    const json = P.select().where((p: any) => p.name.equals('{"@ctx":"cp"}').and(p.best.equals(me()))).toJSON();
    const before = JSON.stringify(json);
    expect((fillQueryContexts(json) as any).where.name).toBe('{"@ctx":"cp"}');
    expect(JSON.stringify(json)).toBe(before);
  });

  test('refuses what it would have to drop', () => {
    expect(() => fillQueryContexts({subject: {'@ctx': 'cp', '@path': 'best'}} as any)).toThrow(/Invalid/);
    expect(() => fillQueryContexts({where: {name: {'@ctx': 'cp', path: 'best'}}} as any)).toThrow(/Invalid/);
  });
});

describe('live queries', () => {
  const names = (query: any) => splitQuery(query).params.contextNames;

  test('know every context they read, wherever it stands', () => {
    for (const id of ['ann', null]) {
      set(id);
      expect(names(P.select().where((p: any) => p.name.equals(me().best.name)))).toEqual(['cp']);
      expect(names(P.select().where(() => me().friends.some((f: any) => f.name.equals('x'))))).toEqual(['cp']);
      expect(names(P.select((p: any) => ({name: p.name, theirs: me().best.name})))).toEqual(['cp']);
      expect(names(P.select((p: any) => p.name).orderBy((p: any) => p.name.concat(me().best.name)))).toEqual(['cp']);
      expect(names(P.select().where((p: any) => p.name.equals(me().best.name)).toCount())).toEqual(['cp']);
    }
    expect(names(P.select((p: any) => p.name))).toBeUndefined();
  });

  test('depend on every step of a path', () => {
    const all = (query: any) => {
      const {narrow, filter, hidden} = queryDependencies(query);
      return {narrow: [...narrow], filter: [...filter], hidden: [...hidden]};
    };
    expect(all(P.select((p: any) => p.level).where((p: any) => p.name.equals(me().best.note))).filter).toEqual(expect.arrayContaining([ex('best').id, ex('note').id]));
    const field = all(P.select((p: any) => ({level: p.level, theirs: me().best.note})));
    expect(field.hidden).toEqual(expect.arrayContaining([ex('best').id, ex('note').id]));
    expect(field.narrow).not.toContain(ex('note').id);
    expect(all(P.select((p: any) => p.level).where(() => me().friends.some((f: any) => f.note.equals('x')))).filter).toEqual(expect.arrayContaining([ex('friend').id, ex('note').id]));
  });
});
