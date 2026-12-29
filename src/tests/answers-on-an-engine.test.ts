import {beforeEach, describe, expect, test} from '@jest/globals';
import {Employee, Metric, Person} from '../test-helpers/query-fixtures';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {fromJSON} from '../queries/fromJSON';
import {setQueryContext, getQueryContext} from '../queries/QueryContext';
import {Expr} from '../expressions/Expr';
import {lower} from '../queries/lower';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {UpdateBuilder} from '../queries/UpdateBuilder';

/** The rows and writes of the queries of report 126, on an in-process SPARQL engine. */
const P = Person as any;
const E = 'linked://tmp/entities/';
const PROP = 'https://example.org/props/';
const T = 'https://example.org/types/';
const node = (id: string) => ({id: E + id});
const moa = (f: any) => f.name.equals('Moa');

let store: OxigraphStore;
const person = (id: string, name: string, hobby?: string, friends: string[] = [], best?: string, type = 'Person') =>
  store.add(E + id, T + type, {
    [`${PROP}name`]: name,
    ...(hobby ? {[`${PROP}hobby`]: hobby} : {}),
    [`${PROP}hasFriend`]: friends.map(node),
    ...(best ? {[`${PROP}bestFriend`]: node(best)} : {}),
  });

beforeEach(() => {
  store = new OxigraphStore();
  person('ann', 'Ann', 'Chess', ['moa', 'jinx', 'mo2'], 'moa');
  person('moa', 'Moa', 'Jogging', ['jinx', 'mo2'], 'jinx');
  person('jinx', 'Jinx', 'Chess', ['ann']);
  person('mo2', 'Moa', undefined, [], 'ann');
  person('quinn', 'Quinn');
});

/** The rows of a query, by the name of their node, the same when it is read back from JSON. */
async function rows(query: any): Promise<any> {
  const short = (value: any): any =>
    Array.isArray(value) ? value.map(short).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
      : value && typeof value === 'object' && !(value instanceof Date)
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'id' ? String(v).replace(E, '') : short(v)]))
        : value;
  const answer = short(await query.exec(store));
  expect(short(await (fromJSON(JSON.parse(JSON.stringify(query))) as any).exec(store))).toEqual(answer);
  return answer;
}
const ids = async (query: any) => (await rows(query)).map((row: any) => row.id);
const of = async (query: any, id: string) => (await rows(query)).find((row: any) => row.id === id);

describe('counts in conditions', () => {
  test('a count in a second where', async () => {
    expect(await ids(P.select((p: any) => p.name).where((p: any) => p.hobby.equals('Chess')).where((p: any) => p.friends.size().gt(1)))).toEqual(['ann']);
  });

  test('in or, not, minus and a quantifier', async () => {
    expect(await ids(P.select().where((p: any) => p.hobby.equals('Jogging').or(p.friends.size().equals(0))))).toEqual(['mo2', 'moa', 'quinn']);
    expect(await ids(P.select().where((p: any) => p.friends.size().gt(1).not()))).toEqual(['jinx', 'mo2', 'quinn']);
    expect(await ids(P.select().minus((p: any) => p.friends.size().gt(1)))).toEqual(['jinx', 'mo2', 'quinn']);
    expect(await ids(P.select().where((p: any) => p.friends.some((f: any) => f.friends.size().gt(1))))).toEqual(['ann', 'jinx']);
  });

  test('against a count, and against a property', async () => {
    expect(await ids(P.select().where((p: any) => p.friends.size().gt(p.friends.friends.size())))).toEqual(['moa']);
    store.add(`${E}m1`, `${T}Metric`, {[`${PROP}metricCount`]: 3, [`${PROP}metricScores`]: [] as string[]});
    store.add(`${E}m2`, `${T}Metric`, {[`${PROP}metricCount`]: 1, [`${PROP}metricScores`]: ['a', 'b']});
    const M = Metric as any;
    expect(await ids(M.select().where((m: any) => m.count.gt(m.scores.size())))).toEqual(['m1']);
    expect(await rows(M.select((m: any) => ({sum: m.count.plus(m.scores.size()), n: m.scores.size()}))))
      .toEqual([{id: 'm1', n: 0, sum: 3}, {id: 'm2', n: 2, sum: 3}]);
  });

  test('beside the relation they count, in a delete and an update', async () => {
    expect(await rows(P.select((p: any) => p.friends.name).where((p: any) => p.friends.size().equals(2))))
      .toEqual([{id: 'moa', friends: [{id: 'jinx', name: 'Jinx'}, {id: 'mo2', name: 'Moa'}]}]);
    await UpdateBuilder.from(P).set({hobby: 'Many'} as any).where((p: any) => p.friends.size().gt(1)).exec(store);
    expect(await ids(P.select().where((p: any) => p.hobby.equals('Many')))).toEqual(['ann', 'moa']);
    await DeleteBuilder.from(P).where((p: any) => p.friends.size().equals(0)).exec(store);
    expect(await ids(P.select())).toEqual(['ann', 'jinx', 'moa']);
  });

  test('a count and an ask', async () => {
    const many = P.select().where((p: any) => p.friends.size().gt(1));
    expect(await many.count(store)).toBe(2);
    expect(await many.exists(store)).toBe(true);
    expect(await P.select().where((p: any) => p.friends.size().gt(3)).exists(store)).toBe(false);
  });
});

describe('fields', () => {
  test('a filter belongs to the path it is written on', async () => {
    expect(await of(P.select(({friends}: any) => ({all: friends.size(), moas: friends.where(moa).size()})), 'ann')).toEqual({id: 'ann', all: 3, moas: 2});
    expect(await ids(P.select().where(({friends}: any) =>
      friends.where(moa).some((f: any) => f.hobby.equals('Jogging')).and(friends.some((f: any) => f.name.equals('Jinx')))))).toEqual(['ann']);
    expect(P.select(({hobby}: any) => ({chess: hobby.where((h: any) => h.equals('Chess')), any: hobby})).toJSON().fields[1]).toEqual({hobby: {customKey: 'any'}});
  });

  test('a count and a maximum beside fields of the relation', async () => {
    const friends = [{id: 'jinx', name: 'Jinx'}, {id: 'mo2', name: 'Moa'}, {id: 'moa', name: 'Moa'}];
    const names = friends.map(({id, name}) => ({id, names: name}));
    expect(await of(P.select((p: any) => ({names: p.friends.name, n: p.friends.size(), last: p.friends.name.max()})), 'ann')).toEqual({id: 'ann', n: 3, last: 'Moa', friends: names});
    expect(await of(P.select((p: any) => ({names: p.friends.name, n: p.friends.size()})), 'quinn')).toEqual({id: 'quinn', n: 0, friends: []});
  });

  test('computed fields and counts of a sub-select belong to the member', async () => {
    const query = P.select((p: any) => p.friends.select((f: any) => ({long: f.name.strlen(), n: f.friends.size(), last: f.friends.name.max()})));
    expect(await of(query, 'moa')).toEqual({id: 'moa', friends: [{id: 'jinx', long: 4, n: 1, last: 'Ann'}, {id: 'mo2', long: 3, n: 0, last: null}]});
  });

  test('a sub-select on a filtered relation holds its own members only', async () => {
    const query = P.select((p: any) => p.friends.where(moa).select((f: any) => ({z: f.bestFriend.friends.size(), q: f.hobby})));
    expect(await rows(query)).toEqual([
      {id: 'ann', friends: [
        {id: 'mo2', q: null, bestFriend: {id: 'ann', z: 3}},
        {id: 'moa', q: 'Jogging', bestFriend: {id: 'jinx', z: 1}},
      ]},
      {id: 'jinx', friends: []},
      {id: 'mo2', friends: []},
      {id: 'moa', friends: [{id: 'mo2', q: null, bestFriend: {id: 'ann', z: 3}}]},
      {id: 'quinn', friends: []},
    ]);
  });

  test('two fields over one path', async () => {
    expect(await of(P.select((p: any) => ({a: p.hobby, b: p.hobby})), 'ann')).toEqual({id: 'ann', a: 'Chess', b: 'Chess'});
    expect(await of(P.select((p: any) => [p.name, p.name, p.friends.name, p.friends.name]), 'moa'))
      .toEqual({id: 'moa', name: 'Moa', friends: [{id: 'jinx', name: 'Jinx'}, {id: 'mo2', name: 'Moa'}]});
    await expect(rows(P.select((p: any) => [p.name.strlen(), p.hobby.ucase()]))).rejects.toThrow(/give each a name of its own/);
  });
});

describe('a condition an instance can meet without a value', () => {
  test('or and not over a relation it lacks', async () => {
    expect(await ids(P.select().where((p: any) => p.bestFriend.name.equals('Jinx').or(p.hobby.equals('Chess'))))).toEqual(['ann', 'jinx', 'moa']);
    expect(await ids(P.select().where((p: any) => p.bestFriend.name.equals('Moa').and(p.name.equals('Ann')).not()))).toEqual(['jinx', 'mo2', 'moa', 'quinn']);
    expect(await ids(P.select().where((p: any) => p.friends.some((f: any) => f.hobby.equals('Chess').or(f.bestFriend.name.equals('Ann')))))).toEqual(['ann', 'jinx', 'moa']);
    expect(await ids(P.select().where((p: any) => p.bestFriend.name.isNotDefined()))).toEqual(['jinx', 'quinn']);
  });

  test('a comparison with a missing value is false, its negation true', async () => {
    const both = (p: any) => p.name.equals('Moa').and(p.hobby.equals('Jogging'));
    expect(await ids(P.select().where((p: any) => both(p).not()))).toEqual(['ann', 'jinx', 'mo2', 'quinn']);
    expect(await ids(P.select().where((p: any) => p.hobby.equals('Chess').not()))).toEqual(['mo2', 'moa', 'quinn']);
    expect(await ids(P.select().where((p: any) => p.hobby.neq('Chess')))).toEqual(['moa']);
    store.add(`${E}yes`, `${T}Person`, {[`${PROP}isRealPerson`]: true, [`${PROP}hasFriend`]: [node('yes')]});
    store.add(`${E}half`, `${T}Person`, {[`${PROP}hasFriend`]: [node('yes'), node('quinn')]});
    const every = (value: boolean) => P.select().where((p: any) => p.friends.every((f: any) => f.isRealPerson.equals(value)));
    expect(await ids(every(true))).toEqual(['mo2', 'quinn', 'yes']);
    expect(await ids(every(false))).toEqual(['mo2', 'quinn']);
  });

  test('in a delete', async () => {
    await DeleteBuilder.from(P).where((p: any) => p.bestFriend.name.equals('Moa').or(p.name.equals('Quinn'))).exec(store);
    expect(await ids(P.select())).toEqual(['jinx', 'mo2', 'moa']);
  });

  test('in the filter of a relation, plain or counted', async () => {
    const best = P.select((p: any) => p.friends.where((f: any) => f.bestFriend.name.equals('Jinx')).select((f: any) => ({n: f.name, b: f.bestFriend.name})));
    expect(await of(best, 'ann')).toEqual({id: 'ann', friends: [{id: 'moa', n: 'Moa', bestFriend: {id: 'jinx', b: 'Jinx'}}]});
    expect(await of(best, 'quinn')).toEqual({id: 'quinn', friends: []});
    const either = (f: any) => f.bestFriend.name.equals('Jinx').or(f.hobby.equals('Chess'));
    expect(await of(P.select((p: any) => p.friends.where(either).name), 'ann')).toEqual({id: 'ann', friends: [{id: 'jinx', name: 'Jinx'}, {id: 'moa', name: 'Moa'}]});
    expect(await of(P.select((p: any) => ({n: p.friends.where(either).size()})), 'ann')).toEqual({id: 'ann', n: 2});
    expect(await of(P.select((p: any) => ({n: p.friends.where(either).size(), long: p.name.strlen()})), 'ann')).toEqual({id: 'ann', n: 2, long: 3});
  });
});

describe('a count of the entity itself, and one asked of a count or an ask', () => {
  test('is one per row, and holds in both', async () => {
    expect(await of(P.select((p: any) => ({n: Expr.count(), long: p.name.strlen()})), 'ann')).toEqual({id: 'ann', n: 1, long: 3});
    expect((await ids(P.select().where((p: any) => p.countDistinct().equals(1)))).length).toBe(5);
    const social = P.select().where((p: any) => p.friends.size().gt(1));
    expect(await social.toCount().exec(store)).toBe(2);
    expect(await social._toAsk().exec(store)).toBe(true);
    expect(await P.select().where((p: any) => p.friends.size().gt(9))._toAsk().exec(store)).toBe(false);
  });
});

describe('fields of one relation, and computed fields alone', () => {
  test('a count beside the relation counts all of it, and a filtered one what it keeps', async () => {
    const chess = (f: any) => f.hobby.equals('Chess');
    const beside = await of(P.select((p: any) => ({a: p.friends.name, n: p.friends.size(), chess: p.friends.where(chess).size()})), 'ann');
    expect(beside).toEqual({id: 'ann', n: 3, chess: 1, friends: [{id: 'jinx', a: 'Jinx'}, {id: 'mo2', a: 'Moa'}, {id: 'moa', a: 'Moa'}]});
  });

  test('two filters on one relation, and a field named like it, are refused by name', async () => {
    const both = P.select((p: any) => ({a: p.friends.name, b: p.friends.where(moa).name}));
    const named = P.select((p: any) => ({friends: p.name, x: p.friends.name}));
    for (const query of [both, named]) await expect(query.exec(store)).rejects.toThrow('Duplicate result key "friends"');
  });

  test('two sub-selects of one relation, each with a name of its own, are two answers', async () => {
    const row = await of(P.select((p: any) => ({
      all: p.friends.select((f: any) => f.name), moas: p.friends.where(moa).select((f: any) => f.name), n: p.friends.where(moa).size(),
    })), 'ann');
    expect(row.all.map((f: any) => f.name).sort()).toEqual(['Jinx', 'Moa', 'Moa']);
    expect(row.moas.map((f: any) => f.name)).toEqual(['Moa', 'Moa']);
    expect(row.n).toBe(2);
  });

  test('a row without the value stays', async () => {
    expect((await ids(P.select((p: any) => ({long: p.hobby.strlen()})))).length).toBe(5);
    expect(await of(P.select((p: any) => ({long: p.bestFriend.hobby.strlen()})), 'quinn')).toEqual({id: 'quinn', long: null});
  });
});

describe('the aliases of a lowered select', () => {
  test('name one thing each', () => {
    const queries = [
      P.select((p: any) => ({long: p.name.strlen(), names: p.friends.name, n: p.friends.size(), best: p.bestFriend.friends.name})),
      P.select((p: any) => p.friends.select((f: any) => ({n: f.friends.size(), long: f.name.strlen(), deep: f.bestFriend.hobby}))),
      P.select((p: any) => ({n: p.friends.size()})).where((p: any) => p.friends.size().gt(p.bestFriend.friends.size())),
    ];
    for (const query of queries) {
      const ir = lower(query) as any;
      const nodes = [ir.root.alias, ...JSON.stringify(ir).matchAll(/"to":"(\w+)"/g)].map((m) => (Array.isArray(m) ? m[1] : m));
      const computed = ir.projection.filter((item: any) => !['property_expr', 'alias_expr'].includes(item.expression.kind)).map((item: any) => item.alias);
      expect(computed.length).toBeGreaterThan(0);
      expect(computed.filter((alias: string, i: number) => nodes.includes(alias) || computed.indexOf(alias) !== i)).toEqual([]);
    }
  });
});

describe('a query context', () => {
  test('its own property, and a cast one, is not a path of the queried node', async () => {
    person('emp', 'Emp', 'Chess', [], undefined, 'Employee');
    setQueryContext('ctx126', node('ann') as any, Person);
    const user = getQueryContext('ctx126') as any;
    expect(await ids(P.select().where((p: any) => p.hobby.equals(user.hobby)))).toEqual(['ann', 'jinx']);
    // A relation of the context is its own as well, not one of the queried node.
    const friends = [{'@ctx': 'ctx126', '@path': 'friends'}];
    expect(P.select().where(() => user.friends.some(moa)).toJSON().where).toEqual(['some', ...friends, {name: 'Moa'}]);
    expect((DeleteBuilder.from(P).where(() => user.friends.some(moa)).toJSON() as any).where).toEqual(['some', ...friends, {name: 'Moa'}]);
    const cast = JSON.stringify(DeleteBuilder.from(P).where((p: any) => p.name.equals(user.as(Employee).department)).toJSON());
    expect(cast).toContain('"@ctx":"ctx126"');
    await DeleteBuilder.from(P).where((p: any) => p.name.equals(user.name)).exec(store);
    expect(await ids(P.select())).toEqual(['jinx', 'mo2', 'moa', 'quinn']);
  });

  test('an unset one among the subjects is refused by a count and an ask, as by a select', () => {
    const query = P.select().forAll([getQueryContext('unset126'), node('ann')]);
    for (const read of [query, query.toCount(), query._toAsk()]) expect(() => lower(read as any)).toThrow(/"unset126" is not set/);
  });
});

describe('a condition that is not there', () => {
  test('adds nothing to a select, and is refused on a write', () => {
    expect(P.select().where(undefined).toJSON()).toEqual(P.select().toJSON());
    expect(P.select().where(moa).where(undefined).toJSON()).toEqual(P.select().where(moa).toJSON());
    expect(() => DeleteBuilder.from(P).where(moa).where(undefined as any)).toThrow('DeleteBuilder.where() requires a condition callback.');
    expect(() => UpdateBuilder.from(P).set({hobby: 'x'} as any).where(undefined as any)).toThrow('UpdateBuilder.where() requires a condition callback.');
  });
});

describe('the order of a nested select', () => {
  test('is of the member: a path of the outer node, or of several steps, is refused', () => {
    const sorted = (by: any) => () => P.select((p: any) => p.friends.select((f: any) => f.name).orderBy(typeof by === 'string' ? by : (f: any) => by(f, p)));
    expect(sorted((f: any) => f.name)().toJSON().fields).toEqual([{friends: {orderBy: [{name: 'ASC'}], fields: ['name']}}]);
    expect(() => sorted((_f: any, p: any) => p.name)().toJSON()).toThrow(/member's own properties/);
    expect(() => sorted((f: any) => f.bestFriend.name)().toJSON()).toThrow(/member's own properties/);
    expect(() => sorted('bestFriend.name')().toJSON()).toThrow(/member's own properties/);
  });
});
